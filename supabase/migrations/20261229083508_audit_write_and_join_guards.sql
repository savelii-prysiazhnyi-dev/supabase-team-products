-- Keep the per-user throttle in the join transaction. An invalid code returns
-- a result instead of raising, so the failed attempt is committed.
create table private.join_attempts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  failures integer not null default 0 check (failures between 0 and 5),
  expires_at timestamptz not null
);
revoke all on private.join_attempts from public, anon, authenticated;
grant select, insert, update, delete on private.join_attempts to service_role;

drop function public.join_team(uuid,text,text);
create function public.join_team(p_user_id uuid, p_display_name text, p_invite_code text)
returns integer language plpgsql set search_path = '' as $$
declare
  attempt private.join_attempts;
  target_team_id uuid;
  current_time_at_lock timestamptz;
begin
  perform pg_advisory_xact_lock(hashtextextended('team-join:' || p_user_id::text, 0));
  insert into private.join_attempts(user_id, expires_at)
    values (p_user_id, clock_timestamp() + interval '60 seconds')
    on conflict (user_id) do nothing;
  select * into strict attempt from private.join_attempts where user_id = p_user_id for update;
  current_time_at_lock := clock_timestamp();
  if exists (select 1 from public.profiles where id = p_user_id and team_id is not null) then
    delete from private.join_attempts where user_id = p_user_id;
    return 0;
  end if;
  if attempt.expires_at <= current_time_at_lock then
    attempt.failures := 0;
    attempt.expires_at := current_time_at_lock + interval '60 seconds';
  end if;
  if attempt.failures >= 5 then
    return greatest(1, ceil(extract(epoch from attempt.expires_at - current_time_at_lock))::integer);
  end if;
  select id into target_team_id from public.teams where invite_code = p_invite_code;
  if not found then
    update private.join_attempts set failures = attempt.failures + 1, expires_at = attempt.expires_at
      where user_id = p_user_id;
    return -1;
  end if;
  perform private.assign_team(p_user_id, p_display_name, target_team_id);
  delete from private.join_attempts where user_id = p_user_id;
  return 0;
end;
$$;
revoke all on function public.join_team(uuid,text,text) from public, anon, authenticated;
grant execute on function public.join_team(uuid,text,text) to service_role;

-- Bound outstanding reservations including abandoned uploaded objects. A team
-- lock serializes issuances for its members without blocking other teams.
create index product_image_uploads_team_idx on public.product_image_uploads ((split_part(path, '/', 1)), uploader);
create table private.product_image_daily_reservations (
  team_id uuid not null references public.teams(id) on delete cascade,
  uploader uuid not null references auth.users(id) on delete cascade,
  utc_day date not null,
  issued integer not null check (issued between 1 and 25),
  primary key (team_id, uploader)
);
revoke all on private.product_image_daily_reservations from public, anon, authenticated;
grant select, insert, update on private.product_image_daily_reservations to service_role;

create function public.reserve_product_image(p_team_id uuid, p_product_id uuid, p_uploader uuid, p_path text)
returns boolean language plpgsql set search_path = '' as $$
declare
  today date;
begin
  perform pg_advisory_xact_lock(hashtextextended('product-upload:' || p_team_id::text, 0));
  today := (clock_timestamp() at time zone 'UTC')::date;
  if not exists (select 1 from public.profiles where id = p_uploader and team_id = p_team_id) then
    raise exception using errcode = '42501', message = 'TEAM_REQUIRED';
  end if;
  if split_part(p_path, '/', 1) <> p_team_id::text or split_part(p_path, '/', 2) <> p_product_id::text
    or p_path !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp)$' then
    raise exception using errcode = 'PT400', message = 'INVALID_IMAGE';
  end if;
  if exists (select 1 from public.products where id = p_product_id and team_id = p_team_id and status <> 'draft') then
    raise exception using errcode = 'PT409', message = 'PRODUCT_CONFLICT';
  end if;
  if (select count(*) from public.product_image_uploads where split_part(path, '/', 1) = p_team_id::text) >= 25
    or (select count(*) from public.product_image_uploads where split_part(path, '/', 1) = p_team_id::text and uploader = p_uploader) >= 10 then
    return false;
  end if;
  -- Count issued tickets even when attachment consumes them, so repeated
  -- replacements cannot bypass the issuance limit.
  if (select coalesce(sum(issued), 0) from private.product_image_daily_reservations where team_id = p_team_id and utc_day = today) >= 100
    or exists (select 1 from private.product_image_daily_reservations where team_id = p_team_id and uploader = p_uploader and utc_day = today and issued >= 25) then
    return false;
  end if;
  insert into private.product_image_daily_reservations(team_id, uploader, utc_day, issued)
    values (p_team_id, p_uploader, today, 1)
    on conflict (team_id, uploader) do update set
      issued = case when product_image_daily_reservations.utc_day = excluded.utc_day
        then product_image_daily_reservations.issued + 1 else 1 end,
      utc_day = excluded.utc_day;
  insert into public.product_image_uploads(path, uploader) values (p_path, p_uploader);
  return true;
end;
$$;
revoke all on function public.reserve_product_image(uuid,uuid,uuid,text) from public, anon, authenticated;
grant execute on function public.reserve_product_image(uuid,uuid,uuid,text) to service_role;

create or replace function private.claim_product_image() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.image_path is null or (tg_op = 'UPDATE' and new.image_path is not distinct from old.image_path) then
    return new;
  end if;
  delete from public.product_image_uploads
    where path = new.image_path and uploader = auth.uid()
      and created_at > statement_timestamp() - interval '24 hours';
  if not found or not exists (select 1 from storage.objects
    where bucket_id = 'product-images' and name = new.image_path) then
    raise exception using errcode = 'PT400', message = 'INVALID_IMAGE';
  end if;
  insert into private.product_image_claims(path, product_id) values (new.image_path, new.id);
  return new;
end;
$$;

-- Keep expired reservations with an object until the orphan sweep retires them.
create or replace function public.cleanup_batch()
returns table (queue text, item_id uuid, event_time timestamptz, image_path text, cutoff timestamptz)
language plpgsql set search_path = '' as $$
declare
  run_time constant timestamptz := transaction_timestamp();
  boundary timestamptz;
  cursor_row private.cleanup_cursor;
  item record;
  seen integer;
begin
  -- Also expire tickets where the upload never reached Storage.
  delete from public.product_image_uploads u where u.path in (
    select t.path from public.product_image_uploads t
    where t.created_at < run_time - interval '24 hours'
      and not exists (select 1 from storage.objects o where o.bucket_id = 'product-images' and o.name = t.path)
    order by t.created_at, t.path limit 100
  );

  for cursor_row in select * from private.cleanup_cursor order by 1 for update loop
    seen := 0;
    boundary := run_time - case when cursor_row.queue = 'products'
      then interval '336 hours' else interval '24 hours' end;
    for item in
      select * from (
        select p.id, p.deleted_at as ts, p.image_path as path from public.products p
        where cursor_row.queue = 'products' and p.status = 'deleted' and p.deleted_at < boundary
          and (p.deleted_at, p.id) > (coalesce(cursor_row.last_time, '-infinity'), cursor_row.last_id)
        union all
        select o.id, o.created_at, o.name from storage.objects o
        where cursor_row.queue = 'objects' and o.bucket_id = 'product-images'
          and o.created_at < boundary
          and (o.created_at, o.id) > (coalesce(cursor_row.last_time, '-infinity'), cursor_row.last_id)
          and not exists (select 1 from public.products p where p.image_path = o.name)
      ) candidates order by ts, id limit 26
    loop
      if seen = 25 then seen := 26; exit; end if;
      seen := seen + 1;
      cursor_row.last_time := item.ts;
      cursor_row.last_id := item.id;
      return query select cursor_row.queue, item.id, item.ts, item.path, boundary;
    end loop;
    -- The extra row tells us whether to resume or wrap next time.
    update private.cleanup_cursor c set
      last_time = case when seen = 26 then cursor_row.last_time end,
      last_id = case when seen = 26 then cursor_row.last_id end
    where c.queue = cursor_row.queue;
  end loop;
end;
$$;

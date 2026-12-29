-- Advance each scan before external I/O, so timeouts and persistent failures
-- cannot pin the first page. Wrap after reaching the end of a queue.
create table private.cleanup_cursor (
  queue text primary key,
  last_time timestamptz,
  last_id uuid
);
insert into private.cleanup_cursor(queue) values ('products'), ('objects');
revoke all on private.cleanup_cursor from public, anon, authenticated;
grant usage on schema private to service_role;
grant select, update on private.cleanup_cursor to service_role;

create function public.cleanup_batch()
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

-- A successful Storage bulk response may be empty. Verify absence in the
-- catalog, including when retrying after a lost response or failed row delete.
create function public.product_image_exists(object_path text) returns boolean
language sql stable set search_path = '' as $$
  select exists(select 1 from storage.objects
    where bucket_id = 'product-images' and name = object_path);
$$;
revoke all on function public.cleanup_batch(), public.product_image_exists(text)
  from public, anon, authenticated;
grant execute on function public.cleanup_batch(), public.product_image_exists(text) to service_role;

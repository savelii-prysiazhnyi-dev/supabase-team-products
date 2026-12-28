alter table public.products add column search_vector tsvector
  generated always as (to_tsvector('simple', title || ' ' || description)) stored;
create index products_search_idx on public.products using gin (search_vector);
create index products_deleted_idx on public.products(deleted_at) where status = 'deleted';

grant update(status) on public.products to authenticated;
alter policy products_edit on public.products
  using (team_id = (select private.current_team_id()) and status in ('draft', 'active'))
  with check (team_id = (select private.current_team_id()));

create or replace function private.check_product_write() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if (new.id, new.team_id, new.created_by, new.created_at, new.deleted_at)
       is distinct from (old.id, old.team_id, old.created_by, old.created_at, old.deleted_at)
       or new.version is distinct from old.version + 1 then
      raise exception using errcode = 'PT409', message = 'PRODUCT_CONFLICT';
    end if;
    new.updated_at := statement_timestamp();
    if old.status = 'draft' and new.status = 'draft' then
      -- Only draft edits may reach content normalization below.
      null;
    elsif (old.status, new.status) in (('draft','active'), ('draft','deleted'), ('active','deleted'))
      and (new.title, new.description, new.image_path)
        is not distinct from (old.title, old.description, old.image_path) then
      if new.status = 'deleted' then
        new.deleted_at := new.updated_at;
      end if;
      return new;
    else
      raise exception using errcode = 'PT409', message = 'PRODUCT_CONFLICT';
    end if;
  end if;
  new.title := regexp_replace(new.title, '^[[:space:]]+|[[:space:]]+$', '', 'g');
  new.description := regexp_replace(new.description, '^[[:space:]]+|[[:space:]]+$', '', 'g');
  return new;
end;
$$;

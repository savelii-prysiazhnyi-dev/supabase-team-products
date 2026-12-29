-- Only the API issues a ticket, before uploading a freshly generated path.
-- Existing images stay readable, but unvalidated legacy uploads cannot attach.
drop policy product_images_upload on storage.objects;
create table public.product_image_uploads (
  path text primary key,
  uploader uuid not null,
  created_at timestamptz not null default now()
);
create index product_image_uploads_created_idx on public.product_image_uploads(created_at);
alter table public.product_image_uploads enable row level security;
revoke all on public.product_image_uploads from public, anon, authenticated, service_role;
grant select, insert(path, uploader), delete on public.product_image_uploads to service_role;

create or replace function private.claim_product_image() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.image_path is null or (tg_op = 'UPDATE' and new.image_path is not distinct from old.image_path) then
    return new;
  end if;
  -- Retirement deletes the same ticket before checking references. Whichever
  -- delete wins, the other waits for commit or rollback before proceeding.
  delete from public.product_image_uploads
    where path = new.image_path and uploader = auth.uid();
  if not found or not exists (select 1 from storage.objects
    where bucket_id = 'product-images' and name = new.image_path) then
    raise exception using errcode = 'PT400', message = 'INVALID_IMAGE';
  end if;
  insert into private.product_image_claims(path, product_id) values (new.image_path, new.id);
  return new;
end;
$$;

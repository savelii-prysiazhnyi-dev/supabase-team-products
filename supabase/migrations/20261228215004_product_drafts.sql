create table public.products (
  id uuid primary key,
  team_id uuid not null,
  created_by uuid not null,
  title text not null check (char_length(title) between 1 and 100 and title ~ '[^[:space:]]'),
  description text not null check (char_length(description) between 1 and 2000 and description ~ '[^[:space:]]'),
  image_path text unique,
  status text not null default 'draft' check (status in ('draft', 'active', 'deleted')),
  version integer not null default 1 check (version > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check ((status = 'deleted') = (deleted_at is not null)),
  check (image_path is null or (
    split_part(image_path, '/', 1) = team_id::text and
    split_part(image_path, '/', 2) = id::text and
    image_path ~ '^[^/]+/[^/]+/[0-9a-f-]{36}\.(jpg|png|webp)$'
  )),
  foreign key (team_id, created_by) references public.profiles(team_id, id) on delete restrict
);
create index products_team_creator_idx on public.products(team_id, created_by);
create index products_team_created_idx on public.products(team_id, created_at desc, id desc);
alter table public.products enable row level security;
revoke all on public.products from public, anon, authenticated;
grant select, insert(id, team_id, created_by, title, description, image_path),
  update(title, description, image_path, version) on public.products to authenticated;
grant select, delete on public.products to service_role;

create policy products_read on public.products for select to authenticated
  using (team_id = (select private.current_team_id()));
create policy products_create on public.products for insert to authenticated
  with check (team_id = (select private.current_team_id()) and created_by = (select auth.uid())
    and status = 'draft' and version = 1);
create policy products_edit on public.products for update to authenticated
  using (team_id = (select private.current_team_id()) and status = 'draft')
  with check (team_id = (select private.current_team_id()) and status = 'draft');

-- Keep one-use path claims after replacement so a retired object can never
-- be reattached between committing the new row and deleting the old file.
create table private.product_image_claims (
  path text primary key,
  product_id uuid not null references public.products(id) on delete cascade
);
create index product_image_claims_product_idx on private.product_image_claims(product_id);
revoke all on private.product_image_claims from public, anon, authenticated;

create function private.check_product_write() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.title := regexp_replace(new.title, '^[[:space:]]+|[[:space:]]+$', '', 'g');
  new.description := regexp_replace(new.description, '^[[:space:]]+|[[:space:]]+$', '', 'g');
  if tg_op = 'UPDATE' then
    if (new.id, new.team_id, new.created_by, new.created_at, new.status, new.deleted_at)
       is distinct from (old.id, old.team_id, old.created_by, old.created_at, old.status, old.deleted_at)
       or old.status <> 'draft' or new.version is distinct from old.version + 1 then
      raise exception using errcode = 'PT409', message = 'PRODUCT_CONFLICT';
    end if;
    new.updated_at := statement_timestamp();
  end if;
  return new;
end;
$$;
revoke all on function private.check_product_write() from public, anon, authenticated;
create trigger check_product_write before insert or update on public.products
  for each row execute function private.check_product_write();

-- An upload is private until the product write commits. Verify ownership
-- here because the caller cannot yet select the unlinked Storage object.
create function private.claim_product_image() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.image_path is null or (tg_op = 'UPDATE' and new.image_path is not distinct from old.image_path) then
    return new;
  end if;
  if not exists (select 1 from storage.objects
    where bucket_id = 'product-images' and name = new.image_path and owner_id = auth.uid()::text) then
    raise exception using errcode = 'PT400', message = 'INVALID_IMAGE';
  end if;
  insert into private.product_image_claims(path, product_id) values (new.image_path, new.id);
  return new;
end;
$$;
revoke all on function private.claim_product_image() from public, anon, authenticated;
create trigger claim_product_image after insert or update of image_path on public.products
  for each row execute function private.claim_product_image();

create policy product_images_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images'
    and split_part(name, '/', 1) = (select private.current_team_id())::text
    and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp)$');
create policy product_images_read on storage.objects for select to authenticated
  using (bucket_id = 'product-images' and exists (
    select 1 from public.products p where p.image_path = storage.objects.name
      and p.team_id = (select private.current_team_id())
  ));

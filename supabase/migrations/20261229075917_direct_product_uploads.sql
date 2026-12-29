-- Upload tickets authorize a single fresh object path for the verified caller.
create function private.can_upload_product_image(object_path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.product_image_uploads
    where path = object_path and uploader = (select auth.uid())
      and created_at > now() - interval '24 hours'
      and split_part(path, '/', 1) = (select private.current_team_id())::text
  );
$$;
revoke all on function private.can_upload_product_image(text) from public, anon, authenticated;
grant execute on function private.can_upload_product_image(text) to authenticated;

create policy product_images_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and private.can_upload_product_image(name));

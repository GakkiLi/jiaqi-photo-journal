-- Author: Jiaqi LI
begin;

alter table public.portfolio_photos
  add column if not exists image_variants boolean not null default false;

alter table public.portfolio_photos
  drop constraint if exists portfolio_image_variants_source;
alter table public.portfolio_photos
  add constraint portfolio_image_variants_source check (not image_variants or storage_path is not null);

drop policy if exists portfolio_storage_read on storage.objects;
create policy portfolio_storage_read on storage.objects
  for select to anon, authenticated
  using (
    bucket_id = 'portfolio-images'
    and (
      (select auth.uid()) = 'cf2eda19-9dac-4e1e-bd05-89e093147526'::uuid
      or exists (
        select 1 from public.portfolio_photos photo
        where photo.published and (
          photo.storage_path = storage.objects.name
          or (photo.image_variants and storage.objects.name in (
            regexp_replace(photo.storage_path, '\.jpg$', '-thumb.jpg'),
            regexp_replace(photo.storage_path, '\.jpg$', '-display.jpg')
          ))
        )
      )
    )
  );

drop policy if exists portfolio_storage_insert on storage.objects;
create policy portfolio_storage_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'portfolio-images'
    and (select auth.uid()) = 'cf2eda19-9dac-4e1e-bd05-89e093147526'::uuid
    and name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(-thumb|-display)?\.jpg$'
  );

notify pgrst, 'reload schema';
commit;

select column_name from information_schema.columns
where table_schema = 'public' and table_name = 'portfolio_photos'
  and column_name = 'image_variants';
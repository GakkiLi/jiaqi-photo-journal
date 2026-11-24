-- Author: Jiaqi LI
begin;

alter table public.portfolio_photos
  add column if not exists edited_storage_path text
    check (edited_storage_path is null or edited_storage_path ~
      '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$'),
  add column if not exists edited_image_variants boolean not null default false,
  add column if not exists edit_adjustments jsonb not null default '{}'::jsonb;

create unique index if not exists portfolio_photos_edited_storage_path
  on public.portfolio_photos (edited_storage_path)
  where edited_storage_path is not null;

alter table public.portfolio_photos
  drop constraint if exists portfolio_edited_variants_source;
alter table public.portfolio_photos
  add constraint portfolio_edited_variants_source
    check (not edited_image_variants or edited_storage_path is not null);
alter table public.portfolio_photos
  drop constraint if exists portfolio_edit_adjustments_object;
alter table public.portfolio_photos
  add constraint portfolio_edit_adjustments_object
    check (jsonb_typeof(edit_adjustments) = 'object');

create or replace function public.portfolio_increment_edit_version()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if row(new.title, new.category, new.tags, new.location, new.location_status,
    new.location_latitude, new.location_longitude, new.taken_on, new.published,
    new.bundled_filename, new.storage_path, new.edited_storage_path,
    new.edit_adjustments) is distinct from
    row(old.title, old.category, old.tags, old.location, old.location_status,
    old.location_latitude, old.location_longitude, old.taken_on, old.published,
    old.bundled_filename, old.storage_path, old.edited_storage_path,
    old.edit_adjustments) then
    new.edit_version := old.edit_version + 1;
  else
    new.edit_version := old.edit_version;
  end if;
  return new;
end;
$$;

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
          or photo.edited_storage_path = storage.objects.name
          or (photo.edited_image_variants and storage.objects.name in (
            regexp_replace(photo.edited_storage_path, '\.jpg$', '-thumb.jpg'),
            regexp_replace(photo.edited_storage_path, '\.jpg$', '-display.jpg')
          ))
        )
      )
    )
  );

notify pgrst, 'reload schema';
commit;

select column_name from information_schema.columns
where table_schema = 'public' and table_name = 'portfolio_photos'
  and column_name in ('edited_storage_path', 'edited_image_variants', 'edit_adjustments')
order by column_name;

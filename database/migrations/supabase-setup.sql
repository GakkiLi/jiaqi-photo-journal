-- Author: Jiaqi LI
-- Run in this project's Supabase SQL Editor using its default postgres role.
-- This script creates only the portfolio table, bucket, and their policies.
begin;

do $$
begin
  if not exists (
    select 1 from auth.users
    where id = 'cf2eda19-9dac-4e1e-bd05-89e093147526'::uuid
  ) then
    raise exception 'Administrator UID not found. Check the project and user before continuing.';
  end if;
end;
$$;

create table if not exists public.portfolio_photos (
  id text primary key check (id ~ '^[A-Za-z0-9_-]{1,80}$'),
  title text not null check (char_length(btrim(title)) between 1 and 80),
  category text not null check (category in ('nature', 'street', 'life', 'architecture')),
  tags text[] not null default '{}' check (
    cardinality(tags) <= 12
    and array_position(tags, null) is null
    and char_length(array_to_string(tags, ',')) <= 480
  ),
  location text not null default '' check (char_length(location) <= 80),
  taken_on date,
  bundled_filename text check (bundled_filename ~ '^[A-Za-z0-9_-]+\.[Jj][Pp][Gg]$'),
  storage_path text unique check (
    storage_path ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$'
  ),
  published boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  constraint portfolio_one_image_source check (
    (bundled_filename is not null) <> (storage_path is not null)
  )
);

-- Unpublishing hides a bundled work from the collection, not its public file.
alter table public.portfolio_photos
  add column if not exists location_status text not null default 'legacy',
  add column if not exists location_latitude double precision,
  add column if not exists location_longitude double precision;

alter table public.portfolio_photos
  add column if not exists image_variants boolean not null default false;
alter table public.portfolio_photos
  drop constraint if exists portfolio_image_variants_source;
alter table public.portfolio_photos
  add constraint portfolio_image_variants_source check (not image_variants or storage_path is not null);

alter table public.portfolio_photos
  drop constraint if exists portfolio_location_coordinates;

alter table public.portfolio_photos
  add constraint portfolio_location_coordinates check (
    (location_status in ('legacy','pending') and location_latitude is null and location_longitude is null)
    or (
      location_status = 'confirmed'
      and char_length(btrim(location)) > 0
      and location_latitude is not null and location_longitude is not null
      and location_latitude between -90 and 90
      and location_longitude between -180 and 180
    )
  );

alter table public.portfolio_photos
  drop constraint if exists portfolio_bundled_images_are_public;

create index if not exists portfolio_photos_display_order
  on public.portfolio_photos (sort_order, created_at desc, id);

alter table public.portfolio_photos enable row level security;

revoke all on public.portfolio_photos from public, anon, authenticated;
grant usage on schema public to anon, authenticated;
grant select on public.portfolio_photos to anon, authenticated;
grant insert, update, delete on public.portfolio_photos to authenticated;

drop policy if exists portfolio_read_published on public.portfolio_photos;
create policy portfolio_read_published on public.portfolio_photos
  for select to anon, authenticated
  using (published);

drop policy if exists portfolio_admin_select on public.portfolio_photos;
create policy portfolio_admin_select on public.portfolio_photos
  for select to authenticated
  using ((select auth.uid()) = 'cf2eda19-9dac-4e1e-bd05-89e093147526'::uuid);

drop policy if exists portfolio_admin_insert on public.portfolio_photos;
create policy portfolio_admin_insert on public.portfolio_photos
  for insert to authenticated
  with check ((select auth.uid()) = 'cf2eda19-9dac-4e1e-bd05-89e093147526'::uuid);

drop policy if exists portfolio_admin_update on public.portfolio_photos;
create policy portfolio_admin_update on public.portfolio_photos
  for update to authenticated
  using ((select auth.uid()) = 'cf2eda19-9dac-4e1e-bd05-89e093147526'::uuid)
  with check ((select auth.uid()) = 'cf2eda19-9dac-4e1e-bd05-89e093147526'::uuid);

drop policy if exists portfolio_admin_delete on public.portfolio_photos;
create policy portfolio_admin_delete on public.portfolio_photos
  for delete to authenticated
  using ((select auth.uid()) = 'cf2eda19-9dac-4e1e-bd05-89e093147526'::uuid);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('portfolio-images', 'portfolio-images', false, 20971520, array['image/jpeg'])
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Do not disable Storage RLS or add a public bucket policy.
-- Supabase already manages grants and RLS for storage.objects.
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

-- Replacements use a new object name instead of overwriting cached files.
drop policy if exists portfolio_storage_delete on storage.objects;
create policy portfolio_storage_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'portfolio-images'
    and (select auth.uid()) = 'cf2eda19-9dac-4e1e-bd05-89e093147526'::uuid
  );

commit;

-- Expected: RLS true, bucket public false, and administrator_exists true.
select
  'portfolio_photos' as table_name,
  c.relrowsecurity as rls_enabled,
  b.id as bucket_id,
  b.public as bucket_is_public,
  exists (
    select 1 from auth.users
    where id = 'cf2eda19-9dac-4e1e-bd05-89e093147526'::uuid
  ) as administrator_exists
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
cross join storage.buckets b
where n.nspname = 'public'
  and c.relname = 'portfolio_photos'
  and b.id = 'portfolio-images';

-- Author: Jiaqi LI
begin;

alter table public.portfolio_photos
  add column if not exists location_status text not null default 'legacy',
  add column if not exists location_latitude double precision,
  add column if not exists location_longitude double precision;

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
notify pgrst, 'reload schema';
commit;

select column_name from information_schema.columns
where table_schema = 'public' and table_name = 'portfolio_photos'
  and column_name in ('location_status','location_latitude','location_longitude');
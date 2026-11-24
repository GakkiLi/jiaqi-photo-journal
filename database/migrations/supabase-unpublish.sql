-- Author: Jiaqi LI
-- Existing projects: run once in the Supabase SQL Editor as postgres.
-- No rows, files, RLS policies, or publishing flags are changed.
begin;
alter table public.portfolio_photos
  drop constraint if exists portfolio_bundled_images_are_public;
commit;

-- Expected: true. Existing administrator-only write policies remain in force.
select not exists (
  select 1 from pg_constraint
  where conrelid = 'public.portfolio_photos'::regclass
    and conname = 'portfolio_bundled_images_are_public'
) as bundled_unpublishing_enabled;

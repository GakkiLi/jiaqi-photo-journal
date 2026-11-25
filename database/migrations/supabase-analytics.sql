-- Author: Jiaqi LI
-- Run in this project's Supabase SQL Editor using its default postgres role.
-- Stores only anonymous hourly view counts (no IPs, cookies, or personal data).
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

create schema if not exists portfolio_analytics_private;
revoke all on schema portfolio_analytics_private from public, anon, authenticated;

create table if not exists portfolio_analytics_private.hourly_views (
  hour_bucket timestamptz primary key,
  views bigint not null default 0 check (views >= 0)
);
revoke all on all tables in schema portfolio_analytics_private from public, anon, authenticated;

create or replace function public.portfolio_record_page_view()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  bucket timestamptz := date_trunc('hour', now());
begin
  -- Do not count views from the signed-in administrator.
  if (select auth.uid()) = 'cf2eda19-9dac-4e1e-bd05-89e093147526'::uuid then
    return;
  end if;
  insert into portfolio_analytics_private.hourly_views (hour_bucket, views)
  values (bucket, 1)
  on conflict (hour_bucket)
  do update set views = portfolio_analytics_private.hourly_views.views + 1;
end;
$$;
revoke all on function public.portfolio_record_page_view() from public, anon, authenticated;
grant execute on function public.portfolio_record_page_view() to anon, authenticated;

create or replace function public.portfolio_get_page_views()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  now_bucket timestamptz := date_trunc('hour', now());
  result jsonb;
begin
  if (select auth.uid()) is distinct from 'cf2eda19-9dac-4e1e-bd05-89e093147526'::uuid then
    raise exception 'Administrator access required.';
  end if;
  select jsonb_build_object(
    'total', coalesce(sum(views), 0)::bigint,
    'last_30_days', coalesce(sum(views) filter (where hour_bucket >= now_bucket - interval '30 days'), 0)::bigint,
    'last_7_days', coalesce(sum(views) filter (where hour_bucket >= now_bucket - interval '7 days'), 0)::bigint,
    'last_24_hours', coalesce(sum(views) filter (where hour_bucket >= now_bucket - interval '23 hours'), 0)::bigint,
    'since', min(hour_bucket)
  )
  into result
  from portfolio_analytics_private.hourly_views;
  return result;
end;
$$;
revoke all on function public.portfolio_get_page_views() from public, anon, authenticated;
grant execute on function public.portfolio_get_page_views() to authenticated;

commit;

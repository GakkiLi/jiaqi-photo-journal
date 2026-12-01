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

create or replace function public.portfolio_get_page_view_series(
  p_granularity text default 'day',
  p_tz text default 'UTC'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  tz_name text := 'UTC';
  now_local timestamp;
  end_bucket timestamp;
  start_bucket timestamp;
  step_interval interval;
  earliest_local timestamp;
  points jsonb;
begin
  if (select auth.uid()) is distinct from 'cf2eda19-9dac-4e1e-bd05-89e093147526'::uuid then
    raise exception 'Administrator access required.';
  end if;

  if p_granularity not in ('hour', 'day', 'month', 'year') then
    raise exception 'Invalid granularity.';
  end if;

  if p_tz is not null and exists (select 1 from pg_catalog.pg_timezone_names where name = p_tz) then
    tz_name := p_tz;
  end if;

  now_local := now() at time zone tz_name;
  end_bucket := date_trunc(p_granularity, now_local);

  if p_granularity = 'hour' then
    start_bucket := end_bucket - interval '23 hours';
    step_interval := interval '1 hour';
  elsif p_granularity = 'day' then
    start_bucket := end_bucket - interval '29 days';
    step_interval := interval '1 day';
  elsif p_granularity = 'month' then
    start_bucket := end_bucket - interval '11 months';
    step_interval := interval '1 month';
  else
    select min(date_trunc('year', hour_bucket at time zone tz_name))
    into earliest_local
    from portfolio_analytics_private.hourly_views;
    start_bucket := least(
      end_bucket - interval '4 years',
      coalesce(earliest_local, end_bucket)
    );
    step_interval := interval '1 year';
  end if;

  with series as (
    select gs as local_bucket
    from pg_catalog.generate_series(start_bucket, end_bucket, step_interval) as gs
  ),
  agg as (
    select
      date_trunc(p_granularity, hour_bucket at time zone tz_name) as local_bucket,
      sum(views)::bigint as views
    from portfolio_analytics_private.hourly_views
    where hour_bucket >= (start_bucket at time zone tz_name)
    group by 1
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'bucket', (series.local_bucket at time zone tz_name),
        'views', coalesce(agg.views, 0)::bigint
      )
      order by series.local_bucket
    ),
    '[]'::jsonb
  )
  into points
  from series
  left join agg on agg.local_bucket = series.local_bucket;

  return jsonb_build_object(
    'granularity', p_granularity,
    'timezone', tz_name,
    'points', points
  );
end;
$$;
revoke all on function public.portfolio_get_page_view_series(text, text) from public, anon, authenticated;
grant execute on function public.portfolio_get_page_view_series(text, text) to authenticated;

commit;

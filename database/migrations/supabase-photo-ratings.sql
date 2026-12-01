-- Author: Jiaqi LI
-- Run in this project's Supabase SQL Editor using its default postgres role.
begin;

create schema if not exists portfolio_ratings_private;
revoke all on schema portfolio_ratings_private from public, anon, authenticated;

create table if not exists portfolio_ratings_private.votes (
  photo_id text not null references public.portfolio_photos(id) on delete cascade,
  voter_hash bytea not null,
  rating smallint not null check (rating between 1 and 5),
  updated_at timestamptz not null default now(),
  primary key (photo_id, voter_hash)
);

create table if not exists portfolio_ratings_private.settings (
  singleton boolean primary key default true check (singleton),
  rate_salt uuid not null default gen_random_uuid()
);
insert into portfolio_ratings_private.settings (singleton) values (true)
  on conflict (singleton) do nothing;

create table if not exists portfolio_ratings_private.rate_limits (
  fingerprint bytea not null,
  submitted_at timestamptz not null
);
create index if not exists portfolio_ratings_rate_limits_time
  on portfolio_ratings_private.rate_limits (submitted_at);
create index if not exists portfolio_ratings_rate_limits_source
  on portfolio_ratings_private.rate_limits (fingerprint, submitted_at);
revoke all on all tables in schema portfolio_ratings_private from public, anon, authenticated;

create or replace function public.portfolio_photo_rating(p_photo_id text, p_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  own_rating smallint;
  vote_count bigint;
  vote_average numeric;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid rating credential.';
  end if;
  if not exists (select 1 from public.portfolio_photos where id = p_photo_id and published) then
    raise exception 'Photograph is not available.';
  end if;
  select rating into own_rating from portfolio_ratings_private.votes
    where photo_id = p_photo_id and voter_hash = sha256(convert_to(p_token, 'UTF8'));
  if own_rating is null then
    return jsonb_build_object('rating', null, 'count', null, 'average', null);
  end if;
  select count(*), avg(rating) into vote_count, vote_average
    from portfolio_ratings_private.votes where photo_id = p_photo_id;
  return jsonb_build_object('rating', own_rating,
    'count', case when vote_count >= 5 then vote_count else null end,
    'average', case when vote_count >= 5 then round(vote_average, 1) else null end);
end;
$$;
revoke all on function public.portfolio_photo_rating(text,text) from public, anon, authenticated;
grant execute on function public.portfolio_photo_rating(text,text) to anon, authenticated;

create or replace function public.portfolio_submit_photo_rating(p_photo_id text, p_token text, p_rating integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  source_text text;
  source_ip inet;
  source_fingerprint bytea;
  submitted_time timestamptz;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' or p_rating is null or p_rating not between 1 and 5 then
    raise exception 'Invalid rating.';
  end if;
  if not exists (select 1 from public.portfolio_photos where id = p_photo_id and published) then
    raise exception 'Photograph is not available.';
  end if;
  source_text := nullif(btrim(split_part(
    coalesce(nullif(current_setting('request.headers', true), ''), '{}')::jsonb->>'x-forwarded-for',
    ',', 1)), '');
  if source_text is null then
    raise exception 'Rating submission is unavailable. Please try again later.';
  end if;
  begin
    source_ip := source_text::inet;
  exception when invalid_text_representation then
    raise exception 'Rating submission is unavailable. Please try again later.';
  end;
  select sha256(convert_to(host(source_ip) || ':' || settings.rate_salt::text, 'UTF8'))
    into source_fingerprint from portfolio_ratings_private.settings settings where settings.singleton;
  if source_fingerprint is null then
    raise exception 'Rating submission is unavailable. Please try again later.';
  end if;
  perform pg_advisory_xact_lock(hashtext('portfolio-photo-rating'), 1);
  submitted_time := clock_timestamp();
  delete from portfolio_ratings_private.rate_limits where submitted_at < submitted_time - interval '1 hour';
  if (select count(*) from portfolio_ratings_private.rate_limits
      where fingerprint = source_fingerprint and submitted_at >= submitted_time - interval '1 hour') >= 60 then
    raise exception 'Too many rating submissions. Please try again later.';
  end if;
  insert into portfolio_ratings_private.rate_limits values (source_fingerprint, submitted_time);
  insert into portfolio_ratings_private.votes (photo_id, voter_hash, rating, updated_at)
    values (p_photo_id, sha256(convert_to(p_token, 'UTF8')), p_rating, submitted_time)
    on conflict (photo_id, voter_hash) do update
      set rating = excluded.rating, updated_at = excluded.updated_at;
  return public.portfolio_photo_rating(p_photo_id, p_token);
end;
$$;
revoke all on function public.portfolio_submit_photo_rating(text,text,integer) from public, anon, authenticated;
grant execute on function public.portfolio_submit_photo_rating(text,text,integer) to anon, authenticated;

commit;

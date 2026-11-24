-- Author: Jiaqi LI
-- Run in this project's Supabase SQL Editor using its default postgres role.
-- Guestbook data and rate-limit records are separate from photographs and Storage.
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

create schema if not exists portfolio_guestbook_private;
revoke all on schema portfolio_guestbook_private from public, anon, authenticated;

create table if not exists portfolio_guestbook_private.settings (
  singleton boolean primary key default true check (singleton),
  rate_salt uuid not null default gen_random_uuid(),
  revision bigint not null default 0
);
insert into portfolio_guestbook_private.settings (singleton) values (true)
  on conflict (singleton) do nothing;

create table if not exists portfolio_guestbook_private.rate_limits (
  fingerprint bytea not null,
  submitted_at timestamptz not null
);
create index if not exists portfolio_guestbook_rate_limits_time
  on portfolio_guestbook_private.rate_limits (submitted_at);
create index if not exists portfolio_guestbook_rate_limits_source
  on portfolio_guestbook_private.rate_limits (fingerprint, submitted_at);
revoke all on all tables in schema portfolio_guestbook_private from public, anon, authenticated;

create table if not exists public.portfolio_guestbook (
  id uuid primary key default gen_random_uuid(),
  display_name text not null,
  message text not null,
  created_at timestamptz not null default now(),
  published boolean not null default false,
  approved_at timestamptz,
  constraint portfolio_guestbook_name_length check (char_length(display_name) between 1 and 40),
  constraint portfolio_guestbook_message_length check (char_length(message) between 1 and 500),
  constraint portfolio_guestbook_approval check (
    (published and approved_at is not null) or (not published and approved_at is null)
  )
);
create index if not exists portfolio_guestbook_display_order
  on public.portfolio_guestbook (published, created_at desc, id desc);
create index if not exists portfolio_guestbook_export_order
  on public.portfolio_guestbook (created_at desc, id desc);

alter table public.portfolio_guestbook enable row level security;
revoke all on public.portfolio_guestbook from public, anon, authenticated;
grant select on public.portfolio_guestbook to anon, authenticated;

drop policy if exists portfolio_guestbook_public_read on public.portfolio_guestbook;
create policy portfolio_guestbook_public_read on public.portfolio_guestbook
  for select to anon, authenticated using (published);
drop policy if exists portfolio_guestbook_admin_read on public.portfolio_guestbook;
create policy portfolio_guestbook_admin_read on public.portfolio_guestbook
  for select to authenticated
  using ((select auth.uid()) = 'cf2eda19-9dac-4e1e-bd05-89e093147526'::uuid);

create or replace function portfolio_guestbook_private.validate_entry(p_name text, p_message text)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if p_name is null or char_length(p_name) not between 1 and 40
    or p_name ~ '[[:cntrl:]]'
    or regexp_replace(p_name, '[[:space:]]', '', 'g') = '' then
    raise exception 'Name must contain 1 to 40 characters and no control characters.';
  end if;
  if p_message is null or char_length(p_message) not between 1 and 500
    or regexp_replace(p_message, '[[:space:]]', '', 'g') = ''
    or regexp_replace(p_message, E'[\\t\\r\\n]', '', 'g') ~ '[[:cntrl:]]' then
    raise exception 'Message must contain 1 to 500 characters.';
  end if;
end;
$$;
revoke all on function portfolio_guestbook_private.validate_entry(text,text) from public, anon, authenticated;

create or replace function portfolio_guestbook_private.bump_revision()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update portfolio_guestbook_private.settings set revision = revision + 1 where singleton;
  return null;
end;
$$;
revoke all on function portfolio_guestbook_private.bump_revision() from public, anon, authenticated;
drop trigger if exists portfolio_guestbook_revision on public.portfolio_guestbook;
create trigger portfolio_guestbook_revision
  after insert or update or delete on public.portfolio_guestbook
  for each statement execute function portfolio_guestbook_private.bump_revision();

create or replace function public.portfolio_guestbook_page(
  p_published boolean default true,
  p_before_created_at timestamptz default null,
  p_before_id uuid default null,
  p_limit integer default 11
)
returns table (id uuid, display_name text, message text, created_at timestamptz,
  published boolean, approved_at timestamptz)
language plpgsql
stable
security invoker
set search_path = ''
as $$
begin
  if p_limit is null or p_limit < 1 or p_limit > 101
    or (p_before_created_at is null) <> (p_before_id is null) then
    raise exception 'Invalid guestbook page.';
  end if;
  return query
    select entry.id, entry.display_name, entry.message, entry.created_at, entry.published, entry.approved_at
    from public.portfolio_guestbook entry
    where (p_published is null or entry.published = p_published)
      and (p_before_created_at is null or
        (entry.created_at, entry.id) < (p_before_created_at, p_before_id))
    order by entry.created_at desc, entry.id desc
    limit p_limit;
end;
$$;
revoke all on function public.portfolio_guestbook_page(boolean,timestamptz,uuid,integer) from public, anon, authenticated;
grant execute on function public.portfolio_guestbook_page(boolean,timestamptz,uuid,integer) to anon, authenticated;

create or replace function public.portfolio_submit_guestbook(p_name text, p_message text)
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
  normalized_name text := btrim(p_name);
  normalized_message text := btrim(p_message);
begin
  perform portfolio_guestbook_private.validate_entry(normalized_name, normalized_message);
  source_text := nullif(btrim(split_part(
    coalesce(nullif(current_setting('request.headers', true), ''), '{}')::jsonb->>'x-forwarded-for',
    ',', 1)), '');
  if source_text is null then
    raise exception 'Guestbook submission is unavailable. Please try again later.';
  end if;
  begin
    source_ip := source_text::inet;
  exception when invalid_text_representation then
    raise exception 'Guestbook submission is unavailable. Please try again later.';
  end;
  select sha256(convert_to(host(source_ip) || ':' || settings.rate_salt::text, 'UTF8'))
    into source_fingerprint from portfolio_guestbook_private.settings settings where settings.singleton;
  if source_fingerprint is null then
    raise exception 'Guestbook submission is unavailable. Please try again later.';
  end if;

  perform pg_advisory_xact_lock(hashtext('portfolio-guestbook-submission'), 1);
  submitted_time := clock_timestamp();
  delete from portfolio_guestbook_private.rate_limits
    where submitted_at <= submitted_time - interval '10 minutes';
  if (select count(*) from portfolio_guestbook_private.rate_limits
      where fingerprint = source_fingerprint) >= 3 then
    raise exception 'Too many guestbook submissions. Please try again in 10 minutes.';
  end if;
  if (select count(*) from public.portfolio_guestbook where not published) >= 500 then
    raise exception 'The guestbook review queue is full. Please try again later.';
  end if;
  insert into portfolio_guestbook_private.rate_limits (fingerprint, submitted_at)
    values (source_fingerprint, submitted_time);
  insert into public.portfolio_guestbook (display_name, message, created_at)
    values (normalized_name, normalized_message, submitted_time);
  return jsonb_build_object('status', 'pending');
end;
$$;
revoke all on function public.portfolio_submit_guestbook(text,text) from public, anon, authenticated;
grant execute on function public.portfolio_submit_guestbook(text,text) to anon, authenticated;

create or replace function public.portfolio_moderate_guestbook(p_id uuid, p_action text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is distinct from 'cf2eda19-9dac-4e1e-bd05-89e093147526'::uuid then
    raise exception 'Administrator sign in is required.';
  end if;
  if p_action = 'approve' then
    update public.portfolio_guestbook set published = true, approved_at = clock_timestamp()
      where id = p_id and not published;
  elsif p_action = 'delete' then
    delete from public.portfolio_guestbook where id = p_id;
  else
    raise exception 'Invalid guestbook action.';
  end if;
  if not found then
    raise exception 'The guestbook message has changed or no longer exists. Refresh the list.';
  end if;
  return jsonb_build_object('action', p_action);
end;
$$;
revoke all on function public.portfolio_moderate_guestbook(uuid,text) from public, anon, authenticated;
grant execute on function public.portfolio_moderate_guestbook(uuid,text) to authenticated;

create or replace function public.portfolio_guestbook_revision()
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  current_revision text;
begin
  if auth.uid() is distinct from 'cf2eda19-9dac-4e1e-bd05-89e093147526'::uuid then
    raise exception 'Administrator sign in is required.';
  end if;
  select revision::text into current_revision
    from portfolio_guestbook_private.settings where singleton;
  if current_revision is null then
    raise exception 'Guestbook backup is unavailable.';
  end if;
  return current_revision;
end;
$$;
revoke all on function public.portfolio_guestbook_revision() from public, anon, authenticated;
grant execute on function public.portfolio_guestbook_revision() to authenticated;

create or replace function public.portfolio_restore_guestbook(p_entries jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  entry jsonb;
  entry_id uuid;
  entry_time timestamptz;
  inserted integer := 0;
  row_count integer;
begin
  if auth.uid() is distinct from 'cf2eda19-9dac-4e1e-bd05-89e093147526'::uuid then
    raise exception 'Administrator sign in is required.';
  end if;
  if p_entries is null or jsonb_typeof(p_entries) <> 'array' or jsonb_array_length(p_entries) > 200 then
    raise exception 'Invalid guestbook restore batch.';
  end if;
  perform pg_advisory_xact_lock(hashtext('portfolio-guestbook-submission'), 1);
  for entry in select value from jsonb_array_elements(p_entries) loop
    if jsonb_typeof(entry) <> 'object' or jsonb_typeof(entry->'id') is distinct from 'string'
      or jsonb_typeof(entry->'created_at') is distinct from 'string'
      or jsonb_typeof(entry->'display_name') is distinct from 'string'
      or jsonb_typeof(entry->'message') is distinct from 'string' then
      raise exception 'Invalid guestbook backup entry.';
    end if;
    perform portfolio_guestbook_private.validate_entry(entry->>'display_name', entry->>'message');
    begin
      entry_id := (entry->>'id')::uuid;
      entry_time := (entry->>'created_at')::timestamptz;
    exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow then
      raise exception 'Invalid guestbook backup identifier or date.';
    end;
    if entry_id is null or entry_time is null or not isfinite(entry_time) then
      raise exception 'Invalid guestbook backup identifier or date.';
    end if;
    insert into public.portfolio_guestbook (id, display_name, message, created_at)
      values (entry_id, entry->>'display_name', entry->>'message', entry_time)
      on conflict (id) do nothing;
    get diagnostics row_count = row_count;
    inserted := inserted + row_count;
  end loop;
  return jsonb_build_object('restored', inserted, 'skipped', jsonb_array_length(p_entries) - inserted);
end;
$$;
revoke all on function public.portfolio_restore_guestbook(jsonb) from public, anon, authenticated;
grant execute on function public.portfolio_restore_guestbook(jsonb) to authenticated;

notify pgrst, 'reload schema';
commit;

select c.relrowsecurity as guestbook_rls_enabled,
  exists(select 1 from portfolio_guestbook_private.settings where singleton) as guestbook_settings_exist
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname = 'portfolio_guestbook';

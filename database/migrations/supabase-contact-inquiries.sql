-- Author: Jiaqi LI
-- Run in this project's Supabase SQL Editor using its default postgres role.
-- Private contact inquiries and rate-limit records are separate from photographs, Storage, and public guestbook entries.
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

create schema if not exists portfolio_contact_private;
revoke all on schema portfolio_contact_private from public, anon, authenticated;

create table if not exists portfolio_contact_private.settings (
  singleton boolean primary key default true check (singleton),
  rate_salt uuid not null default gen_random_uuid()
);
insert into portfolio_contact_private.settings (singleton) values (true)
  on conflict (singleton) do nothing;

create table if not exists portfolio_contact_private.rate_limits (
  fingerprint bytea not null,
  submitted_at timestamptz not null
);
create index if not exists portfolio_contact_rate_limits_time
  on portfolio_contact_private.rate_limits (submitted_at);
create index if not exists portfolio_contact_rate_limits_source
  on portfolio_contact_private.rate_limits (fingerprint, submitted_at);
revoke all on all tables in schema portfolio_contact_private from public, anon, authenticated;

create table if not exists public.portfolio_contact_inquiries (
  id uuid primary key default gen_random_uuid(),
  sender_name text not null,
  sender_email text not null,
  subject text not null default '',
  message text not null,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  constraint portfolio_contact_name_length check (char_length(sender_name) between 1 and 60),
  constraint portfolio_contact_email_length check (char_length(sender_email) between 5 and 120),
  constraint portfolio_contact_subject_length check (char_length(subject) <= 100),
  constraint portfolio_contact_message_length check (char_length(message) between 1 and 1500)
);
create index if not exists portfolio_contact_inquiries_order
  on public.portfolio_contact_inquiries (created_at desc, id desc);
create index if not exists portfolio_contact_inquiries_unread
  on public.portfolio_contact_inquiries (read_at, created_at desc, id desc);

alter table public.portfolio_contact_inquiries enable row level security;
revoke all on public.portfolio_contact_inquiries from public, anon, authenticated;
grant select on public.portfolio_contact_inquiries to authenticated;

drop policy if exists portfolio_contact_admin_read on public.portfolio_contact_inquiries;
create policy portfolio_contact_admin_read on public.portfolio_contact_inquiries
  for select to authenticated
  using ((select auth.uid()) = 'cf2eda19-9dac-4e1e-bd05-89e093147526'::uuid);

create or replace function portfolio_contact_private.validate_inquiry(
  p_name text,
  p_email text,
  p_subject text,
  p_message text
)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if p_name is null or char_length(p_name) not between 1 and 60
    or p_name ~ '[[:cntrl:]]'
    or regexp_replace(p_name, '[[:space:]]', '', 'g') = '' then
    raise exception 'Name must contain 1 to 60 characters and no control characters.';
  end if;
  if p_email is null or char_length(p_email) not between 5 and 120
    or p_email ~ '[[:cntrl:]]'
    or p_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'Please enter a valid email address.';
  end if;
  if p_subject is null or char_length(p_subject) > 100 or p_subject ~ '[[:cntrl:]]' then
    raise exception 'Subject must be 100 characters or fewer.';
  end if;
  if p_message is null or char_length(p_message) not between 1 and 1500
    or regexp_replace(p_message, '[[:space:]]', '', 'g') = ''
    or regexp_replace(p_message, E'[\\t\\r\\n]', '', 'g') ~ '[[:cntrl:]]' then
    raise exception 'Message must contain 1 to 1500 characters.';
  end if;
end;
$$;
revoke all on function portfolio_contact_private.validate_inquiry(text,text,text,text) from public, anon, authenticated;

create or replace function public.portfolio_submit_contact_inquiry(
  p_name text,
  p_email text,
  p_subject text default '',
  p_message text default ''
)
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
  normalized_name text := btrim(coalesce(p_name, ''));
  normalized_email text := lower(btrim(coalesce(p_email, '')));
  normalized_subject text := btrim(coalesce(p_subject, ''));
  normalized_message text := btrim(coalesce(p_message, ''));
begin
  perform portfolio_contact_private.validate_inquiry(
    normalized_name, normalized_email, normalized_subject, normalized_message
  );
  source_text := nullif(btrim(split_part(
    coalesce(nullif(current_setting('request.headers', true), ''), '{}')::jsonb->>'x-forwarded-for',
    ',', 1)), '');
  if source_text is null then
    raise exception 'Contact form is temporarily unavailable. Please try again later.';
  end if;
  begin
    source_ip := source_text::inet;
  exception when invalid_text_representation then
    raise exception 'Contact form is temporarily unavailable. Please try again later.';
  end;
  select sha256(convert_to(host(source_ip) || ':' || settings.rate_salt::text, 'UTF8'))
    into source_fingerprint from portfolio_contact_private.settings settings where settings.singleton;
  if source_fingerprint is null then
    raise exception 'Contact form is temporarily unavailable. Please try again later.';
  end if;

  perform pg_advisory_xact_lock(hashtext('portfolio-contact-submission'), 1);
  submitted_time := clock_timestamp();
  delete from portfolio_contact_private.rate_limits
    where submitted_at <= submitted_time - interval '10 minutes';
  if (select count(*) from portfolio_contact_private.rate_limits
      where fingerprint = source_fingerprint) >= 3 then
    raise exception 'Too many messages sent. Please try again in 10 minutes.';
  end if;
  if (select count(*) from public.portfolio_contact_inquiries where read_at is null) >= 500 then
    raise exception 'Inbox is temporarily full. Please try again later.';
  end if;
  insert into portfolio_contact_private.rate_limits (fingerprint, submitted_at)
    values (source_fingerprint, submitted_time);
  insert into public.portfolio_contact_inquiries (sender_name, sender_email, subject, message, created_at)
    values (normalized_name, normalized_email, normalized_subject, normalized_message, submitted_time);
  return jsonb_build_object('status', 'received');
end;
$$;
revoke all on function public.portfolio_submit_contact_inquiry(text,text,text,text) from public, anon, authenticated;
grant execute on function public.portfolio_submit_contact_inquiry(text,text,text,text) to anon, authenticated;

create or replace function public.portfolio_contact_inquiries_page(
  p_unread_only boolean default null,
  p_before_created_at timestamptz default null,
  p_before_id uuid default null,
  p_limit integer default 11
)
returns table (
  id uuid,
  sender_name text,
  sender_email text,
  subject text,
  message text,
  created_at timestamptz,
  read_at timestamptz
)
language plpgsql
stable
security invoker
set search_path = ''
as $$
begin
  if auth.uid() is distinct from 'cf2eda19-9dac-4e1e-bd05-89e093147526'::uuid then
    raise exception 'Administrator sign in is required.';
  end if;
  if p_limit is null or p_limit < 1 or p_limit > 101
    or (p_before_created_at is null) <> (p_before_id is null) then
    raise exception 'Invalid contact inquiry page.';
  end if;
  return query
    select entry.id, entry.sender_name, entry.sender_email, entry.subject,
      entry.message, entry.created_at, entry.read_at
    from public.portfolio_contact_inquiries entry
    where (p_unread_only is null
        or (p_unread_only and entry.read_at is null)
        or (not p_unread_only and entry.read_at is not null))
      and (p_before_created_at is null or
        (entry.created_at, entry.id) < (p_before_created_at, p_before_id))
    order by entry.created_at desc, entry.id desc
    limit p_limit;
end;
$$;
revoke all on function public.portfolio_contact_inquiries_page(boolean,timestamptz,uuid,integer) from public, anon, authenticated;
grant execute on function public.portfolio_contact_inquiries_page(boolean,timestamptz,uuid,integer) to authenticated;

create or replace function public.portfolio_manage_contact_inquiry(p_id uuid, p_action text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is distinct from 'cf2eda19-9dac-4e1e-bd05-89e093147526'::uuid then
    raise exception 'Administrator sign in is required.';
  end if;
  if p_action = 'mark-read' then
    update public.portfolio_contact_inquiries set read_at = coalesce(read_at, clock_timestamp())
      where id = p_id;
  elsif p_action = 'mark-unread' then
    update public.portfolio_contact_inquiries set read_at = null
      where id = p_id;
  elsif p_action = 'delete' then
    delete from public.portfolio_contact_inquiries where id = p_id;
  else
    raise exception 'Invalid contact inquiry action.';
  end if;
  if not found then
    raise exception 'The inquiry has changed or no longer exists. Refresh the list.';
  end if;
  return jsonb_build_object('action', p_action);
end;
$$;
revoke all on function public.portfolio_manage_contact_inquiry(uuid,text) from public, anon, authenticated;
grant execute on function public.portfolio_manage_contact_inquiry(uuid,text) to authenticated;

commit;

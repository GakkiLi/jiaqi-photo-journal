-- Author: Jiaqi LI
begin;

do $$
begin
  if (select count(*) from information_schema.columns
      where table_schema = 'public' and table_name = 'portfolio_photos'
        and column_name in ('location_status','location_latitude','location_longitude',
          'edit_version','edited_storage_path','edit_adjustments')) <> 6
    or to_regprocedure('public.portfolio_order_photos(text,text,integer,jsonb,integer)') is null
    or not exists (
      select 1 from pg_trigger t
      join pg_class c on c.oid = t.tgrelid
      join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relname = 'portfolio_photos'
        and t.tgname = 'portfolio_edit_version' and not t.tgisinternal and t.tgenabled in ('O','A')
    ) then
    raise exception 'Run the location, ordering, edit-conflicts, and image-editing migrations first.';
  end if;
end;
$$;

alter table public.portfolio_photos
  add column if not exists location_country_code text;

alter table public.portfolio_photos
  drop constraint if exists portfolio_location_country_code;
alter table public.portfolio_photos
  add constraint portfolio_location_country_code check (
    location_country_code is null or (
      char_length(btrim(location)) > 0 and location_country_code = any (string_to_array(
        'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW', ' '
      ))
    )
  );

create or replace function public.portfolio_increment_country_edit_version()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.location_country_code is distinct from old.location_country_code
    and new.edit_version = old.edit_version then
    new.edit_version := old.edit_version + 1;
  end if;
  return new;
end;
$$;

revoke all on function public.portfolio_increment_country_edit_version() from public, anon, authenticated;
-- PostgreSQL runs same-kind triggers by name, after portfolio_edit_version.
drop trigger if exists portfolio_edit_version_country on public.portfolio_photos;
create trigger portfolio_edit_version_country before update on public.portfolio_photos
  for each row execute function public.portfolio_increment_country_edit_version();

create or replace function public.portfolio_order_photos(
  p_action text,
  p_photo_id text default null,
  p_order integer default null,
  p_photo jsonb default null,
  p_expected_order integer default null
)
returns jsonb
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  ordered_ids text[];
  current_order integer;
  current_version integer;
  current_position integer;
  target_position integer;
  swapped_id text;
  imported_id text;
  item jsonb;
begin
  if auth.uid() is distinct from 'cf2eda19-9dac-4e1e-bd05-89e093147526'::uuid then
    raise exception 'Administrator sign in is required.';
  end if;
  if p_action = 'check' then
    return jsonb_build_object('version', 2, 'country_codes', 1);
  end if;
  if p_action not in ('append','save','up','down','normalize','import') or p_action is null then
    raise exception 'Unknown ordering action.';
  end if;

  perform pg_advisory_xact_lock(hashtext('public.portfolio_photos.sort_order'));
  select coalesce(array_agg(id order by sort_order, id), '{}'::text[])
    into ordered_ids from public.portfolio_photos;

  if p_action in ('save','up','down') then
    select sort_order, edit_version into current_order, current_version
      from public.portfolio_photos where id = p_photo_id for update;
    if not found then raise exception 'Photograph no longer exists. Refresh the list.'; end if;
    current_position := array_position(ordered_ids, p_photo_id);
  end if;

  if p_action = 'append' then
    insert into public.portfolio_photos (
      id, title, category, storage_path, published, sort_order,
      location, location_status, location_latitude, location_longitude, location_country_code
    ) values (
      p_photo_id, p_photo->>'title', p_photo->>'category', p_photo->>'storage_path', false, 0,
      coalesce(p_photo->>'location', ''), coalesce(p_photo->>'location_status', 'pending'),
      (p_photo->>'location_latitude')::double precision,
      (p_photo->>'location_longitude')::double precision,
      nullif(upper(btrim(p_photo->>'location_country_code')), '')
    );
    ordered_ids := array_append(ordered_ids, p_photo_id);
  elsif p_action = 'import' then
    for item in select value from jsonb_array_elements(p_photo->'photos') loop
      insert into public.portfolio_photos (
        id, title, category, tags, location, taken_on, bundled_filename, published, sort_order
      ) values (
        item->>'id', item->>'title', item->>'category',
        array(select jsonb_array_elements_text(item->'tags')),
        coalesce(item->>'location', ''), (item->>'taken_on')::date,
        item->>'bundled_filename', true, 0
      ) on conflict (id) do nothing returning id into imported_id;
      if imported_id is not null then ordered_ids := array_append(ordered_ids, imported_id); end if;
    end loop;
  elsif p_action = 'save' then
    if (p_photo->>'expected_edit_version') is null then
      raise exception 'Reload the website before saving. This editor is out of date.';
    end if;
    if (p_photo->>'expected_edit_version')::integer <> current_version then
      raise exception 'This photograph changed in another session. Refresh the list before saving.';
    end if;
    if p_expected_order is null or p_expected_order <> current_order then
      raise exception 'The order changed in another session. Refresh the list before saving.';
    end if;
    if p_order is null then raise exception 'Enter a display order.'; end if;
    if p_order <> current_order then
      select (count(*) + 1)::integer into target_position
      from public.portfolio_photos where id <> p_photo_id and sort_order < p_order;
      ordered_ids := array_remove(ordered_ids, p_photo_id);
      ordered_ids := coalesce(ordered_ids[1:target_position-1], '{}'::text[])
        || array[p_photo_id]
        || coalesce(ordered_ids[target_position:cardinality(ordered_ids)], '{}'::text[]);
    end if;
    update public.portfolio_photos set
      title = p_photo->>'title', category = p_photo->>'category',
      tags = array(select jsonb_array_elements_text(p_photo->'tags')),
      location = coalesce(p_photo->>'location', ''),
      location_status = p_photo->>'location_status',
      location_latitude = (p_photo->>'location_latitude')::double precision,
      location_longitude = (p_photo->>'location_longitude')::double precision,
      location_country_code = case
        when p_photo ? 'location_country_code' then nullif(upper(btrim(p_photo->>'location_country_code')), '')
        when row(location, location_status, location_latitude, location_longitude)
          is not distinct from row(coalesce(p_photo->>'location', ''), p_photo->>'location_status',
            (p_photo->>'location_latitude')::double precision, (p_photo->>'location_longitude')::double precision)
          then location_country_code
        else null
      end,
      taken_on = (p_photo->>'taken_on')::date,
      published = (p_photo->>'published')::boolean
    where id = p_photo_id;
  elsif p_action in ('up','down') then
    target_position := current_position + case when p_action = 'up' then -1 else 1 end;
    if target_position between 1 and cardinality(ordered_ids) then
      swapped_id := ordered_ids[target_position];
      ordered_ids[target_position] := p_photo_id;
      ordered_ids[current_position] := swapped_id;
    end if;
  end if;

  update public.portfolio_photos photo
  set sort_order = (ranked.position * 10)::integer
  from unnest(ordered_ids) with ordinality as ranked(id, position)
  where photo.id = ranked.id and photo.sort_order is distinct from (ranked.position * 10)::integer;

  return jsonb_build_object('id', p_photo_id, 'count', cardinality(ordered_ids));
end;
$$;

revoke all on function public.portfolio_order_photos(text,text,integer,jsonb,integer) from public, anon;
grant execute on function public.portfolio_order_photos(text,text,integer,jsonb,integer) to authenticated;

notify pgrst, 'reload schema';
commit;

select column_name from information_schema.columns
where table_schema = 'public' and table_name = 'portfolio_photos'
  and column_name = 'location_country_code';

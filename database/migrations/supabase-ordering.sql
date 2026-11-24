-- Author: Jiaqi LI
begin;

lock table public.portfolio_photos in share row exclusive mode;

with ranked as (
  select id, (row_number() over (order by sort_order, id) * 10)::integer as new_order
  from public.portfolio_photos
)
update public.portfolio_photos photo
set sort_order = ranked.new_order
from ranked where photo.id = ranked.id;

alter table public.portfolio_photos
  drop constraint if exists portfolio_photo_order_unique;
alter table public.portfolio_photos
  add constraint portfolio_photo_order_unique unique (sort_order) deferrable initially deferred;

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
    return jsonb_build_object('version', 1);
  end if;
  if p_action not in ('append','save','up','down','normalize','import') or p_action is null then
    raise exception 'Unknown ordering action.';
  end if;

  perform pg_advisory_xact_lock(hashtext('public.portfolio_photos.sort_order'));
  select coalesce(array_agg(id order by sort_order, id), '{}'::text[])
    into ordered_ids from public.portfolio_photos;

  if p_action in ('save','up','down') then
    select sort_order into current_order from public.portfolio_photos where id = p_photo_id;
    if not found then raise exception 'Photograph no longer exists. Refresh the list.'; end if;
    current_position := array_position(ordered_ids, p_photo_id);
  end if;

  if p_action = 'append' then
    insert into public.portfolio_photos (
      id, title, category, storage_path, published, sort_order,
      location, location_status, location_latitude, location_longitude
    ) values (
      p_photo_id, p_photo->>'title', p_photo->>'category', p_photo->>'storage_path', false, 0,
      coalesce(p_photo->>'location', ''), coalesce(p_photo->>'location_status', 'pending'),
      (p_photo->>'location_latitude')::double precision,
      (p_photo->>'location_longitude')::double precision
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

select count(*) as total_photos, count(distinct sort_order) as unique_orders
from public.portfolio_photos;
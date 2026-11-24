-- Author: Jiaqi LI
begin;

do $$
begin
  if (select count(*) from information_schema.columns
      where table_schema='public' and table_name='portfolio_photos'
        and column_name in ('edit_version','image_variants','edited_storage_path',
          'edited_image_variants','edit_adjustments','location_country_code')) <> 6
    or to_regprocedure('public.portfolio_order_photos(text,text,integer,jsonb,integer)') is null
    or not exists (select 1 from pg_constraint where conrelid='public.portfolio_photos'::regclass
      and conname='portfolio_photo_order_unique' and condeferrable and condeferred)
    or not exists (select 1 from pg_trigger where tgrelid='public.portfolio_photos'::regclass
      and tgname='portfolio_edit_version_country' and not tgisinternal and tgenabled in ('O','A')) then
    raise exception 'Run the ordering, edit-conflicts, image-editing, and country migrations first.';
  end if;
end;
$$;

create or replace function public.portfolio_restore_backup(
  p_expected jsonb default null,
  p_photos jsonb default null
)
returns jsonb
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  current_photo public.portfolio_photos%rowtype;
  saved_photo public.portfolio_photos%rowtype;
  expected jsonb;
  item jsonb;
  ordered_ids text[] := '{}'::text[];
  existing_count integer := 0;
  expected_count integer;
  restored_count integer := 0;
  object_name text;
begin
  if auth.uid() is distinct from 'cf2eda19-9dac-4e1e-bd05-89e093147526'::uuid then
    raise exception 'Administrator sign in is required.';
  end if;
  if p_expected is null and p_photos is null then
    return jsonb_build_object('version', 1);
  end if;
  if jsonb_typeof(p_expected) is distinct from 'array'
    or jsonb_typeof(p_photos) is distinct from 'array' then
    raise exception 'Invalid restore request.';
  end if;
  expected_count := jsonb_array_length(p_expected);
  if exists (
    select 1 from jsonb_array_elements(p_expected) entry
    group by entry->>'id' having entry->>'id' is null or count(*) > 1
  ) or exists (
    select 1 from jsonb_array_elements(p_photos) entry
    group by entry->>'id' having entry->>'id' is null or count(*) > 1
  ) then
    raise exception 'Duplicate or missing photograph ID.';
  end if;

  perform pg_advisory_xact_lock(hashtext('public.portfolio_photos.sort_order'));
  for current_photo in select * from public.portfolio_photos order by id for update loop
    existing_count := existing_count + 1;
    select value into expected from jsonb_array_elements(p_expected)
      where value->>'id' = current_photo.id;
    if expected is null or
      jsonb_typeof(expected->'edit_version') is distinct from 'number' or
      jsonb_typeof(expected->'sort_order') is distinct from 'number' or
      jsonb_typeof(expected->'published') is distinct from 'boolean' or
      current_photo.edit_version is distinct from (expected->>'edit_version')::integer or
      current_photo.sort_order is distinct from (expected->>'sort_order')::integer or
      current_photo.published is distinct from (expected->>'published')::boolean or
      current_photo.storage_path is distinct from expected->>'storage_path' or
      current_photo.edited_storage_path is distinct from expected->>'edited_storage_path' or
      current_photo.image_variants is distinct from (expected->>'image_variants')::boolean or
      current_photo.edited_image_variants is distinct from (expected->>'edited_image_variants')::boolean then
      raise exception 'Photographs changed after the restore preview. Preview again.';
    end if;
  end loop;
  if existing_count <> expected_count then
    raise exception 'Photographs changed after the restore preview. Preview again.';
  end if;

  for item in select value from jsonb_array_elements(p_photos) loop
    saved_photo := jsonb_populate_record(null::public.portfolio_photos, item);
    if saved_photo.id is null or saved_photo.sort_order is null
      or saved_photo.image_variants is null or saved_photo.edited_image_variants is null then
      raise exception 'Invalid photograph in backup.';
    end if;
    for object_name in
      select name from unnest(array[
        saved_photo.storage_path,
        case when saved_photo.image_variants then regexp_replace(saved_photo.storage_path, '\.jpg$', '-thumb.jpg') end,
        case when saved_photo.image_variants then regexp_replace(saved_photo.storage_path, '\.jpg$', '-display.jpg') end,
        saved_photo.edited_storage_path,
        case when saved_photo.edited_image_variants then regexp_replace(saved_photo.edited_storage_path, '\.jpg$', '-thumb.jpg') end,
        case when saved_photo.edited_image_variants then regexp_replace(saved_photo.edited_storage_path, '\.jpg$', '-display.jpg') end
      ]) as objects(name) where name is not null
    loop
      if not exists (select 1 from storage.objects where bucket_id='portfolio-images' and name=object_name) then
        raise exception 'A required image is missing from Storage: %', object_name;
      end if;
    end loop;

    select * into current_photo from public.portfolio_photos where id=saved_photo.id;
    if found then
      update public.portfolio_photos set
        title=saved_photo.title, category=saved_photo.category, tags=saved_photo.tags,
        location=saved_photo.location, location_status=saved_photo.location_status,
        location_latitude=saved_photo.location_latitude, location_longitude=saved_photo.location_longitude,
        location_country_code=saved_photo.location_country_code, taken_on=saved_photo.taken_on,
        bundled_filename=saved_photo.bundled_filename, storage_path=saved_photo.storage_path,
        image_variants=saved_photo.image_variants, edited_storage_path=saved_photo.edited_storage_path,
        edited_image_variants=saved_photo.edited_image_variants, edit_adjustments=saved_photo.edit_adjustments,
        created_at=saved_photo.created_at
      where id=saved_photo.id;
    else
      insert into public.portfolio_photos (
        id,title,category,tags,location,location_status,location_latitude,location_longitude,
        location_country_code,taken_on,bundled_filename,storage_path,image_variants,
        edited_storage_path,edited_image_variants,edit_adjustments,published,sort_order,created_at
      ) values (
        saved_photo.id,saved_photo.title,saved_photo.category,saved_photo.tags,saved_photo.location,
        saved_photo.location_status,saved_photo.location_latitude,saved_photo.location_longitude,
        saved_photo.location_country_code,saved_photo.taken_on,saved_photo.bundled_filename,
        saved_photo.storage_path,saved_photo.image_variants,saved_photo.edited_storage_path,
        saved_photo.edited_image_variants,saved_photo.edit_adjustments,false,0,saved_photo.created_at
      );
    end if;
    restored_count := restored_count + 1;
  end loop;

  select coalesce(array_agg(value->>'id' order by (value->>'sort_order')::integer, value->>'id'), '{}'::text[])
    into ordered_ids from jsonb_array_elements(p_photos);
  select ordered_ids || coalesce(array_agg(id order by sort_order,id), '{}'::text[])
    into ordered_ids from public.portfolio_photos where not (id = any(ordered_ids));
  update public.portfolio_photos photo
    set sort_order=(ranked.position * 10)::integer
    from unnest(ordered_ids) with ordinality as ranked(id,position)
    where photo.id=ranked.id and photo.sort_order is distinct from (ranked.position * 10)::integer;

  return jsonb_build_object('version',1,'restored',restored_count);
end;
$$;

revoke all on function public.portfolio_restore_backup(jsonb,jsonb) from public, anon;
grant execute on function public.portfolio_restore_backup(jsonb,jsonb) to authenticated;
notify pgrst, 'reload schema';
commit;

select to_regprocedure('public.portfolio_restore_backup(jsonb,jsonb)') is not null as backup_restore_enabled;

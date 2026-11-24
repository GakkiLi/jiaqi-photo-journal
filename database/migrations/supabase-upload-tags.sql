-- Author: Jiaqi LI
begin;

create or replace function public.portfolio_append_photo_with_tags(
  p_photo_id text default null,
  p_photo jsonb default null
)
returns jsonb
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  result jsonb;
begin
  if auth.uid() is distinct from 'cf2eda19-9dac-4e1e-bd05-89e093147526'::uuid then
    raise exception 'Administrator sign in is required.';
  end if;
  if p_photo_id is null and p_photo is null then
    return jsonb_build_object('version', 1);
  end if;
  if p_photo_id is null or jsonb_typeof(p_photo->'tags') is distinct from 'array'
    or exists (select 1 from jsonb_array_elements(p_photo->'tags') item where jsonb_typeof(item) <> 'string') then
    raise exception 'Invalid photograph tags.';
  end if;
  result := public.portfolio_order_photos('append', p_photo_id, null, p_photo, null);
  update public.portfolio_photos
    set tags = array(select jsonb_array_elements_text(p_photo->'tags'))
    where id = p_photo_id;
  return result;
end;
$$;

revoke all on function public.portfolio_append_photo_with_tags(text,jsonb) from public, anon;
grant execute on function public.portfolio_append_photo_with_tags(text,jsonb) to authenticated;
notify pgrst, 'reload schema';
commit;

select to_regprocedure('public.portfolio_append_photo_with_tags(text,jsonb)') is not null as upload_tags_enabled;
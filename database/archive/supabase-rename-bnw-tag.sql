-- Author: Jiaqi LI
begin;

update public.portfolio_photos as photo
set tags = array(
  select renamed.tag
  from (
    select tag, position,
      row_number() over (partition by tag order by position) as occurrence
    from unnest(array_replace(photo.tags, 'Black and White', 'BnW'))
      with ordinality as replaced(tag, position)
  ) as renamed
  where renamed.tag <> 'BnW' or renamed.occurrence = 1
  order by renamed.position
)
where 'Black and White' = any(photo.tags);

commit;

select
  count(*) as total_photos,
  count(*) filter (where 'BnW' = any(tags)) as photos_with_bnw,
  count(*) filter (where 'Black and White' = any(tags)) as photos_with_old_tag
from public.portfolio_photos;
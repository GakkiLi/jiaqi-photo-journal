-- Author: Jiaqi LI
begin;

update public.portfolio_photos
set tags = array_append(tags, 'Leica')
where not ('Leica' = any(tags));

commit;

select
  count(*) as total_photos,
  count(*) filter (where 'Leica' = any(tags)) as photos_with_leica,
  count(*) filter (where not ('Leica' = any(tags))) as photos_missing_leica
from public.portfolio_photos;
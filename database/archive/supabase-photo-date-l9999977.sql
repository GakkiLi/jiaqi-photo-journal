-- Author: Jiaqi LI
begin;

update public.portfolio_photos
set taken_on = date '2026-09-12'
where bundled_filename = 'L9999977.JPG'
  and taken_on is distinct from date '2026-09-12';

commit;

select id, title, bundled_filename, taken_on
from public.portfolio_photos
where bundled_filename = 'L9999977.JPG';
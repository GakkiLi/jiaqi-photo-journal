-- Author: Jiaqi LI
begin;

do $$
begin
  update storage.buckets
  set file_size_limit = 20971520
  where id = 'portfolio-images';
  if not found then
    raise exception 'Storage bucket portfolio-images does not exist. Run supabase-setup.sql first.';
  end if;
end $$;

select id as bucket_id, file_size_limit
from storage.buckets
where id = 'portfolio-images';

commit;

// Author: Jiaqi LI
(() => {
  const button=document.querySelector('#run-database-tests');
  const status=document.querySelector('#database-status');
  const results=document.querySelector('#database-results');
  if (!['127.0.0.1','localhost','[::1]'].includes(location.hostname)) {
    button.disabled=true;
    status.textContent='Database checks are available on a local HTTP server only.';
    return;
  }
  const assert=(condition,message)=>{if (!condition) throw new Error(message);};
  button.addEventListener('click',async()=>{
    button.disabled=true;
    results.replaceChildren();
    delete status.dataset.result;
    let database;
    let passed=0;
    const check=async(name,operation)=>{
      status.textContent=`Running: ${name}`;
      const item=document.createElement('li');
      results.append(item);
      try { await operation();passed++;item.textContent=`PASS: ${name}`; }
      catch(error) {item.textContent=`FAIL: ${name}: ${error.message}`;throw error;}
    };
    try {
      status.textContent='Loading isolated PostgreSQL...';
      const {PGlite}=await import('https://cdn.jsdelivr.net/npm/@electric-sql/pglite@0.3.14/dist/index.js');
      database=new PGlite();
      await database.waitReady;
      const sources=await Promise.all(['database/migrations/supabase-setup.sql','database/migrations/supabase-ordering.sql','database/migrations/supabase-edit-conflicts.sql','database/migrations/supabase-upload-tags.sql','database/migrations/supabase-image-editing.sql','database/migrations/supabase-location-countries.sql','database/migrations/supabase-backup-restore.sql','database/migrations/supabase-guestbook.sql','database/migrations/supabase-analytics.sql','database/migrations/supabase-photo-ratings.sql','database/migrations/supabase-contact-inquiries.sql','database/migrations/supabase-image-upload-cap.sql'].map(async filename=>{
        const response=await fetch(new URL('../'+filename,location.href),{cache:'no-store'});
        if (!response.ok) throw new Error('Cannot read '+filename);
        return response.text();
      }));
      const administrator=async()=>database.exec(`
        reset role;
        set role authenticated;
        select set_config('request.jwt.claim.sub','cf2eda19-9dac-4e1e-bd05-89e093147526',false);
      `);
      const rpc=async(action,photo=null,expectedOrder=null,order=null,id='conflict-test')=>database.query(
        'select public.portfolio_order_photos($1,$2,$3,$4::jsonb,$5) as result',
        [action,id,order,photo?JSON.stringify(photo):null,expectedOrder]
      );
      const rows=async()=>(await database.query('select * from public.portfolio_photos order by id')).rows;
      const reject=async(operation,fragment)=>{
        let rejected=false;
        try { await operation(); }
        catch(error) {rejected=error.message.includes(fragment);}
        assert(rejected,'Expected rejection: '+fragment);
      };
      const payload={title:'New title',category:'street',tags:['Leica'],location:'',location_status:'pending',
        location_latitude:null,location_longitude:null,taken_on:null,published:true,expected_edit_version:1};
      await check('Setup and conflict migration execute with administrator-only RPC version 2',async()=>{
        await database.exec(`
          create role anon;
          create role authenticated;
          create schema auth;
          create table auth.users(id uuid primary key);
          insert into auth.users values ('cf2eda19-9dac-4e1e-bd05-89e093147526');
          create function auth.uid() returns uuid language sql stable as
            $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
          grant usage on schema auth to anon,authenticated;
          grant execute on function auth.uid() to anon,authenticated;
          create schema storage;
          create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
          create table storage.objects(id uuid,name text,bucket_id text);
        `);
        for (const source of sources.slice(0,-1)) await database.exec(source);
        await database.exec("update storage.buckets set file_size_limit=10485760 where id='portfolio-images'");
        await database.exec(sources[sources.length-1]);
        const bucketLimit=await database.query("select file_size_limit from storage.buckets where id='portfolio-images'");
        assert(Number(bucketLimit.rows[0]?.file_size_limit)===20971520,'Image upload migration did not raise the bucket limit to 20 MiB.');
        await administrator();
        const check=(await rpc('check')).rows[0].result;
        assert(check.version===2 && check.country_codes===1,'Incorrect RPC version or country-code support.');
      });
      await check('Anonymous photo ratings are private, replaceable, and require five votes for a summary',async()=>{
        await database.exec(`reset role;
          insert into public.portfolio_photos(id,title,category,bundled_filename,published)
            values ('rating-test','Rating test','street','rating-test.jpg',true);
          set role anon;
          select set_config('request.headers','{"x-forwarded-for":"192.0.2.1"}',false);`);
        const token=index=>index.toString(16).padStart(64,'0');
        const get=async index=>(await database.query('select public.portfolio_photo_rating($1,$2) as result',['rating-test',token(index)])).rows[0].result;
        const submit=async(index,rating)=>(await database.query('select public.portfolio_submit_photo_rating($1,$2,$3) as result',['rating-test',token(index),rating])).rows[0].result;
        assert((await get(1)).rating===null,'An unrated visitor was reported as having voted.');
        for (let i=1;i<=4;i++) {
          const result=await submit(i,i);
          assert(result.rating===i && result.count===null && result.average===null,'A small sample was exposed.');
        }
        await submit(1,5);
        const result=await submit(5,5);
        assert(result.count===5 && Number(result.average)===3.8,'Votes were not replaced or averaged correctly.');
        assert((await get(6)).count===null,'A visitor who did not vote could see the summary.');
        await reject(()=>database.query('select * from portfolio_ratings_private.votes'),'permission denied');
        await reject(()=>submit(1,6),'Invalid rating');
        await database.exec("reset role; update public.portfolio_photos set published=false where id='rating-test'; set role anon;");
        await reject(()=>get(1),'not available');
        await reject(()=>submit(1,3),'not available');
        await database.exec("reset role; delete from public.portfolio_photos where id='rating-test'; delete from portfolio_ratings_private.rate_limits;");
        await administrator();
      });
      await check('Appends create private drafts with unique order and version 1',async()=>{
        await rpc('append',{title:'Original',category:'street',storage_path:'00000000-0000-0000-0000-000000000001.jpg'});
        await rpc('append',{title:'Second',category:'street',storage_path:'00000000-0000-0000-0000-000000000002.jpg'},null,null,'second-test');
        const records=await rows();
        assert(records.length===2 && records.every(photo=>!photo.published && photo.edit_version===1),'Append was not private.');
        assert(new Set(records.map(photo=>photo.sort_order)).size===2,'Duplicate display order.');
      });
      await check('Saving and publishing increment the content version',async()=>{
        await rpc('save',payload,10,10);
        const photo=(await rows())[0];
        assert(photo.title==='New title' && photo.published && photo.edit_version===2,'Save failed.');
      });
      await check('Stale editor versions cannot overwrite new metadata',async()=>{
        const before=JSON.stringify(await rows());
        await reject(()=>rpc('save',{...payload,title:'Stale',published:false},10,10),'changed in another session');
        assert(JSON.stringify(await rows())===before,'Stale save changed data.');
      });
      await check('Old clients without version tokens are rejected',async()=>{
        const {expected_edit_version,...old}=payload;
        await reject(()=>rpc('save',old,10,10),'editor is out of date');
      });
      await check('Stale order and invalid metadata roll back without renumbering',async()=>{
        const before=JSON.stringify(await rows());
        await reject(()=>rpc('save',{...payload,expected_edit_version:2},99,20),'order changed');
        await reject(()=>rpc('save',{...payload,title:'',expected_edit_version:2},10,20),'check constraint');
        assert(JSON.stringify(await rows())===before,'Invalid save changed data or order.');
      });
      await check('Reordering and preview flags preserve content versions',async()=>{
        await rpc('down');
        await rpc('normalize');
        await database.query('update public.portfolio_photos set image_variants=true, edit_version=999 where id=$1',['conflict-test']);
        const photo=(await rows())[0];
        assert(photo.sort_order===20 && photo.edit_version===2 && photo.published,'Non-content update changed the version.');
      });
      await check('A newer unpublish cannot be undone by an older editor',async()=>{
        await rpc('save',{...payload,published:false,expected_edit_version:2},20,20);
        await reject(()=>rpc('save',{...payload,expected_edit_version:2},20,20),'changed in another session');
        const photo=(await rows())[0];
        assert(!photo.published && photo.edit_version===3,'A stale editor republished the photo.');
      });
      await check('Non-administrators see only published metadata and cannot write',async()=>{
        await rpc('save',{...payload,title:'Public second'},10,10,'second-test');
        await database.exec("select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000099',false)");
        const visible=await rows();
        assert(visible.length===1 && visible[0].id==='second-test','RLS exposed private metadata.');
        await reject(()=>rpc('check'),'Administrator sign in');
        const updated=await database.query("update public.portfolio_photos set title='Forbidden' returning id");
        assert(updated.rows.length===0,'Non-admin update passed RLS.');
        await database.exec('reset role; set role anon;');
        await reject(()=>rpc('check'),'permission denied');
        await administrator();
      });
      await check('Administrator deletion removes metadata',async()=>{
        await database.query('delete from public.portfolio_photos where id=$1',['conflict-test']);
        assert(!(await rows()).some(photo=>photo.id==='conflict-test'),'Deletion failed.');
      });
      await check('Repeating the conflict migration preserves existing records and versions',async()=>{
        const before=JSON.stringify(await rows());
        await database.exec('reset role');
        await database.exec(sources[2]);
        await database.exec(sources[4]);
        await database.exec(sources[5]);
        await administrator();
        assert(JSON.stringify(await rows())===before,'Migration changed existing metadata.');
        assert((await rpc('check')).rows[0].result.version===2,'Migration downgraded the RPC.');
      });
      await check('Image-editing migration preserves originals and versions adjustment metadata',async()=>{
        const before=(await rows())[0];
        await database.query(`update public.portfolio_photos set edited_storage_path=$1,
          edited_image_variants=true,edit_adjustments=$2::jsonb where id=$3`,[
          '00000000-0000-0000-0000-000000000005.jpg',JSON.stringify({brightness:12,blackWhite:100}),before.id
        ]);
        let updated=(await rows()).find(photo=>photo.id===before.id);
        assert(updated.storage_path===before.storage_path && updated.edited_storage_path && updated.edit_version===before.edit_version+1,
          'Saving adjustments replaced the original or failed to advance its version.');
        await database.query(`update public.portfolio_photos set edited_storage_path=null,
          edited_image_variants=false,edit_adjustments='{}'::jsonb where id=$1`,[before.id]);
        updated=(await rows()).find(photo=>photo.id===before.id);
        assert(updated.storage_path===before.storage_path && updated.edited_storage_path===null &&
          updated.edit_version===before.edit_version+2,'Restoring the original changed its source or did not invalidate stale editors.');
        await reject(()=>database.query(`update public.portfolio_photos set edit_adjustments='[]'::jsonb where id=$1`,[before.id]),'check constraint');
      });
      await check('Tagged uploads atomically create private drafts with selected tags',async()=>{
        const result=await database.query('select public.portfolio_append_photo_with_tags($1,$2::jsonb) as result',[
          'tagged-test',JSON.stringify({title:'Tagged draft',category:'street',storage_path:'00000000-0000-0000-0000-000000000003.jpg',tags:['Leica','New tag']})
        ]);
        const photo=(await rows()).find(item=>item.id==='tagged-test');
        assert(result.rows[0].result.id==='tagged-test' && !photo.published && JSON.stringify(photo.tags)===JSON.stringify(['Leica','New tag']),'Tagged draft was not saved atomically.');
      });
      await check('Invalid uploaded tags roll back the draft and ordering',async()=>{
        const before=JSON.stringify(await rows());
        await reject(()=>database.query('select public.portfolio_append_photo_with_tags($1,$2::jsonb)',[
          'invalid-tags',JSON.stringify({title:'Invalid tags',category:'street',storage_path:'00000000-0000-0000-0000-000000000004.jpg',tags:Array(13).fill('tag')})
        ]),'check constraint');
        assert(JSON.stringify(await rows())===before,'Invalid tags changed records or ordering.');
      });
      await check('Tagged upload rejects non-administrators',async()=>{
        await database.exec("select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000099',false)");
        await reject(()=>database.query('select public.portfolio_append_photo_with_tags()'),'Administrator sign in');
        await database.exec('reset role; set role anon;');
        await reject(()=>database.query('select public.portfolio_append_photo_with_tags()'),'permission denied');
        await administrator();
      });
      await check('Country code migration is repeatable and accepts every selectable region',async()=>{
        const before=JSON.stringify(await rows());
        await database.exec('reset role');
        await database.exec(sources[5]);
        await administrator();
        assert(JSON.stringify(await rows())===before,'Country migration rewrote existing records.');
        const response=await fetch(new URL('../assets/js/map.js',location.href),{cache:'no-store'});
        assert(response.ok,'Cannot read selectable country codes.');
        const source=await response.text();
        const list=source.match(/const countryCodes='([^']+)'/);
        assert(list,'Cannot find selectable country codes.');
        const codes=list[1].split(' ').concat([...source.matchAll(/countryCodes\.push\('([A-Z]{2})'\)/g)].map(match=>match[1]));
        assert(codes.length>=250 && new Set(codes).size===codes.length,'Selectable country code list is incomplete or duplicated.');
        await database.exec('begin');
        try {
          await database.query(`insert into public.portfolio_photos
            (id,title,category,location,location_country_code,bundled_filename,published,sort_order)
            select 'country-check-'||code,'Country check','street','Place',code,'code_'||code||'.jpg',false,
              (100000+position)::integer from unnest($1::text[]) with ordinality as codes(code,position)`,[codes]);
          const count=await database.query("select count(*)::integer as total from public.portfolio_photos where id like 'country-check-%'");
          assert(count.rows[0].total===codes.length,'Not every selectable country was saved.');
        } finally {await database.exec('rollback');}
      });
      await check('Country codes survive atomic uploads, edits, legacy clients and conflict checks',async()=>{
        await database.query('select public.portfolio_append_photo_with_tags($1,$2::jsonb)',[
          'country-test',JSON.stringify({title:'Country draft',category:'street',
            storage_path:'00000000-0000-0000-0000-000000000006.jpg',tags:[],
            location:'Lisbon, Portugal',location_status:'confirmed',location_latitude:38.7,location_longitude:-9.1,
            location_country_code:'pt'})
        ]);
        let photo=(await rows()).find(item=>item.id==='country-test');
        assert(photo.location_country_code==='PT' && !photo.published,'Upload did not store the normalized country code.');
        await database.exec('reset role');
        await database.exec(sources[4]);
        await administrator();
        assert((await rpc('check')).rows[0].result.country_codes===1,'Repeating image-editing disabled country support.');
        const order=photo.sort_order;
        const input={title:photo.title,category:photo.category,tags:[],location:photo.location,location_status:photo.location_status,
          location_latitude:photo.location_latitude,location_longitude:photo.location_longitude,taken_on:null,published:false};
        const version=photo.edit_version;
        await rpc('save',{...input,location_country_code:'BR',expected_edit_version:version},order,order,photo.id);
        photo=(await rows()).find(item=>item.id==='country-test');
        assert(photo.location_country_code==='BR' && photo.edit_version===version+1,'Changing the country did not update the content version.');
        await reject(()=>rpc('save',{...input,location_country_code:'PT',expected_edit_version:version},order,order,photo.id),'changed in another session');
        await rpc('save',{...input,title:'Legacy editor',expected_edit_version:photo.edit_version},order,order,photo.id);
        photo=(await rows()).find(item=>item.id==='country-test');
        assert(photo.location_country_code==='BR','An older editor removed an unchanged country.');
        const previousVersion=photo.edit_version;
        await rpc('save',{...input,title:'Moved',location:'Paris, France',location_latitude:48.8,location_longitude:2.3,
          expected_edit_version:photo.edit_version},order,order,photo.id);
        photo=(await rows()).find(item=>item.id==='country-test');
        assert(photo.location_country_code===null && photo.edit_version===previousVersion+1,
          'An older editor retained a stale country or advanced the content version twice.');
        const before=JSON.stringify(await rows());
        await reject(()=>rpc('save',{...input,location_country_code:'ZZ',expected_edit_version:photo.edit_version},order,order,photo.id),'check constraint');
        assert(JSON.stringify(await rows())===before,'An invalid country changed metadata or ordering.');
        await database.query('delete from public.portfolio_photos where id=$1',[photo.id]);
      });
      await check('BnW migration renames published and draft tags without changing other metadata',async()=>{
        await database.query('update public.portfolio_photos set tags=$1 where id=$2',[
          ['Leica','Black and White','Street'],'second-test'
        ]);
        await database.query('update public.portfolio_photos set tags=$1 where id=$2',[
          ['Black and White','Nature','BnW','Nature','Black and White'],'tagged-test'
        ]);
        const before=await rows();
        const response=await fetch(new URL('../database/archive/supabase-rename-bnw-tag.sql',location.href),{cache:'no-store'});
        assert(response.ok,'Cannot read BnW migration.');
        const migration=await response.text();
        await database.exec(migration);
        const renamed=await rows();
        assert(JSON.stringify(renamed.find(photo=>photo.id==='second-test').tags)===JSON.stringify(['Leica','BnW','Street']),'Published tags or order changed incorrectly.');
        assert(JSON.stringify(renamed.find(photo=>photo.id==='tagged-test').tags)===JSON.stringify(['BnW','Nature','Nature']),'Draft BnW tags were not merged or unrelated tags changed.');
        for (const original of before) {
          const updated=renamed.find(photo=>photo.id===original.id);
          const {tags:oldTags,edit_version:oldVersion,...oldMetadata}=original;
          const {tags:newTags,edit_version:newVersion,...newMetadata}=updated;
          assert(JSON.stringify(oldMetadata)===JSON.stringify(newMetadata),'Migration changed unrelated metadata.');
          assert(newVersion===oldVersion+1,'Tag changes did not invalidate stale editors.');
        }
        await database.exec(migration);
        assert(JSON.stringify(await rows())===JSON.stringify(renamed),'Repeating migration changed records.');
      });
      await check('Repeating upload-tag migration preserves metadata and conflict protection',async()=>{
        const before=JSON.stringify(await rows());
        await database.exec('reset role');
        await database.exec(sources[3]);
        await administrator();
        assert(JSON.stringify(await rows())===before,'Upload-tag migration changed existing records.');
        assert((await rpc('check')).rows[0].result.version===2,'Upload-tag migration changed conflict protection.');
      });
      await check('Backup restore preserves existing publication and retains new photos',async()=>{
        await database.exec('reset role');
        await database.exec(sources[6]);
        await database.exec(`grant usage on schema storage to authenticated;
          grant select on storage.objects to authenticated;
          insert into storage.objects(id,name,bucket_id) values
          ('00000000-0000-0000-0000-000000000101','00000000-0000-0000-0000-000000000002.jpg','portfolio-images'),
          ('00000000-0000-0000-0000-000000000102','00000000-0000-0000-0000-000000000007.jpg','portfolio-images');`);
        await administrator();
        const before=await rows();
        const existing=before.find(photo=>photo.id==='second-test');
        const backup=[{...existing,title:'Restored title',image_variants:false},
          {...existing,id:'restored-test',title:'Restored draft',storage_path:'00000000-0000-0000-0000-000000000007.jpg',
            published:true,image_variants:false,sort_order:30}];
        const result=await database.query('select public.portfolio_restore_backup($1::jsonb,$2::jsonb) as result',[
          JSON.stringify(before),JSON.stringify(backup)
        ]);
        const after=await rows();
        assert(result.rows[0].result.restored===2,'Restore returned an incorrect count.');
        assert(after.find(photo=>photo.id==='second-test').title==='Restored title' &&
          after.find(photo=>photo.id==='second-test').published===existing.published,'Existing publication state was changed.');
        assert(after.find(photo=>photo.id==='restored-test').published===false,'A restored photo became public.');
        assert(before.every(photo=>after.some(item=>item.id===photo.id)),'Restore removed a newer photograph.');
      });
      await check('Backup restore rejects stale previews and missing images without changing metadata',async()=>{
        const before=await rows();
        const target=before.find(photo=>photo.id==='restored-test');
        const missing={...target,storage_path:'00000000-0000-0000-0000-000000000099.jpg'};
        await reject(()=>database.query('select public.portfolio_restore_backup($1::jsonb,$2::jsonb)',[
          JSON.stringify(before),JSON.stringify([missing])
        ]),'required image is missing');
        assert(JSON.stringify(await rows())===JSON.stringify(before),'Missing image changed metadata.');
        await database.query('update public.portfolio_photos set title=$1 where id=$2',['Newer edit',target.id]);
        const changed=await rows();
        await reject(()=>database.query('select public.portfolio_restore_backup($1::jsonb,$2::jsonb)',[
          JSON.stringify(before),JSON.stringify([target])
        ]),'changed after the restore preview');
        assert(JSON.stringify(await rows())===JSON.stringify(changed),'Stale preview overwrote a newer edit.');
        await database.exec('reset role; set role anon;');
        await reject(()=>database.query('select public.portfolio_restore_backup()'),'permission denied');
        await administrator();
      });
      const guestbookPage=async(published=null,before=null,limit=11)=>(await database.query(
        'select * from public.portfolio_guestbook_page($1,$2::timestamptz,$3::uuid,$4)',
        [published,before?.created_at || null,before?.id || null,limit]
      )).rows;
      const guestbookSubmit=(name,message)=>database.query(
        'select public.portfolio_submit_guestbook($1,$2) as result',[name,message]);
      const anonymous=async(address='192.0.2.1')=>{
        await database.exec("reset role; set role anon; select set_config('request.jwt.claim.sub','',false);");
        await database.query("select set_config('request.headers',$1,false)",[JSON.stringify({'x-forwarded-for':address})]);
      };
      await check('Guestbook submissions remain private until administrator approval',async()=>{
        await anonymous();
        await guestbookSubmit('Visitor','A private message');
        assert((await guestbookPage()).length===0 && (await guestbookPage(null)).length===0,
          'An anonymous reader saw a pending message.');
        await reject(()=>database.query("insert into public.portfolio_guestbook(display_name,message,published) values ('X','Y',true)"),'permission denied');
        await reject(()=>database.query('select public.portfolio_moderate_guestbook(null,$1)',['approve']),'permission denied');
        await reject(()=>database.query('select * from portfolio_guestbook_private.rate_limits'),'permission denied');
        await administrator();
        const pending=await guestbookPage(false);
        assert(pending.length===1 && !pending[0].published && !pending[0].approved_at,'Submission was not a private pending message.');
        await database.query('select public.portfolio_moderate_guestbook($1,$2)',[pending[0].id,'approve']);
        await anonymous();
        const visible=await guestbookPage();
        assert(visible.length===1 && visible[0].published && visible[0].approved_at,'Approved message was not public.');
        await guestbookSubmit('Another visitor','Another private message');
        await database.exec("reset role; set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000099',false);");
        const nonAdminVisible=await guestbookPage(null);
        assert(nonAdminVisible.length===1 && nonAdminVisible.every(entry=>entry.published),
          'A non-administrator could read pending messages.');
        await reject(()=>database.query("update public.portfolio_guestbook set published=true"),'permission denied');
        await reject(()=>database.query('delete from public.portfolio_guestbook'),'permission denied');
        await reject(()=>database.query('select public.portfolio_moderate_guestbook($1,$2)',[pending[0].id,'delete']),'Administrator sign in');
        await reject(()=>database.query('select public.portfolio_guestbook_revision()'),'Administrator sign in');
        await administrator();
        const remainingPending=await guestbookPage(false);
        assert(remainingPending.length===1,'The second submission was not pending.');
        await database.query('select public.portfolio_moderate_guestbook($1,$2)',[remainingPending[0].id,'delete']);
      });
      await check('Guestbook validates input and limits each network source',async()=>{
        await anonymous('192.0.2.2');
        await reject(()=>guestbookSubmit('   ','hello'),'Name must contain');
        await reject(()=>guestbookSubmit('visitor',' \n\t '),'Message must contain');
        await reject(()=>guestbookSubmit('X'.repeat(41),'hello'),'Name must contain');
        await reject(()=>guestbookSubmit('visitor','X'.repeat(501)),'Message must contain');
        await database.query("select set_config('request.headers',$1,false)",['{}']);
        await reject(()=>guestbookSubmit('visitor','hello'),'submission is unavailable');
        await database.query("select set_config('request.headers',$1,false)",[JSON.stringify({'x-forwarded-for':'not-an-address'})]);
        await reject(()=>guestbookSubmit('visitor','hello'),'submission is unavailable');
        await anonymous('192.0.2.2');
        for (let count=0;count<3;count++) await guestbookSubmit('visitor','hello');
        await reject(()=>guestbookSubmit('visitor','hello'),'Too many guestbook submissions');
        await anonymous('192.0.2.3');
        await guestbookSubmit('another visitor','hello');
        await administrator();
        const records=await guestbookPage(null);
        assert(records.length===5,'Rejected submissions changed the guestbook.');
      });
      await check('Guestbook pagination is stable at identical submission timestamps',async()=>{
        await database.exec('reset role');
        await database.exec(`insert into public.portfolio_guestbook(id,display_name,message,created_at,published,approved_at)
          select ('00000000-0000-0000-0000-' || lpad(number::text,12,'0'))::uuid,
            'Page visitor','Page message','2026-01-01T00:00:00Z'::timestamptz,true,now()
          from generate_series(1,12) number;`);
        await anonymous();
        const first=await guestbookPage(true,null,10);
        const second=await guestbookPage(true,first.at(-1),10);
        const ids=[...first,...second].map(entry=>entry.id);
        assert(ids.length===13 && new Set(ids).size===13,'Pagination skipped or duplicated messages.');
        await reject(()=>guestbookPage(true,null,102),'Invalid guestbook page');
        await reject(()=>database.query('select * from public.portfolio_guestbook_page(true,now(),null,10)'),'Invalid guestbook page');
        await administrator();
      });
      await check('Guestbook restore is private, idempotent and rolls back invalid batches',async()=>{
        const before=(await database.query('select public.portfolio_guestbook_revision() as revision')).rows[0].revision;
        const existing=(await guestbookPage(true))[0];
        const restored={id:'00000000-0000-4000-8000-000000000999',display_name:'Restored',
          message:'Restored message',created_at:'2026-02-01T12:00:00Z',published:true};
        const batch=[{...existing,message:'Must not overwrite'},restored];
        const restore=async entries=>(await database.query(
          'select public.portfolio_restore_guestbook($1::jsonb) as result',[JSON.stringify(entries)]
        )).rows[0].result;
        const result=await restore(batch);
        assert(result.restored===1 && result.skipped===1,'Restore did not skip the existing entry.');
        const after=await guestbookPage(null);
        assert(after.find(entry=>entry.id===existing.id).message===existing.message &&
          after.find(entry=>entry.id===restored.id).published===false,'Restore overwrote or publicly exposed an entry.');
        const repeat=await restore(batch);
        assert(repeat.restored===0 && repeat.skipped===2,'Repeating the restore was not idempotent.');
        const invalidId='00000000-0000-4000-8000-000000000998';
        await reject(()=>restore([{...restored,id:invalidId},{...restored,id:'invalid'}]),'Invalid guestbook backup identifier');
        assert(!(await guestbookPage(null)).some(entry=>entry.id===invalidId),'An invalid restore batch partially committed.');
        const revision=(await database.query('select public.portfolio_guestbook_revision() as revision')).rows[0].revision;
        assert(revision!==before,'Guestbook changes did not advance the backup revision.');
        await anonymous();
        await reject(()=>database.query('select public.portfolio_restore_guestbook($1::jsonb)',['[]']),'permission denied');
        await administrator();
      });
      await check('Guestbook review queue has a bounded capacity',async()=>{
        await database.exec('reset role');
        await database.exec(`delete from public.portfolio_guestbook;
          insert into public.portfolio_guestbook(display_name,message)
          select 'Queue visitor','Pending message' from generate_series(1,500);`);
        await anonymous('192.0.2.4');
        await reject(()=>guestbookSubmit('visitor','hello'),'review queue is full');
        await administrator();
        const pending=await guestbookPage(false);
        await database.query('select public.portfolio_moderate_guestbook($1,$2)',[pending[0].id,'delete']);
        await anonymous('192.0.2.4');
        await guestbookSubmit('visitor','hello');
        await administrator();
      });
      await check('Repeating the guestbook migration preserves records and moderation state',async()=>{
        const before=JSON.stringify(await guestbookPage(null));
        await database.exec('reset role');
        await database.exec(sources[7]);
        await administrator();
        assert(JSON.stringify(await guestbookPage(null))===before,'Repeating the migration changed guestbook records.');
      });
      await check('Site views analytics counts public visits, excludes admin, restricts reads, and is idempotent',async()=>{
        await database.exec('reset role');
        await database.exec(sources[8]);
        await database.exec(`
          insert into portfolio_analytics_private.hourly_views (hour_bucket, views) values
            (date_trunc('hour', now()) - interval '45 days', 100),
            (date_trunc('hour', now()) - interval '15 days', 40),
            (date_trunc('hour', now()) - interval '3 days', 15),
            (date_trunc('hour', now()) - interval '2 hours', 5)
          on conflict (hour_bucket) do update set views = excluded.views;
        `);
        await anonymous();
        await database.query('select public.portfolio_record_page_view()');
        await reject(()=>database.query('select public.portfolio_get_page_views()'),'permission denied');
        await reject(()=>database.query("select public.portfolio_get_page_view_series('day', 'UTC')"),'permission denied');
        await administrator();
        await database.query('select public.portfolio_record_page_view()');
        const stats=(await database.query('select public.portfolio_get_page_views() as stats')).rows[0].stats;
        assert(stats.total===161 && stats.last_30_days===61 && stats.last_7_days===21 && stats.last_24_hours===6,
          `Unexpected analytics rollup: ${JSON.stringify(stats)}`);
        const hourSeries=(await database.query("select public.portfolio_get_page_view_series('hour', 'Asia/Shanghai') as s")).rows[0].s;
        const daySeries=(await database.query("select public.portfolio_get_page_view_series('day', 'Asia/Shanghai') as s")).rows[0].s;
        const monthSeries=(await database.query("select public.portfolio_get_page_view_series('month', 'UTC') as s")).rows[0].s;
        const yearSeries=(await database.query("select public.portfolio_get_page_view_series('year', 'Invalid/Zone') as s")).rows[0].s;
        assert(hourSeries.points.length===24 && hourSeries.timezone==='Asia/Shanghai' &&
          hourSeries.points.reduce((a,b)=>a+b.views,0)===6,
          `Unexpected hour series: ${JSON.stringify(hourSeries)}`);
        assert(daySeries.points.length===30 && daySeries.points.reduce((a,b)=>a+b.views,0)===61,
          `Unexpected day series: ${JSON.stringify(daySeries)}`);
        assert(monthSeries.points.length===12 && monthSeries.points.reduce((a,b)=>a+b.views,0)===161,
          `Unexpected month series: ${JSON.stringify(monthSeries)}`);
        assert(yearSeries.points.length>=5 && yearSeries.timezone==='UTC' &&
          yearSeries.points.reduce((a,b)=>a+b.views,0)===161,
          `Unexpected year series: ${JSON.stringify(yearSeries)}`);
        await database.exec('reset role');
        await database.exec(sources[8]);
        await administrator();
        const after=(await database.query('select public.portfolio_get_page_views() as stats')).rows[0].stats;
        assert(after.total===161,'Repeating the analytics migration changed stored counts.');
      });
      await check('Private contact inquiries restrict reads/management to admin and enforce validation/rate limits',async()=>{
        const contactSubmit=async(name,email,subject,message)=>(await database.query(
          'select public.portfolio_submit_contact_inquiry($1,$2,$3,$4) as result',[name,email,subject,message]
        )).rows[0].result;
        await anonymous('192.0.2.50');
        await reject(()=>contactSubmit('   ','alice@example.com','','hi'),'Name must contain');
        await reject(()=>contactSubmit('Alice','bad-email','','hi'),'valid email');
        await reject(()=>contactSubmit('Alice','alice@example.com','','   '),'Message must contain');
        const submitted=await contactSubmit('Alice','Alice@Example.com','Print inquiry','Interested in A3.');
        assert(submitted.status==='received','Contact inquiry was not received.');
        await reject(()=>database.query('select * from public.portfolio_contact_inquiries'),'permission denied');
        await reject(()=>database.query('select * from public.portfolio_contact_inquiries_page(null,null,null,10)'),'permission denied');
        await reject(()=>database.query('select * from portfolio_contact_private.rate_limits'),'permission denied');
        await contactSubmit('Alice 2','alice@example.com','','Second');
        await contactSubmit('Alice 3','alice@example.com','','Third');
        await reject(()=>contactSubmit('Alice 4','alice@example.com','','Fourth'),'Too many messages');
        await database.exec("reset role; set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000099',false);");
        await reject(()=>database.query('select * from public.portfolio_contact_inquiries_page(null,null,null,10)'),'Administrator sign in');
        await administrator();
        const unread=(await database.query('select * from public.portfolio_contact_inquiries_page(true,null,null,10)')).rows;
        assert(unread.length===3 && unread[2].sender_email==='alice@example.com','Admin did not receive normalized unread inquiries.');
        await database.query('select public.portfolio_manage_contact_inquiry($1,$2)',[unread[0].id,'mark-read']);
        const afterRead=(await database.query('select * from public.portfolio_contact_inquiries_page(true,null,null,10)')).rows;
        assert(afterRead.length===2,'Marking inquiry read did not update unread count.');
        await database.query('select public.portfolio_manage_contact_inquiry($1,$2)',[unread[0].id,'delete']);
        const remaining=(await database.query('select * from public.portfolio_contact_inquiries_page(null,null,null,10)')).rows;
        assert(remaining.length===2,'Deleting inquiry did not remove the record.');
        await database.exec('reset role');
        await database.exec(sources[10]);
        await administrator();
        assert((await database.query('select * from public.portfolio_contact_inquiries_page(null,null,null,10)')).rows.length===2,'Repeating contact migration altered stored inquiries.');
      });
      status.textContent=`${passed}/${passed} database checks passed`;
      status.dataset.result='pass';
    } catch(error) {
      status.textContent=`Database checks stopped after ${passed} passes: ${error.message}`;
      status.dataset.result='fail';
    } finally {
      if (database) await database.close();
      button.disabled=false;
    }
  });
})();
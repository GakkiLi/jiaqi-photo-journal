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
      const sources=await Promise.all(['database/migrations/supabase-setup.sql','database/migrations/supabase-ordering.sql','database/migrations/supabase-edit-conflicts.sql','database/migrations/supabase-upload-tags.sql','database/migrations/supabase-image-editing.sql','database/migrations/supabase-location-countries.sql','database/migrations/supabase-backup-restore.sql'].map(async filename=>{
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
        for (const source of sources) await database.exec(source);
        await administrator();
        const check=(await rpc('check')).rows[0].result;
        assert(check.version===2 && check.country_codes===1,'Incorrect RPC version or country-code support.');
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
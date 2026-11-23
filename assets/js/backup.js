window.siteBackup = (() => {
  const maxBytes = 512 * 1024 * 1024;
  const maxFiles = 10000;
  const encoder = new TextEncoder();
  const decoder = new TextDecoder('utf-8', {fatal:true});
  const cloudName = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?:-thumb|-display)?\.jpg$/;
  const cloudBase = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$/;
  const bundledName = /^[A-Za-z0-9_-]+\.[Jj][Pp][Gg]$/;
  const crcTable = Uint32Array.from({length:256},(_,value)=>{
    for (let bit=0;bit<8;bit++) value=(value>>>1) ^ (value&1 ? 0xedb88320 : 0);
    return value>>>0;
  });
  function crc32(bytes) {
    let crc=0xffffffff;
    for (const byte of bytes) crc=(crc>>>8) ^ crcTable[(crc^byte)&255];
    return (crc^0xffffffff)>>>0;
  }
  const variant = (path, suffix) => path.replace(/\.jpg$/, `-${suffix}.jpg`);
  const cloudPaths = photo => [
    photo.storage_path,
    ...(photo.image_variants ? [variant(photo.storage_path,'thumb'),variant(photo.storage_path,'display')] : []),
    photo.edited_storage_path,
    ...(photo.edited_image_variants ? [variant(photo.edited_storage_path,'thumb'),variant(photo.edited_storage_path,'display')] : [])
  ].filter(Boolean);
  async function digest(bytes) {
    const hash = await crypto.subtle.digest('SHA-256',bytes);
    return Array.from(new Uint8Array(hash),value=>value.toString(16).padStart(2,'0')).join('');
  }
  function validatePhoto(photo) {
    if (!photo || typeof photo !== 'object' || !/^[A-Za-z0-9_-]{1,80}$/.test(photo.id || '') ||
      !Number.isInteger(photo.sort_order) || typeof photo.published !== 'boolean' ||
      typeof photo.image_variants !== 'boolean' || typeof photo.edited_image_variants !== 'boolean' ||
      Boolean(photo.bundled_filename) === Boolean(photo.storage_path) ||
      photo.bundled_filename && !bundledName.test(photo.bundled_filename) ||
      photo.storage_path && !cloudBase.test(photo.storage_path) ||
      photo.edited_storage_path && !cloudBase.test(photo.edited_storage_path) ||
      photo.image_variants && !photo.storage_path || photo.edited_image_variants && !photo.edited_storage_path) {
      throw new Error(siteI18n.t('Invalid photograph in backup.'));
    }
  }
  function validateRecords(records) {
    if (!Array.isArray(records) || records.length > maxFiles) throw new Error(siteI18n.t('Invalid backup photograph list.'));
    const ids=new Set();
    for (const photo of records) {
      validatePhoto(photo);
      if (ids.has(photo.id)) throw new Error(siteI18n.t('Duplicate photograph in backup.'));
      ids.add(photo.id);
    }
  }
  async function bundledBytes(name) {
    if (!bundledName.test(name)) throw new Error(siteI18n.t('Invalid bundled image name.'));
    const response=await fetch(new URL(`Leica_Photo/${encodeURIComponent(name)}`,document.baseURI),{cache:'no-store'});
    if (!response.ok) {
      const error=new Error(`${siteI18n.t('Bundled image unavailable')}: ${name} (${response.status}).`);
      error.status=response.status;
      throw error;
    }
    const bytes=new Uint8Array(await response.arrayBuffer());
    if (bytes.length<3 || bytes[0]!==0xff || bytes[1]!==0xd8 || bytes[2]!==0xff) {
      const error=new Error(`${siteI18n.t('Invalid JPEG image')}: ${name}`);
      error.code='INVALID_IMAGE';
      throw error;
    }
    return bytes;
  }
  function checkZip(bytes) {
    const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    let end=-1;
    for (let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--) {
      if (view.getUint32(i,true)===0x06054b50 && i+22+view.getUint16(i+20,true)===bytes.length) {end=i;break;}
    }
    if (end<0 || view.getUint16(end+4,true)!==0 || view.getUint16(end+6,true)!==0) throw new Error(siteI18n.t('Invalid ZIP archive.'));
    const count=view.getUint16(end+10,true), size=view.getUint32(end+12,true), offset=view.getUint32(end+16,true);
    if (count>maxFiles || count!==view.getUint16(end+8,true) || offset+size!==end) throw new Error(siteI18n.t('Unsupported or oversized ZIP archive.'));
    let cursor=offset, total=0;
    const names=new Map();
    for (let i=0;i<count;i++) {
      if (cursor+46>end || view.getUint32(cursor,true)!==0x02014b50) throw new Error(siteI18n.t('Invalid ZIP directory.'));
      const flags=view.getUint16(cursor+8,true), method=view.getUint16(cursor+10,true);
      const compressed=view.getUint32(cursor+20,true), expanded=view.getUint32(cursor+24,true);
      const nameLength=view.getUint16(cursor+28,true), extra=view.getUint16(cursor+30,true), comment=view.getUint16(cursor+32,true);
      const next=cursor+46+nameLength+extra+comment;
      if (flags & 1 || ![0,8].includes(method) || next>end || compressed>maxBytes || expanded>maxBytes) throw new Error(siteI18n.t('Unsupported ZIP entry.'));
      const name=decoder.decode(bytes.subarray(cursor+46,cursor+46+nameLength));
      if (names.has(name) || !(name==='manifest.json' || name.startsWith('cloud/') && cloudName.test(name.slice(6)) ||
        name.startsWith('bundled/') && bundledName.test(name.slice(8)))) throw new Error(siteI18n.t('Invalid ZIP entry name.'));
      names.set(name,view.getUint32(cursor+16,true));
      total+=expanded;
      if (total>maxBytes) throw new Error(siteI18n.t('Backup exceeds the 512 MiB browser limit.'));
      cursor=next;
    }
    if (cursor!==end || !names.has('manifest.json')) throw new Error(siteI18n.t('Invalid ZIP directory.'));
    return names;
  }
  async function create(records,bundledNames,source,download,progress) {
    validateRecords(records);
    const names=new Set(bundledNames);
    records.forEach(photo=>{if (photo.bundled_filename) names.add(photo.bundled_filename);});
    const cloud=new Set(records.flatMap(cloudPaths));
    const entries=Object.create(null), files=[];
    let total=0, completed=0;
    for (const [prefix,values] of [['bundled',names],['cloud',cloud]]) {
      for (const name of values) {
        progress(++completed,names.size+cloud.size);
        const bytes=prefix==='bundled' ? await bundledBytes(name) : new Uint8Array(await (await download(name)).arrayBuffer());
        if (!bytes.length) throw new Error(`${siteI18n.t('Image is empty')}: ${name}`);
        total+=bytes.length;
        if (total>maxBytes) throw new Error(siteI18n.t('Backup exceeds the 512 MiB browser limit.'));
        const path=`${prefix}/${name}`;
        entries[path]=bytes;
        files.push({path,size:bytes.length,sha256:await digest(bytes)});
      }
    }
    const manifest={format:'jiaqi-photo-journal-full',version:1,exported_at:new Date().toISOString(),source,photos:records,files};
    entries['manifest.json']=encoder.encode(JSON.stringify(manifest,null,2));
    if (files.length+1>maxFiles || total+entries['manifest.json'].length>maxBytes) throw new Error(siteI18n.t('Backup exceeds the browser limit.'));
    const blob=new Blob([fflate.zipSync(entries,{level:0})],{type:'application/zip'});
    if (blob.size>maxBytes) throw new Error(siteI18n.t('Backup exceeds the 512 MiB browser limit.'));
    return {blob,manifest};
  }
  async function read(file,source) {
    if (!file || file.size>maxBytes) throw new Error(siteI18n.t('Backup exceeds the 512 MiB browser limit.'));
    const bytes=new Uint8Array(await file.arrayBuffer());
    if (file.name.toLowerCase().endsWith('.json')) {
      const old=JSON.parse(decoder.decode(bytes));
      if (!old || old.format!=='jiaqi-photo-journal-metadata' || old.version!==1 || old.includes_images!==false ||
        !Array.isArray(old.cloud_photos)) throw new Error(siteI18n.t('Unsupported metadata backup.'));
      if (old.source?.project_url!==source.project_url || old.source?.bucket!==source.bucket) throw new Error(siteI18n.t('Backup belongs to a different project.'));
      const records=old.cloud_photos.map(photo=>({...photo,location_country_code:photo.location_country_code ?? null}));
      validateRecords(records);
      return {records,files:null,exportedAt:old.exported_at};
    }
    const checksums=checkZip(bytes);
    const entries=fflate.unzipSync(bytes);
    for (const [name,checksum] of checksums) {
      if (!Object.hasOwn(entries,name) || crc32(entries[name])!==checksum) {
        throw new Error(`${siteI18n.t('ZIP entry failed checksum')}: ${name}`);
      }
    }
    const manifest=JSON.parse(decoder.decode(entries['manifest.json']));
    if (!manifest || manifest.format!=='jiaqi-photo-journal-full' || manifest.version!==1 ||
      manifest.source?.project_url!==source.project_url || manifest.source?.bucket!==source.bucket ||
      !Array.isArray(manifest.files)) throw new Error(siteI18n.t('Unsupported backup or different project.'));
    validateRecords(manifest.photos);
    const verified=new Map();
    for (const item of manifest.files) {
      if (!item || typeof item.path!=='string' || !Object.hasOwn(entries,item.path)) throw new Error(siteI18n.t('Invalid backup image entry.'));
      const data=entries[item.path];
      if (!data || verified.has(item.path) || !Number.isInteger(item.size) || item.size!==data.length ||
        !/^[0-9a-f]{64}$/.test(item.sha256 || '') || await digest(data)!==item.sha256) throw new Error(`${siteI18n.t('Backup image failed verification')}: ${item.path}`);
      if (data.length<3 || data[0]!==0xff || data[1]!==0xd8 || data[2]!==0xff) throw new Error(`${siteI18n.t('Invalid JPEG image')}: ${item.path}`);
      verified.set(item.path,data);
    }
    if (verified.size+1!==Object.keys(entries).length) throw new Error(siteI18n.t('Backup contains unlisted files.'));
    for (const photo of manifest.photos) {
      for (const path of cloudPaths(photo)) if (!verified.has(`cloud/${path}`)) throw new Error(`${siteI18n.t('Backup is missing image')}: ${path}`);
      if (photo.bundled_filename && !verified.has(`bundled/${photo.bundled_filename}`)) throw new Error(`${siteI18n.t('Backup is missing image')}: ${photo.bundled_filename}`);
    }
    return {records:manifest.photos,files:verified,exportedAt:manifest.exported_at};
  }
  return {create,read,digest,bundledBytes,cloudPaths,variant};
})();

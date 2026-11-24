// Author: Jiaqi LI
window.siteBackup = (() => {
  const maxBytes = 512 * 1024 * 1024;
  const maxVolumeBytes = 256 * 1024 * 1024;
  const maxManifestBytes = 32 * 1024 * 1024;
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
        name.startsWith('bundled/') && bundledName.test(name.slice(8)))) throw new Error(`${siteI18n.t('Invalid ZIP entry name.')}: ${name}`);
      names.set(name,view.getUint32(cursor+16,true));
      total+=expanded;
      if (total>maxBytes) throw new Error(siteI18n.t('Backup exceeds the 512 MiB browser limit.'));
      cursor=next;
    }
    if (cursor!==end || !names.has('manifest.json')) throw new Error(siteI18n.t('Invalid ZIP directory.'));
    return {checksums:names,total};
  }
  async function *createVolumes(records,bundledNames,source,download,progress=()=>{},beforeComplete=()=>{},volumeLimit=maxVolumeBytes) {
    validateRecords(records);
    const names=new Set(bundledNames);
    records.forEach(photo=>{if (photo.bundled_filename) names.add(photo.bundled_filename);});
    const assets=new Map();
    for (const name of names) assets.set(`bundled/${name}`,{prefix:'bundled',name});
    for (const photo of records) for (const name of cloudPaths(photo)) assets.set(`cloud/${name}`,{prefix:'cloud',name});
    if (assets.size>maxFiles) throw new Error(siteI18n.t('Backup contains too many files.'));
    if (!Number.isInteger(volumeLimit) || volumeLimit<1024 || volumeLimit>maxVolumeBytes) {
      throw new Error(siteI18n.t('Invalid backup volume limit.'));
    }
    const exportedAt=new Date().toISOString(), backupId=crypto.randomUUID();
    let entries=Object.create(null), files=[], payloadBytes=0, partIndex=1, completed=0;
    const paths=[...assets.entries()];
    // Local headers, central directory entries and the end record for stored ZIP entries.
    const entryOverhead=path=>76+2*encoder.encode(path).length;
    const manifestOverhead=22+entryOverhead('manifest.json');
    const manifestFor=(lastPart)=>({
      format:'jiaqi-photo-journal-full',version:2,exported_at:exportedAt,source,backup_id:backupId,
      part_index:partIndex,last_part:lastPart,photos:partIndex===1?records:null,files
    });
    let manifestBytes=encoder.encode(JSON.stringify(manifestFor(false))).length;
    if (manifestBytes>maxManifestBytes) throw new Error(siteI18n.t('Backup metadata exceeds the 32 MiB limit.'));
    if (manifestBytes+manifestOverhead>volumeLimit) throw new Error(siteI18n.t('Backup metadata exceeds a single volume.'));
    const buildVolume=lastPart=>{
      if (files.length+1>maxFiles) throw new Error(siteI18n.t('Backup contains too many files.'));
      const manifest=manifestFor(lastPart);
      entries['manifest.json']=encoder.encode(JSON.stringify(manifest));
      if (entries['manifest.json'].length>maxManifestBytes) throw new Error(siteI18n.t('Backup metadata exceeds the 32 MiB limit.'));
      const blob=new Blob([fflate.zipSync(entries,{level:0})],{type:'application/zip'});
      if (blob.size>volumeLimit) throw new Error(siteI18n.t('Backup volume exceeds the 256 MiB limit.'));
      return {blob,manifest};
    };
    for (const [path,asset] of paths) {
      progress(++completed,paths.length);
      const data=asset.prefix==='bundled' ? await bundledBytes(asset.name) :
        new Uint8Array(await (await download(asset.name)).arrayBuffer());
      if (!data.length) throw new Error(`${siteI18n.t('Image is empty')}: ${asset.name}`);
      const file={path,size:data.length,sha256:await digest(data)};
      const fileManifestBytes=encoder.encode(JSON.stringify(file)).length;
      const fileBytes=data.length+entryOverhead(path);
      const combinedManifestBytes=manifestBytes+fileManifestBytes+(files.length?1:0);
      if (combinedManifestBytes>maxManifestBytes || files.length+2>maxFiles ||
        payloadBytes+fileBytes+combinedManifestBytes+manifestOverhead>volumeLimit) {
        const nextManifest={...manifestFor(false),part_index:partIndex+1,photos:null,files:[]};
        const nextManifestBytes=encoder.encode(JSON.stringify(nextManifest)).length+fileManifestBytes;
        if (nextManifestBytes>maxManifestBytes || fileBytes+nextManifestBytes+manifestOverhead>volumeLimit) {
          throw new Error(siteI18n.t('A backup image is too large for one volume.'));
        }
        const volume=buildVolume(false);
        yield volume;
        partIndex++;
        entries=Object.create(null);
        files=[];
        payloadBytes=0;
        manifestBytes=nextManifestBytes;
      } else manifestBytes=combinedManifestBytes;
      files.push(file);
      entries[path]=data;
      payloadBytes+=fileBytes;
    }
    await beforeComplete();
    yield buildVolume(true);
  }
  async function readZip(file) {
    if (!file || file.size>maxBytes) throw new Error(siteI18n.t('Backup exceeds the 512 MiB browser limit.'));
    const bytes=new Uint8Array(await file.arrayBuffer());
    const {checksums,total}=checkZip(bytes);
    const preview=fflate.unzipSync(bytes,{filter:item=>item.name==='manifest.json'});
    const manifestBytes=preview['manifest.json'];
    if (!manifestBytes || crc32(manifestBytes)!==checksums.get('manifest.json')) {
      throw new Error(siteI18n.t('Invalid backup manifest.'));
    }
    let manifest;
    try { manifest=JSON.parse(decoder.decode(manifestBytes)); }
    catch { throw new Error(siteI18n.t('Invalid backup manifest.')); }
    if (manifest?.version===2 && manifestBytes.length>maxManifestBytes) throw new Error(siteI18n.t('Invalid backup manifest.'));
    const volumeLimit=manifest?.version===2?maxVolumeBytes:maxBytes;
    if (file.size>volumeLimit || total>volumeLimit) throw new Error(siteI18n.t('Invalid or oversized backup volume.'));
    const entries=fflate.unzipSync(bytes);
    for (const [name,checksum] of checksums) {
      if (!Object.hasOwn(entries,name) || crc32(entries[name])!==checksum) {
        throw new Error(`${siteI18n.t('ZIP entry failed checksum')}: ${name}`);
      }
    }
    return {entries,total,manifest};
  }
  async function read(inputFiles,source) {
    const selected=Array.from(inputFiles instanceof FileList ? inputFiles : Array.isArray(inputFiles) ? inputFiles : [inputFiles]);
    if (!selected.length) throw new Error(siteI18n.t('Choose a backup file first.'));
    if (selected.some(file=>!file || file.size>maxBytes)) throw new Error(siteI18n.t('Backup exceeds the 512 MiB browser limit.'));
    if (selected.length===1 && selected[0].name.toLowerCase().endsWith('.json')) {
      const old=JSON.parse(decoder.decode(new Uint8Array(await selected[0].arrayBuffer())));
      if (!old || old.format!=='jiaqi-photo-journal-metadata' || old.version!==1 || old.includes_images!==false ||
        !Array.isArray(old.cloud_photos)) throw new Error(siteI18n.t('Unsupported metadata backup.'));
      if (old.source?.project_url!==source.project_url || old.source?.bucket!==source.bucket) throw new Error(siteI18n.t('Backup belongs to a different project.'));
      const records=old.cloud_photos.map(photo=>({...photo,location_country_code:photo.location_country_code ?? null}));
      validateRecords(records);
      return {records,files:null,get:async()=>null,exportedAt:old.exported_at,partCount:0};
    }
    if (selected.some(file=>file.name.toLowerCase().endsWith('.json'))) {
      throw new Error(siteI18n.t('Select ZIP volumes only, or one legacy metadata JSON file.'));
    }
    const volumes=[];
    let legacy=null;
    for (const file of selected) {
      const {entries,total,manifest}=await readZip(file);
      if (!manifest || manifest.format!=='jiaqi-photo-journal-full' ||
        manifest.source?.project_url!==source.project_url || manifest.source?.bucket!==source.bucket ||
        !Array.isArray(manifest.files)) throw new Error(siteI18n.t('Unsupported backup or different project.'));
      if (manifest.version===1) {
        if (selected.length!==1 || legacy) throw new Error(siteI18n.t('Do not mix legacy backups and ZIP volumes.'));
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
        legacy={records:manifest.photos,files:verified,exportedAt:manifest.exported_at};
        continue;
      }
      if (manifest.version!==2 || !/^[0-9a-f-]{36}$/i.test(manifest.backup_id || '') ||
        !Number.isInteger(manifest.part_index) || manifest.part_index<1 ||
        typeof manifest.last_part!=='boolean' || (manifest.part_index===1?!Array.isArray(manifest.photos):manifest.photos!==null) ||
        total>maxVolumeBytes || file.size>maxVolumeBytes) {
        throw new Error(siteI18n.t('Invalid or oversized backup volume.'));
      }
      const listed=new Set();
      for (const item of manifest.files) {
        if (!item || typeof item.path!=='string' || !Object.hasOwn(entries,item.path) || listed.has(item.path)) {
          throw new Error(siteI18n.t('Invalid backup image entry.'));
        }
        const data=entries[item.path];
        if (!data || !Number.isInteger(item.size) || item.size!==data.length ||
          !/^[0-9a-f]{64}$/.test(item.sha256 || '') || await digest(data)!==item.sha256) {
          throw new Error(`${siteI18n.t('Backup image failed verification')}: ${item.path}`);
        }
        if (data.length<3 || data[0]!==0xff || data[1]!==0xd8 || data[2]!==0xff) {
          throw new Error(`${siteI18n.t('Invalid JPEG image')}: ${item.path}`);
        }
        listed.add(item.path);
      }
      if (listed.size+1!==Object.keys(entries).length) throw new Error(siteI18n.t('Backup contains unlisted files.'));
      volumes.push({file,manifest,paths:[...listed]});
    }
    if (legacy) {
      for (const photo of legacy.records) {
        for (const path of cloudPaths(photo)) if (!legacy.files.has(`cloud/${path}`)) throw new Error(`${siteI18n.t('Backup is missing image')}: ${path}`);
        if (photo.bundled_filename && !legacy.files.has(`bundled/${photo.bundled_filename}`)) throw new Error(`${siteI18n.t('Backup is missing image')}: ${photo.bundled_filename}`);
      }
      return {...legacy,get:async path=>legacy.files.get(path),partCount:1};
    }
    if (!volumes.length) throw new Error(siteI18n.t('Invalid or incomplete backup volumes.'));
    volumes.sort((a,b)=>a.manifest.part_index-b.manifest.part_index);
    const first=volumes[0].manifest, last=volumes[volumes.length-1].manifest;
    if (first.part_index!==1 || !last.last_part ||
      volumes.some((volume,index)=>volume.manifest.part_index!==index+1 ||
        volume.manifest.backup_id!==first.backup_id || volume.manifest.exported_at!==first.exported_at ||
        volume.manifest.source?.project_url!==first.source.project_url || volume.manifest.source?.bucket!==first.source.bucket ||
        volume.manifest.last_part!==(index===volumes.length-1))) {
      throw new Error(siteI18n.t('Backup volumes are missing, duplicated, or from different backups.'));
    }
    const records=first.photos;
    validateRecords(records);
    const files=new Map();
    volumes.forEach((volume,index)=>{
      for (const path of volume.paths) {
        if (files.has(path)) throw new Error(siteI18n.t('Backup contains duplicate image entries.'));
        files.set(path,index);
      }
    });
    if (files.size>maxFiles) throw new Error(siteI18n.t('Backup contains too many files.'));
    for (const photo of records) {
      for (const path of cloudPaths(photo)) if (!files.has(`cloud/${path}`)) throw new Error(`${siteI18n.t('Backup is missing image')}: ${path}`);
      if (photo.bundled_filename && !files.has(`bundled/${photo.bundled_filename}`)) throw new Error(`${siteI18n.t('Backup is missing image')}: ${photo.bundled_filename}`);
    }
    let cachedIndex=-1, cachedEntries=null;
    const get=async path=>{
      const index=files.get(path);
      if (index===undefined) return null;
      if (cachedIndex!==index) {
        cachedEntries=(await readZip(volumes[index].file)).entries;
        cachedIndex=index;
      }
      return cachedEntries[path] || null;
    };
    return {records,files,get,exportedAt:first.exported_at,partCount:volumes.length};
  }
  return {createVolumes,read,digest,bundledBytes,cloudPaths,variant,maxVolumeBytes};
})();

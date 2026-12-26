// Author: Jiaqi LI
function captureDate(photo) {
  const value = String(photo.date || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000-')) return '';
  const date = new Date(value+'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10)===value?value:'';
}
function slideshowPhotos(records=cloud.photos()) {
  return records.filter(photo=>!photo.image_error)
    .sort((first,second)=>captureDate(second).localeCompare(captureDate(first)));
}
const cloud = (() => {
  const projectURL = 'https://ejvwbttrqakzgzjshlqq.supabase.co';
  const publicKey = 'sb_publishable_issq46V57uqVqUTAxMbiKw_D3keQ7so';
  const adminUID = 'cf2eda19-9dac-4e1e-bd05-89e093147526';
  const bucket = 'portfolio-images';
  const photoRatingTokenKey = 'jiaqi-photo-rating-voter';
  const publicColumns = 'id,title,category,tags,location,taken_on,bundled_filename,storage_path,edited_storage_path,edited_image_variants,published,sort_order,created_at,image_variants,location_status,location_latitude,location_longitude';
  const adminColumns = `${publicColumns},edit_version,edit_adjustments`;
  let client;
  let user = null;
  let publicRows = [];
  let publicPhotoStatus = 'loading';
  let adminRows = [];
  let busy = false;
  let ready = false;
  let message = '';
  let selectedId = '';
  let newlyUploadedId = '';
  let imageEditorSource = null;
  let loadVersion = 0;
  let lastPublicRead = -Infinity;
  let automaticRead = null;
  let adminSnapshot = '';
  let started = false;
  let restorePreview = null;
  let resolveAuthReady;
  const authReady = new Promise(resolve => { resolveAuthReady = resolve; });
  let authInitRequest = null;
  let adminToolsRequest = null;
  const loadedScripts = new Map();
  const signedImages = new Map();
  const imageSessionKey = 'jiaqi-public-previews-v1';
  const imageReuseMs = 240000;
  const mapScript = 'assets/js/map.js?v=lunar-drag-1';

  function loadScript(src) {
    const url = new URL(src, document.baseURI).href;
    if (!loadedScripts.has(url)) {
      loadedScripts.set(url, new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = url;
        script.onload = resolve;
        script.onerror = () => {
          loadedScripts.delete(url);
          reject(new Error(`Could not load script: ${src}`));
        };
        document.head.append(script);
      }));
    }
    return loadedScripts.get(url);
  }
  function ensureMap() {
    return globalThis.siteMap ? Promise.resolve() : loadScript(mapScript);
  }
  function mountConnect(admin,refreshGuestbook=false) {
    const mount = (root,name,src,failure)=>{
      if (!root) return;
      const attach = ()=>{
        if (!root.isConnected) return;
        if (admin) {
          globalThis[name].mountAdmin(root);
          globalThis[name].setAdminBusy(busy);
        } else globalThis[name].mountPublic(root,refreshGuestbook);
      };
      if (globalThis[name]) return attach();
      loadScript(src).then(attach).catch(error=>{
        console.error(failure,error);
        if (!root.isConnected) return;
        root.removeAttribute('aria-labelledby');
        root.setAttribute('role','status');
        root.textContent=siteI18n.t(failure);
      });
    };
    mount($(admin?'#contact-admin':'#contact-form-panel'),'siteContact','assets/js/contact.js?v=connect-unified-1',
      'Contact form is temporarily unavailable. Please try again later.');
    mount($(admin?'#guestbook-admin':'#guestbook'),'siteGuestbook','assets/js/guestbook.js?v=connect-unified-3',
      'Guestbook is unavailable. Please reload.');
  }
  function hasStoredAuthSession() {
    try {
      const prefix = `sb-${new URL(projectURL).hostname.split('.')[0]}-auth-token`;
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith(prefix) && localStorage.getItem(key)) return true;
      }
    } catch {}
    return false;
  }
  function ensureAdminTools() {
    if (globalThis.fflate && globalThis.siteLocations && globalThis.siteBackup && globalThis.siteMap) return Promise.resolve();
    if (!adminToolsRequest) {
      adminToolsRequest = Promise.all([
        ensureMap(),
        globalThis.fflate ? Promise.resolve() : loadScript('vendor/fflate-0.8.2.min.js'),
        globalThis.siteLocations ? Promise.resolve() : loadScript('assets/js/locations.js?v=country-codes-2'),
        globalThis.siteBackup ? Promise.resolve() : loadScript('assets/js/backup.js?v=backup-8'),
        globalThis.siteChangelog ? Promise.resolve() : loadScript('assets/js/changelog.js?v=metro-1')
      ]).catch(error => {
        adminToolsRequest = null;
        throw error;
      });
    }
    return adminToolsRequest;
  }
  function initAuth() {
    if (authInitRequest) return authInitRequest;
    authInitRequest = (async () => {
      try {
        if (!globalThis.supabase) await loadScript('vendor/supabase-2.57.4.js');
        if (!globalThis.supabase) throw new Error('Supabase library could not load. Check your connection and reload.');
        client = supabase.createClient(projectURL,publicKey,{
          auth:{detectSessionInUrl:false},
          global:{fetch:(url,options)=>fetch(url,{...options,signal:options?.signal || AbortSignal.timeout(20000)})}
        });
        const {data,error} = await client.auth.getSession();
        fail(error);
        user = data.session?.user || null;
        client.auth.onAuthStateChange((_event,session)=>{
          const previous = user?.id;
          user = session?.user || null;
          if (previous !== user?.id) {
            globalThis.siteGuestbook?.resetAdmin();
            globalThis.siteContact?.resetAdmin();
            adminRows = [];
            restorePreview = null;
            selectedId = '';
            newlyUploadedId = '';
            if (!busy) setTimeout(()=>action(async()=>{await refresh(isAdmin());}),0);
          }
        });
      } catch (error) {
        authInitRequest = null;
        message = error.message;
        console.error('Cloud initialization failed:',error);
      } finally {
        ready = true;
        resolveAuthReady();
      }
    })();
    return authInitRequest;
  }
  const pendingImages = new Map();
  const imageSignQueue = new Map();
  let imageSignScheduled = false;

  const isAdmin = () => user?.id === adminUID;
  const fail = error => {
    if (error) {
      const failure=new Error(error.message);
      failure.code=error.code;
      throw failure;
    }
  };
  function imageFailure(id,error) {
    console.error('Cloud image request failed:',error);
    for (const photo of [...publicRows,...adminRows]) {
      if (photo.id!==id) continue;
      photo.image_error=true;
      for (const path of [photo.storage_path,photo.edited_storage_path].filter(Boolean)) {
        signedImages.delete(path);
        signedImages.delete(variantPath(path,'thumb'));
        signedImages.delete(variantPath(path,'display'));
      }
    }
    status(siteI18n.t('Some images are unavailable. Other photographs are still accessible.'),true);
  }
  function status(text, retry = false, loading = false) {
    const target = $('#cloud-status');
    target.toggleAttribute('data-loading',loading);
    target.replaceChildren(document.createTextNode(text));
    if (retry) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'button button-outline';
      button.textContent = siteI18n.t('Retry');
      button.addEventListener('click',()=>recover(true));
      target.append(' ',button);
    }
  }
  function photos(records=publicRows) {
    return records.filter(photo=>photo.published)
      .sort((a,b) => a.sort_order - b.sort_order || a.id.localeCompare(b.id));
  }
  async function publicRequest(path, body) {
    const response = await fetch(projectURL + path,{
      method:body ? 'POST' : 'GET',
      headers:{apikey:publicKey,'Content-Type':'application/json'},
      body:body ? JSON.stringify(body) : undefined,
      signal:AbortSignal.timeout(20000)
    });
    const data = await response.json();
    if (!response.ok) {
      const error=new Error(data.message || data.error || `Cloud request failed (${response.status}).`);
      error.code=data.code;
      error.status=response.status;
      throw error;
    }
    return data;
  }
  function guestbookParameters(published,cursor,limit) {
    return {
      p_published:published,
      p_before_created_at:cursor?.created_at || null,
      p_before_id:cursor?.id || null,
      p_limit:limit
    };
  }
  function checkGuestbookPage(data,published,limit) {
    if (!Array.isArray(data) || data.length>limit || data.some(entry=>
      !entry || typeof entry.id!=='string' || typeof entry.display_name!=='string' ||
      typeof entry.message!=='string' || typeof entry.created_at!=='string' ||
      !Number.isFinite(Date.parse(entry.created_at)) || typeof entry.published!=='boolean' ||
      published!==null && entry.published!==published ||
      (entry.published ? typeof entry.approved_at!=='string' || !Number.isFinite(Date.parse(entry.approved_at)) : entry.approved_at!==null)
    )) throw new Error('Invalid guestbook response.');
    return data;
  }
  async function guestbookPublicPage(cursor=null) {
    const data=await publicRequest('/rest/v1/rpc/portfolio_guestbook_page',guestbookParameters(true,cursor,11));
    return checkGuestbookPage(data,true,11);
  }
  async function guestbookSubmit(name,message) {
    const data=await publicRequest('/rest/v1/rpc/portfolio_submit_guestbook',{p_name:name,p_message:message});
    if (data?.status!=='pending') throw new Error('The guestbook submission could not be confirmed.');
  }
  function contactParameters(unreadOnly,cursor,limit) {
    return {
      p_unread_only:unreadOnly,
      p_before_created_at:cursor?.created_at || null,
      p_before_id:cursor?.id || null,
      p_limit:limit
    };
  }
  function checkContactPage(data,limit) {
    if (!Array.isArray(data) || data.length>limit || data.some(entry=>
      !entry || typeof entry.id!=='string' || typeof entry.sender_name!=='string' ||
      typeof entry.sender_email!=='string' || typeof entry.subject!=='string' ||
      typeof entry.message!=='string' || typeof entry.created_at!=='string' ||
      !Number.isFinite(Date.parse(entry.created_at)) ||
      (entry.read_at!==null && (typeof entry.read_at!=='string' || !Number.isFinite(Date.parse(entry.read_at))))
    )) throw new Error('Invalid contact inquiry response.');
    return data;
  }
  function failContact(error) {
    if (error && ['PGRST202','42883'].includes(error.code)) {
      throw new Error('Database update required: run the contact inquiries migration before using this feature.');
    }
    fail(error);
  }
  async function contactSubmit(name,email,subject,message) {
    try {
      const data=await publicRequest('/rest/v1/rpc/portfolio_submit_contact_inquiry',{
        p_name:name,p_email:email,p_subject:subject,p_message:message
      });
      if (data?.status!=='received') throw new Error('The inquiry submission could not be confirmed.');
    } catch (error) {
      if (['PGRST202','42883'].includes(error?.code)) {
        throw new Error('Database update required: run the contact inquiries migration before using this feature.');
      }
      throw error;
    }
  }
  async function contactAdminPage(unreadOnly,cursor=null,limit=11) {
    requireAdmin();
    const {data,error}=await client.rpc('portfolio_contact_inquiries_page',contactParameters(unreadOnly,cursor,limit));
    failContact(error);
    requireAdmin();
    return checkContactPage(data,limit);
  }
  async function contactManage(id,operation) {
    requireAdmin();
    const {data,error}=await client.rpc('portfolio_manage_contact_inquiry',{p_id:id,p_action:operation});
    failContact(error);
    if (data?.action!==operation) throw new Error('The inquiry action could not be confirmed.');
  }
  function photoRatingToken() {
    let token=localStorage.getItem(photoRatingTokenKey);
    if (token && /^[0-9a-f]{64}$/.test(token)) return token;
    const bytes=crypto.getRandomValues(new Uint8Array(32));
    token=Array.from(bytes,byte=>byte.toString(16).padStart(2,'0')).join('');
    localStorage.setItem(photoRatingTokenKey,token);
    return token;
  }
  function checkPhotoRating(data) {
    if (!data || data.rating!==null && (!Number.isInteger(data.rating) || data.rating<1 || data.rating>5) ||
      data.count!==null && (!Number.isInteger(data.count) || data.count<5) ||
      data.average!==null && (!Number.isFinite(Number(data.average)) || Number(data.average)<1 || Number(data.average)>5) ||
      (data.count===null)!==(data.average===null) ||
      data.rating===null && (data.count!==null || data.average!==null)) {
      throw new Error('Invalid photograph rating response.');
    }
    return {rating:data.rating,count:data.count,average:data.average===null?null:Number(data.average)};
  }
  async function photoRatingRequest(name,parameters) {
    try {
      const data=await publicRequest(`/rest/v1/rpc/${name}`,parameters);
      return checkPhotoRating(data);
    } catch (error) {
      if (['PGRST202','42883'].includes(error?.code)) {
        throw new Error('Community ratings are not configured yet. Please try again later.');
      }
      throw error;
    }
  }
  async function getPhotoRating(photoId) {
    const token=localStorage.getItem(photoRatingTokenKey);
    if (!token) return {rating:null,count:null,average:null};
    if (!/^[0-9a-f]{64}$/.test(token)) throw new Error('Invalid saved rating credential.');
    return photoRatingRequest('portfolio_photo_rating',{p_photo_id:photoId,p_token:token});
  }
  async function submitPhotoRating(photoId,rating) {
    if (!Number.isInteger(rating) || rating<1 || rating>5) throw new Error('Invalid photograph rating.');
    return photoRatingRequest('portfolio_submit_photo_rating',{
      p_photo_id:photoId,p_token:photoRatingToken(),p_rating:rating
    });
  }
  function failGuestbook(error) {
    if (error && ['PGRST202','42883'].includes(error.code)) {
      throw new Error('Database update required: run the guestbook migration before using this feature.');
    }
    fail(error);
  }
  async function guestbookAdminPage(published,cursor=null,limit=11) {
    requireAdmin();
    const {data,error}=await client.rpc('portfolio_guestbook_page',guestbookParameters(published,cursor,limit));
    failGuestbook(error);
    requireAdmin();
    return checkGuestbookPage(data,published,limit);
  }
  async function guestbookModerate(id,operation) {
    requireAdmin();
    const {data,error}=await client.rpc('portfolio_moderate_guestbook',{p_id:id,p_action:operation});
    failGuestbook(error);
    if (data?.action!==operation) throw new Error('The guestbook action could not be confirmed.');
  }
  async function guestbookRevision() {
    requireAdmin();
    const {data,error}=await client.rpc('portfolio_guestbook_revision');
    failGuestbook(error);
    requireAdmin();
    if (typeof data!=='string' || !/^\d+$/.test(data)) throw new Error('The guestbook backup version is unavailable.');
    return data;
  }
  async function guestbookRestore(entries) {
    requireAdmin();
    const {data,error}=await client.rpc('portfolio_restore_guestbook',{p_entries:entries});
    failGuestbook(error);
    if (!Number.isInteger(data?.restored) || !Number.isInteger(data?.skipped) ||
      data.restored<0 || data.skipped<0 || data.restored+data.skipped!==entries.length) {
      throw new Error('The guestbook restore result could not be confirmed.');
    }
    return data;
  }
  async function rows(api, includeUnpublished = false) {
    const result = [];
    let offset=0;
    let includeCountryCode=true;
    for (;;) {
      const columns = (includeUnpublished ? adminColumns : publicColumns)+(includeCountryCode?',location_country_code':'');
      let data;
      try {
        const response = api ? await api.from('portfolio_photos').select(columns)
          .order('sort_order').order('id').range(offset,offset+99) : {
            data:await publicRequest(`/rest/v1/portfolio_photos?select=${columns}&published=eq.true&order=sort_order.asc,id.asc&limit=100&offset=${offset}`)
          };
        fail(response.error);
        data=response.data;
      } catch (error) {
        if (!includeCountryCode || !['42703','PGRST204'].includes(error.code) || !error.message.includes('location_country_code')) throw error;
        console.warn('Country code migration is missing; existing locations will use name matching.',error);
        includeCountryCode=false;
        result.length=0;
        offset=0;
        continue;
      }
      result.push(...data);
      if (data.length < 100) break;
      offset+=100;
    }
    return result;
  }
  function decoratePhotos(records) {
    return records.map(row => ({
      ...row,image:row.bundled_filename || '',url:'',
      thumbnail_url:'',display_url:'',image_error:false,
      date:row.taken_on || '',created:Date.parse(row.created_at)
    }));
  }
  function publicPreviewPaths(records=publicRows) {
    const paths = new Set();
    for (const photo of records) {
      if (!photo.published || photo.image_error) continue;
      const path = photo.edited_storage_path || photo.storage_path;
      const variants = photo.edited_storage_path ? photo.edited_image_variants : photo.image_variants;
      if (!variants || !path?.endsWith('.jpg')) continue;
      paths.add(variantPath(path,'thumb'));
      paths.add(variantPath(path,'display'));
    }
    return paths;
  }
  // Keep the browser's HTTP cache key stable across reloads, not a separate copy of the bytes.
  window.addEventListener('pagehide',()=>{
    if (publicPhotoStatus!=='ready' || isAdmin()) return;
    const allowed = publicPreviewPaths();
    const now = Date.now();
    const entries = [...signedImages].filter(([path,item])=>
      item.public && item.expiresAt>now && allowed.has(path)).slice(-100);
    try {
      if (entries.length) sessionStorage.setItem(imageSessionKey,JSON.stringify(entries));
      else sessionStorage.removeItem(imageSessionKey);
    } catch (error) {
      console.warn('Could not save the photograph session cache:',error);
    }
  });
  function restorePublicPreviews(records) {
    try {
      const raw = sessionStorage.getItem(imageSessionKey);
      if (!raw) return;
      sessionStorage.removeItem(imageSessionKey);
      if (isAdmin()) return;
      const allowed = publicPreviewPaths(records);
      const now = Date.now();
      for (const [path,item] of JSON.parse(raw).slice(-100)) {
        if (!allowed.has(path) || !Number.isFinite(item?.expiresAt) ||
            item.expiresAt<=now || item.expiresAt>now+imageReuseMs) continue;
        const prefix = `${projectURL}/storage/v1/object/sign/${bucket}/${path}?token=`;
        if (typeof item.url==='string' && item.url.startsWith(prefix)) {
          signedImages.set(path,{url:item.url,expiresAt:item.expiresAt,public:true});
        }
      }
    } catch (error) {
      console.warn('Could not restore the photograph session cache:',error);
    }
  }
  async function signPublicImages(paths) {
    const sign = ()=>publicRequest(`/storage/v1/object/sign/${bucket}`,{paths,expiresIn:300});
    try {
      return await sign();
    } catch (error) {
      if (!(error instanceof TypeError || error.status>=500) || navigator.onLine===false) throw error;
      await new Promise(resolve=>setTimeout(resolve,300));
      return sign();
    }
  }
  function scheduleImageSigning() {
    if (imageSignScheduled) return;
    imageSignScheduled = true;
    queueMicrotask(async()=>{
      imageSignScheduled = false;
      const entries=[...imageSignQueue].slice(0,100);
      entries.forEach(([path])=>imageSignQueue.delete(path));
      const paths=entries.map(([path])=>path);
      const adminRequest = isAdmin() && Boolean(client);
      const expiresAt = Date.now()+imageReuseMs;
      try {
        let items;
        if (adminRequest) {
          const {data,error}=await client.storage.from(bucket).createSignedUrls(paths,300);
          fail(error);
          items=data;
        } else {
          items=(await signPublicImages(paths))
            .map(item=>({...item,signedUrl:item.signedURL ? projectURL+'/storage/v1'+item.signedURL : ''}));
        }
        const byPath=new Map(items.map(item=>[item.path,item]));
        for (const [path,request] of entries) {
          const item=byPath.get(path);
          if (!item || item.error || !item.signedUrl) {
            request.reject(new Error(item?.error || `Could not sign image ${path}.`));
            continue;
          }
          const url=item.signedUrl;
          signedImages.set(path,{url,expiresAt,public:!adminRequest});
          request.resolve(url);
        }
      } catch (error) {
        entries.forEach(([,request])=>request.reject(error));
      } finally {
        paths.forEach(path=>pendingImages.delete(path));
        if (imageSignQueue.size) scheduleImageSigning();
      }
    });
  }
  async function resolveImage(id, variant = 'original', failedURL = '') {
    if (!['original','thumb','display'].includes(variant)) throw new Error(`Unsupported image variant: ${variant}`);
    const photo = [...publicRows,...adminRows].find(row=>row.id===id);
    if (!photo) throw new Error(`Cloud photograph is unavailable: ${id}`);
    const path = photo.edited_storage_path || photo.storage_path;
    if (!path) throw new Error(`Cloud photograph is unavailable: ${id}`);
    const hasVariants=photo.edited_storage_path ? photo.edited_image_variants : photo.image_variants;
    const imagePath = variant==='original' || !hasVariants ? path : variantPath(path,variant);
    if (failedURL && signedImages.get(imagePath)?.url===failedURL) signedImages.delete(imagePath);
    return resolveStoragePath(imagePath);
  }
  async function resolveOriginalImage(id) {
    const photo=[...publicRows,...adminRows].find(row=>row.id===id);
    if (!photo?.storage_path) throw new Error(`Original cloud photograph is unavailable: ${id}`);
    return resolveStoragePath(photo.storage_path);
  }
  async function resolveStoragePath(path) {
    const cached = signedImages.get(path);
    if (cached && cached.expiresAt>Date.now()) return cached.url;
    if (pendingImages.has(path)) return pendingImages.get(path);
    const pending=new Promise((resolve,reject)=>imageSignQueue.set(path,{resolve,reject}));
    pendingImages.set(path,pending);
    scheduleImageSigning();
    return pending;
  }
  let firstImage;
  function presentFirstImage() {
    const stage=document.querySelector('#startup-photo');
    if (!stage || started || !firstImage?.naturalWidth || (location.hash.split('?')[0] || '#/')!=='#/') return;
    stage.querySelector('.slide-open').replaceChildren(firstImage);
    stage.hidden=false;
    window.addEventListener('hashchange',()=>{stage.hidden=true;},{once:true});
  }
  async function warmHomePhoto(records) {
    const photo=slideshowPhotos(photos(records))[0];
    const path=photo?.edited_storage_path || photo?.storage_path;
    if (!path || !(photo.edited_storage_path ? photo.edited_image_variants : photo.image_variants)) return;
    const url=await resolveStoragePath(variantPath(path,'display'));
    if (started || (location.hash.split('?')[0] || '#/')!=='#/') return;
    firstImage=new Image();
    firstImage.alt=photo.title;
    firstImage.dataset.photoId=photo.id;
    firstImage.fetchPriority='high';
    firstImage.decoding='async';
    firstImage.addEventListener('load',()=>{
      if (document.readyState==='loading') document.addEventListener('readystatechange',presentFirstImage,{once:true});
      else presentFirstImage();
    },{once:true});
    firstImage.src=url;
  }
  function takeFirstImage(url) {
    const image=firstImage;
    firstImage=null;
    return image?.src===url ? image : null;
  }
  async function edgeGallery() {
    const response=await fetch('/api/home-photos',{cache:'no-store',signal:AbortSignal.timeout(4500)});
    if (!response.ok) throw new Error(`Home request returned ${response.status}`);
    const {records,preview}=await response.json();
    if (!Array.isArray(records) || records.some(row=>row?.published!==true)) throw new Error('Invalid public gallery');
    return {records,preview};
  }
  async function firstPublicRead() {
    if (location.protocol!=='https:' || (location.hash.split('?')[0] || '#/')!=='#/') return rows(null);
    try {
      if (sessionStorage.getItem(imageSessionKey)) return rows(null);
    } catch (error) {
      console.warn('Cannot check saved previews:',error);
    }
    const start=Date.now();
    // A slow edge route should not add a full timeout before the direct read.
    let timer;
    let beginDirect;
    const direct=new Promise(resolve=>{
      beginDirect=resolve;
      timer=setTimeout(resolve,1000);
    }).then(async()=>({records:await rows(null)}));
    const edge=edgeGallery().catch(error=>{
      console.warn('Home acceleration unavailable; reading directly:',error);
      beginDirect();
      throw error;
    });
    const {records,preview}=await Promise.any([edge,direct]).finally(()=>clearTimeout(timer));
    if (preview && !isAdmin()) {
      const first=slideshowPhotos(photos(decoratePhotos(records)))[0];
      const {path,signedURL,ageMs}=preview;
      if (first && publicPreviewPaths([first]).has(path) && path.endsWith('-display.jpg') &&
          Number.isFinite(ageMs) && ageMs>=0 && ageMs<180000 &&
          typeof signedURL==='string' && signedURL.startsWith(`/object/sign/${bucket}/${path}?token=`)) {
        signedImages.set(path,{url:projectURL+'/storage/v1'+signedURL,expiresAt:start+imageReuseMs-ageMs,public:true});
      }
    }
    return records;
  }
  // A fast metadata response can start the hero download while the UI scripts are still in flight.
  let firstRead = firstPublicRead().then(data=>{
    const published=decoratePhotos(data);
    restorePublicPreviews(published);
    if (!started && (location.hash.split('?')[0] || '#/')==='#/') {
      warmHomePhoto(published).catch(error=>console.warn('Early photograph request failed:',error));
    }
    return {published};
  }).catch(error=>({error}));
  async function refresh(includeAdmin = false) {
    const version = ++loadVersion;
    const initial = firstRead;
    firstRead = null;
    let published;
    try {
      const result = initial ? await initial : null;
      if (result?.error) throw result.error;
      published = result ? result.published : decoratePhotos(await rows(null));
    } catch (error) {
      if (version !== loadVersion) return;
      throw error;
    }
    if (version !== loadVersion) return;
    const metadata = records=>JSON.stringify(records.map(({url,thumbnail_url,display_url,...photo})=>photo));
    const changed = metadata(publicRows)!==metadata(published);
    const initialLoad = publicPhotoStatus!=='ready';
    publicRows = published;
    lastPublicRead = performance.now();
    if (initialLoad && !initial) restorePublicPreviews(published);
    publicPhotoStatus = 'ready';
    status(published.some(photo=>photo.image_error)?siteI18n.t('Some images are unavailable. Other photographs are still accessible.'):'',published.some(photo=>photo.image_error));
    if (!route().isAdmin) {
      const openPhoto = $('#photo-dialog').open ? activePhotoId : null;
      refreshPublicView(changed || initialLoad);
      if (openPhoto && !allPhotos().some(photo => photo.id === openPhoto)) $('#photo-dialog').close();
      else if (openPhoto && changed) showPhoto(openPhoto,false,$('#photo-dialog').dataset.sequence==='carousel');
    }
    if (includeAdmin && isAdmin()) {
      const administrator = user.id;
      let managed;
      try {
        managed = decoratePhotos(await rows(client,true));
      } catch (error) {
        if (version !== loadVersion) return;
        throw error;
      }
      if (version === loadVersion && user?.id === administrator) {
        adminRows = managed;
        if (managed.some(photo=>photo.image_error)) status(siteI18n.t('Some images are unavailable. Other photographs are still accessible.'),true);
      }
    }
  }
  function autoRefresh() {
    if (automaticRead) return automaticRead;
    const pending = recover().finally(()=>{
      if (automaticRead===pending) automaticRead=null;
    });
    automaticRead=pending;
    return pending;
  }
  async function recover(showLoading = false) {
    if (busy) return;
    if (showLoading) status(siteI18n.t('Loading published photographs...'),false,true);
    try {
      await refresh(isAdmin());
      if (globalThis.retryCloudPhotoImages) globalThis.retryCloudPhotoImages();
    }
    catch (error) {
      console.error('Cloud refresh failed:',error);
      lastPublicRead = -Infinity;
      status(siteI18n.t('Cloud photographs could not refresh. Please retry.') + ' ' + error.message,true);
      if (publicPhotoStatus==='loading') {
        publicPhotoStatus = 'failed';
        if ($('#photo-grid')) renderGrid();
      }
    }
  }
  function editor() {
    const photo = adminRows.find(row => row.id === selectedId);
    if (!photo) return '';
    const categoryField=photo.id===newlyUploadedId
      ? `<input type="hidden" name="category" value="${escapeHTML(photo.category)}">`
      : `<label>Category<select name="category">${categories.filter(c=>c.id!=='all').map(c=>`<option value="${c.id}" ${c.id===photo.category?'selected':''}>${c.name}</option>`).join('')}</select></label>`;
    return `${imageEditor(photo)}<form id="cloud-edit" class="admin-form">
      <h2>Edit photograph</h2>
      <label>Title<input name="title" maxlength="80" required value="${escapeHTML(photo.title)}"><small data-i18n="English title capitalization is corrected when you leave this field.">English title capitalization is corrected when you leave this field.</small></label>
      ${categoryField}
      ${tagPicker(photo.tags)}
      ${siteLocations.markup(photo,adminRows)}
      <label>Date taken<input name="taken_on" type="date" value="${escapeHTML(photo.date)}"></label>
      <input name="expected_edit_version" type="hidden" value="${escapeHTML(photo.edit_version ?? '')}">
      <details class="admin-order-advanced"><summary>Advanced ordering</summary><label>Display order (lower comes first)<input name="sort_order" type="number" step="1" min="-2147483648" max="2147483647" required value="${photo.sort_order}"></label><input name="expected_sort_order" type="hidden" value="${photo.sort_order}"><p id="order-status" role="status"></p></details>
      <label class="admin-check"><input name="published" type="checkbox" ${photo.published?'checked':''}>Published (visible in the public collection)</label>
      ${photo.bundled_filename ? '<p>Unpublishing removes this work from galleries, search and the collection carousel, but its image file remains accessible by direct URL on Netlify. Permanent deletion is not available here.</p>' : ''}
      <div class="admin-actions"><button class="button button-dark" type="submit">Save changes</button><button class="button button-outline" type="button" data-admin-action="cancel">Cancel</button></div>
      ${!photo.bundled_filename ? '<button class="button button-outline" type="button" data-admin-action="delete">Delete photograph permanently</button>' : ''}
    </form>`;
  }
  const adjustmentDefaults={brightness:0,contrast:0,highlights:0,shadows:0,blackWhite:100,cropLeft:0,cropTop:0,cropRight:0,cropBottom:0,rotation:0,flipHorizontal:false,flipVertical:false};
  const lastAdjustmentKey='jiaqi-photo-last-image-adjustment';
  let temporaryImageAdjustment=null;
  function normalizeAdjustments(value={}) {
    if (!value || typeof value!=='object' || Array.isArray(value)) value={};
    const result={...adjustmentDefaults};
    for (const [name,base] of Object.entries(adjustmentDefaults)) {
      if (typeof base==='boolean') result[name]=value[name]===true;
      else if (name==='rotation') result[name]=[0,90,180,270].includes(Number(value[name]))?Number(value[name]):0;
      else {
        const number=Number(value[name]);
        const minimum=name.startsWith('crop')?0:name==='blackWhite'?0:-50;
        const maximum=name.startsWith('crop')?45:name==='blackWhite'?100:50;
        result[name]=Number.isFinite(number)?Math.max(minimum,Math.min(maximum,Math.round(number))):base;
      }
    }
    return result;
  }
  function readLastImageAdjustment() {
    if (temporaryImageAdjustment) return temporaryImageAdjustment;
    try {
      const stored=localStorage.getItem(lastAdjustmentKey);
      if (stored!==null) {
        const value=JSON.parse(stored);
        if (!value || typeof value!=='object' || Array.isArray(value)) throw new Error('Invalid image adjustment preset.');
        return normalizeAdjustments(value);
      }
    } catch (error) {
      console.warn('Could not read the last image adjustment:',error);
    }
    return null;
  }
  function rememberImageAdjustment(adjustments) {
    try {
      localStorage.setItem(lastAdjustmentKey,JSON.stringify(adjustments));
      temporaryImageAdjustment=null;
    } catch (error) {
      temporaryImageAdjustment=adjustments;
      console.warn('The last image adjustment could not be stored beyond this page:',error);
    }
  }
  function imageEditor(photo) {
    const saved=normalizeAdjustments(photo.edit_adjustments);
    const range=(name,label,min,max,value)=>`<label>${label}<output data-adjustment-output="${name}">${value}</output><input type="range" min="${min}" max="${max}" step="1" name="${name}" data-adjustment="${name}" value="${value}"></label>`;
    const imageURL=photo.storage_path ? '' : `Leica_Photo/${encodeURIComponent(photo.image)}`;
    return `<details class="admin-image-editor" data-image-editor>
      <summary>Adjust photograph</summary>
      <p>Adjustments always start from the preserved original. Save publishes the new image immediately when this photograph is published.</p>
      <div class="admin-image-preview-wrap"><canvas class="admin-image-preview" aria-label="Photograph adjustment preview"></canvas></div>
      <div class="admin-image-controls">
        ${range('brightness','Brightness',-50,50,saved.brightness)}
        ${range('contrast','Contrast',-50,50,saved.contrast)}
        ${range('highlights','Highlights',-50,50,saved.highlights)}
        ${range('shadows','Shadows',-50,50,saved.shadows)}
        ${range('blackWhite','Black and white',0,100,saved.blackWhite)}
        ${range('cropLeft','Crop left',0,45,saved.cropLeft)}
        ${range('cropTop','Crop top',0,45,saved.cropTop)}
        ${range('cropRight','Crop right',0,45,saved.cropRight)}
        ${range('cropBottom','Crop bottom',0,45,saved.cropBottom)}
        <label>Rotation<select name="rotation" data-adjustment="rotation">${[0,90,180,270].map(degrees=>`<option value="${degrees}" ${Number(saved.rotation)===degrees?'selected':''}>${degrees}°</option>`).join('')}</select></label>
        <label class="admin-check"><input type="checkbox" name="flipHorizontal" data-adjustment="flipHorizontal" ${saved.flipHorizontal?'checked':''}>Flip horizontally</label>
        <label class="admin-check"><input type="checkbox" name="flipVertical" data-adjustment="flipVertical" ${saved.flipVertical?'checked':''}>Flip vertically</label>
      </div>
      <div class="admin-actions"><button class="button button-dark" type="button" data-admin-action="save-image">Save image adjustment</button><button class="button button-outline" type="button" data-apply-last-adjustment ${readLastImageAdjustment()?'':'hidden'}>Apply last saved adjustment</button><button class="button button-outline" type="button" data-admin-action="restore-image" ${photo.edited_storage_path?'':'hidden'}>Restore original</button></div>
      <p data-image-editor-status role="status">Loading original photograph…</p>
      ${photo.storage_path?'<p>Cloud original is preserved. The existing upload may already be smaller than your camera original.</p>':'<p>The original bundled file remains unchanged in the website deployment.</p>'}
    </details>
    <img class="admin-image-source" data-image-source data-image-url="${escapeHTML(imageURL)}" alt="" aria-hidden="true">`;
  }
  function readImageAdjustments(form) {
    const result={};
    for (const name of Object.keys(adjustmentDefaults)) {
      const input=form.querySelector(`[name="${CSS.escape(name)}"]`);
      if (!input) continue;
      result[name]=input.type==='checkbox'?input.checked:Number(input.value);
    }
    return normalizeAdjustments(result);
  }
  function writeImageAdjustments(panel,adjustments) {
    panel.querySelectorAll('[data-adjustment]').forEach(input=>{
      if (input.type==='checkbox') input.checked=adjustments[input.name];
      else input.value=adjustments[input.name];
      const output=panel.querySelector(`[data-adjustment-output="${CSS.escape(input.name)}"]`);
      if (output) output.value=input.value;
    });
  }
  function loadImageEditor() {
    const panel=$('#main [data-image-editor]');
    imageEditorSource=null;
    if (!panel) return;
    const photo=adminRows.find(row=>row.id===selectedId);
    const source=new Image();
    source.crossOrigin='anonymous';
    const status=panel.querySelector('[data-image-editor-status]');
    const canvas=panel.querySelector('canvas');
    const previewReady='Preview ready. Changes are not saved until you choose Save image adjustment.';
    const update=()=>{
      if (!source.naturalWidth) return;
      try { drawImageAdjustment(source,canvas,readImageAdjustments(panel),1200); }
      catch (error) {
        console.error('Could not render image adjustment preview:',error);
        status.textContent=error.message;
      }
    };
    source.onload=()=>{
      if (!panel.isConnected) return;
      imageEditorSource=source;
      status.textContent=siteI18n.t(previewReady);
      update();
    };
    source.onerror=()=>{
      status.textContent=siteI18n.t('The original image could not be loaded. Refresh and retry before saving.');
    };
    panel.addEventListener('input',event=>{
      if (!event.target.matches('[data-adjustment]')) return;
      const output=panel.querySelector(`[data-adjustment-output="${CSS.escape(event.target.name)}"]`);
      if (output) output.value=event.target.value;
      if (source.naturalWidth) status.textContent=siteI18n.t(previewReady);
      update();
    });
    panel.addEventListener('change',update);
    panel.querySelector('[data-apply-last-adjustment]').addEventListener('click',()=>{
      const adjustments=readLastImageAdjustment();
      if (!adjustments) {
        status.textContent=siteI18n.t('No last saved adjustment is available.');
        return;
      }
      writeImageAdjustments(panel,adjustments);
      if (source.naturalWidth) status.textContent=siteI18n.t('Last adjustment applied to the preview. Save to keep these changes.');
      update();
    });
    if (photo.storage_path) {
      cloud.resolveOriginalImage(photo.id).then(url=>{source.src=url;}).catch(error=>{
        console.error('Could not load original for image editing:',error);
        status.textContent=`Original image unavailable: ${error.message}`;
      });
    } else {
      source.src=panel.nextElementSibling.dataset.imageUrl;
    }
  }
  function drawImageAdjustment(source,canvas,adjustments,maxDimension) {
    const left=adjustments.cropLeft/100,top=adjustments.cropTop/100;
    const right=adjustments.cropRight/100,bottom=adjustments.cropBottom/100;
    const sx=source.naturalWidth*left,sy=source.naturalHeight*top;
    const sw=source.naturalWidth*(1-left-right),sh=source.naturalHeight*(1-top-bottom);
    const rotated=adjustments.rotation===90 || adjustments.rotation===270;
    const scale=Math.min(1,maxDimension/Math.max(rotated?sh:sw,rotated?sw:sh));
    canvas.width=Math.max(1,Math.round((rotated?sh:sw)*scale));
    canvas.height=Math.max(1,Math.round((rotated?sw:sh)*scale));
    const context=canvas.getContext('2d',{willReadFrequently:true});
    if (!context) throw new Error(siteI18n.t('This browser does not support image editing.'));
    context.save();
    context.translate(canvas.width/2,canvas.height/2);
    context.rotate(adjustments.rotation*Math.PI/180);
    context.scale(adjustments.flipHorizontal?-1:1,adjustments.flipVertical?-1:1);
    context.filter='none';
    context.drawImage(source,sx,sy,sw,sh,-sw*scale/2,-sh*scale/2,sw*scale,sh*scale);
    context.restore();
    const pixels=context.getImageData(0,0,canvas.width,canvas.height);
    const contrast=adjustments.contrast;
    const contrastFactor=(259*(contrast+255))/(255*(259-contrast));
    const saturation=1-adjustments.blackWhite/100;
    for (let index=0;index<pixels.data.length;index+=4) {
      const data=pixels.data;
      const luminance=.2126*data[index]+.7152*data[index+1]+.0722*data[index+2];
      const highlightWeight=(luminance/255)**2;
      const shadowWeight=(1-luminance/255)**2;
      const tone=adjustments.highlights*highlightWeight*.7+adjustments.shadows*shadowWeight*.7;
      const gray=contrastFactor*(luminance-128)+128+adjustments.brightness*1.25+tone;
      for (let channel=0;channel<3;channel++) {
        const contrasted=contrastFactor*(data[index+channel]-128)+128;
        const bright=contrasted+adjustments.brightness*1.25+tone;
        data[index+channel]=Math.max(0,Math.min(255,gray+(bright-gray)*saturation));
      }
    }
    context.putImageData(pixels,0,0);
  }
  function tagPicker(selected = []) {
    const available=[...new Set(adminRows.flatMap(photo=>photo.tags))].sort((first,second)=>first.localeCompare(second,undefined,{sensitivity:'base'}));
    return `<fieldset class="tag-picker"><legend>Tags</legend><label>Tags (comma separated)<input name="tags" maxlength="480" value="${escapeHTML(selected.join(', '))}"></label><label>Find existing tags<input class="tag-search" type="search" autocomplete="off"></label><div class="tag-options">${available.map(tag=>`<label class="tag-option"><input type="checkbox" value="${escapeHTML(tag)}" ${selected.includes(tag)?'checked':''}><span>${escapeHTML(tag)}</span></label>`).join('')}</div></fieldset>`;
  }
  const minorTitleWords=new Set(['a','an','and','as','at','but','by','for','from','if','in','into','like','near','nor','of','off','on','onto','or','over','past','per','plus','so','the','than','to','up','upon','via','with','yet']);
  const titleAcronyms=new Set(['BMW','DJI','DNA','NASA','NYC','TV','UK','USA']);
  const titleWordPattern=/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu;
  function formatEnglishTitle(value) {
    return value.replace(titleWordPattern,(word,offset,text)=>{
      const before=text.slice(0,offset);
      const after=text.slice(offset+word.length);
      const lower=word.toLocaleLowerCase('en-US');
      const phraseStart=!/[\p{L}\p{N}]/u.test(before) || /[:.!?—–]\s*$/u.test(before);
      const titleEnd=!/[\p{L}\p{N}]/u.test(after);
      if (!phraseStart && !titleEnd && minorTitleWords.has(lower)) return lower;
      if (word===word.toLocaleUpperCase('en-US') && titleAcronyms.has(word)) return word;
      if (word!==lower && word!==word.toLocaleUpperCase('en-US')) return word;
      return lower.replace(/^\p{L}/u,letter=>letter.toLocaleUpperCase('en-US'));
    });
  }
  function parseTags(value) {
    return [...new Set(String(value || '').split(/[,，、;；\n#]+/).map(tag=>tag.trim()).filter(Boolean))];
  }
  function mountTagPickers(container) {
    container.querySelectorAll('.tag-picker').forEach(picker=>{
      const input=picker.querySelector('[name="tags"]');
      const search=picker.querySelector('.tag-search');
      const options=[...picker.querySelectorAll('.tag-option')];
      const parse=()=>parseTags(input.value);
      const sync=()=>{
        const selected=parse();
        for (const option of options) option.querySelector('input').checked=selected.includes(option.querySelector('input').value);
      };
      search.addEventListener('input',()=>{
        const query=search.value.trim().toLocaleLowerCase();
        for (const option of options) option.hidden=!option.querySelector('input').value.toLocaleLowerCase().includes(query);
      });
      input.addEventListener('input',sync);
      picker.querySelector('.tag-options').addEventListener('change',event=>{
        if (!event.target.matches('input[type="checkbox"]')) return;
        const tag=event.target.value;
        const tags=parse().filter(item=>item!==tag);
        if (event.target.checked) tags.push(tag);
        const value=tags.join(', ');
        if (value.length>480 || tags.length>12) {
          sync();
          notify(siteI18n.t('Choose up to 12 tags, with 480 characters total.'));
          return;
        }
        input.value=value;
        input.dispatchEvent(new Event('input',{bubbles:true}));
      });
    });
  }
  function adminPhoto(row,index) {
    const moveButton=(direction,boundary)=>{
      const label=direction==='up'?'Move up':'Move down';
      return `<button type="button" class="icon-button" data-admin-action="move-${direction}" data-order-id="${escapeHTML(row.id)}" data-order-boundary="${boundary}" ${boundary?'disabled':''} aria-label="${escapeHTML(siteI18n.t(label)+': '+row.title)}" title="${label}">${icon(direction==='up'?'arrow-up':'arrow-down')}</button>`;
    };
    return `<article class="admin-item">${photoMarkup(row,'thumb','loading="lazy" decoding="async"')}<div><h3>${escapeHTML(row.title)}</h3><p><span>${row.published?'Published':row.bundled_filename?'Unpublished (public image file)':'Unpublished / private draft'}</span> · <span>${escapeHTML(categoryName(row.category))}</span> · <span>Order</span> ${row.sort_order}</p><p class="admin-location">${escapeHTML(row.location)}</p><div class="admin-order-controls"><button class="button button-outline" data-edit-id="${escapeHTML(row.id)}">Edit</button>${moveButton('up',index===0)}${moveButton('down',index===adminRows.length-1)}</div></div></article>`;
  }
  function formSnapshot() {
    return JSON.stringify([...$('#main').querySelectorAll('#cloud-edit input,#cloud-edit select,#cloud-upload input,#cloud-upload select')].filter(input=>!input.closest('.tag-options') && !input.matches('.tag-search') && !['expected_edit_version','expected_sort_order'].includes(input.name)).map(input=>[
      input.name || input.className,
      input.type==='checkbox'?input.checked:input.type==='file'?[...input.files].map(file=>[file.name,file.size,file.lastModified]):input.value
    ]));
  }
  function discardEdits() {
    return !hasUnsavedEdits() || confirm(siteI18n.t('Discard unsaved changes?'));
  }
  function hasUnsavedEdits() {
    return Boolean($('#cloud-edit,#cloud-upload')) &&
      (formSnapshot()!==adminSnapshot || hasUnsavedImageAdjustments());
  }
  function hasUnsavedImageAdjustments() {
    const form=$('#cloud-edit'),photo=adminRows.find(row=>row.id===selectedId);
    if (!form || !photo) return false;
    const current=readImageAdjustments($('#main [data-image-editor]'));
    const saved=normalizeAdjustments(photo.edit_adjustments);
    return JSON.stringify(current)!==JSON.stringify(saved);
  }
  function canLeave() {
    return !busy && discardEdits();
  }
  function orderConflicts(value) {
    return adminRows.filter(row=>row.id!==selectedId && row.sort_order===value);
  }
  function updateOrderStatus() {
    const input=$('#cloud-edit [name="sort_order"]');
    if (!input) return;
    const conflicts=orderConflicts(Number(input.value));
    $('#order-status').textContent=conflicts.length?`${siteI18n.t('Order already used by')}: ${conflicts.map(row=>row.title).join(', ')}. ${siteI18n.t('Saving inserts this photo before that position.')}`:'';
  }
  function renderAdmin() {
    const shell = `<div class="page-shell admin-shell"><div class="page-heading"><div><span class="eyebrow">PRIVATE WORKSPACE</span><h1>Manage photographs</h1></div></div>`;
    let content;
    const needsAuth = !client && !message;
    const needsTools = isAdmin() && (!globalThis.siteLocations || !globalThis.siteBackup || !globalThis.fflate || !globalThis.siteMap);
    if (!ready || needsAuth || needsTools) {
      content = '<p data-admin-loading>Connecting to Supabase...</p>';
      const tasks = [];
      if (needsAuth) tasks.push(initAuth());
      if (needsTools || needsAuth) tasks.push(ensureAdminTools());
      Promise.all(tasks).then(async () => {
        if (isAdmin() && !adminRows.length && !busy) {
          try { await refresh(true); }
          catch (error) { message = error.message; }
        }
        if (route().isAdmin && !hasUnsavedEdits() && !busy) renderAdmin();
      }).catch(error => {
        message = error.message;
        if (!route().isAdmin || hasUnsavedEdits() || busy) return;
        // Do not loop through renderAdmin while a required lazy script is unavailable.
        const pending = $('#main [data-admin-loading]');
        if (pending) {
          pending.setAttribute('role','alert');
          pending.textContent=message;
        }
      });
    } else if (!user) {
      content = `<form id="cloud-login" class="admin-form"><h2>Administrator sign in</h2><label>Email<input name="email" type="email" autocomplete="username" required></label><label>Password<input name="password" type="password" autocomplete="current-password" required></label><button class="button button-dark" type="submit">Sign in</button><p>Registration is closed. Only the configured administrator can edit.</p></form>`;
    } else if (!isAdmin()) {
      content = '<p>This account does not have administrator access.</p><button class="button button-outline" data-admin-action="logout">Sign out</button>';
    } else {
      content = `<div class="admin-actions"><button class="button button-outline" data-admin-action="logout">Sign out</button><button class="button button-outline" data-admin-action="refresh">Refresh list</button><button class="button button-outline" data-admin-action="import">Import missing bundled metadata</button><button class="button button-outline" data-admin-action="export">Export photo metadata (JSON)</button><button class="button button-outline" data-admin-action="optimize">${icon('image-down')}Optimize existing images</button><button class="button button-outline" data-admin-action="watermark">${icon('lock-keyhole')}Apply watermarks to cloud previews</button><button class="button button-outline" data-admin-action="normalize-order">${icon('list-ordered')}Normalize photo order</button></div>
        <section id="analytics-admin" class="admin-form" aria-labelledby="analytics-admin-title"></section>
        <section id="contact-admin" class="admin-form" aria-labelledby="contact-admin-title"></section>
        <section id="guestbook-admin" class="admin-form" aria-labelledby="guestbook-admin-title"></section>
        <section id="changelog-admin" class="admin-form" aria-labelledby="changelog-admin-title"></section>
        <p>Metadata export includes saved cloud photographs (including drafts) and bundled defaults, not image files or unsaved edits. Keep backups private.</p>
        <section class="admin-form"><h2>Full backup and restore</h2>
        <p>Backups contain private drafts and images. Uploaded images were compressed; keep camera originals separately. Large backups are split into ZIP volumes of at most 256 MiB each. Allow multiple downloads if your browser asks, and select all volumes together to restore.</p>
        <button class="button button-outline" type="button" data-admin-action="backup-export">Download full backup</button>
        <label>Backup files<input id="backup-file" type="file" accept=".zip,.json,application/zip,application/json" multiple></label>
        <button class="button button-outline" type="button" data-admin-action="backup-preview">Preview restore</button>
        ${restorePreview ? `<div id="backup-preview-result"><p>${escapeHTML(restorePreview.summary)}</p>
          <details><summary>${escapeHTML(siteI18n.t('Photos to restore'))}</summary><ul>
            ${restorePreview.affected.map(item=>`<li>${escapeHTML(item)}</li>`).join('')}
          </ul></details>
          ${restorePreview.skipped.length ? `<ul>${restorePreview.skipped.map(item=>`<li>${escapeHTML(item)}</li>`).join('')}</ul>` : ''}
          ${restorePreview.records.length ? '<button class="button button-dark" type="button" data-admin-action="backup-restore">Restore after confirmation</button>' : ''}</div>` : ''}
        </section>
        <p>Use Published in the editor to publish or unpublish any work. New uploads start as private drafts; unpublished bundled images are not private files. Keep original photos backed up.</p>
        <p>Import adds metadata for the 25 bundled photographs without overwriting edits. Existing image files remain on Netlify.</p>
        <form id="cloud-upload" class="admin-form"><h2>Upload a new photograph</h2><label>Photo<input name="file" type="file" accept="image/jpeg,image/png,image/webp,image/avif" required></label><p>One photo at a time, up to 50 MB. Resized to 4000 pixels and converted to JPEG, up to 20 MiB after compression. EXIF is not retained.</p><label>Title<input name="title" maxlength="80" required><small data-i18n="English title capitalization is corrected when you leave this field.">English title capitalization is corrected when you leave this field.</small></label>${tagPicker()}<label>Category<select name="category" required>${categories.filter(c=>c.id!=='all').map(c=>`<option value="${c.id}" ${c.id==='street'?'selected':''}>${c.name}</option>`).join('')}</select></label>${siteLocations.markup({},adminRows)}<button class="button button-dark" type="submit">Upload private draft</button></form>
        ${editor()}<h2>${siteI18n.countPhotos(adminRows.length)}</h2><div class="admin-list">${adminRows.map(adminPhoto).join('')}</div>`;
    }
    $('#main').innerHTML = shell + `<p id="admin-message" role="status">${escapeHTML(message)}</p>` + content + '</div>';
    mountAnalytics();
    if ($('#changelog-admin') && globalThis.siteChangelog) {
      siteChangelog.mountAdmin($('#changelog-admin'));
    }
    mountConnect(true);
    setBusy(busy);
    if (globalThis.siteI18n) siteI18n.apply($('#main'));
    globalThis.siteLocations?.mount($('#main'));
    mountTagPickers($('#main'));
    updateOrderStatus();
    icons();
    if (globalThis.hydratePhotoImages) globalThis.hydratePhotoImages($('#main'));
    loadImageEditor();
    adminSnapshot=formSnapshot();
  }
  function refreshAdminList() {
    const list=$('#main .admin-list');
    if (!list) return;
    list.innerHTML=adminRows.map(adminPhoto).join('');
    if (globalThis.hydratePhotoImages) globalThis.hydratePhotoImages(list);
  }
  function setBusy(value) {
    busy = value;
    $('#main').querySelectorAll('.admin-shell button,.admin-shell input,.admin-shell select').forEach(input=>{input.disabled=value || input.dataset.orderBoundary==='true';});
    globalThis.siteGuestbook?.setAdminBusy(value);
    globalThis.siteContact?.setAdminBusy(value);
    globalThis.siteAnalytics?.setAdminBusy(value);
  }
  async function action(operation, rerender = true) {
    if (busy) return;
    setBusy(true);
    message = '';
    const target = $('#admin-message');
    if (target) target.textContent = 'Working...';
    try {
      await operation();
      if (route().isAdmin && rerender) renderAdmin();
      else if ($('#admin-message')) $('#admin-message').textContent = message;
    } catch (error) {
      message = error.message || 'The request failed. Please retry.';
      console.error('Portfolio cloud operation failed:',error);
      if ($('#admin-message')) $('#admin-message').textContent = message;
      else notify(message);
    } finally { setBusy(false); }
  }
  function requireAdmin() {
    if (!isAdmin()) throw new Error('Administrator sign in is required.');
  }
  async function orderRequest(action,parameters={}) {
    requireAdmin();
    const {data,error}=await client.rpc('portfolio_order_photos',{p_action:action,...parameters});
    if (error && ['PGRST202','42883'].includes(error.code)) {
      throw new Error(siteI18n.t('Database update required: run database/migrations/supabase-ordering.sql in the Supabase SQL Editor, then retry. Nothing has been saved.'));
    }
    if (['The order changed in another session. Refresh the list before saving.',
      'This photograph changed in another session. Refresh the list before saving.',
      'Reload the website before saving. This editor is out of date.'].includes(error?.message)) {
      throw new Error(siteI18n.t(error.message));
    }
    fail(error);
    return data;
  }
  async function requireEditSchema() {
    const hint = 'Database update required: run database/migrations/supabase-edit-conflicts.sql in the Supabase SQL Editor, then refresh the list. Nothing has been saved.';
    const {error} = await client.from('portfolio_photos').select('edit_version').limit(0);
    if (error && ['42703','PGRST204'].includes(error.code)) throw new Error(siteI18n.t(hint));
    fail(error);
    const check = await orderRequest('check');
    if (check?.version !== 2) throw new Error(siteI18n.t(hint));
  }
  async function uploadTagsRequest(parameters={p_photo_id:null,p_photo:null}) {
    requireAdmin();
    const {data,error}=await client.rpc('portfolio_append_photo_with_tags',parameters);
    if (error && ['PGRST202','42883'].includes(error.code)) {
      throw new Error(siteI18n.t('Database update required: run database/migrations/supabase-upload-tags.sql in the Supabase SQL Editor, then retry.'));
    }
    fail(error);
    return data;
  }
  async function requireLocationSchema() {
    const {error}=await client.from('portfolio_photos').select('location_status,location_latitude,location_longitude').limit(0);
    if (error && ['42703','PGRST204'].includes(error.code)) {
      throw new Error('Database update required: run database/migrations/supabase-locations.sql in the Supabase SQL Editor, then retry. Nothing has been uploaded or saved.');
    }
    fail(error);
  }
  async function requireCountrySchema() {
    const hint='Database update required: run database/migrations/supabase-location-countries.sql in the Supabase SQL Editor, then retry. Nothing has been uploaded or saved.';
    const {error}=await client.from('portfolio_photos').select('location_country_code').limit(0);
    if (error && ['42703','PGRST204'].includes(error.code)) throw new Error(siteI18n.t(hint));
    fail(error);
    const check=await orderRequest('check');
    if (check?.country_codes!==1) throw new Error(siteI18n.t(hint));
  }
  function variantPath(path,variant) {
    return path ? path.replace(/\.jpg$/,`-${variant}.jpg`) : '';
  }
  async function requireImageSchema() {
    const {error}=await client.from('portfolio_photos').select('image_variants').limit(0);
    if (error && ['42703','PGRST204'].includes(error.code)) {
      throw new Error('Database update required: run database/migrations/supabase-image-variants.sql in the Supabase SQL Editor, then retry. No images have been changed.');
    }
    fail(error);
  }
  async function requireImageEditingSchema() {
    const hint='Database update required: run database/migrations/supabase-image-editing.sql in the Supabase SQL Editor, then reload. No image has been changed.';
    const {error}=await client.from('portfolio_photos')
      .select('edited_storage_path,edited_image_variants,edit_adjustments').limit(0);
    if (error && ['42703','PGRST204'].includes(error.code)) throw new Error(siteI18n.t(hint));
    fail(error);
  }
  async function uploadVariantsForPath(path,source,resumeExisting = false,overwrite = false) {
    const storage=client.storage.from(bucket);
    for (const [variant,maxDimension,quality] of [['thumb',640,.78],['display',1600,.84]]) {
      const blob=await compressPhoto(source,{maxDimension,quality,watermark:true});
      const target=variantPath(path,variant);
      if (overwrite) {
        // Storage RLS allows delete + insert without an update policy.
        const {error:removeError}=await storage.remove([target]);
        fail(removeError);
      }
      const {error}=await storage.upload(target,blob,{
        contentType:'image/jpeg',upsert:false,cacheControl:'31536000'
      });
      if (error && resumeExisting && !overwrite && (error.status===409 || String(error.statusCode)==='409')) {
        const existing=await storage.download(target);
        fail(existing.error);
        if (!existing.data?.size) throw new Error(`Existing image preview is empty: ${target}`);
      } else fail(error);
    }
  }
  async function storeVariants(photo,source) {
    await uploadVariantsForPath(photo.storage_path,source,true);
    const {error}=await client.from('portfolio_photos').update({image_variants:true}).eq('id',photo.id).select('id').single();
    fail(error);
  }
  function adjustmentBlob(source,adjustments) {
    const canvas=document.createElement('canvas');
    drawImageAdjustment(source,canvas,adjustments,4000);
    return new Promise((resolve,reject)=>{
      const qualities=[.9,.82,.72];
      const encode=()=>{
        const quality=qualities.shift();
        if (quality===undefined) { reject(new Error('Edited image exceeds the 20 MiB upload limit. Reduce the crop or use a smaller source.')); return; }
        canvas.toBlob(blob=>{
          if (!blob) {reject(new Error('Image processing failed. Please retry.'));return;}
          if (blob.size>20*1024*1024) {encode();return;}
          resolve(blob);
        },'image/jpeg',quality);
      };
      encode();
    });
  }
  async function saveImageAdjustment() {
    requireAdmin();
    await requireEditSchema();
    await requireImageEditingSchema();
    const photo=adminRows.find(row=>row.id===selectedId);
    const panel=$('#main [data-image-editor]');
    if (!photo || !panel || !imageEditorSource?.naturalWidth) {
      throw new Error(siteI18n.t('The original image is not ready. Wait for the preview and retry.'));
    }
    const expectedVersion=Number($('#cloud-edit [name="expected_edit_version"]')?.value);
    if (!Number.isInteger(expectedVersion) || expectedVersion!==photo.edit_version) {
      throw new Error(siteI18n.t('This photograph changed in another session. Refresh the list before saving.'));
    }
    const adjustments=readImageAdjustments(panel);
    const blob=await adjustmentBlob(imageEditorSource,adjustments);
    const path=`${crypto.randomUUID()}.jpg`;
    const {error:uploadError}=await client.storage.from(bucket).upload(path,blob,{
      contentType:'image/jpeg',upsert:false,cacheControl:'60'
    });
    if (uploadError) throw new Error(`Edited image upload was not confirmed. Retry after checking Storage for ${path}. ${uploadError.message}`);
    try {
      await uploadVariantsForPath(path,blob);
    } catch (error) {
      throw new Error(`Edited image was uploaded, but preview generation failed. The original remains in use; retry with a new adjustment. Check Storage for ${path}. ${error.message}`);
    }
    const {data,error}=await client.from('portfolio_photos').update({
      edited_storage_path:path,edited_image_variants:true,edit_adjustments:adjustments
    }).eq('id',photo.id).eq('edit_version',expectedVersion).select('id').maybeSingle();
    if (error) throw new Error(`Edited image is uploaded, but metadata was not confirmed. Refresh before retrying and keep ${path} in Storage until its use is checked. ${error.message}`);
    if (!data) throw new Error('This photograph changed in another session. The new image remains unused in Storage; refresh the list before trying again.');
    rememberImageAdjustment(adjustments);
    panel.querySelector('[data-apply-last-adjustment]').hidden=false;
    panel.querySelector('[data-image-editor-status]').textContent=siteI18n.t('Image adjustment saved. The original is preserved.');
    const previousPath=photo.edited_storage_path;
    try { await refresh(true); }
    catch (error) {
      throw new Error(`The image was saved as ${path}, but the list could not refresh. Reload before editing again; the previous copy ${previousPath || '(none)'} was left untouched. ${error.message}`);
    }
    refreshAdminList();
    const current=adminRows.find(row=>row.id===photo.id);
    const versionField=$('#cloud-edit [name="expected_edit_version"]');
    if (current && versionField) versionField.value=current.edit_version;
    const restoreButton=$('#main [data-admin-action="restore-image"]');
    if (restoreButton) restoreButton.hidden=false;
    message=siteI18n.t('Image adjustment saved. The original is preserved.');
    if (previousPath) {
      const oldPaths=[previousPath,variantPath(previousPath,'thumb'),variantPath(previousPath,'display')];
      try {
        const cleanup=await client.storage.from(bucket).remove(oldPaths);
        if (cleanup.error) message+=` Previous edit cleanup failed; remove unused objects ${oldPaths.join(', ')} in Storage.`;
      } catch (error) {
        message+=` Previous edit cleanup could not be confirmed; check Storage for unused objects ${oldPaths.join(', ')}. ${error.message}`;
      }
    }
  }
  async function restoreOriginalImage() {
    requireAdmin();
    await requireEditSchema();
    await requireImageEditingSchema();
    const photo=adminRows.find(row=>row.id===selectedId);
    if (!photo?.edited_storage_path) throw new Error('This photograph has no saved image adjustment.');
    const expectedVersion=Number($('#cloud-edit [name="expected_edit_version"]')?.value);
    if (!Number.isInteger(expectedVersion) || expectedVersion!==photo.edit_version) {
      throw new Error(siteI18n.t('This photograph changed in another session. Refresh the list before saving.'));
    }
    if (!confirm(siteI18n.t('Restore the original photograph? The saved edited copy will be removed.'))) return;
    const oldPath=photo.edited_storage_path;
    const {data,error}=await client.from('portfolio_photos').update({
      edited_storage_path:null,edited_image_variants:false,edit_adjustments:{}
    }).eq('id',photo.id).eq('edit_version',expectedVersion).select('id').maybeSingle();
    fail(error);
    if (!data) throw new Error('This photograph changed in another session. Refresh the list before restoring it.');
    try { await refresh(true); }
    catch (error) {
      throw new Error(`The original was restored, but the list could not refresh. Reload before editing again; the old edited copy ${oldPath} was left in Storage. ${error.message}`);
    }
    refreshAdminList();
    const current=adminRows.find(row=>row.id===photo.id);
    const versionField=$('#cloud-edit [name="expected_edit_version"]');
    if (current && versionField) versionField.value=current.edit_version;
    const panel=$('#main [data-image-editor]');
    if (panel) {
      const defaults=normalizeAdjustments();
      writeImageAdjustments(panel,defaults);
      const restoreButton=panel.querySelector('[data-admin-action="restore-image"]');
      if (restoreButton) restoreButton.hidden=true;
      if (imageEditorSource) drawImageAdjustment(imageEditorSource,panel.querySelector('canvas'),defaults,1200);
      panel.querySelector('[data-image-editor-status]').textContent=siteI18n.t('Original photograph restored. Adjustments are reset.');
    }
    const oldPaths=[oldPath,variantPath(oldPath,'thumb'),variantPath(oldPath,'display')];
    try {
      const cleanup=await client.storage.from(bucket).remove(oldPaths);
      message=cleanup.error ?
        `Original restored, but edited-copy cleanup failed. Remove ${oldPaths.join(', ')} in Storage.`
        :siteI18n.t('Original photograph restored. The bundled or uploaded original was not changed.');
    } catch (error) {
      message=`Original restored, but edited-copy cleanup could not be confirmed. Check Storage for ${oldPaths.join(', ')}. ${error.message}`;
    }
  }
  async function optimizeExistingImages() {
    requireAdmin();
    await requireImageSchema();
    const pending=(await rows(client,true)).filter(photo=>photo.storage_path && !photo.image_variants);
    if (!pending.length) { message=siteI18n.t('All cloud images are already optimized.'); return; }
    if (!confirm(`${siteI18n.t('Generate lightweight image copies without changing originals?')} (${pending.length})`)) return;
    let completed=0;
    const failures=[];
    for (const photo of pending) {
      const target=$('#admin-message');
      if (target) target.textContent=`${siteI18n.t('Optimizing images')} ${completed+failures.length+1} / ${pending.length}`;
      try {
        requireAdmin();
        const {data,error}=await client.storage.from(bucket).download(photo.storage_path);
        fail(error);
        await storeVariants(photo,data);
        completed++;
      } catch (error) { failures.push(`${photo.title}: ${error.message}`); }
    }
    await refresh(true);
    message=`${siteI18n.t('Images optimized')}: ${completed} / ${pending.length}.${failures.length ? ` ${siteI18n.t('Retry failed images')}: ${failures.join('; ')}` : ''}`;
  }
  async function applyWatermarksToCloudImages() {
    requireAdmin();
    await requireImageSchema();
    const targets=(await rows(client,true)).filter(photo=>photo.edited_storage_path || photo.storage_path);
    if (!targets.length) { message=siteI18n.t('No cloud photographs to watermark.'); return; }
    if (!confirm(`${siteI18n.t('Regenerate public previews with watermarks without changing originals?')} (${targets.length})`)) return;
    let completed=0;
    const failures=[];
    for (const photo of targets) {
      const target=$('#admin-message');
      if (target) target.textContent=`${siteI18n.t('Applying watermarks')} ${completed+failures.length+1} / ${targets.length}`;
      try {
        requireAdmin();
        const activePath=photo.edited_storage_path || photo.storage_path;
        const {data,error}=await client.storage.from(bucket).download(activePath);
        fail(error);
        await uploadVariantsForPath(activePath,data,false,true);
        const variantColumn=photo.edited_storage_path ? 'edited_image_variants' : 'image_variants';
        if (!photo[variantColumn]) {
          const {error:updateError}=await client.from('portfolio_photos')
            .update({[variantColumn]:true}).eq('id',photo.id).select('id').single();
          fail(updateError);
        }
        signedImages.delete(variantPath(activePath,'thumb'));
        signedImages.delete(variantPath(activePath,'display'));
        completed++;
      } catch (error) { failures.push(`${photo.title}: ${error.message}`); }
    }
    await refresh(true);
    message=`${siteI18n.t('Watermarks applied')}: ${completed} / ${targets.length}.${failures.length ? ` ${siteI18n.t('Retry failed images')}: ${failures.join('; ')}` : ''}`;
  }
  async function exportMetadata() {
    requireAdmin();
    // Fetch raw database rows: expiring image URLs and UI caches are not backups.
    const records = await rows(client,true);
    requireAdmin();
    const fields = ['id','title','category','tags','location','location_status','location_latitude','location_longitude','location_country_code','taken_on','bundled_filename','storage_path','edited_storage_path','edited_image_variants','edit_adjustments','image_variants','published','sort_order','edit_version','created_at'];
    const exportedAt = new Date().toISOString();
    const backup = {
      format:'jiaqi-photo-journal-metadata',
      version:1,
      exported_at:exportedAt,
      source:{project_url:projectURL,bucket},
      includes_images:false,
      cloud_photo_count:records.length,
      cloud_photos:records.map(row=>Object.fromEntries(fields.map(field=>[field,field==='location_country_code'?row[field] ?? null:row[field]]))),
      bundled_defaults:libraryPhotos.map((photo,index)=>({
        id:photo.id,title:photo.title,category:photo.category,tags:photo.tags,
        location:photo.location,taken_on:photo.date || null,bundled_filename:photo.image,
        storage_path:null,published:true,sort_order:index
      }))
    };
    const blob = new Blob([JSON.stringify(backup,null,2)],{type:'application/json;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `jiaqi-photo-metadata-${exportedAt.replace(/[:.]/g,'-')}.json`;
    try {
      document.body.append(link);
      link.click();
    } finally {
      link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),60000);
    }
    message = `Metadata download requested: ${records.length} saved cloud records and ${libraryPhotos.length} bundled defaults. Check your downloads. Images are not included.`;
  }
  function backupProgress(text) {
    const target=$('#admin-message');
    if (target) target.textContent=text;
  }
  async function downloadBackupImage(path, allowMissing=false) {
    const {data,error}=await client.storage.from(bucket).download(path);
    if (error) {
      if (allowMissing && (Number(error.status)===404 ||
        Number(error.status)===400 && Number(error.statusCode)===404)) return null;
      fail(error);
    }
    if (!data || !data.size) {
      if (allowMissing) return null;
      throw new Error(`${siteI18n.t('Image is empty')}: ${path}`);
    }
    const header=new Uint8Array(await data.slice(0,3).arrayBuffer());
    if (header.length!==3 || header[0]!==0xff || header[1]!==0xd8 || header[2]!==0xff) {
      if (allowMissing) return null;
      throw new Error(`${siteI18n.t('Invalid JPEG image')}: ${path}`);
    }
    return data;
  }
  async function exportFullBackup() {
    requireAdmin();
    await requireCountrySchema();
    await requireImageEditingSchema();
    const records=await rows(client,true);
    let partCount=0,exportedAt='';
    for await (const volume of siteBackup.createVolumes(records,libraryPhotos.map(photo=>photo.image),
      {project_url:projectURL,bucket},path=>downloadBackupImage(path),
      (current,total)=>backupProgress(siteI18n.t('Backing up images: {current} / {total}')
        .replace('{current}',current).replace('{total}',total)),
      async()=>{
        requireAdmin();
        if (JSON.stringify(await rows(client,true))!==JSON.stringify(records)) {
          throw new Error(siteI18n.t('Photographs changed during backup. Pause editing and retry.'));
        }
      })) {
      partCount=volume.manifest.part_index;
      exportedAt=volume.manifest.exported_at;
      const url=URL.createObjectURL(volume.blob),link=document.createElement('a');
      link.href=url;
      link.download=`jiaqi-photo-backup-${exportedAt.replace(/[:.]/g,'-')}-part-${String(partCount).padStart(3,'0')}.zip`;
      try { document.body.append(link); link.click(); }
      finally {
        link.remove();
        setTimeout(()=>URL.revokeObjectURL(url),10000);
      }
      backupProgress(siteI18n.t('Backup volume download requested: {part}')
        .replace('{part}',partCount));
      await new Promise(resolve=>setTimeout(resolve,250));
    }
    requireAdmin();
    message=siteI18n.t(partCount>1?
      'Requested {count} backup volume downloads. Allow all downloads and verify every part using Preview restore.':
      'Full backup download requested. Check your downloads and keep it private.').replace('{count}',partCount);
  }
  async function checkRestoreRPC() {
    requireAdmin();
    const {data,error}=await client.rpc('portfolio_restore_backup',{});
    if (error && ['PGRST202','42883'].includes(error.code)) {
      throw new Error(siteI18n.t('Database update required: run database/migrations/supabase-backup-restore.sql before restoring.'));
    }
    fail(error);
    if (data?.version!==1) throw new Error(siteI18n.t('Backup restore support is unavailable.'));
  }
  async function previewBackup(files) {
    restorePreview=null;
    requireAdmin();
    if (!files || !files.length) throw new Error(siteI18n.t('Choose a backup file first.'));
    await requireCountrySchema();
    await requireImageEditingSchema();
    await checkRestoreRPC();
    const archive=await siteBackup.read(files,{project_url:projectURL,bucket});
    const current=await rows(client,true), skipped=[], records=[];
    const bundled=new Map(), cloud=new Map();
    for (const photo of archive.records) {
      let missing='';
      if (photo.bundled_filename) {
        const name=photo.bundled_filename;
        if (!bundled.has(name)) {
          try {
            const bytes=await siteBackup.bundledBytes(name);
            const archived=await archive.get(`bundled/${name}`);
            bundled.set(name,!archive.files || archived && await siteBackup.digest(bytes)===await siteBackup.digest(archived));
          } catch (error) {
            if (error.status!==404 && error.code!=='INVALID_IMAGE') throw error;
            bundled.set(name,false);
          }
        }
        if (!bundled.get(name)) missing=`${siteI18n.t('Bundled image needs manual deployment')}: ${name}`;
      }
      if (!archive.files) {
        for (const path of siteBackup.cloudPaths(photo)) {
          if (!cloud.has(path)) cloud.set(path,Boolean(await downloadBackupImage(path,true)));
          if (!cloud.get(path)) missing=`${siteI18n.t('Image missing or invalid in Storage')}: ${path}`;
        }
      }
      if (missing) skipped.push(`${photo.title}: ${missing}`);
      else records.push(photo);
    }
    const ids=new Set(current.map(photo=>photo.id));
    const overwrite=records.filter(photo=>ids.has(photo.id)).length;
    const added=records.length-overwrite;
    const affected=records.map(photo=>`${siteI18n.t(ids.has(photo.id)?'Overwrite existing photo':'Restore as private draft')}: ${photo.title} (${photo.id})`);
    const summary=siteI18n.t('Restore preview: {existing} existing photos overwritten, {added} missing photos restored as private drafts, {skipped} skipped. Existing publication states and photos outside the backup are preserved. Restored photos follow backup order; other photos follow afterwards.')
      .replace('{existing}',overwrite).replace('{added}',added).replace('{skipped}',skipped.length);
    restorePreview={archive,records,current,skipped,summary,affected};
    message=siteI18n.t('Review the restore preview before confirming.');
  }
  async function restoreBackup() {
    requireAdmin();
    const preview=restorePreview;
    if (!preview || !preview.records.length) throw new Error(siteI18n.t('Preview a restorable backup first.'));
    await checkRestoreRPC();
    if (JSON.stringify(await rows(client,true))!==JSON.stringify(preview.current)) {
      restorePreview=null;
      throw new Error(siteI18n.t('Photographs changed after the restore preview. Preview again.'));
    }
    const uploads=[], records=structuredClone(preview.records);
    let requestStarted=false;
    try {
      if (preview.archive.files) {
        for (const photo of records) {
          for (const [field,variants] of [['storage_path',photo.image_variants],['edited_storage_path',photo.edited_image_variants]]) {
            const original=photo[field];
            if (!original) continue;
            const paths=[original,...(variants?[siteBackup.variant(original,'thumb'),siteBackup.variant(original,'display')]:[])];
            let reusable=!preview.current.some(current=>current.id!==photo.id &&
              (current.storage_path===original || current.edited_storage_path===original));
            for (const path of paths) {
              const existing=await downloadBackupImage(path,true);
              const saved=await preview.archive.get(`cloud/${path}`);
              if (!existing || !saved || await siteBackup.digest(await existing.arrayBuffer())!==
                  await siteBackup.digest(saved)) reusable=false;
            }
            if (reusable) continue;
            const replacement=crypto.randomUUID()+'.jpg';
            const destinations=[replacement,...(variants?[siteBackup.variant(replacement,'thumb'),siteBackup.variant(replacement,'display')]:[])];
            for (let i=0;i<paths.length;i++) {
              uploads.push(destinations[i]);
              const saved=await preview.archive.get(`cloud/${paths[i]}`);
              const {error}=await client.storage.from(bucket).upload(destinations[i],
                new Blob([saved],{type:'image/jpeg'}),
                {contentType:'image/jpeg',upsert:false,cacheControl:'60'});
              fail(error);
            }
            photo[field]=replacement;
          }
        }
      }
      requireAdmin();
      requestStarted=true;
      const {data,error}=await client.rpc('portfolio_restore_backup',{p_expected:preview.current,p_photos:records});
      fail(error);
      if (data?.restored!==records.length) throw new Error(siteI18n.t('Restore response could not be confirmed.'));
      restorePreview=null;
      await changed();
      message=siteI18n.t('Restore completed: {restored} photos. {skipped} skipped.')
        .replace('{restored}',records.length).replace('{skipped}',preview.skipped.length);
    } catch (error) {
      restorePreview=null;
      if (uploads.length || requestStarted) throw new Error(`${error.message} ${siteI18n.t('Check the photo list before retrying.')}${uploads.length ? ` ${siteI18n.t('Storage objects may need review')}: ${uploads.join(', ')}.` : ''}`);
      throw error;
    }
  }
  async function changed() {
    await refresh(true);
    message = 'Saved to the cloud. Public changes are visible on the next page load.';
  }
  async function importBundled() {
    requireAdmin();
    const payload = libraryPhotos.map((photo,index)=>({
      id:photo.id,title:photo.title,category:photo.category,tags:photo.tags,location:photo.location,
      taken_on:photo.date || null,bundled_filename:photo.image,published:true,sort_order:index
    }));
    await orderRequest('import',{p_photo:{photos:payload}});
    await changed();
    message = 'Bundled metadata imported. Existing edits were preserved.';
  }
  async function upload(values, form) {
    requireAdmin();
    const report = text=>{if ($('#admin-message')) $('#admin-message').textContent=siteI18n.t(text);};
    await requireLocationSchema();
    await requireImageSchema();
    await requireCountrySchema();
    const check=await uploadTagsRequest();
    if (check?.version!==1) throw new Error('Upload tag support is unavailable. Nothing has been uploaded or saved.');
    const file = values.get('file');
    if (!(file instanceof File) || !file.size || file.size>50*1024*1024 ||
      !['image/jpeg','image/png','image/webp','image/avif'].includes(file.type)) throw new Error('Choose a supported photo up to 50 MB.');
    const title = values.get('title').trim();
    if (!title || title.length>80) throw new Error('Enter a title up to 80 characters.');
    const tags=parseTags(values.get('tags'));
    if (tags.length>12 || tags.join(',').length>480) throw new Error(siteI18n.t('Choose up to 12 tags, with 480 characters total.'));
    const category=values.get('category');
    if (!categories.some(item=>item.id===category && item.id!=='all')) throw new Error('Choose a valid photograph category.');
    const location=siteLocations.values(values);
    report('Processing photograph...');
    const blob = await compressPhoto(file);
    if (blob.size>20*1024*1024) throw new Error('Compressed photo exceeds 20 MiB. Choose a smaller image.');
    const id = crypto.randomUUID();
    const path = id + '.jpg';
    report('Uploading photograph...');
    const {error:uploadError} = await client.storage.from(bucket).upload(path,blob,{contentType:'image/jpeg',upsert:false,cacheControl:'60'});
    fail(uploadError);
    try {
      report('Saving private draft...');
      await uploadTagsRequest({p_photo_id:id,p_photo:{title,category,storage_path:path,tags,...location}});
    } catch (error) {
      // A lost response can mean the insert committed. Do not delete its image blindly.
      throw new Error(`Image uploaded, but metadata was not confirmed: ${error.message}. Refresh the list before retrying. If no draft exists, remove unused object ${path} in Storage.`);
    }
    let optimizationFailed=false;
    report('Generating previews...');
    try { await storeVariants({id,storage_path:path},blob); }
    catch (error) {
      optimizationFailed=true;
      console.warn('Draft saved; image optimization can be retried:',error);
    }
    // Reset only after both storage and metadata have been saved.
    form.reset();
    selectedId = id;
    newlyUploadedId = id;
    await changed();
    message = 'Private draft uploaded. Edit its details and check Published to release it.';
    if (optimizationFailed) message+=' '+siteI18n.t('Preview generation failed. Use Optimize existing images to retry.');
  }
  async function save(values) {
    requireAdmin();
    await requireLocationSchema();
    await requireEditSchema();
    await requireCountrySchema();
    const photo = adminRows.find(row=>row.id===selectedId);
    if (!photo) throw new Error('Select a photograph first.');
    const tags = parseTags(values.get('tags'));
    const title = values.get('title').trim();
    const order = Number(values.get('sort_order'));
    const expectedOrder=Number(values.get('expected_sort_order'));
    const expectedVersion=Number(values.get('expected_edit_version'));
    if (!Number.isInteger(expectedVersion) || expectedVersion < 1) {
      throw new Error(siteI18n.t('Reload the website before saving. This editor is out of date.'));
    }
    if (!title || title.length>80 || tags.length>12 || tags.join(',').length>480 ||
      !Number.isInteger(order) || !Number.isInteger(expectedOrder) || order < -2147483648 || order > 2147483647) throw new Error('Check the title, order and tags (up to 12 tags, 480 characters total).');
    const data=await orderRequest('save',{p_photo_id:photo.id,p_order:order,p_expected_order:expectedOrder,p_photo:{
      expected_edit_version:expectedVersion,
      title,category:values.get('category'),tags,...siteLocations.values(values),
      taken_on:values.get('taken_on') || null,
      published:values.get('published')==='on'
    }});
    if (!data) throw new Error('Nothing was saved. Check your permissions.');
    selectedId = '';
    newlyUploadedId = '';
    await changed();
  }
  async function remove() {
    requireAdmin();
    const photo = adminRows.find(row=>row.id===selectedId);
    if (!photo || photo.bundled_filename) throw new Error('Only cloud uploads can be deleted here.');
    if (!confirm(`Permanently delete "${photo.title}"? Keep a backup before continuing.`)) return;
    // Remove access via metadata first; storage cleanup can then be retried explicitly.
    const {error} = await client.from('portfolio_photos').delete().eq('id',photo.id).select('id').single();
    fail(error);
    selectedId = '';
    newlyUploadedId = '';
    const paths=[photo.storage_path,variantPath(photo.storage_path,'thumb'),variantPath(photo.storage_path,'display')];
    if (photo.edited_storage_path) paths.push(photo.edited_storage_path,variantPath(photo.edited_storage_path,'thumb'),variantPath(photo.edited_storage_path,'display'));
    const cleanup = await client.storage.from(bucket).remove(paths);
    await changed();
    if (cleanup.error) throw new Error(`Photo removed from the gallery, but file cleanup failed: ${cleanup.error.message}. Delete unused objects ${paths.join(', ')} in Storage.`);
    message = 'Photograph deleted.';
  }
  async function start() {
    if (started) return;
    started = true;
    setInterval(()=>{
      if (!document.hidden) autoRefresh();
    },180000);
    document.addEventListener('visibilitychange',()=>{
      if (!document.hidden && performance.now()-lastPublicRead>=10000) autoRefresh();
    });
    window.addEventListener('offline',()=>{automaticRead=null;});
    window.addEventListener('online',()=>autoRefresh());
    const published = autoRefresh();
    const shouldInitAuth = route().isAdmin || Boolean(globalThis.supabase) || hasStoredAuthSession();
    if (shouldInitAuth) {
      await initAuth();
    } else {
      ready = true;
      resolveAuthReady();
    }
    await published;
    if (isAdmin()) {
      try { await refresh(true); }
      catch (error) { message = error.message; }
    }
    if (route().isAdmin && !hasUnsavedEdits() && !busy) renderAdmin();
  }
  document.addEventListener('submit',event=>{
    if (!['cloud-login','cloud-edit','cloud-upload'].includes(event.target.id)) return;
    event.preventDefault();
    const form = event.target;
    const values = new FormData(form);
    if (form.id==='cloud-edit' && hasUnsavedImageAdjustments() &&
      !confirm(siteI18n.t('Discard unsaved image adjustments? Save them separately first.'))) return;
    if (form.id==='cloud-edit' && Number(values.get('sort_order'))!==Number(values.get('expected_sort_order')) && orderConflicts(Number(values.get('sort_order'))).length &&
      !confirm(siteI18n.t('This order is already used. Insert this photo before that position?'))) return;
    action(async()=>{
      if (!client) throw new Error('Cloud connection unavailable. Reload to retry.');
      if (form.id==='cloud-login') {
        const {data,error} = await client.auth.signInWithPassword({email:values.get('email').trim(),password:values.get('password')});
        fail(error);
        form.reset();
        user = data.user;
        await refresh(isAdmin());
        message = isAdmin() ? 'Signed in. Import bundled metadata to start editing existing works.' : 'This account is not the administrator.';
      } else if (form.id==='cloud-edit') await save(values);
      else await upload(values,form);
    });
  });
  document.addEventListener('click',event=>{
    const edit = event.target.closest('[data-edit-id]');
    if (edit && !busy) {
      if (!discardEdits()) return;
      selectedId = edit.dataset.editId;
      if (selectedId!==newlyUploadedId) newlyUploadedId='';
      renderAdmin();
      $('#cloud-edit').scrollIntoView({block:'start'});
      $('#cloud-edit input').focus({preventScroll:true});
      return;
    }
    const button = event.target.closest('[data-admin-action]');
    if (!button || busy) return;
    const actionName=button.dataset.adminAction;
    if (!['export','backup-export','save-image','restore-image'].includes(actionName) && !discardEdits()) return;
    if (button.dataset.adminAction==='normalize-order' && !confirm(siteI18n.t('Renumber photos as 10, 20, 30 while keeping their current sequence?'))) return;
    if (actionName==='backup-restore' && !confirm(siteI18n.t('Restore the previewed photos? Existing metadata may be overwritten.'))) return;
    action(async()=>{
      switch(button.dataset.adminAction) {
        case 'logout': {
          const {error} = await client.auth.signOut({scope:'local'});
          fail(error);
          user=null; adminRows=[]; selectedId=''; newlyUploadedId=''; restorePreview=null; message='Signed out.';
          globalThis.siteGuestbook?.resetAdmin();
          globalThis.siteContact?.resetAdmin();
          await refresh(false);
          break;
        }
        case 'refresh': requireAdmin(); await refresh(true); message='List refreshed.'; break;
        case 'import': await importBundled(); break;
        case 'cancel': selectedId=''; newlyUploadedId=''; break;
        case 'delete': await remove(); break;
        case 'export': await exportMetadata(); break;
        case 'backup-export': await exportFullBackup(); break;
        case 'backup-preview':
          try { await previewBackup($('#backup-file')?.files); }
          catch (error) { renderAdmin(); throw error; }
          break;
        case 'backup-restore':
          try { await restoreBackup(); }
          catch (error) { renderAdmin(); throw error; }
          break;
        case 'save-image': {
          const status=button.closest('[data-image-editor]').querySelector('[data-image-editor-status]');
          status.textContent=siteI18n.t('Saving image adjustment…');
          try { await saveImageAdjustment(); }
          catch (error) {
            status.textContent=siteI18n.t(error.message || 'The request failed. Please retry.');
            throw error;
          }
          break;
        }
        case 'restore-image': await restoreOriginalImage(); break;
        case 'optimize': await optimizeExistingImages(); break;
        case 'watermark': await applyWatermarksToCloudImages(); break;
        case 'normalize-order':
          await orderRequest('normalize'); await changed(); message=siteI18n.t('Photo order normalized.'); break;
        case 'move-up':
        case 'move-down':
          await orderRequest(button.dataset.adminAction==='move-up'?'up':'down',{p_photo_id:button.dataset.orderId});
          await changed(); message=siteI18n.t('Photo order updated.'); break;
      }
    },!['export','backup-export','save-image','restore-image'].includes(actionName)).then(()=>{
      if (!button.dataset.orderId || !route().isAdmin) return;
      const target=$('#main').querySelector(`[data-order-id="${CSS.escape(button.dataset.orderId)}"][data-admin-action="${button.dataset.adminAction}"]`);
      const focus=target?.disabled?target.parentElement.querySelector('button:not(:disabled)'):target;
      focus?.focus({preventScroll:true});
    });
  });
  document.addEventListener('input',event=>{
    if (event.target.matches('#cloud-edit [name="sort_order"]')) updateOrderStatus();
  });
  document.addEventListener('change',event=>{
    if (event.target.id!=='backup-file') return;
    restorePreview=null;
    $('#backup-preview-result')?.remove();
  });
  document.addEventListener('focusout',event=>{
    const input=event.target;
    if (input.matches('#cloud-edit [name="title"],#cloud-upload [name="title"]')) input.value=formatEnglishTitle(input.value);
  });
  window.addEventListener('beforeunload',event=>{
    if (!busy && !hasUnsavedEdits()) return;
    event.preventDefault();
    event.returnValue='';
  });
  function mountAnalytics() {
    const panel=document.querySelector('#analytics-admin');
    if (panel && !panel.children.length && globalThis.siteAnalytics) siteAnalytics.mountAdmin(panel,()=>client);
  }
  document.addEventListener('DOMContentLoaded',mountAnalytics,{once:true});
  globalThis.siteAdminTools = ensureAdminTools;
  return {photos,takeFirstImage,get publicPhotoStatus() { return publicPhotoStatus; },renderAdmin,start,canLeave,resolveImage,resolveOriginalImage,imageFailure,isAdmin,authReady,ensureAdminTools,ensureMap,mountConnect,
    getPhotoRating,submitPhotoRating,
    contact:{submit:contactSubmit,adminPage:contactAdminPage,manage:contactManage},
    guestbook:{projectURL,publicPage:guestbookPublicPage,submit:guestbookSubmit,adminPage:guestbookAdminPage,
      moderate:guestbookModerate,revision:guestbookRevision,restore:guestbookRestore,setBusy}};
})();

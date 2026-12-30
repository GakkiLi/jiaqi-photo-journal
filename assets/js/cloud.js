// Author: Jiaqi LI
const cloud = (() => {
  const {projectURL,bucket,imageSessionKey,imageReuseMs,takeFirstImage}=homeStartup;
  const publicKey = 'sb_publishable_issq46V57uqVqUTAxMbiKw_D3keQ7so';
  const adminUID = 'cf2eda19-9dac-4e1e-bd05-89e093147526';
  const photoRatingTokenKey = 'jiaqi-photo-rating-voter';
  const publicColumns = 'id,title,category,tags,location,taken_on,bundled_filename,storage_path,edited_storage_path,edited_image_variants,published,sort_order,created_at,image_variants,location_status,location_latitude,location_longitude';
  const adminColumns = `${publicColumns},edit_version,edit_adjustments`;

  const state={client:null,user:null,adminRows:[],busy:false,ready:false,message:''};
  let workspace;
  let publicRows = [];
  let publicPhotoStatus = 'loading';

  let loadVersion = 0;
  let lastPublicRead = -Infinity;
  let automaticRead = null;

  let started = false;

  let resolveAuthReady;
  const authReady = new Promise(resolve => { resolveAuthReady = resolve; });
  let authInitRequest = null;
  let adminToolsRequest = null;
  const loadedScripts = new Map();
  const signedImages = new Map();
  const mapScript = 'assets/js/map.js?v=country-filter-1';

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
          globalThis[name].setAdminBusy(state.busy);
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
        state.client = supabase.createClient(projectURL,publicKey,{
          auth:{detectSessionInUrl:false},
          global:{fetch:(url,options)=>fetch(url,{...options,signal:options?.signal || AbortSignal.timeout(20000)})}
        });
        const {data,error} = await state.client.auth.getSession();
        fail(error);
        state.user = data.session?.user || null;
        state.client.auth.onAuthStateChange((_event,session)=>{
          const previous = state.user?.id;
          state.user = session?.user || null;
          if (previous !== state.user?.id) {
            globalThis.siteGuestbook?.resetAdmin();
            globalThis.siteContact?.resetAdmin();
            state.adminRows = [];
            workspace?.reset();
            if (!state.busy) setTimeout(()=>action(async()=>{await refresh(isAdmin());}),0);
          }
        });
      } catch (error) {
        authInitRequest = null;
        state.message = error.message;
        console.error('Cloud initialization failed:',error);
      } finally {
        state.ready = true;
        resolveAuthReady();
      }
    })();
    return authInitRequest;
  }
  const pendingImages = new Map();
  const imageSignQueue = new Map();
  let imageSignScheduled = false;

  const isAdmin = () => state.user?.id === adminUID;
  const fail = error => {
    if (error) {
      const failure=new Error(error.message);
      failure.code=error.code;
      throw failure;
    }
  };
  function imageFailure(id,error) {
    console.error('Cloud image request failed:',error);
    for (const photo of [...publicRows,...state.adminRows]) {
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
  async function publicRequest(path, body, timeout=20000) {
    const response = await fetch(projectURL + path,{
      method:body ? 'POST' : 'GET',
      headers:{apikey:publicKey,'Content-Type':'application/json'},
      body:body ? JSON.stringify(body) : undefined,
      signal:AbortSignal.timeout(timeout)
    });
    if (response.status>=500 && !response.headers.get('Content-Type')?.includes('application/json')) {
      const error=new Error(`Cloud request failed (${response.status}).`);
      error.status=response.status;
      throw error;
    }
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
    const {data,error}=await state.client.rpc('portfolio_contact_inquiries_page',contactParameters(unreadOnly,cursor,limit));
    failContact(error);
    requireAdmin();
    return checkContactPage(data,limit);
  }
  async function contactManage(id,operation) {
    requireAdmin();
    const {data,error}=await state.client.rpc('portfolio_manage_contact_inquiry',{p_id:id,p_action:operation});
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
    const {data,error}=await state.client.rpc('portfolio_guestbook_page',guestbookParameters(published,cursor,limit));
    failGuestbook(error);
    requireAdmin();
    return checkGuestbookPage(data,published,limit);
  }
  async function guestbookModerate(id,operation) {
    requireAdmin();
    const {data,error}=await state.client.rpc('portfolio_moderate_guestbook',{p_id:id,p_action:operation});
    failGuestbook(error);
    if (data?.action!==operation) throw new Error('The guestbook action could not be confirmed.');
  }
  async function guestbookRevision() {
    requireAdmin();
    const {data,error}=await state.client.rpc('portfolio_guestbook_revision');
    failGuestbook(error);
    requireAdmin();
    if (typeof data!=='string' || !/^\d+$/.test(data)) throw new Error('The guestbook backup version is unavailable.');
    return data;
  }
  async function guestbookRestore(entries) {
    requireAdmin();
    const {data,error}=await state.client.rpc('portfolio_restore_guestbook',{p_entries:entries});
    failGuestbook(error);
    if (!Number.isInteger(data?.restored) || !Number.isInteger(data?.skipped) ||
      data.restored<0 || data.skipped<0 || data.restored+data.skipped!==entries.length) {
      throw new Error('The guestbook restore result could not be confirmed.');
    }
    return data;
  }
  async function rows(api, includeUnpublished = false, initial = false) {
    const result = [];
    let offset=0;
    let includeCountryCode=true;
    for (;;) {
      const columns = (includeUnpublished ? adminColumns : publicColumns)+(includeCountryCode?',location_country_code':'');
      let data;
      try {
        const response = api ? await api.from('portfolio_photos').select(columns)
          .order('sort_order').order('id').range(offset,offset+99) : {
            data:await readPublicPage(`/rest/v1/portfolio_photos?select=${columns}&published=eq.true&order=sort_order.asc,id.asc&limit=100&offset=${offset}`,initial)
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
  function networkFailure(error) {
    return navigator.onLine===false || error instanceof TypeError || error.status>=500 ||
      error.name==='TimeoutError' || error.name==='AbortError' ||
      (error instanceof AggregateError && error.errors.some(networkFailure));
  }
  async function retryPublicRead(request) {
    try {
      return await request();
    } catch (error) {
      if (!networkFailure(error) || navigator.onLine===false) throw error;
      await new Promise(resolve=>setTimeout(resolve,300));
      if (navigator.onLine===false) throw error;
      return request();
    }
  }
  function readPublicPage(path,initial) {
    return initial ? retryPublicRead(()=>publicRequest(path,null,8000)) : publicRequest(path);
  }
  function signPublicImages(paths) {
    return retryPublicRead(()=>publicRequest(`/storage/v1/object/sign/${bucket}`,{paths,expiresIn:300},8000));
  }
  function publicSignatures(entries,paths) {
    if (location.protocol!=='https:' || entries.length>2 || !entries.every(([,entry])=>entry.displayId)) {
      return signPublicImages(paths);
    }
    async function signDisplays() {
      const query=new URLSearchParams(entries.map(([,entry])=>['id',entry.displayId]));
      const response=await fetch(`/api/photo-displays?${query}`,{
        cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(4000)
      });
      if (!response.ok) throw new Error(`Display service returned ${response.status}`);
      const previews=await response.json();
      if (!Array.isArray(previews) || previews.length!==paths.length) throw new Error('Invalid display response');
      return paths.map((path,index)=>{
        const preview=previews[index];
        if (!preview || preview.path!==path) return {path,unavailable:true};
        const {signedURL,ageMs}=preview;
        if (!Number.isFinite(ageMs) || ageMs<0 || ageMs>=180000 ||
            typeof signedURL!=='string' || !signedURL.startsWith(`/object/sign/${bucket}/${path}?token=`)) {
          throw new Error('Invalid display signature');
        }
        return {path,signedURL,ageMs};
      });
    }
    // Let a slow edge compete with direct anonymous signing, without racing cache writes.
    let timer,beginDirect;
    const direct=new Promise(resolve=>{
      beginDirect=resolve;
      timer=setTimeout(resolve,450);
    }).then(()=>signPublicImages(paths));
    const edge=signDisplays().catch(error=>{
      console.warn('Display acceleration unavailable; signing directly:',error);
      beginDirect();
      throw error;
    });
    return Promise.any([edge,direct]).finally(()=>clearTimeout(timer));
  }
  function scheduleImageSigning() {
    if (imageSignScheduled) return;
    imageSignScheduled = true;
    queueMicrotask(async()=>{
      imageSignScheduled = false;
      const entries=[...imageSignQueue].slice(0,100);
      if (!entries.length) return;
      entries.forEach(([path])=>imageSignQueue.delete(path));
      const paths=entries.map(([path])=>path);
      const adminRequest = isAdmin() && Boolean(state.client);
      const expiresAt = Date.now()+imageReuseMs;
      try {
        let items;
        if (adminRequest) {
          const {data,error}=await state.client.storage.from(bucket).createSignedUrls(paths,300);
          fail(error);
          items=data;
        } else {
          items=(await publicSignatures(entries,paths))
            .map(item=>({...item,signedUrl:item.signedURL ? projectURL+'/storage/v1'+item.signedURL : ''}));
        }
        const byPath=new Map(items.map(item=>[item.path,item]));
        for (const [path,request] of entries) {
          if (pendingImages.get(path)!==request) continue;
          const item=byPath.get(path);
          if (item?.unavailable) {
            request.reject(new DOMException('Published display has changed or is unavailable.','NotFoundError'));
            continue;
          }
          if (!item || item.error || !item.signedUrl) {
            request.reject(new Error(item?.error || `Could not sign image ${path}.`));
            continue;
          }
          const url=item.signedUrl;
          signedImages.set(path,{url,expiresAt:expiresAt-(item.ageMs || 0),public:!adminRequest});
          request.resolve(url);
        }
      } catch (error) {
        entries.forEach(([,request])=>request.reject(error));
      } finally {
        for (const [path,request] of entries) {
          if (pendingImages.get(path)===request) pendingImages.delete(path);
        }
        if (imageSignQueue.size) scheduleImageSigning();
      }
    });
  }
  async function resolveImage(id, variant = 'original', failedURL = '') {
    if (!['original','thumb','display'].includes(variant)) throw new Error(`Unsupported image variant: ${variant}`);
    const photo = [...publicRows,...state.adminRows].find(row=>row.id===id);
    if (!photo) throw new Error(`Cloud photograph is unavailable: ${id}`);
    const path = photo.edited_storage_path || photo.storage_path;
    if (!path) throw new Error(`Cloud photograph is unavailable: ${id}`);
    const hasVariants=photo.edited_storage_path ? photo.edited_image_variants : photo.image_variants;
    const imagePath = variant==='original' || !hasVariants ? path : variantPath(path,variant);
    if (failedURL && signedImages.get(imagePath)?.url===failedURL) signedImages.delete(imagePath);
    const displayId=variant==='display' && imagePath!==path && !failedURL && !isAdmin() &&
      photo.published && publicRows.includes(photo) ? id : null;
    return resolveStoragePath(imagePath,displayId);
  }
  async function resolveOriginalImage(id) {
    const photo=[...publicRows,...state.adminRows].find(row=>row.id===id);
    if (!photo?.storage_path) throw new Error(`Original cloud photograph is unavailable: ${id}`);
    return resolveStoragePath(photo.storage_path);
  }
  function cachedDisplayURL(photo) {
    const path=photo.edited_storage_path || photo.storage_path;
    const variants=photo.edited_storage_path ? photo.edited_image_variants : photo.image_variants;
    if (!variants || !path?.endsWith('.jpg')) return;
    const item=signedImages.get(variantPath(path,'display'));
    if (item && item.expiresAt>Date.now()) return item.url;
  }
  async function resolveStoragePath(path,displayId) {
    const cached = signedImages.get(path);
    if (cached && cached.expiresAt>Date.now()) return cached.url;
    if (navigator.onLine===false) throw new DOMException('Offline','AbortError');
    if (pendingImages.has(path)) return pendingImages.get(path).promise;
    const request={displayId};
    request.promise=new Promise((resolve,reject)=>{
      request.resolve=resolve;
      request.reject=reject;
    });
    imageSignQueue.set(path,request);
    pendingImages.set(path,request);
    scheduleImageSigning();
    return request.promise;
  }
  async function warmHomePhoto(records) {
    const photo=slideshowPhotos(photos(records))[0];
    const path=photo?.edited_storage_path || photo?.storage_path;
    if (!path || !(photo.edited_storage_path ? photo.edited_image_variants : photo.image_variants)) return;
    const url=await resolveStoragePath(variantPath(path,'display'));
    if (!started) homeStartup.warm(photo,url);
  }
  async function firstPublicRead() {
    const pending=homeStartup.claim();
    if (!pending) return rows(null,false,true);
    // A slow edge route should not add a full timeout before the direct read.
    let timer;
    let beginDirect;
    const direct=new Promise(resolve=>{
      beginDirect=resolve;
      timer=setTimeout(resolve,Math.max(0,homeStartup.start+1000-Date.now()));
    }).then(async()=>({records:await rows(null,false,true)}));
    const edge=pending.then(result=>{
      if (!result.error) return result;
      console.warn('Home acceleration unavailable; reading directly:',result.error);
      beginDirect();
      throw result.error;
    });
    const {records,preview}=await Promise.any([edge,direct]).finally(()=>clearTimeout(timer));
    if (preview && preview.expiresAt>Date.now() && !isAdmin()) {
      signedImages.set(preview.path,{url:preview.url,expiresAt:preview.expiresAt,public:true});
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
      const administrator = state.user.id;
      let managed;
      try {
        managed = decoratePhotos(await rows(state.client,true));
      } catch (error) {
        if (version !== loadVersion) return;
        throw error;
      }
      if (version === loadVersion && state.user?.id === administrator) {
        state.adminRows = managed;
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
    if (state.busy) return;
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
  function canLeave() {
    return !workspace || workspace.canLeave();
  }
  function renderAdmin() {
    if (workspace) return workspace.renderAdmin();
    const main=$('#main');
    main.innerHTML='<div class="page-shell admin-shell"><p data-admin-loading>Connecting to Supabase...</p></div>';
    const pending=main.querySelector('[data-admin-loading]');
    siteI18n.apply(main);
    loadScript('assets/js/workspace.js').then(()=>{
      if (!pending.isConnected || !route().isAdmin) return;
      workspace=globalThis.createPhotoWorkspace({
        state,isAdmin,initAuth,ensureAdminTools,refresh,mountConnect,setBusy,requireAdmin,
        fail,bucket,variantPath,rows,signedImages,projectURL,action
      });
      workspace.renderAdmin();
    }).catch(error=>{
      console.error('Workspace unavailable:',error);
      if (!pending.isConnected) return;
      pending.setAttribute('role','alert');
      pending.textContent=siteI18n.t('The request failed. Please retry.');
      const retry=document.createElement('button');
      retry.className='button button-outline';
      retry.textContent=siteI18n.t('Retry');
      retry.addEventListener('click',renderAdmin);
      pending.append(' ',retry);
    });
  }
  function setBusy(value) {
    state.busy = value;
    $('#main').querySelectorAll('.admin-shell button,.admin-shell input,.admin-shell select').forEach(input=>{input.disabled=value || input.dataset.orderBoundary==='true';});
    globalThis.siteGuestbook?.setAdminBusy(value);
    globalThis.siteContact?.setAdminBusy(value);
    globalThis.siteAnalytics?.setAdminBusy(value);
  }
  async function action(operation, rerender = true) {
    if (state.busy) return;
    setBusy(true);
    state.message = '';
    const target = $('#admin-message');
    if (target) target.textContent = 'Working...';
    try {
      await operation();
      if (route().isAdmin && rerender) renderAdmin();
      else if ($('#admin-message')) $('#admin-message').textContent = state.message;
    } catch (error) {
      state.message = error.message || 'The request failed. Please retry.';
      console.error('Portfolio cloud operation failed:',error);
      if ($('#admin-message')) $('#admin-message').textContent = state.message;
      else notify(state.message);
    } finally { setBusy(false); }
  }
  function requireAdmin() {
    if (!isAdmin()) throw new Error('Administrator sign in is required.');
  }
  function variantPath(path,variant) {
    return path ? path.replace(/\.jpg$/,`-${variant}.jpg`) : '';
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
    window.addEventListener('offline',()=>{
      automaticRead=null;
      // A reconnect must not join a signing batch stranded on the old network.
      for (const request of pendingImages.values()) request.reject(new DOMException('Offline','AbortError'));
      pendingImages.clear();
      imageSignQueue.clear();
    });
    window.addEventListener('online',()=>autoRefresh());
    const published = autoRefresh();
    const shouldInitAuth = route().isAdmin || Boolean(globalThis.supabase) || hasStoredAuthSession();
    if (shouldInitAuth) {
      await initAuth();
    } else {
      state.ready = true;
      resolveAuthReady();
    }
    await published;
    if (isAdmin()) {
      try { await refresh(true); }
      catch (error) { state.message = error.message; }
    }
    if (route().isAdmin && !workspace?.hasUnsavedEdits() && !state.busy) renderAdmin();
  }
  globalThis.siteAdminTools = ensureAdminTools;
  return {photos,takeFirstImage,get publicPhotoStatus() { return publicPhotoStatus; },renderAdmin,start,canLeave,resolveImage,resolveOriginalImage,imageFailure,isAdmin,authReady,ensureAdminTools,ensureMap,mountConnect,
    cachedDisplayURL,networkFailure,recover,getPhotoRating,submitPhotoRating,
    contact:{submit:contactSubmit,adminPage:contactAdminPage,manage:contactManage},
    guestbook:{projectURL,publicPage:guestbookPublicPage,submit:guestbookSubmit,adminPage:guestbookAdminPage,
      moderate:guestbookModerate,revision:guestbookRevision,restore:guestbookRestore,setBusy}};
})();

// Author: Jiaqi LI
const $ = (selector, scope = document) => scope.querySelector(selector);
const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, character => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));
const icon = name => `<i data-lucide="${name}" aria-hidden="true"></i>`;
const categories = [{id:'all',name:'All Works'}, {id:'nature',name:'Nature'}, {id:'street',name:'Street'}, {id:'life',name:'Everyday Life'}, {id:'architecture',name:'Architecture'}];
const imageURL = filename => `Leica_Photo/${encodeURIComponent(filename)}`;
const moonPhoto = {
  id:'moon-apollo11-bootprint',
  title:'Astro Footsteps',
  url:'assets/moon-photos/Astro%20Footsteps.jpg',
  alt:'Astronaut bootprint on the lunar surface',
  location:'Mare Tranquillitatis (the Sea of Tranquility)',
  date:'1969-07-20',
  tags:['Hasselblad','BnW']
};
const libraryPhotos = [
  {image:'L9999845.JPG',category:'architecture',tags:['Stone Walls','Textures']},
  {image:'L9999877.JPG',category:'architecture',tags:['Architecture','Light and Shadow']},
  {image:'L9999977.JPG',category:'street',tags:['Street','People'],date:'2026-09-12'},
  {image:'L1000011.jpg',category:'street',tags:['Street','Vehicles']},
  {image:'L1000014.jpg',category:'street',tags:['Street','People']},
  {image:'L1000040.jpg',category:'architecture',tags:['Statues','Tree Shadows']},
  {image:'L1000061.jpg',category:'architecture',tags:['Shrines','Statues']},
  {image:'L1000067.jpg',category:'life',tags:['Boats','Water']},
  {image:'L1000069.jpg',category:'nature',tags:['Water','Light and Shadow']},
  {image:'L1000080.jpg',category:'architecture',tags:['Architecture','Distance']},
  {image:'L1000089.jpg',category:'street',tags:['People','Light and Shadow']},
  {image:'L1000095.jpg',category:'street',tags:['Street','People']},
  {image:'L1000097.jpg',category:'life',tags:['Stickers','Details']},
  {image:'L1000102.JPG',category:'life',tags:['Ornaments','Details']},
  {image:'L1000112.jpg',category:'street',tags:['Street','Markets']},
  {image:'L1000114.jpg',category:'street',tags:['Street','People']},
  {image:'L1000118.jpg',category:'life',tags:['Textures','Details']},
  {image:'L1000119.jpg',category:'life',tags:['Ornaments','Expressions']},
  {image:'L1000122.jpg',category:'life',tags:['Ornaments','Lines']},
  {image:'L1000126.jpg',category:'nature',tags:['Water','Textures']},
  {image:'L1000134.jpg',category:'life',tags:['Everyday','Light and Shadow']},
  {image:'L1000199.jpg',category:'nature',tags:['Trees','Light and Shadow']},
  {image:'L1000206.jpg',category:'life',tags:['People','Everyday']},
  {image:'L1000209.jpg',category:'nature',tags:['Birds','Sky']},
  {image:'L1000231.jpg',category:'life',tags:['Ornaments','Order']}
].map(photo => ({...photo,id:`leica-${photo.image.split('.')[0]}`,title:photo.image.split('.')[0],tags:['Leica','BnW',...photo.tags],location:'',date:photo.date || ''}));
const defaultBiography = "I'm Jiaqi Li, a photographer based in Shanghai. My work focuses on black-and-white street photography, urban life, and light and shadow. I photograph with a Leica M6, a Leica M9, and a Hasselblad 503CX. Working primarily in Shanghai and surrounding cities, I create images defined by strong contrast, geometric composition, and a quiet attention to human moments. Through a minimalist visual language, I explore the relationship between people, architecture, and atmosphere.\n\nAlongside my photographic practice, I'm building a platform to share ongoing projects, photobooks, and curated series. My work is driven by consistency, observation, and storytelling — creating images that are both visually striking and emotionally grounded.";
let profile = {name:'Jiaqi LI',english:'PHOTOGRAPHER',location:'Shanghai, China',bio:defaultBiography,email:''};
let searchText = new URLSearchParams(location.hash.split('?')[1] || '').get('q') || '';
let activePhotoId = null;
let detailList = [];
let detailDirection = 0;
let detailPreload;
let toastTimer;
let slideIndex = 0;
let slideRequest = 0;
const slidePreloads = new Map();
const compactSlideshow = matchMedia('(max-width: 700px)');
const weeklyUpdateTimeZone = 'Asia/Shanghai';
let weeklyUpdatePromptTimer = 0;
let weeklyUpdateSeenThisSession = '';
let weeklyStorageWarningShown = false;
function preloadSlide(url, priority = 'low') {
  if (slidePreloads.has(url)) {
    const cached = slidePreloads.get(url);
    slidePreloads.delete(url);
    slidePreloads.set(url,cached);
    if (priority === 'high') cached.image.fetchPriority = 'high';
    return cached.promise;
  }
  const early = priority==='high' && cloud.takeFirstImage(url);
  const image = early || new Image();
  image.decoding = 'async';
  image.fetchPriority = priority;
  let cancel;
  let settled = false;
  const pending = new Promise((resolve,reject) => {
    const timer = setTimeout(()=>cancel('TimeoutError'),15000);
    cancel = (reason='AbortError')=>{
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      image.removeAttribute('src');
      reject(new DOMException('Photograph loading timed out or was cancelled.',reason));
    };
    if (!early) image.src = url;
    image.decode().then(()=>{ settled = true; clearTimeout(timer); resolve(image); },error=>{
      settled = true;
      clearTimeout(timer);
      reject(error);
    });
  }).catch(error => {
    if (slidePreloads.get(url)?.promise === pending) slidePreloads.delete(url);
    throw error;
  });
  slidePreloads.set(url,{promise:pending,image,cancel});
  const limit = compactSlideshow.matches ? 5 : 12;
  while (slidePreloads.size > limit) {
    const oldest = slidePreloads.keys().next().value;
    slidePreloads.get(oldest).cancel();
    slidePreloads.delete(oldest);
  }
  return pending;
}
function icons() { if (globalThis.lucide) lucide.createIcons(); }
function notify(message) { $('#toast').textContent = message; $('#toast').classList.add('visible'); clearTimeout(toastTimer); toastTimer = setTimeout(() => $('#toast').classList.remove('visible'), 3500); }
function allPhotos() { return cloud.photos(); }
function weeklyDateKey(date) {
  const parts=new Intl.DateTimeFormat('en-CA',{
    timeZone:weeklyUpdateTimeZone,year:'numeric',month:'2-digit',day:'2-digit'
  }).formatToParts(date);
  const values=Object.fromEntries(parts.map(part=>[part.type,part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}
function weekStartKey(date=new Date()) {
  const [year,month,day]=weeklyDateKey(date).split('-').map(Number);
  const localDay=Date.UTC(year,month-1,day);
  const daysSinceMonday=(new Date(localDay).getUTCDay()+6)%7;
  return new Date(localDay-daysSinceMonday*86400000).toISOString().slice(0,10);
}
function weeklyUpdatePhotos(week=weekStartKey()) {
  const start=Date.parse(`${week}T00:00:00+08:00`);
  const end=start+7*86400000;
  return allPhotos().filter(photo=>Number.isFinite(photo.created) &&
    photo.created>=start && photo.created<end)
    .sort((first,second)=>second.created-first.created || first.id.localeCompare(second.id))
    .slice(0,6);
}
function weeklyUpdateStorageKey(week) { return `jiaqi-weekly-update:${week}`; }
function weeklyUpdateSeen(week) {
  if (weeklyUpdateSeenThisSession===week) return true;
  try {
    if (localStorage.getItem(weeklyUpdateStorageKey(week))==='seen') {
      weeklyUpdateSeenThisSession=week;
      return true;
    }
  } catch (error) {
    if (!weeklyStorageWarningShown) {
      console.warn('Weekly update preference could not be read:',error);
      weeklyStorageWarningShown=true;
    }
  }
  return false;
}
function rememberWeeklyUpdate(week) {
  weeklyUpdateSeenThisSession=week;
  try {
    localStorage.setItem(weeklyUpdateStorageKey(week),'seen');
  } catch (error) {
    if (!weeklyStorageWarningShown) {
      console.warn('Weekly update preference could not be saved:',error);
      weeklyStorageWarningShown=true;
    }
  }
}
function renderWeeklyUpdateContent(photos,week) {
  const dialog=$('#weekly-update-dialog');
  dialog.dataset.weekStart=week;
  dialog.dataset.language=siteI18n.language;
  dialog.dataset.photoIds=photos.map(photo=>photo.id).join(',');
  dialog.innerHTML=`<div class="weekly-update-content">
    <header class="weekly-update-heading">
      <div><span class="eyebrow">${escapeHTML(siteI18n.t('NEW THIS WEEK'))}</span><h2 id="weekly-update-title">${escapeHTML(siteI18n.t('This week in photographs'))}</h2>
      <p>${escapeHTML(siteI18n.t('A few places, moments, and photographs from this week.'))}</p></div>
      <button type="button" class="icon-button close-dialog weekly-update-close" data-weekly-update-close aria-label="${escapeHTML(siteI18n.t('Close weekly update'))}" title="${escapeHTML(siteI18n.t('Close weekly update'))}">${icon('x')}</button>
    </header>
    <div class="weekly-update-grid">${photos.map(photo=>`<article class="weekly-update-card">
      <button type="button" class="weekly-update-photo" data-photo="${escapeHTML(photo.id)}" aria-label="View photograph: ${escapeHTML(photo.title)}">
        ${photoMarkup(photo,'thumb','loading="lazy" decoding="async"')}
      </button>
      <h3>${escapeHTML(photo.title)}</h3>
      <p>${icon('map-pin')}<span>${escapeHTML(photo.location || siteI18n.t('Location not specified'))}</span></p>
    </article>`).join('')}</div>
  </div>`;
  icons();
  siteI18n.apply(dialog);
}
function openWeeklyUpdate(week=weekStartKey()) {
  clearTimeout(weeklyUpdatePromptTimer);
  weeklyUpdatePromptTimer=0;
  if ($('#weekly-update-dialog').open) return;
  const photos=weeklyUpdatePhotos(week);
  if (!photos.length) return;
  renderWeeklyUpdateContent(photos,week);
  const dialog=$('#weekly-update-dialog');
  stopSlideAutoplay();
  dialog.showModal();
  hydratePhotoImages(dialog);
}
function syncWeeklyUpdate() {
  const routeNow=route();
  if (routeNow.isAdmin || !routeNow.valid) {
    clearTimeout(weeklyUpdatePromptTimer);
    weeklyUpdatePromptTimer=0;
    return;
  }
  const dialog=$('#weekly-update-dialog');
  const trigger=$('[data-weekly-update]');
  if (trigger) trigger.setAttribute('aria-controls','weekly-update-dialog');
  if (dialog.open) {
    if (dialog.dataset.weekStart!==weekStartKey()) {
      dialog.close();
      return;
    }
    const photos=weeklyUpdatePhotos(dialog.dataset.weekStart);
    if (dialog.dataset.language!==siteI18n.language ||
      dialog.dataset.photoIds!==photos.map(photo=>photo.id).join(',')) {
      const focusedClose=document.activeElement===dialog.querySelector('[data-weekly-update-close]');
      renderWeeklyUpdateContent(photos,dialog.dataset.weekStart);
      hydratePhotoImages(dialog);
      if (focusedClose) dialog.querySelector('[data-weekly-update-close]').focus({preventScroll:true});
    }
    return;
  }
  const week=weekStartKey();
  const photos=weeklyUpdatePhotos(week);
  if (routeNow.isHome && !photos.length) trigger?.remove();
  if (!photos.length || weeklyUpdateSeen(week)) {
    clearTimeout(weeklyUpdatePromptTimer);
    weeklyUpdatePromptTimer=0;
    return;
  }
  if (weeklyUpdatePromptTimer) return;
  weeklyUpdatePromptTimer=setTimeout(()=>{
    weeklyUpdatePromptTimer=0;
    if ($('#photo-dialog').open || $('#moon-album').open) return;
    if (!weeklyUpdateSeen(week) && weeklyUpdatePhotos(week).length) openWeeklyUpdate(week);
  },700);
}
function photoURL(photo, variant = 'original') {
  if (photo.storage_path || photo.edited_storage_path) return '';
  if (variant !== 'original') {
    const url = variant === 'thumb' ? photo.thumbnail_url : photo.display_url;
    if (url) return url;
    if (!photo.url && photo.image && libraryPhotos.some(item=>item.image === photo.image)) {
      return `Leica_Photo/optimized/${encodeURIComponent(photo.image)}-${variant}.jpg`;
    }
  }
  if (photo.url) return photo.url;
  return imageURL(photo.image);
}
async function preloadPhoto(photo, variant, priority = 'low') {
  let url;
  const remote = photo.storage_path || photo.edited_storage_path;
  try {
    url = remote ? await cloud.resolveImage(photo.id,variant) : photoURL(photo,variant);
    return await preloadSlide(url,priority);
  }
  catch (error) {
    if (priority !== 'high' || error.name==='NotFoundError' || cloud.networkFailure(error)) throw error;
    if (url && navigator.onLine!==false && error.name==='EncodingError') {
      try {
        if (remote) url = await cloud.resolveImage(photo.id,variant,url);
        return await preloadSlide(url,priority);
      } catch (retryError) {
        console.warn('Photograph retry failed:',retryError);
        if (cloud.networkFailure(retryError)) throw retryError;
      }
    }
    const fallback = remote ? await cloud.resolveImage(photo.id,'original') : photoURL(photo);
    if (url === fallback) throw error;
    return preloadSlide(fallback,priority);
  }
}
function photoMarkup(photo, variant = 'original', attributes = '', deferSource = false) {
  const alt=photo===moonPhoto ? siteI18n.t(moonPhoto.alt) : photo.title;
  if (photo.image_error) {
    const label = siteI18n.t('Image unavailable');
    return `<span class="photo-unavailable" role="img" aria-label="${escapeHTML(label+': '+alt)}">${icon('image-off')}<span>${escapeHTML(label)}</span></span>`;
  }
  if (photo.storage_path || photo.edited_storage_path) {
    return `<img data-cloud-photo="${escapeHTML(photo.id)}" data-cloud-variant="${variant}" alt="${escapeHTML(alt)}" ${attributes}>`;
  }
  return `<img ${deferSource?'data-grid-src':'src'}="${escapeHTML(photoURL(photo,variant))}" ${variant!=='original'?`data-fallback-src="${escapeHTML(photoURL(photo))}"`:''} alt="${escapeHTML(alt)}" ${attributes}>`;
}
let cloudPhotoObserver;
let detailZoomCleanup = ()=>{};
let cancelDetailLoad = ()=>{};
const DETAIL_LOADER_DELAY_MS = 150;
const DETAIL_LOADER_MIN_VISIBLE_MS = 350;
const photoRatingStorageKey = 'jiaqi-photo-ratings';
const photoRatingComments = [
  'Try another hobby.',
  'Poor camera you have.',
  'Fine, just fine.',
  'Not bad.',
  'Like it.'
];
let photoRatings;
let panzoomRequest = null;
function ensurePanzoom() {
  if (globalThis.Panzoom) return Promise.resolve(globalThis.Panzoom);
  if (!panzoomRequest) {
    panzoomRequest = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = new URL('vendor/panzoom-4.6.0.min.js', document.baseURI).href;
      script.onload = () => globalThis.Panzoom ? resolve(globalThis.Panzoom) : reject(new Error('Panzoom unavailable'));
      script.onerror = () => { panzoomRequest = null; reject(new Error('Could not load panzoom')); };
      document.head.append(script);
    });
  }
  return panzoomRequest;
}
function clearDetailZoom() {
  detailZoomCleanup();
  detailZoomCleanup=()=>{};
}
const touchViewer=matchMedia('(any-pointer: coarse)');
let detailZoom;
let detailTouch;
function bindDetailTouch(viewport) {
  const controller=new AbortController();
  const options={signal:controller.signal};
  const points=new Map();
  const frame=viewport.querySelector('.detail-zoom-frame');
  const layout=viewport.closest('.detail-layout');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let start,axis,lastTap,pinch,pan;
  const distance=(a,b)=>Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
  const midpoint=(a,b)=>({clientX:(a.clientX+b.clientX)/2,clientY:(a.clientY+b.clientY)/2});
  const clearDrag=()=>{
    if (frame.isConnected && frame.style.transform && !reduced.matches) {
      frame.animate([{transform:frame.style.transform},{transform:'none'}],{duration:160,easing:'ease-out'});
    }
    frame.style.transform='';
  };
  const cancel=()=>{
    clearDrag();
    points.clear();
    start=axis=lastTap=pinch=pan=null;
  };
  viewport.addEventListener('pointerdown',event=>{
    if (event.pointerType!=='touch' || event.target.closest('button')) return;
    // Own touch pointers before Panzoom's mouse handler on the inner frame.
    event.stopPropagation();
    if (event.isTrusted) viewport.setPointerCapture(event.pointerId);
    points.set(event.pointerId,event);
    if (points.size===1) {
      frame.getAnimations().forEach(animation=>animation.cancel());
      start=event;
      axis=null;
      pan=detailZoom?.getScale()>1.001 ? detailZoom.getPan() : null;
      return;
    }
    clearDrag();
    start=axis=lastTap=pan=null;
    if (points.size===2 && detailZoom) {
      const [a,b]=points.values();
      const bounds=frame.getBoundingClientRect();
      const center=midpoint(a,b);
      const scale=detailZoom.getScale();
      const offset=detailZoom.getPan();
      pinch={scale,distance:Math.max(1,distance(a,b)),bounds,
        x:(center.clientX-bounds.left-bounds.width/2)/scale-offset.x,
        y:(center.clientY-bounds.top-bounds.height/2)/scale-offset.y};
    } else pinch=null;
  },{...options,capture:true});
  viewport.addEventListener('pointermove',event=>{
    if (!points.has(event.pointerId)) return;
    points.set(event.pointerId,event);
    if (pinch && detailZoom) {
      const [a,b]=points.values();
      const center=midpoint(a,b);
      const {bounds}=pinch;
      const scale=Math.min(detailZoom.getOptions().maxScale,Math.max(1,pinch.scale*distance(a,b)/pinch.distance));
      // Keep the original image point under the moving fingers, even before the next paint.
      const clamp=(value,length)=>{
        const limit=length*(1-1/scale)/2;
        return Math.max(-limit,Math.min(limit,value));
      };
      detailZoom.zoom(scale,{animate:false,contain:undefined});
      detailZoom.pan(
        clamp((center.clientX-bounds.left-bounds.width/2)/scale-pinch.x,bounds.width),
        clamp((center.clientY-bounds.top-bounds.height/2)/scale-pinch.y,bounds.height),
        {animate:false,force:true,contain:undefined});
      return;
    }
    if (!start) return;
    const dx=event.clientX-start.clientX,dy=event.clientY-start.clientY;
    if (pan && detailZoom) {
      const scale=detailZoom.getScale();
      if (Math.hypot(dx,dy)>10) axis='pan';
      detailZoom.pan(pan.x+dx/scale,pan.y+dy/scale);
      return;
    }
    if (!axis && Math.hypot(dx,dy)>10) {
      lastTap=null;
      if (detailList.length>1 && Math.abs(dx)>Math.abs(dy)*1.25) axis='x';
      else if (dy>Math.abs(dx)*1.25 && layout.scrollTop<=0) axis='y';
      else axis='ignore';
    }
    if (reduced.matches) return;
    if (axis==='x') frame.style.transform=`translateX(${dx*.85}px)`;
    if (axis==='y') frame.style.transform=`translateY(${Math.max(0,dy)*.85}px)`;
  },options);
  viewport.addEventListener('pointerup',event=>{
    if (!points.delete(event.pointerId)) return;
    if (pinch || points.size) {
      pinch=null;
      start=null;
      if (points.size===1 && detailZoom?.getScale()>1.001) {
        start=points.values().next().value;
        pan=detailZoom.getPan();
        axis='pan';
      }
      return;
    }
    if (!start) return;
    const dx=event.clientX-start.clientX,dy=event.clientY-start.clientY;
    const elapsed=event.timeStamp-start.timeStamp;
    start=null;
    if (!pan && axis==='x' && Math.abs(dx)>Math.abs(dy)*1.25 &&
        (Math.abs(dx)>=Math.min(80,viewport.clientWidth*.18) || (elapsed<240 && Math.abs(dx)>=34))) {
      const step=dx<0?1:-1;
      stepPhoto(step);
      if (!reduced.matches) {
        $('#photo-detail .detail-zoom-frame').animate(
          [{transform:`translateX(${step*12}%)`},{transform:'none'}],{duration:160,easing:'ease-out'});
      }
      return;
    }
    if (!pan && axis==='y' && dy>=80 && dy>Math.abs(dx)*1.25) {
      $('#photo-dialog').close();
      return;
    }
    pan=null;
    clearDrag();
    if (axis || elapsed>280 || Math.hypot(dx,dy)>10 || !detailZoom) {
      lastTap=null;
      return;
    }
    if (lastTap && event.timeStamp-lastTap.timeStamp<320 && distance(lastTap,event)<32) {
      lastTap=null;
      if (detailZoom.getScale()>1.001) detailZoom.reset({animate:false,contain:undefined});
      else detailZoom.zoomToPoint(Math.min(2,detailZoom.getOptions().maxScale),event);
    } else lastTap=event;
  },options);
  viewport.addEventListener('pointercancel',cancel,options);
  viewport.addEventListener('lostpointercapture',event=>{if (points.has(event.pointerId)) cancel();},options);
  window.addEventListener('resize',cancel,options);
  return {cancel,destroy:()=>controller.abort()};
}
function mountDetailZoom(image) {
  const viewport=image.closest('.detail-viewport');
  if (!viewport || !image.naturalWidth || !$('#photo-dialog').open) return;
  clearDetailZoom();
  const stage=viewport.closest('.detail-image');
  const frame=image.parentElement;
  const tools=stage.querySelector('.detail-zoom-controls');
  if (!globalThis.Panzoom) {
    ensurePanzoom().then(() => {
      if (image.isConnected && $('#photo-dialog').open && stage.querySelector('img') === image) mountDetailZoom(image);
    }).catch(() => { tools.hidden = true; });
    return;
  }
  const controller=new AbortController();
  const options={signal:controller.signal};
  let dimensions='';
  let nativeScale;
  let zoom;
  const update=()=>{
    if (!zoom) return;
    const scale=zoom.getScale();
    const maximum=zoom.getOptions().maxScale;
    viewport.dataset.zoomScale=String(scale);
    viewport.dataset.zoomMax=String(maximum);
    tools.querySelector('output').textContent=`${Math.round(scale/nativeScale*100)}%`;
    tools.querySelector('[data-detail-zoom="in"]').disabled=scale>=maximum-.001;
    tools.querySelector('[data-detail-zoom="out"]').disabled=scale<=1.001;
    tools.querySelector('[data-detail-zoom="reset"]').disabled=scale<=1.001;
    zoom.setOptions({cursor:scale>1.001?'grab':'default'});
  };
  const fit=()=>{
    const ratio=window.devicePixelRatio || 1;
    const key=`${viewport.clientWidth}:${viewport.clientHeight}:${ratio}`;
    if (key===dimensions || !viewport.clientWidth || !viewport.clientHeight) return;
    dimensions=key;
    const fitted=Math.min(viewport.clientWidth/image.naturalWidth,viewport.clientHeight/image.naturalHeight,1/ratio);
    frame.style.width=`${image.naturalWidth*fitted}px`;
    frame.style.height=`${image.naturalHeight*fitted}px`;
    nativeScale=Math.max(1,1/(fitted*ratio));
    const maximum=touchViewer.matches ? Math.max(2,nativeScale) : nativeScale;
    if (zoom) {
      detailTouch?.cancel();
      zoom.setOptions({maxScale:maximum});
      zoom.reset({animate:false,contain:undefined});
      update();
    }
    return maximum;
  };
  const maximum=fit();
  if (!maximum) return;
  zoom=Panzoom(image,{minScale:1,maxScale:maximum,step:.12,contain:'outside',canvas:true,panOnlyWhenZoomed:true,cursor:'default'});
  detailZoom=zoom;
  image.addEventListener('panzoomchange',update,options);
  viewport.addEventListener('wheel',event=>{
    if (zoom.getOptions().maxScale<=1.001) return;
    zoom.zoomWithWheel(event);
  },{...options,passive:false});
  tools.addEventListener('click',event=>{
    const action=event.target.closest('[data-detail-zoom]')?.dataset.detailZoom;
    if (action==='in') zoom.zoomIn({animate:false});
    if (action==='out') zoom.zoomOut({animate:false});
    if (action==='reset') zoom.reset({animate:false,contain:undefined});
  },options);
  image.addEventListener('panzoomstart',()=>{if (zoom.getScale()>1) frame.style.cursor='grabbing';},options);
  image.addEventListener('panzoomend',update,options);
  const observer=new ResizeObserver(fit);
  observer.observe(viewport);
  window.addEventListener('resize',fit,options);
  detailZoomCleanup=()=>{
    detailZoom=null;
    controller.abort();
    observer.disconnect();
    zoom.destroy();
    zoom.resetStyle();
    frame.style.width='';
    frame.style.height='';
    tools.querySelectorAll('button').forEach(button=>{button.disabled=true;});
  };
  update();
}
function releaseDetailPreload() {
  if (detailPreload && !detailPreload.image.complete) detailPreload.image.removeAttribute('src');
  detailPreload=null;
}
function takeDetailPreload(photo,placeholder) {
  const pending=detailPreload;
  if (!pending) return placeholder;
  const url=placeholder?.dataset.cloudPhoto ? cloud.cachedDisplayURL(photo) : placeholder?.getAttribute('src');
  if (!url || pending.id!==photo.id || pending.url!==url ||
      (pending.image.complete && !pending.image.naturalWidth)) {
    releaseDetailPreload();
    return placeholder;
  }
  detailPreload=null;
  const {image}=pending;
  for (const attr of placeholder.attributes) {
    if (attr.name!=='src') image.setAttribute(attr.name,attr.value);
  }
  if (image.dataset.cloudPhoto) {
    image.dataset.cloudQueued='true';
    image.dataset.cloudLoading='true';
  }
  placeholder.replaceWith(image);
  return image;
}
function canWarmDetail() {
  const connection = navigator.connection;
  return detailList.length>=2 && (!compactSlideshow.matches || detailDirection) &&
    !document.hidden && navigator.onLine!==false && !connection?.saveData &&
    !['slow-2g','2g','3g'].includes(connection?.effectiveType);
}
async function warmNextDetail() {
  if (!canWarmDetail()) return;
  const nextId = detailList[(detailList.indexOf(activePhotoId) + (detailDirection || 1) + detailList.length) % detailList.length];
  const next = allPhotos().find(photo=>photo.id === nextId);
  if (!next || next.image_error) return;
  // Legacy cloud records without display copies resolve directly to full originals.
  if (next.edited_storage_path ? !next.edited_image_variants : next.storage_path && !next.image_variants) return;
  if (!next.storage_path && !next.edited_storage_path && photoURL(next,'display') === photoURL(next)) return;
  const remote = next.edited_storage_path || next.storage_path;
  if (remote && !remote.endsWith('.jpg')) return;
  // Do not retain a trail of decoded viewer images in the carousel's cache.
  const image = new Image();
  const pending={image,id:next.id};
  detailPreload=pending;
  try {
    const url = remote ? await cloud.resolveImage(next.id,'display') : photoURL(next,'display');
    // Let the visible image consume its signed URL before dispatching speculative work.
    await Promise.resolve();
    if (detailPreload!==pending || !canWarmDetail() || !$('#photo-dialog').open) return;
    pending.url=url;
    image.fetchPriority='low';
    image.decoding='async';
    image.src=url;
    await image.decode();
  } catch (error) {
    if (detailPreload!==pending) return;
    detailPreload=null;
    console.warn('Next photograph preload failed:',error);
  }
}
function detailPreview(image) {
  const id = CSS.escape(activePhotoId);
  const source = [...document.querySelectorAll(`[data-photo="${id}"] img, .slide-open[data-home-photo="${id}"] img`)]
    .find(candidate=>candidate.complete && candidate.naturalWidth);
  if (!source) return;
  // Snapshot decoded pixels without requesting another signed URL or copying a full-size canvas.
  const preview = document.createElement('canvas');
  const scale = Math.min(1,800/Math.max(source.naturalWidth,source.naturalHeight));
  preview.width = Math.max(1,Math.round(source.naturalWidth*scale));
  preview.height = Math.max(1,Math.round(source.naturalHeight*scale));
  const context = preview.getContext('2d');
  if (!context) {
    console.warn('Photograph preview canvas is unavailable.');
    return;
  }
  context.drawImage(source,0,0,preview.width,preview.height);
  preview.className = 'detail-preview';
  preview.setAttribute('aria-hidden','true');
  image.after(preview);
  return preview;
}
function trackDetailImageLoading(image) {
  const stage = image.closest('.detail-image');
  const dialog = image.closest('#photo-dialog');
  if (!stage || !dialog?.open) return;
  cancelDetailLoad();
  stage.setAttribute('aria-busy','true');
  let preview;
  let timer;
  let visibleSince;
  const isCurrent = () => cancelDetailLoad === cleanup && dialog.open &&
    image.isConnected && stage.querySelector('img') === image;
  const deadline = image.dataset.cloudPhoto && setTimeout(()=>{
    if (!isCurrent()) return;
    cloud.imageFailure(image.dataset.cloudPhoto,new DOMException('Photograph loading timed out.','TimeoutError'));
    showImageUnavailable(image);
    image.removeAttribute('src');
  },22000);
  const reveal = () => {
    if (!isCurrent()) return;
    if (preview && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const fading = preview;
      preview = null;
      const fade = fading.animate([{opacity:1},{opacity:0}],{duration:240,easing:'ease',fill:'forwards'});
      fade.onfinish = fade.oncancel = ()=>fading.remove();
    }
    cleanup();
    requestAnimationFrame(()=>{
      if (!image.isConnected || !dialog.open) return;
      mountDetailZoom(image);
    });
  };
  const ready = () => {
    if (!isCurrent()) return;
    clearTimeout(deadline);
    clearTimeout(timer);
    const remaining = visibleSince === undefined ? 0 : DETAIL_LOADER_MIN_VISIBLE_MS - (performance.now() - visibleSince);
    if (remaining > 0) timer = setTimeout(reveal,Math.ceil(remaining));
    else reveal();
  };
  const finish = () => {
    if (typeof image.decode === 'function') {
      image.decode().catch(()=>{}).then(ready);
    } else {
      ready();
    }
  };
  const cleanup = () => {
    clearTimeout(timer);
    clearTimeout(deadline);
    preview?.remove();
    image.removeEventListener('load',finish);
    stage.removeAttribute('data-loader-visible');
    stage.removeAttribute('aria-busy');
    cancelDetailLoad = ()=>{};
  };
  cancelDetailLoad = cleanup;
  if (image.complete && image.naturalWidth) {
    ready();
  } else {
    preview = detailPreview(image);
    if (!preview) timer = setTimeout(()=>{
      if (!isCurrent()) return;
      stage.setAttribute('data-loader-visible','');
      visibleSince = performance.now();
    },DETAIL_LOADER_DELAY_MS);
    image.addEventListener('load',finish,{once:true});
  }
}
function addDetailRetry(unavailable) {
  unavailable.setAttribute('role','group');
  const retry=document.createElement('button');
  retry.type='button';
  retry.className='button button-outline';
  retry.textContent=siteI18n.t('Retry');
  retry.addEventListener('click',async()=>{
    retry.disabled=true;
    try { await cloud.recover(true); }
    finally { retry.disabled=false; }
  });
  unavailable.append(retry);
}
function showImageUnavailable(image) {
  if (image.closest('.detail-viewport')) {
    cancelDetailLoad();
    clearDetailZoom();
  }
  const unavailable = document.createElement('span');
  unavailable.className = 'photo-unavailable';
  unavailable.setAttribute('role','img');
  unavailable.setAttribute('aria-label',`${siteI18n.t('Image unavailable')}: ${image.alt}`);
  if (image.dataset.cloudPhoto) {
    unavailable.dataset.cloudPhoto=image.dataset.cloudPhoto;
    unavailable.dataset.cloudVariant=image.dataset.cloudVariant;
    unavailable.dataset.cloudAlt=image.alt;
  }
  unavailable.innerHTML = `${icon('image-off')}<span>${escapeHTML(siteI18n.t('Image unavailable'))}</span>`;
  image.replaceWith(unavailable);
  if (unavailable.dataset.cloudPhoto && unavailable.closest('#photo-detail')) addDetailRetry(unavailable);
  icons();
}
function retryCloudPhotoImages(root = document) {
  root.querySelectorAll('.photo-unavailable[data-cloud-photo]').forEach(unavailable=>{
    const image=document.createElement('img');
    image.dataset.cloudPhoto=unavailable.dataset.cloudPhoto;
    image.dataset.cloudVariant=unavailable.dataset.cloudVariant;
    image.alt=unavailable.dataset.cloudAlt;
    unavailable.replaceWith(image);
    if (image.closest('#photo-detail')) {
      image.draggable=false;
      image.fetchPriority='high';
    }
    trackDetailImageLoading(image);
  });
  hydratePhotoImages(root);
}
function getPhotoRatings() {
  if (photoRatings) return photoRatings;
  photoRatings = Object.create(null);
  try {
    const saved = localStorage.getItem(photoRatingStorageKey);
    if (!saved) return photoRatings;
    const parsed = JSON.parse(saved);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new TypeError('Stored photo ratings are not an object.');
    }
    for (const [id,rating] of Object.entries(parsed)) {
      if (Number.isInteger(rating) && rating >= 1 && rating <= 5) photoRatings[id] = rating;
    }
  } catch (error) {
    console.error('Local photograph ratings could not be read:',error);
  }
  return photoRatings;
}
function ratingPreviewEnabled(url = location) {
  return ['localhost','127.0.0.1','[::1]'].includes(url.hostname) &&
    new URLSearchParams(url.search).get('rating-preview') === '1';
}
function photoRatingMarkup(id) {
  const savedRating = getPhotoRatings()[id] || 0;
  const choices = photoRatingComments.map((_,index)=>{
    const rating=index+1;
    return `<label data-rating="${rating}"${rating<=savedRating?' data-filled="true"':''} style="--rating-index:${rating}"><input type="radio" name="photo-rating" value="${rating}"${savedRating===rating?' checked':''}><span class="rating-pebble" aria-hidden="true"></span><span class="sr-only">${rating} out of 5</span></label>`;
  }).join('');
  const selectedCopy = savedRating ? `${savedRating}/5 · ${siteI18n.t(photoRatingComments[savedRating-1])}` : siteI18n.t('Rate this photograph');
  const preview = ratingPreviewEnabled() ?
    `<section class="rating-community-preview"${savedRating?'':' hidden'} aria-label="${siteI18n.t('Community rating')}"><div class="rating-community-heading">${siteI18n.t('Community rating')}</div><div class="rating-community-score"><strong>4.4</strong><span>/ 5</span><span class="rating-community-count">· ${siteI18n.t('12 ratings')}</span></div><div class="rating-community-note">${siteI18n.t('Preview · sample data, not real ratings')}</div></section>` :
    `<section class="rating-community-preview" data-community-rating="${escapeHTML(id)}" hidden aria-label="${siteI18n.t('Community rating')}"><div class="rating-community-heading">${siteI18n.t('Community rating')}</div><div class="rating-community-score" hidden><strong data-community-average></strong><span>/ 5</span><span class="rating-community-count" data-community-count></span></div><div class="rating-community-note" data-community-status aria-live="polite"></div></section>`;
  return `<fieldset class="photo-rating" data-photo-rating="${escapeHTML(id)}" data-selected="${savedRating}"><legend class="sr-only">${siteI18n.t('Rate this photograph')}</legend><div class="photo-rating-options">${choices}</div><p class="photo-rating-copy" aria-live="polite" aria-atomic="true">${escapeHTML(selectedCopy)}</p><p class="photo-rating-note">${siteI18n.t('One rating per photograph. You can change your score later.')}</p><p class="photo-rating-error" aria-live="polite"></p><p class="photo-rating-cloud-error" aria-live="polite"></p><button type="button" class="photo-rating-retry" data-rating-retry hidden>${siteI18n.t('Retry sending rating')}</button></fieldset>${preview}`;
}
function updateCommunityRating(group,result) {
  const community=group.parentElement.querySelector('[data-community-rating]');
  if (!community) return;
  community.hidden=result.rating===null;
  const score=community.querySelector('.rating-community-score');
  const status=community.querySelector('[data-community-status]');
  if (result.rating===null) return;
  if (result.count!==null && result.average!==null) {
    score.hidden=false;
    community.querySelector('[data-community-average]').textContent=result.average.toFixed(1);
    community.querySelector('[data-community-count]').textContent=`· ${siteI18n.countRatings(result.count)}`;
    status.textContent='';
  } else {
    score.hidden=true;
    status.textContent=siteI18n.t('Community summary appears after five ratings.');
  }
}
async function loadCommunityRating(group) {
  const community=group.parentElement.querySelector('[data-community-rating]');
  if (!community) return;
  const version=Number(group.dataset.ratingRequest || 0)+1;
  group.dataset.ratingRequest=String(version);
  try {
    const result=await cloud.getPhotoRating(group.dataset.photoRating);
    if (!group.isConnected || group.dataset.ratingRequest!==String(version)) return;
    if (result.rating!==null) {
      group.dataset.selected=String(result.rating);
      group.querySelector(`input[value="${result.rating}"]`).checked=true;
      if (!savePhotoRating(group.dataset.photoRating,result.rating)) {
        group.parentElement.querySelector('.photo-rating-error').textContent=siteI18n.t('Could not save your rating on this device.');
      }
      updatePhotoRating(group,result.rating);
      updateCommunityRating(group,result);
      return;
    }
    const localScore=Number(group.dataset.selected);
    if (Number.isInteger(localScore) && localScore>=1 && localScore<=5) {
      submitCommunityRating(group,localScore);
      return;
    }
    updateCommunityRating(group,result);
  } catch (error) {
    if (!group.isConnected || group.dataset.ratingRequest!==String(version)) return;
    console.error('Community rating could not be loaded:',error);
    group.parentElement.querySelector('.photo-rating-cloud-error').textContent=
      siteI18n.t('Community ratings could not be loaded. Please try again later.');
  }
}
async function submitCommunityRating(group,rating) {
  const id=group.dataset.photoRating;
  const request=Number(group.dataset.ratingRequest || 0)+1;
  group.dataset.ratingRequest=String(request);
  group.dataset.submitting='true';
  group.querySelectorAll('input[type="radio"]').forEach(input=>{input.disabled=true;});
  const errorMessage=group.parentElement.querySelector('.photo-rating-cloud-error');
  const retry=group.querySelector('[data-rating-retry]');
  errorMessage.textContent='';
  retry.hidden=true;
  try {
    const result=await cloud.submitPhotoRating(id,rating);
    if (!group.isConnected || group.dataset.ratingRequest!==String(request)) return;
    if (result.rating!==rating) throw new Error('The saved rating could not be confirmed.');
    updateCommunityRating(group,result);
  } catch (error) {
    if (!group.isConnected || group.dataset.ratingRequest!==String(request)) return;
    console.error('Community rating could not be submitted:',error);
    errorMessage.textContent=siteI18n.t(error.message.includes('not configured')?
      'Community ratings are not configured yet. Please try again later.':
      'Community rating could not be submitted. Your score is saved on this browser.');
    retry.hidden=false;
  } finally {
    if (group.isConnected && group.dataset.ratingRequest===String(request)) {
      delete group.dataset.submitting;
      group.querySelectorAll('input[type="radio"]').forEach(input=>{input.disabled=false;});
    }
  }
}
function updatePhotoRating(group,rating,{animate=false,saveError=false}={}) {
  const value=Number(rating)||0;
  if (saveError) group.dataset.saveError='true';
  else if (animate) delete group.dataset.saveError;
  group.querySelectorAll('label[data-rating]').forEach(label=>{
    label.dataset.filled=String(Number(label.dataset.rating)<=value);
  });
  const copy=group.querySelector('.photo-rating-copy');
  copy.textContent=value?`${value}/5 · ${siteI18n.t(photoRatingComments[value-1])}`:siteI18n.t('Rate this photograph');
  group.querySelector('.photo-rating-error').textContent=group.dataset.saveError==='true'?siteI18n.t('Could not save your rating on this device.'):'';
  if (animate) {
    const options=group.querySelector('.photo-rating-options');
    options.removeAttribute('data-animate');
    void options.offsetWidth;
    options.setAttribute('data-animate','');
  }
}
function savePhotoRating(id,rating) {
  const ratings=getPhotoRatings();
  ratings[id]=rating;
  try {
    localStorage.setItem(photoRatingStorageKey,JSON.stringify(ratings));
    return true;
  } catch (error) {
    console.error('Photo rating could not be saved:',error);
    return false;
  }
}
function requestCloudPhoto(image) {
  if (!image.isConnected || image.dataset.cloudLoading) return;
  image.dataset.cloudLoading = 'true';
  const load = async()=>{
    try {
      return await cloud.resolveImage(image.dataset.cloudPhoto,image.dataset.cloudVariant);
    } catch (error) {
      if (!image.isConnected || image.dataset.cloudVariant==='original' ||
          error.name==='NotFoundError' || cloud.networkFailure(error)) throw error;
      return cloud.resolveImage(image.dataset.cloudPhoto,'original');
    }
  };
  load().then(url=>{
    if (image.isConnected) image.src=url;
  }).catch(error=>{
    if (!image.isConnected) return;
    cloud.imageFailure(image.dataset.cloudPhoto,error);
    showImageUnavailable(image);
  });
}
function hydratePhotoImages(root = document) {
  const images = root.querySelectorAll('img[data-cloud-photo]:not([data-cloud-queued]):not([data-defer-thumbs] img)');
  if (!images.length) return;
  if (typeof IntersectionObserver !== 'function') {
    images.forEach(requestCloudPhoto);
    return;
  }
  if (!cloudPhotoObserver) {
    cloudPhotoObserver = new IntersectionObserver(entries=>{
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        cloudPhotoObserver.unobserve(entry.target);
        requestCloudPhoto(entry.target);
      }
    },{rootMargin:'250px 0px'});
  }
  images.forEach(image=>{
    image.dataset.cloudQueued='true';
    if (image.closest('#photo-dialog[open]')) requestCloudPhoto(image);
    else cloudPhotoObserver.observe(image);
  });
}
globalThis.hydratePhotoImages = hydratePhotoImages;
globalThis.retryCloudPhotoImages = retryCloudPhotoImages;
let renderedHash = location.hash;
function route() {
  const [path, query = ''] = (location.hash.slice(1) || '/').split('?');
  const params = new URLSearchParams(query);
  const category = path.startsWith('/category/') ? path.split('/')[2] : 'all';
  const isCollection = path === '/works' || categories.some(item=>item.id!=='all' && path===`/category/${item.id}`);
  const explicitView = params.get('view');
  return {path,category,tag:params.get('tag') || '',country:params.get('country') || '',location:params.get('location') || '',search:params.get('q') || '',photo:params.get('photo') || '',explicitView,view:explicitView==='location'?'location':'months',dateOrder:params.get('order')==='oldest'?'oldest':'newest',isCollection,isHome:path === '/',isAbout:path === '/about',isAdmin:path === '/admin',isMap:path === '/map',valid:['/','/works','/about','/admin','/map'].includes(path) || isCollection};
}
function hashWithPhoto(photoId = '') {
  const [path, query = ''] = (location.hash.slice(1) || '/').split('?');
  const params = new URLSearchParams(query);
  if (photoId) params.set('photo', photoId);
  else params.delete('photo');
  return `#${path}${params.size ? `?${params}` : ''}`;
}
let viewerBaseHash;
function syncPhotoHash(photoId = '') {
  const currentQuery = (location.hash.slice(1) || '/').split('?')[1] || '';
  if (!photoId && !new URLSearchParams(currentQuery).has('photo')) return;
  const nextHash = hashWithPhoto(photoId);
  if (location.hash === nextHash) return;
  const url=location.href.split('#')[0] + nextHash;
  if (photoId && touchViewer.matches && !route().photo && !$('#photo-dialog').open) {
    viewerBaseHash=location.hash;
    history.pushState({viewerBaseHash},'',url);
  } else {
    history.replaceState(history.state,'',url);
  }
  renderedHash = location.hash;
}
function photoShareURL(photoId) {
  return new URL(hashWithPhoto(photoId), location.href.split('#')[0]).href;
}
function syncDeepLinkPhoto() {
  const current = route();
  const startupViewer=$('#startup-viewer');
  if (startupViewer.open && cloud.publicPhotoStatus!=='loading') {
    const id=startupViewer.querySelector('img')?.dataset.photoId;
    startupViewer.close();
    if (current.isHome && !current.photo && id && slideshowPhotos().some(photo=>photo.id===id)) {
      showPhoto(id,false,true);
      return;
    }
  }
  if (!current.photo || current.isAdmin || !current.valid) return;
  const photo = allPhotos().find(item => item.id === current.photo);
  if (photo) {
    if (!$('#photo-dialog').open || activePhotoId !== photo.id) {
      showPhoto(photo.id, false, current.isHome);
    }
    return;
  }
  if (cloud.publicPhotoStatus==='ready') {
    syncPhotoHash('');
    notify(siteI18n.t('Photograph not found'));
  }
}
function categoryName(id) { return categories.find(category => category.id === id)?.name || 'All Works'; }
function worksHash(options={}) {
  const current = route();
  const {category=current.category,tag=current.tag,country=current.country,place=current.location,query=searchText,view=current.explicitView,dateOrder=current.dateOrder} = options;
  const path = category === 'all' ? '/works' : `/category/${category}`;
  const params = new URLSearchParams();
  if (tag) params.set('tag',tag);
  if (country) params.set('country',country);
  if (place) params.set('location',place);
  if (query) params.set('q',query);
  if (view === 'location' || view === 'months') params.set('view',view);
  if (view !== 'location' && dateOrder === 'oldest') params.set('order','oldest');
  return `#${path}${params.size ? `?${params}` : ''}`;
}
function tagLink(tag) { return worksHash({category:'all',tag}); }
function tagMarkup(tags) { return tags.map(tag => `<a class="tag" href="${tagLink(tag)}"># ${escapeHTML(tag)}</a>`).join(''); }
function selectedCountry(current=route()) {
  if (current.country || !current.location) return current.country;
  const countries=new Set(allPhotos().filter(photo=>photo.location===current.location)
    .map(photo=>siteCountries.photoCountry(photo) || 'unspecified'));
  return countries.size===1?[...countries][0]:'';
}
function countryFilterLabel(code) {
  return code==='unspecified'?siteI18n.t('Country not specified'):
    siteCountries.normalizeCountryCode(code)?siteCountries.countryLabel(code):code;
}
function filterOptions(key) {
  const current = route();
  const matches = matchingPhotos({
    tag:key === 'tags' ? '' : current.tag,
    country:key === 'countries' ? '' : current.country,
    place:key === 'countries' ? '' : current.location
  });
  const counts = new Map();
  for (const photo of matches) {
    const values = key === 'tags' ? new Set(photo.tags) : [siteCountries.photoCountry(photo) || 'unspecified'];
    for (const value of values) counts.set(value,(counts.get(value) || 0) + 1);
  }
  const selected = key === 'tags' ? current.tag : selectedCountry(current);
  if (selected && !counts.has(selected)) counts.set(selected,0);
  if (key === 'countries') return [...counts].sort(([first],[second])=>first==='unspecified'?1:second==='unspecified'?-1:countryFilterLabel(first).localeCompare(countryFilterLabel(second),undefined,{sensitivity:'base'}));
  return [...counts].sort(([first],[second])=>first.localeCompare(second,undefined,{sensitivity:'base'}));
}
function photoCard(photo, deferSource = false) {
  const thumbnail=photoMarkup(photo,'thumb','loading="lazy" fetchpriority="low" decoding="async"',deferSource);
  return `<article class="photo-card"><button class="photo-open" data-photo="${photo.id}" aria-label="View photograph: ${escapeHTML(photo.title)}">${thumbnail}<span class="image-arrow">${icon('arrow-up-right')}</span></button><div class="photo-meta"><h3>${escapeHTML(photo.title)}</h3><span>${escapeHTML(photo.date.replaceAll('-','.'))}</span></div><p class="photo-caption">${icon('map-pin')}${escapeHTML(photo.location || 'Location not specified')}</p><div class="tags">${tagMarkup(photo.tags)}</div></article>`;
}
function matchingPhotos({category=route().category,tag=route().tag,country=route().country,place=route().location,query=searchText}={}) {
  const normalizedQuery = query.trim().toLocaleLowerCase();
  return allPhotos().filter(photo => (category === 'all' || photo.category === category) && (!tag || photo.tags.includes(tag)) && (!country || (siteCountries.photoCountry(photo) || 'unspecified') === country) && (!place || photo.location === place) && (!normalizedQuery || [photo.title,photo.location,...photo.tags].join(' ').toLocaleLowerCase().includes(normalizedQuery)));
}
function compareCaptureDates(first, second, order = 'newest') {
  const firstDate = captureDate(first);
  const secondDate = captureDate(second);
  if (!firstDate) return secondDate ? 1 : 0;
  if (!secondDate) return -1;
  return order === 'oldest' ? firstDate.localeCompare(secondDate) : secondDate.localeCompare(firstDate);
}
function filteredPhotos() {
  const photos = matchingPhotos();
  const current = route();
  if (!current.isCollection) return photos;
  if (current.view === 'location') {
    return photos.sort((first,second)=>{
      const firstLocation = String(first.location || '').trim();
      const secondLocation = String(second.location || '').trim();
      if (!firstLocation) return secondLocation ? 1 : compareCaptureDates(first,second,'newest');
      if (!secondLocation) return -1;
      return firstLocation.localeCompare(secondLocation,undefined,{sensitivity:'base'}) ||
        compareCaptureDates(first,second,'newest');
    });
  }
  return photos.sort((first,second)=>compareCaptureDates(first,second,current.dateOrder));
}
function monthLabel(month) {
  if (!month) return siteI18n.t('Date not specified');
  return new Intl.DateTimeFormat(siteI18n.language==='zh'?'zh-CN':siteI18n.language,{
    year:'numeric',month:'long',timeZone:'UTC'
  }).format(new Date(month+'-01T00:00:00Z'));
}
let gridFrame;
function clearGridWork() {
  cancelAnimationFrame(gridFrame);
  if (cloudPhotoObserver) {
    document.querySelectorAll('#photo-grid img[data-cloud-queued]').forEach(image=>cloudPhotoObserver.unobserve(image));
  }
}
function renderCollection(grid,photos,byLocation) {
  const groups = new Map();
  for (const photo of photos) {
    const key = byLocation ? String(photo.location || '').trim() : captureDate(photo).slice(0,7);
    if (!groups.has(key)) groups.set(key,[]);
    groups.get(key).push(photo);
  }
  const ordered=[...groups];
  let group=0,offset=0;
  grid.replaceChildren();
  function appendBatch(initial=false) {
    if (!grid.isConnected) return;
    let remaining=18;
    while (remaining && group<ordered.length) {
      const [key,items]=ordered[group];
      if (!offset) {
        const heading=byLocation ? `photo-location-${group}` : `photo-month-${key || 'unspecified'}`;
        const label=escapeHTML(byLocation ? key || siteI18n.t('Location not specified') : monthLabel(key));
        const title=!byLocation && key ? `<time datetime="${key}">${label}</time>` : label;
        grid.insertAdjacentHTML('beforeend',`<section class="photo-month" aria-labelledby="${heading}" data-${byLocation?'location':'month'}="${escapeHTML(key || 'unspecified')}"><header class="photo-month-heading"><h2 id="${heading}">${title}</h2><span>${siteI18n.countPhotos(items.length)}</span></header><div class="photo-grid"></div></section>`);
      }
      const target=grid.lastElementChild.lastElementChild;
      const batch=items.slice(offset,offset+remaining);
      const markup=batch.map(photo=>photoCard(photo)).join('');
      if (initial) {
        target.insertAdjacentHTML('beforeend',markup);
      } else {
        const cards=document.createElement('div');
        cards.innerHTML=markup;
        globalThis.lucide?.createIcons(cards);
        siteI18n.apply(cards);
        const added=[...cards.children];
        target.append(...added);
        added.forEach(card=>hydratePhotoImages(card));
      }
      offset+=batch.length;
      remaining-=batch.length;
      if (offset===items.length) {
        group++;
        offset=0;
      }
    }
    if (group<ordered.length) gridFrame=requestAnimationFrame(()=>appendBatch());
  }
  appendBatch(true);
}
function collectionViewTools() {
  const current = route();
  const monthly = current.view!=='location';
  return `<div class="collection-view-controls"><div class="collection-view" role="group" aria-label="Collection view"><button type="button" data-collection-view="months" aria-pressed="${monthly}">${icon('calendar-days')}<span>By month</span></button><button type="button" data-collection-view="location" aria-pressed="${!monthly}">${icon('map-pin')}<span>By location</span></button></div>${monthly?`<label class="filter-control"><span>Date order</span><select id="date-order" aria-label="Date order"><option value="newest" ${current.dateOrder==='newest'?'selected':''}>Newest first</option><option value="oldest" ${current.dateOrder==='oldest'?'selected':''}>Oldest first</option></select></label>`:''}</div>`;
}
let homeSelectedIds = null;
function shufflePhotos(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
function homeSelectedPhotos(photos) {
  if (!photos.length) return [];
  const byId = new Map(photos.map(photo => [photo.id, photo]));
  const kept = (homeSelectedIds || []).filter(id => byId.has(id));
  if (kept.length < Math.min(6, photos.length)) {
    const remaining = shufflePhotos(photos.filter(photo => !kept.includes(photo.id)));
    for (const photo of remaining) {
      if (kept.length >= 6) break;
      kept.push(photo.id);
    }
  }
  homeSelectedIds = kept;
  return kept.map(id => byId.get(id));
}
function renderGrid(firstSlide) {
  clearGridWork();
  const photos = filteredPhotos();
  const home = route().isHome;
  const shown = home && !searchText ? homeSelectedPhotos(photos) : photos;
  const grouped = route().isCollection && shown.length>0;
  const byLocation = route().view==='location';
  const grid = $('#photo-grid');
  grid.classList.toggle('photo-months',grouped);
  if (cloud.publicPhotoStatus!=='ready') {
    grid.innerHTML = cloud.publicPhotoStatus==='loading' ? '<p class="empty-state" role="status">Loading published photographs...</p>' : '';
    siteI18n.apply(grid);
    return;
  }
  const defer=Boolean(firstSlide && !window.scrollY);
  grid.toggleAttribute('data-defer-thumbs',defer);
  if (grouped) renderCollection(grid,shown,byLocation);
  else grid.innerHTML = shown.length ? shown.map(photo=>photoCard(photo,defer)).join('') : `<div class="empty-state">${icon('scan-search')}<h3>No moments found</h3><button class="button button-outline" id="clear-filters">View all works${icon('arrow-right')}</button></div>`;
  const summary = $('#collection-summary');
  if (summary) {
    const current = route();
    const filters = [current.tag ? `# ${current.tag}` : '',current.country ? countryFilterLabel(current.country) : '',current.location].filter(Boolean);
    summary.textContent = `${siteI18n.countPhotos(photos.length)} · ${[categoryName(current.category),...filters].join(' · ')}`;
  }
  icons();
  siteI18n.apply($('#main'));
  if (!defer) return hydratePhotoImages(grid);
  // Keep the cards interactive, but give the full-resolution slide a head start.
  const controller=new AbortController();
  const release=()=>{
    if (controller.signal.aborted) return;
    controller.abort();
    clearTimeout(timer);
    if (!grid.isConnected) return;
    grid.removeAttribute('data-defer-thumbs');
    for (const image of grid.querySelectorAll('img[data-grid-src]')) {
      image.src=image.dataset.gridSrc;
      delete image.dataset.gridSrc;
    }
    hydratePhotoImages(grid);
  };
  const timer=setTimeout(release,2500);
  window.addEventListener('scroll',release,{passive:true,signal:controller.signal});
  grid.addEventListener('focusin',release,{signal:controller.signal});
  firstSlide.finally(release);
}
function galleryTools() {
  const current = route();
  const categoryMatches = matchingPhotos({category:'all'});
  const categoryCounts = new Map(categories.map(category => [category.id,category.id === 'all' ? categoryMatches.length : categoryMatches.filter(photo=>photo.category===category.id).length]));
  const tags = filterOptions('tags');
  const countries=filterOptions('countries');
  const placesByCountry=new Map();
  for (const photo of matchingPhotos({country:'',place:''})) {
    if (!photo.location) continue;
    const code=siteCountries.photoCountry(photo) || 'unspecified';
    if (!placesByCountry.has(code)) placesByCountry.set(code,new Map());
    const places=placesByCountry.get(code);
    places.set(photo.location,(places.get(photo.location) || 0)+1);
  }
  const selectedLocation=current.location || (current.country ? countryFilterLabel(current.country) : siteI18n.t('All locations'));
  const locationMenu=`<details class="location-filter" id="location-filter"><summary class="filter-control"><span>Location</span><span class="location-filter-value" title="${escapeHTML(selectedLocation)}">${escapeHTML(selectedLocation)}</span>${icon('chevron-right')}</summary><div class="location-menu"><button type="button" data-filter-country="" aria-pressed="${!current.country && !current.location}">All locations</button>${countries.map(([code,count])=>{
    const places=[...(placesByCountry.get(code) || [])].sort(([first],[second])=>first.localeCompare(second,undefined,{sensitivity:'base'}));
    return `<details class="location-country"><summary>${escapeHTML(countryFilterLabel(code))} (${count})${icon('chevron-right')}</summary><div class="location-places"><button type="button" data-filter-country="${escapeHTML(code)}" aria-pressed="${current.country===code && !current.location}">${escapeHTML(siteI18n.t('All locations'))} (${count})</button>${places.map(([place,total])=>`<button type="button" data-filter-country="${escapeHTML(code)}" data-filter-place="${escapeHTML(place)}" aria-pressed="${current.location===place && (!current.country || current.country===code)}">${escapeHTML(place)} (${total})</button>`).join('')}</div></details>`;
  }).join('')}</div></details>`;
  const hasFilters = current.tag || current.country || current.location;
  return `<div class="gallery-tools"><nav class="categories" aria-label="Photography categories">${categories.map(category => { const count=categoryCounts.get(category.id) || 0; const active=current.category===category.id; return count ? `<a class="category-link ${active?'active':''}" href="${worksHash({category:category.id})}" ${active?'aria-current="page"':''}>${category.name}<span>${String(count).padStart(2,'0')}</span></a>` : `<span class="category-link unavailable" aria-disabled="true" title="No matching photographs">${category.name}<span>00</span></span>`; }).join('')}</nav><div class="gallery-filters" aria-label="Additional filters"><label class="filter-control"><span>Tag</span><select id="tag-filter" aria-label="Filter by tag"><option value="">All tags</option>${tags.map(([tag,count])=>`<option value="${escapeHTML(tag)}" ${current.tag===tag?'selected':''}>${escapeHTML(tag)} (${count})</option>`).join('')}</select></label>${locationMenu}</div><label class="search-box">${icon('search')}<input id="search" type="search" placeholder="Find a moment" aria-label="Search photos, tags or locations" value="${escapeHTML(searchText)}"></label></div>${hasFilters ? `<div class="active-filter"><span>Filtered by</span>${current.tag ? `<button type="button" data-remove-filter="tag"># ${escapeHTML(current.tag)} ${icon('x')}</button>` : ''}${current.country ? `<button type="button" data-remove-filter="country">${icon('map-pin')}${escapeHTML(countryFilterLabel(current.country))} ${icon('x')}</button>` : ''}${current.location ? `<button type="button" data-remove-filter="location">${icon('map-pin')}${escapeHTML(current.location)} ${icon('x')}</button>` : ''}<button type="button" class="clear-filter" data-clear-filters>Clear all</button></div>` : ''}`;
}
const SLIDE_AUTOPLAY_MS = 6000;
let slideAutoplayTimer = 0;
const slidePauseState = {hover:false,focus:false,touch:false};
function stopSlideAutoplay() {
  clearTimeout(slideAutoplayTimer);
  slideAutoplayTimer = 0;
}
function isSlideshowInView(slideshow) {
  const rect = slideshow.getBoundingClientRect();
  return rect.height > 0 && rect.bottom > 0 && rect.top < window.innerHeight;
}
function canAutoplaySlide() {
  const slideshow = $('.slideshow');
  if (!route().isHome || !slideshow || slideshow.hidden) return false;
  if (slideshowPhotos().length <= 1 || document.hidden) return false;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  if (document.querySelector('dialog[open]')) return false;
  if (!isSlideshowInView(slideshow)) return false;
  return !slidePauseState.hover && !slidePauseState.focus && !slidePauseState.touch;
}
function scheduleSlideAutoplay() {
  stopSlideAutoplay();
  if (!canAutoplaySlide()) return;
  slideAutoplayTimer = setTimeout(()=>{
    slideAutoplayTimer = 0;
    const stage = $('.slide-stage');
    if (!canAutoplaySlide() || !stage || stage.getAttribute('aria-busy') === 'true') return;
    slideIndex += 1;
    renderSlide(1);
  },SLIDE_AUTOPLAY_MS);
}
function mountSlideAutoplay(slideshow) {
  stopSlideAutoplay();
  slidePauseState.hover = false;
  slidePauseState.focus = false;
  slidePauseState.touch = false;
  if (!slideshow) return;
  slideshow.addEventListener('mouseenter',()=>{ slidePauseState.hover = true; stopSlideAutoplay(); });
  slideshow.addEventListener('mouseleave',()=>{ slidePauseState.hover = false; scheduleSlideAutoplay(); });
  slideshow.addEventListener('focusin',()=>{ slidePauseState.focus = true; stopSlideAutoplay(); });
  slideshow.addEventListener('focusout',event=>{
    if (slideshow.contains(event.relatedTarget)) return;
    slidePauseState.focus = false;
    scheduleSlideAutoplay();
  });
  slideshow.addEventListener('pointerdown',event=>{
    if (event.pointerType !== 'touch') return;
    slidePauseState.touch = true;
    stopSlideAutoplay();
  });
  const endTouch = ()=>{
    if (!slidePauseState.touch) return;
    slidePauseState.touch = false;
    scheduleSlideAutoplay();
  };
  slideshow.addEventListener('pointerup',endTouch);
  slideshow.addEventListener('pointercancel',endTouch);
}
window.addEventListener('scroll',()=>{
  if (!route().isHome) return;
  if (canAutoplaySlide()) {
    if (!slideAutoplayTimer) scheduleSlideAutoplay();
  } else {
    stopSlideAutoplay();
  }
},{passive:true});
document.addEventListener('visibilitychange',()=>{
  if (document.hidden) stopSlideAutoplay();
  else scheduleSlideAutoplay();
});
for (const dialog of document.querySelectorAll('#photo-dialog,#weekly-update-dialog,#moon-album')) {
  dialog.addEventListener('close',()=>scheduleSlideAutoplay());
}
async function renderSlide(direction = 0) {
  stopSlideAutoplay();
  const photos = slideshowPhotos();
  const request = ++slideRequest;
  const image = $('#slideshow-image');
  if (!image) return;
  const slideshow = image.closest('.slideshow');
  const pending = cloud.publicPhotoStatus==='loading';
  slideshow.hidden = !pending && photos.length===0;
  slideshow.toggleAttribute('data-pending',pending);
  slideshow.inert = pending;
  if (!photos.length) {
    slideIndex = 0;
    image.closest('.slide-stage').setAttribute('aria-busy','false');
    return;
  }
  slideIndex = (slideIndex + photos.length) % photos.length;
  const index = slideIndex;
  const stage = image.closest('.slide-stage');
  const checkOriginalAvailability = photo=>cloud.resolveImage(photo.id,'original').catch(error=>{
    if (request!==slideRequest || !stage.isConnected || cloud.networkFailure(error)) return;
    cloud.imageFailure(photo.id,error);
    renderSlide();
  });
  if (!stage.querySelector('.slide-preview')) {
    stage.insertAdjacentHTML('afterbegin', `<button class="slide-preview slide-preview-prev" data-slide-step="-1" aria-label="View previous photograph"><img alt="" decoding="async"></button><button class="slide-preview slide-preview-next" data-slide-step="1" aria-label="View next photograph"><img alt="" decoding="async"></button>`);
    stage.insertAdjacentHTML('beforeend','<span class="slide-loader" aria-hidden="true"><span class="um-sand-turn"><span class="cap cap-top"></span><span class="cap cap-bottom"></span><span class="bulb bulb-top"></span><span class="bulb bulb-bottom"></span><span class="sand sand-top"></span><span class="sand sand-bottom"></span><span class="stream"></span></span></span>');
  }
  stage.setAttribute('aria-busy','true');
  let photo;
  try {
    photo = photos[index];
    const nextImage = (await preloadPhoto(photo,'display','high')).cloneNode();
    nextImage.removeAttribute('data-startup');
    nextImage.removeAttribute('data-photo-id');
    nextImage.alt = photo.title;
    // A later click or a page re-render supersedes this entire three-image set.
    if (request !== slideRequest || !stage.isConnected) return;
    stage.querySelectorAll('.slide-transition-snapshot').forEach(node=>node.remove());
    stage.getAnimations({subtree:true}).forEach(animation=>{
      if (!(animation.effect?.target instanceof Element && animation.effect.target.closest('.slide-loader'))) animation.cancel();
    });
    const dir = Math.sign(direction);
    const animate = dir !== 0 && image.complete && image.naturalWidth > 0 &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches;
    const leavingSideSelector = dir > 0 ? '.slide-preview-prev' : '.slide-preview-next';
    const enteringSideSelector = dir > 0 ? '.slide-preview-next' : '.slide-preview-prev';
    const open = stage.querySelector('.slide-open');
    const leavingButton = stage.querySelector(leavingSideSelector);
    const enteringButton = stage.querySelector(enteringSideSelector);
    const reuseOutgoing = animate && photos.length > 1 &&
      open.dataset.homePhoto === photos[(index - dir + photos.length) % photos.length].id;
    let sideSnapshot;
    const mainRect = animate ? open.getBoundingClientRect() : null;
    const enteringRect = animate && enteringButton ? enteringButton.getBoundingClientRect() : null;
    if (animate) {
      const leavingImg = leavingButton?.querySelector('img');
      if (leavingButton && !leavingButton.hidden && leavingImg?.complete && leavingImg.naturalWidth > 0) {
        sideSnapshot = leavingImg.cloneNode(true);
        sideSnapshot.className = `slide-transition-snapshot slide-transition-side ${dir > 0 ? 'slide-preview-prev' : 'slide-preview-next'}`;
        sideSnapshot.alt = '';
        sideSnapshot.setAttribute('aria-hidden','true');
      }
    }
    const outgoingPreview = animate ? image.cloneNode(true) : null;
    if (outgoingPreview) {
      outgoingPreview.removeAttribute('id');
      outgoingPreview.alt = '';
    }
    nextImage.id = 'slideshow-image';
    image.replaceWith(nextImage);
    const options = {duration:680,easing:'cubic-bezier(.22,1,.36,1)'};
    const darkTheme = document.documentElement.dataset.theme !== 'light';
    const sideOpacity = darkTheme ? .52 : .5;
    const sideFilter = darkTheme ? 'brightness(.72)' : 'brightness(.9)';
    const warmDisplay = neighbor=>{
      if (compactSlideshow.matches) return;
      preloadPhoto(neighbor,'display').catch(error=>{
        if (error.name==='NotFoundError' || cloud.networkFailure(error)) return;
        if (neighbor.storage_path || neighbor.edited_storage_path) checkOriginalAvailability(neighbor);
      });
    };
    // Place the already-decoded outgoing main image directly into the leaving side slot so it can FLIP with zero swap flicker.
    if (reuseOutgoing && leavingButton && outgoingPreview) {
      leavingButton.querySelector('img').replaceWith(outgoingPreview);
      leavingButton.hidden = false;
    }
    for (const [offset,selector] of [[-1,'.slide-preview-prev'],[1,'.slide-preview-next']]) {
      const button = stage.querySelector(selector);
      const neighbor = photos[(index + offset + photos.length) % photos.length];
      button.title = `${offset === -1 ? 'Previous' : 'Next'}: ${neighbor.title}`;
      if (photos.length <= 1) {
        button.hidden = true;
        continue;
      }
      if (reuseOutgoing && button === leavingButton) {
        warmDisplay(neighbor);
        continue;
      }
      button.hidden = true;
      preloadPhoto(neighbor,'thumb').then(loaded=>{
        if (request !== slideRequest || !stage.isConnected) return;
        const preview = loaded.cloneNode();
        preview.alt = '';
        button.querySelector('img').replaceWith(preview);
        button.hidden = false;
        if (animate && button === enteringButton) {
          button.animate([
            {transform:`translateX(${dir * 24}%) perspective(1000px) rotateY(${-dir * 22}deg) scale(.68)`,opacity:0,filter:'brightness(.65)'},
            {transform:`translateX(0%) perspective(1000px) rotateY(${-dir * 14}deg) scale(.94)`,opacity:sideOpacity,filter:sideFilter}
          ],options);
        }
      }).catch(error=>{
        console.warn('Adjacent photograph preview failed:',error);
        if (cloud.networkFailure(error)) return;
        if (neighbor.storage_path || neighbor.edited_storage_path) checkOriginalAvailability(neighbor);
      });
      warmDisplay(neighbor);
    }
    if (!compactSlideshow.matches && photos.length > 2) {
      const lookahead = photos[(index + (dir || 1) * 2 + photos.length) % photos.length];
      preloadPhoto(lookahead,'thumb').catch(()=>{});
    }
    stage.dataset.index = String(index);
    open.dataset.homePhoto=photo.id;
    open.dataset.i18nAriaLabel=`View photograph: ${photo.title}`;
    open.setAttribute('aria-label',siteI18n.t(open.dataset.i18nAriaLabel));
    open.disabled=false;
    $('#slide-title').textContent = photo.title;
    $('#slide-counter').textContent = `${String(index+1).padStart(2,'0')} / ${String(photos.length).padStart(2,'0')}`;
    if (animate && mainRect) {
      const enterDx = enteringRect && enteringRect.width ? (enteringRect.left + enteringRect.width / 2) - (mainRect.left + mainRect.width / 2) : dir * mainRect.width * .38;
      const enterScale = enteringRect && mainRect.height ? Math.min(1, Math.max(.68, enteringRect.height / mainRect.height)) : .76;
      nextImage.animate([
        {transform:`translateX(${enterDx.toFixed(1)}px) perspective(1000px) rotateY(${-dir * 14}deg) scale(${enterScale.toFixed(3)})`,opacity:1,filter:sideFilter},
        {transform:'translateX(0px) perspective(1000px) rotateY(0deg) scale(1)',opacity:1,filter:'brightness(1)'}
      ],options);
      if (reuseOutgoing && leavingButton) {
        const targetRect = leavingButton.getBoundingClientRect();
        const leaveDx = targetRect.width ? (mainRect.left + mainRect.width / 2) - (targetRect.left + targetRect.width / 2) : dir * mainRect.width * .38;
        const leaveScale = targetRect.height ? Math.min(1.45, Math.max(1, mainRect.height / targetRect.height)) : 1.28;
        leavingButton.style.zIndex = '2';
        const leaveAnim = leavingButton.animate([
          {transform:`translateX(${leaveDx.toFixed(1)}px) perspective(1000px) rotateY(0deg) scale(${leaveScale.toFixed(3)})`,opacity:1,filter:'brightness(1)'},
          {transform:`translateX(0px) perspective(1000px) rotateY(${dir * 14}deg) scale(.94)`,opacity:sideOpacity,filter:sideFilter}
        ],options);
        const clearZ = ()=>{ leavingButton.style.zIndex = ''; };
        leaveAnim.finished.then(clearZ,clearZ);
      }
      if (sideSnapshot) {
        stage.append(sideSnapshot);
        const sideAnim = sideSnapshot.animate([
          {transform:`translateX(0%) perspective(1000px) rotateY(${dir * 14}deg) scale(.94)`,opacity:sideOpacity,filter:sideFilter},
          {transform:`translateX(${-dir * 26}%) perspective(1000px) rotateY(${dir * 22}deg) scale(.68)`,opacity:0,filter:'brightness(.65)'}
        ],options);
        sideAnim.finished.then(()=>sideSnapshot.remove(),()=>sideSnapshot.remove());
      }
    }
  } catch (error) {
    if (request !== slideRequest || !stage.isConnected) return;
    console.error('Carousel photographs could not load:',error);
    if (photo?.storage_path || photo?.edited_storage_path) {
      cloud.imageFailure(photo.id,error);
      if (!cloud.networkFailure(error)) renderSlide();
      return;
    }
    notify('Unable to load the next photographs. Please check your connection and try again.');
  } finally {
    if (request === slideRequest && stage.isConnected) {
      stage.setAttribute('aria-busy','false');
      scheduleSlideAutoplay();
    }
  }
}
const mainNav = $('.site-header nav');
const navLeaf = $('.nav-leaf',mainNav);
const navReducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let navFlip;
let navLeafGeometry;
function positionNavLeaf(animate=false) {
  const active = mainNav.querySelector('[data-nav].active');
  if (!active) return;
  const next = {left:active.offsetLeft,top:active.offsetTop,width:active.offsetWidth,height:active.offsetHeight};
  if (navLeafGeometry && Object.keys(next).every(key=>next[key]===navLeafGeometry[key])) return;
  const current = !navLeaf.hidden ? navLeaf.getBoundingClientRect() : null;
  const navRect = mainNav.getBoundingClientRect();
  const from = current ? current.left + current.width / 2 - navRect.left : null;
  const to = next.left + next.width / 2;
  navFlip?.cancel();
  Object.assign(navLeaf.style,{left:`${next.left}px`,top:`${next.top}px`,width:`${next.width}px`,height:`${next.height}px`});
  navLeaf.hidden = false;
  navLeafGeometry = next;
  if (animate && from !== null && Math.abs(from-to) > 1 && !navReducedMotion.matches && typeof navLeaf.animate === 'function') {
    const distance = from-to;
    const turn = distance < 0 ? -180 : 180;
    navFlip = navLeaf.animate([
      {transform:`translateX(${distance}px) rotateY(0deg)`,filter:'brightness(1)'},
      {transform:`translateX(${distance/2}px) translateZ(14px) rotateY(${turn/2}deg) scaleY(1.08)`,filter:'brightness(.82)',offset:.5},
      {transform:`translateX(0) rotateY(${turn}deg)`,filter:'brightness(1)'}
    ],{duration:460,easing:'cubic-bezier(.45,.05,.25,1)'});
  }
}
if (typeof ResizeObserver === 'function') new ResizeObserver(()=>positionNavLeaf()).observe(mainNav);
else window.addEventListener('resize',()=>positionNavLeaf());
navReducedMotion.addEventListener('change',()=>{navFlip?.cancel();positionNavLeaf();});
window.addEventListener('languagechange',()=>requestAnimationFrame(()=>positionNavLeaf()));

const backToTopButton = $('#back-to-top');
function syncBackToTop() {
  if (!backToTopButton) return;
  const threshold = Math.max(480, window.innerHeight * 1.2);
  const visible = window.scrollY > threshold;
  backToTopButton.classList.toggle('is-visible', visible);
  backToTopButton.tabIndex = visible ? 0 : -1;
  backToTopButton.setAttribute('aria-hidden', String(!visible));
}
if (backToTopButton) {
  window.addEventListener('scroll', syncBackToTop, {passive:true});
  window.addEventListener('resize', syncBackToTop, {passive:true});
  backToTopButton.addEventListener('click', ()=>{
    window.scrollTo({top:0, behavior:navReducedMotion.matches ? 'auto' : 'smooth'});
  });
  syncBackToTop();
}

function render(refreshGuestbook=false) {
  if (typeof cloud==='undefined') return;
  clearGridWork();
  syncBackToTop();
  const current = route();
  const previousNav = mainNav.querySelector('[data-nav].active');
  document.querySelectorAll('[data-nav]').forEach(link => {
    const active = link.dataset.nav === (current.isHome ? 'home' : current.isAbout ? 'about' : current.isMap ? 'map' : 'works');
    link.classList.toggle('active', active);
    if (active) link.setAttribute('aria-current','page'); else link.removeAttribute('aria-current');
  });
  positionNavLeaf(Boolean(previousNav && previousNav !== mainNav.querySelector('[data-nav].active')));
  if (current.isMap) {
    const template=$('#map-style');
    if (template) template.replaceWith(template.content);
    const globeMode=new URLSearchParams(location.hash.split('?')[1] || '').get('globe');
    $('[data-nav="map"]').setAttribute('href',globeMode==='0'?'#/map?globe=0':globeMode==='1'?'#/map?globe=1':'#/map');
  } else globalThis.siteMap?.dispose();
  if (!current.isHome) mountSlideAutoplay(null);
  $('.brand-name').innerHTML = `<span class="brand-title">${escapeHTML(profile.name)}</span><span class="brand-sub" aria-label="PHOTOGRAPHY">${[...'PHOTOGRAPHY'].map(char=>`<span aria-hidden="true">${char}</span>`).join('')}</span>`;
  $('.footer-name').textContent = profile.name;
  document.title = siteI18n.t(`${current.isHome ? 'Jiaqi LI · Photo Journal' : current.isAbout ? 'About · Jiaqi LI' : current.isMap ? 'Map · Jiaqi LI' : current.tag ? '#' + current.tag + ' · Jiaqi LI' : current.location ? current.location + ' · Jiaqi LI' : current.category === 'all' ? 'Works · Jiaqi LI' : `${categoryName(current.category)} · Jiaqi LI`}`);
  if (current.isAdmin) {
    document.title = siteI18n.t('Manage photographs · Jiaqi LI');
    cloud.renderAdmin();
  } else if (!current.valid) {
    $('#main').innerHTML = `<div class="page-shell empty-state"><span class="eyebrow">404 / NOT FOUND</span><h3>No footprints here yet</h3><a class="button button-dark" href="#/">Back to home${icon('arrow-right')}</a></div>`;
  } else if (current.isMap) {
    document.title = siteI18n.t('Map · Jiaqi LI');
    $('#main').innerHTML = `<div class="page-shell map-shell"><div class="page-heading"><div><span class="eyebrow">LOCATION ARCHIVE</span><h1>Photographic places</h1><p>Explore the places behind the photographs.</p></div></div><div class="world-map-wrap"><div class="map-controls" role="group" aria-label="Map controls"><button type="button" data-map-zoom="in" aria-label="Zoom in" title="Zoom in">${icon('plus')}</button><button type="button" data-map-zoom="out" aria-label="Zoom out" title="Zoom out">${icon('minus')}</button><button type="button" data-map-zoom="reset" aria-label="Reset map" title="Reset map">${icon('scan')}</button><span id="map-zoom-level" aria-live="polite">100%</span></div><canvas id="world-map-dots" aria-hidden="true"></canvas><svg id="world-map" viewBox="0 0 1100 540" role="group" aria-label="World map with photograph locations"></svg><p id="map-empty" class="map-empty">No location data yet<span>Add a city or region to a published photograph to place it on the map.</span></p></div><nav id="map-place-list" class="map-place-list" aria-label="Map locations"></nav><p class="map-credit">Map data © Natural Earth · Geocoding © OpenStreetMap contributors</p></div>`;
    const map = $('#world-map');
    const empty = $('#map-empty');
    cloud.ensureMap().then(()=>{
      if (map.isConnected) siteMap.render(map,empty,allPhotos(),worksHash,openMoonAlbum);
    }).catch(error=>{
      console.error('World map could not load:',error);
      if (!map.isConnected) return;
      empty.hidden=false;
      empty.textContent=siteI18n.t('The world map could not be loaded. Please check your connection and try again.');
    });
  } else if (current.isHome) {
    const preview = $('#startup-photo img, #slideshow-image[data-startup]');
    const weeklyPhotos=weeklyUpdatePhotos();
    $('#main').innerHTML = `<div class="portfolio-home"><section class="slideshow" aria-label="Selected photographs" aria-roledescription="carousel" tabindex="0"><div class="slide-stage"><button type="button" class="slide-open" aria-label="View photograph" title="View photograph" disabled><img id="slideshow-image" alt="" fetchpriority="high"><span class="slide-zoom-hint" aria-hidden="true">${icon('zoom-in')}</span></button></div><div class="slide-bar"><span id="slide-title"></span><div class="slide-controls"><button class="icon-button" data-slide-step="-1" aria-label="Previous slide" title="Previous slide">${icon('arrow-left')}</button><span id="slide-counter" aria-live="polite"></span><button class="icon-button" data-slide-step="1" aria-label="Next slide" title="Next slide">${icon('arrow-right')}</button></div><a href="#/works" class="text-link">Explore the collection ${icon('arrow-up-right')}</a></div></section><section class="home-selected" aria-label="Recent photographs"><div class="section-heading"><div class="home-section-title"><h2>Selected photographs</h2>${weeklyPhotos.length?`<button type="button" class="weekly-update-link" data-weekly-update aria-haspopup="dialog">${icon('calendar-days')}<span>This week</span></button>`:''}</div><a href="#/works" class="text-link">All works ${icon('arrow-up-right')}</a></div><div class="photo-grid" id="photo-grid"></div></section></div>`;
    if (preview && (cloud.publicPhotoStatus==='loading' || preview.dataset.photoId===slideshowPhotos()[0]?.id)) {
      preview.id='slideshow-image';
      preview.dataset.startup='true';
      $('#slideshow-image').replaceWith(preview);
    }
    mountSlideAutoplay($('.slideshow'));
    renderGrid(renderSlide());
  } else if (current.isAbout) {
    $('#main').innerHTML = `<div class="page-shell"><div class="page-heading"><div><span class="eyebrow">BEHIND THE LENS</span><h1>Beyond the frame</h1></div></div><section class="about-layout"><div class="about-image"><img src="Leica_Photo/optimized/L1000209.jpg-display.jpg" data-fallback-src="${imageURL('L1000209.jpg')}" alt="Black-and-white photograph of a bird on a wire against the sky"><span>STAY CURIOUS. KEEP WANDERING.</span></div><div class="about-copy"><span class="eyebrow">${escapeHTML(profile.english)} / PHOTO JOURNAL</span><h2>${escapeHTML(profile.name)}</h2><p>${escapeHTML(profile.bio)}</p><div class="about-info"><span>${icon('map-pin')}${escapeHTML(profile.location)}</span>${profile.email ? `<a href="mailto:${escapeHTML(profile.email)}">${icon('mail')}Get in touch</a>` : ''}</div><div class="about-stats"><div><strong>${String(allPhotos().length).padStart(2,'0')}</strong><span>Photographs</span></div><div><strong>04</strong><span>Perspectives</span></div><div><strong>${new Set(allPhotos().flatMap(photo => photo.tags)).size}</strong><span>Tags</span></div></div></div></section>${camerasSectionMarkup()}</div>`;
    $('#main .page-shell').insertAdjacentHTML('beforeend', `<section class="contact-section connect-section" id="contact" tabindex="-1" aria-labelledby="contact-heading"><span class="eyebrow">LET'S CONNECT</span><h2 id="contact-heading">Get in touch</h2><p>Leave a public note in the guestbook, or send a private inquiry for prints, collaborations, and licensing.</p><div id="guestbook" class="connect-layout guestbook-section"><div class="connect-form-col"><div class="connect-tabs" role="tablist" aria-label="Message type"><button type="button" class="connect-tab" role="tab" data-connect-mode="private" aria-selected="true" aria-controls="contact-form-panel">Private inquiry</button><button type="button" class="connect-tab" role="tab" data-connect-mode="guestbook" aria-selected="false" aria-controls="guestbook-form-panel">Public guestbook</button></div><div id="contact-form-panel" role="tabpanel"></div><div id="guestbook-form-panel" role="tabpanel" data-guestbook-form-host hidden></div></div><div class="connect-messages-col" data-guestbook-list-host></div></div></section>`);
  } else {
    const header = `<div class="page-heading"><div><span class="eyebrow">${current.category === 'all' ? 'THE VISUAL ARCHIVE' : 'A DIFFERENT PERSPECTIVE'}</span><h1>${current.tag ? 'Moments tagged ' + escapeHTML(current.tag) : current.category === 'all' ? 'The collected moments' : categoryName(current.category)}</h1><p>${({nature:'Open skies, quiet waters, and the world beyond the city.',street:'Human moments within the rhythms of the city.',life:'Small observations from everyday life.',architecture:'Finding order between light, lines, and space.'})[current.category] || 'A conversation with the world, one frame at a time.'}</p></div></div>`;
    $('#main').innerHTML = `<div class="page-shell">${header}<section aria-label="Photographs">${galleryTools()}${current.isCollection?collectionViewTools():''}<div class="photo-grid" id="photo-grid"></div><p class="collection-summary" id="collection-summary"></p></section></div>`;
    renderGrid();
  }
  if (current.isAbout) cloud.mountConnect(false,refreshGuestbook);
  globalThis.sitePWA?.mount(document);
  icons();
  siteI18n.apply(document);
  syncDeepLinkPhoto();
  syncWeeklyUpdate();
  if (current.isAbout && new URLSearchParams(location.hash.split('?')[1]).get('section') === 'contact') scrollToContact();
}
function scrollToContact() {
  const contact = $('#contact');
  if (!contact) return;
  contact.focus({preventScroll:true});
  contact.scrollIntoView({block:'start',behavior:'instant'});
}
const cameraMediumArt = {
  film135: `<svg class="camera-medium-svg camera-medium-film135" viewBox="0 0 120 72" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><defs><clipPath id="clip-film135"><rect x="7" y="11" width="106" height="50" rx="1.5"/></clipPath></defs><rect x="6" y="10" width="108" height="52" rx="2"/><line x1="6" y1="20" x2="114" y2="20" opacity=".28"/><line x1="6" y1="52" x2="114" y2="52" opacity=".28"/><g clip-path="url(#clip-film135)"><g class="film135-strip"><rect x="-43" y="13.5" width="6" height="3.5" rx=".8"/><rect x="-29" y="13.5" width="6" height="3.5" rx=".8"/><rect x="-15" y="13.5" width="6" height="3.5" rx=".8"/><rect x="-1" y="13.5" width="6" height="3.5" rx=".8"/><rect x="13" y="13.5" width="6" height="3.5" rx=".8"/><rect x="27" y="13.5" width="6" height="3.5" rx=".8"/><rect x="41" y="13.5" width="6" height="3.5" rx=".8"/><rect x="55" y="13.5" width="6" height="3.5" rx=".8"/><rect x="69" y="13.5" width="6" height="3.5" rx=".8"/><rect x="83" y="13.5" width="6" height="3.5" rx=".8"/><rect x="97" y="13.5" width="6" height="3.5" rx=".8"/><rect x="-43" y="55" width="6" height="3.5" rx=".8"/><rect x="-29" y="55" width="6" height="3.5" rx=".8"/><rect x="-15" y="55" width="6" height="3.5" rx=".8"/><rect x="-1" y="55" width="6" height="3.5" rx=".8"/><rect x="13" y="55" width="6" height="3.5" rx=".8"/><rect x="27" y="55" width="6" height="3.5" rx=".8"/><rect x="41" y="55" width="6" height="3.5" rx=".8"/><rect x="55" y="55" width="6" height="3.5" rx=".8"/><rect x="69" y="55" width="6" height="3.5" rx=".8"/><rect x="83" y="55" width="6" height="3.5" rx=".8"/><rect x="97" y="55" width="6" height="3.5" rx=".8"/><rect x="-20" y="23" width="48" height="26" rx="1"/><line x1="0" y1="36" x2="8" y2="36" opacity=".4"/><line x1="4" y1="32" x2="4" y2="40" opacity=".4"/><rect x="36" y="23" width="48" height="26" rx="1"/><line x1="56" y1="36" x2="64" y2="36" opacity=".4"/><line x1="60" y1="32" x2="60" y2="40" opacity=".4"/><rect x="92" y="23" width="48" height="26" rx="1"/><line x1="112" y1="36" x2="120" y2="36" opacity=".4"/><line x1="116" y1="32" x2="116" y2="40" opacity=".4"/></g></g></svg>`,
  ccd: `<svg class="camera-medium-svg camera-medium-ccd" viewBox="0 0 120 72" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><defs><clipPath id="clip-ccd"><rect x="27.7" y="17.7" width="64.6" height="36.6" rx="1"/></clipPath></defs><rect x="18" y="10" width="84" height="52" rx="3"/><rect x="27" y="17" width="66" height="38" rx="1.5"/><line x1="49" y1="17" x2="49" y2="55" opacity=".16"/><line x1="71" y1="17" x2="71" y2="55" opacity=".16"/><line x1="27" y1="36" x2="93" y2="36" opacity=".16"/><g clip-path="url(#clip-ccd)"><g class="ccd-glint"><polygon points="-24,58 0,14 14,14 -10,58" fill="currentColor" stroke="none" opacity=".18"/><polygon points="-6,58 18,14 23,14 -1,58" fill="currentColor" stroke="none" opacity=".1"/></g></g><line x1="32" y1="4" x2="32" y2="10"/><line x1="46" y1="4" x2="46" y2="10"/><line x1="60" y1="4" x2="60" y2="10"/><line x1="74" y1="4" x2="74" y2="10"/><line x1="88" y1="4" x2="88" y2="10"/><line x1="32" y1="62" x2="32" y2="68"/><line x1="46" y1="62" x2="46" y2="68"/><line x1="60" y1="62" x2="60" y2="68"/><line x1="74" y1="62" x2="74" y2="68"/><line x1="88" y1="62" x2="88" y2="68"/><line x1="12" y1="22" x2="18" y2="22"/><line x1="12" y1="36" x2="18" y2="36"/><line x1="12" y1="50" x2="18" y2="50"/><line x1="102" y1="22" x2="108" y2="22"/><line x1="102" y1="36" x2="108" y2="36"/><line x1="102" y1="50" x2="108" y2="50"/><circle cx="22.5" cy="14.5" r="1.2" fill="currentColor" stroke="none"/></svg>`,
  film120: `<svg class="camera-medium-svg camera-medium-film120" viewBox="0 0 120 72" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><defs><clipPath id="clip-film120"><rect x="26.7" y="12.7" width="84.6" height="46.6"/></clipPath></defs><rect x="8" y="8" width="18" height="56" rx="2.5"/><line x1="12" y1="5" x2="22" y2="5"/><line x1="17" y1="5" x2="17" y2="8"/><line x1="12" y1="67" x2="22" y2="67"/><line x1="17" y1="64" x2="17" y2="67"/><path d="M26 12 H112 V60 H26"/><g clip-path="url(#clip-film120)"><g class="film120-frames"><rect x="-4" y="16" width="40" height="40" rx="1"/><line x1="12" y1="36" x2="20" y2="36" opacity=".4"/><line x1="16" y1="32" x2="16" y2="40" opacity=".4"/><circle cx="40" cy="36" r="1.2" fill="currentColor" stroke="none" opacity=".45"/><rect x="44" y="16" width="40" height="40" rx="1"/><line x1="60" y1="36" x2="68" y2="36" opacity=".4"/><line x1="64" y1="32" x2="64" y2="40" opacity=".4"/><circle cx="88" cy="36" r="1.2" fill="currentColor" stroke="none" opacity=".45"/><rect x="92" y="16" width="40" height="40" rx="1"/><line x1="108" y1="36" x2="116" y2="36" opacity=".4"/><line x1="112" y1="32" x2="112" y2="40" opacity=".4"/></g></g></svg>`
};
function camerasSectionMarkup() {
  const items = [
    {
      art: cameraMediumArt.film135,
      medium: '35mm Film',
      name: 'Leica M6',
      desc: 'Pure mechanical rhythm and silver halide grain. Built for quiet intuition and unhurried moments on the street.'
    },
    {
      art: cameraMediumArt.ccd,
      medium: 'Full-Frame CCD',
      name: 'Leica M9',
      desc: 'Compact rangefinder handling with classic CCD tonal depth — responsive to sudden light, shadow, and geometry.'
    },
    {
      art: cameraMediumArt.film120,
      medium: '120 Film',
      name: 'Hasselblad 503CX',
      desc: 'Waist-level viewing slows everything down. Every square frame invites stillness, symmetry, and deliberate composition.'
    }
  ];
  return `<section class="cameras-section" aria-labelledby="cameras-heading"><div class="cameras-head"><div><span class="eyebrow">THROUGH THE FINDER</span><h2 id="cameras-heading">Instruments</h2></div><p>Two formats — 3:2 rangefinders for fleeting street rhythm and a 6×6 square frame for slower contemplation.</p></div><div class="cameras-grid">${items.map(item=>`<article class="camera-card"><div class="camera-graphic">${item.art}<span class="camera-badge">${item.medium}</span></div><h3>${item.name}</h3><p>${item.desc}</p></article>`).join('')}</div></section>`;
}
function stickerWallMarkup() {
  const wordmarkSrc = 'assets/branding/stickers/sticker-wordmark.png';
  const qrSrc = 'assets/branding/stickers/sticker-qr.png';
  // Curated layered sticker-bomb background inspired by L1000097 (x%, y%, width%, deg, type, tone)
  const bgStickers = [
    [-3, -8, 22, -16, 'w', 'd'],
    [17, -10, 12, 11, 'q', 'd'],
    [32, -6, 23, -7, 'w', 'm'],
    [56, -12, 13, 18, 'q', 'd'],
    [70, -8, 22, -12, 'w', 'm'],
    [89, -4, 14, 14, 'q', 'd'],
    [-5, 22, 13, 13, 'q', 'm'],
    [8, 18, 21, -9, 'w', 'd'],
    [28, 24, 12, -19, 'q', 'd'],
    [41, 14, 22, 8, 'w', 'd'],
    [62, 22, 13, -11, 'q', 'm'],
    [76, 18, 23, 9, 'w', 'd'],
    [91, 28, 13, -15, 'q', 'm'],
    [-4, 56, 23, 12, 'w', 'm'],
    [16, 62, 12, -14, 'q', 'd'],
    [29, 58, 22, 7, 'w', 'd'],
    [50, 64, 13, 16, 'q', 'm'],
    [64, 58, 22, -10, 'w', 'd'],
    [85, 56, 21, 14, 'w', 'm'],
    [4, 78, 21, -11, 'w', 'd'],
    [25, 76, 13, 19, 'q', 'm'],
    [39, 80, 22, -6, 'w', 'm'],
    [61, 78, 12, -17, 'q', 'd'],
    [76, 80, 23, 8, 'w', 'd']
  ];
  const bgMarkup = bgStickers.map(([x, y, w, deg, type, tone]) => {
    const isW = type === 'w';
    return `<span class="sticker-bg sticker-bg-${tone}${isW ? ' is-wide' : ' is-tall'}" style="left:${x}%;top:${y}%;width:${w}%;transform:rotate(${deg}deg)"><img src="${isW ? wordmarkSrc : qrSrc}" width="${isW ? 1200 : 720}" height="${isW ? 800 : 1440}" decoding="async" alt=""></span>`;
  }).join('');
  return `<div class="sticker-wall" role="img" aria-label="Layered monochrome sticker wall featuring the horizontal wordmark sticker and vertical QR code sticker on top">
    <div class="sticker-wall-bg" aria-hidden="true">${bgMarkup}</div>
    <div class="sticker-wall-heroes">
      <div class="sticker-hero sticker-hero-wide">
        <img src="${wordmarkSrc}" width="1200" height="800" decoding="async" alt="Horizontal black-and-white sticker featuring Jiaqi LI portrait and lijiaqi.art">
      </div>
      <div class="sticker-hero sticker-hero-tall">
        <img src="${qrSrc}" width="720" height="1440" decoding="async" alt="Vertical black-and-white QR code sticker linking to lijiaqi.art">
      </div>
    </div>
  </div>`;
}
function localizeMoonAlbum() {
  const dialog=$('#moon-album');
  if (!dialog.open) return;
  dialog.querySelector('.moon-album-count').textContent=siteI18n.countPhotos(1);
  const image=dialog.querySelector('img');
  if (image) image.alt=siteI18n.t(moonPhoto.alt);
  const unavailable=dialog.querySelector('.photo-unavailable');
  if (unavailable) {
    const label=siteI18n.t('Image unavailable');
    unavailable.setAttribute('aria-label',`${label}: ${siteI18n.t(moonPhoto.alt)}`);
    unavailable.querySelector('span').textContent=label;
  }
}
function openMoonAlbum() {
  const dialog=$('#moon-album');
  if (dialog.open || !route().isMap || $('#world-map-globe')?.dataset.focus!=='moon') return;
  dialog.innerHTML=`<div class="moon-album-heading">
    <div><span class="eyebrow">THE MOON / LOCATION</span><h2 id="moon-album-title">Apollo 11 · Tranquility Base</h2></div>
    <button type="button" class="icon-button close-dialog" aria-label="Close location" title="Close location">${icon('x')}</button>
  </div>
  <p class="moon-album-count">${escapeHTML(siteI18n.countPhotos(1))}</p>
  <div class="moon-album-card"><button type="button" class="moon-album-photo" data-photo="${moonPhoto.id}" aria-label="View photograph: ${escapeHTML(moonPhoto.title)}">
    ${photoMarkup(moonPhoto,'original','decoding="async"')}<span>${escapeHTML(moonPhoto.title)}</span>
  </button></div>`;
  icons();
  siteI18n.apply(dialog);
  dialog.showModal();
}
function prepareViewer(event) {
  if (!event.target.closest('.photo-open,.slide-open')) return;
  loadDetailStyle();
  document.removeEventListener('pointerover',prepareViewer);
  document.removeEventListener('focusin',prepareViewer);
}
document.addEventListener('pointerover',prepareViewer);
document.addEventListener('focusin',prepareViewer);
function showPhoto(id, keepList = false, useCarousel = false) {
  const isMoonPhoto=id===moonPhoto.id && $('#moon-album').open && route().isMap;
  const photo = isMoonPhoto ? moonPhoto : allPhotos().find(item => item.id === id);
  if (!photo) return;
  loadDetailStyle();
  cancelDetailLoad();
  clearDetailZoom();
  activePhotoId = id;
  if (!keepList) {
    detailDirection=0;
    $('#photo-dialog').dataset.sequence=isMoonPhoto?'moon':useCarousel?'carousel':'collection';
    detailList=isMoonPhoto?[id]:(useCarousel?slideshowPhotos():filteredPhotos()).map(item=>item.id);
    if (!detailList.includes(id)) detailList.push(id);
  }
  const index = detailList.indexOf(id);
  const notice=isMoonPhoto?`<p class="moon-credit-notice">${escapeHTML(siteI18n.t('Easter egg: this photograph was taken by NASA, not by me.'))}</p>`:'';
  const tags=isMoonPhoto?photo.tags.map(tag=>`<span class="tag">#${escapeHTML(tag)}</span>`).join(''):tagMarkup(photo.tags);
  const source=isMoonPhoto?'<a href="https://science.nasa.gov/resource/apollo-11-bootprint/" target="_blank" rel="noopener noreferrer">NASA · AS11-40-5878</a>':
    `Personal collection · ${photo.image ? 'Leica_Photo' : 'Cloud photographs'}`;
  const loaderMarkup = '<div class="detail-loader" aria-hidden="true"><span class="um-paper-fold"><span class="leaf leaf-back"></span><span class="leaf leaf-middle"></span><span class="leaf leaf-front"></span></span></div>';
  const prevButton = detailList.length > 1 ? `<button type="button" class="icon-button detail-arrow prev" data-step="-1" aria-label="Previous photograph">${icon('chevron-left')}</button>` : '';
  const nextButton = detailList.length > 1 ? `<button type="button" class="icon-button detail-arrow next" data-step="1" aria-label="Next photograph">${icon('chevron-right')}</button>` : '';
  const shareButton = isMoonPhoto ? '' : `<button type="button" class="icon-button detail-share-link" data-copy-photo-link="${escapeHTML(photo.id)}" aria-label="Copy photograph link" title="Copy photograph link">${icon('link-2')}</button>`;
  const detailVariant = isMoonPhoto ? 'original' : 'display';
  $('#photo-detail').innerHTML = `<div class="detail-layout"><div class="detail-image"><div class="detail-viewport" tabindex="0" aria-label="Photograph detail"><div class="detail-zoom-frame">${photoMarkup(photo,detailVariant,'draggable="false"')}</div>${loaderMarkup}</div><div class="detail-toolbar">${prevButton}<div class="detail-zoom-controls" role="group" aria-label="Image zoom"><button type="button" class="icon-button" data-detail-zoom="out" aria-label="Zoom photograph out" title="Zoom photograph out" disabled>${icon('zoom-out')}</button><output aria-label="Image pixel scale" title="Image pixel scale">--</output><button type="button" class="icon-button" data-detail-zoom="in" aria-label="Zoom photograph in" title="Zoom photograph in" disabled>${icon('zoom-in')}</button><button type="button" class="icon-button" data-detail-zoom="reset" aria-label="Fit photograph" title="Fit photograph" disabled>${icon('scan')}</button></div>${nextButton}</div></div><div class="detail-info"><div class="detail-actions"><span class="detail-share-feedback" role="status" aria-live="polite"></span>${shareButton}<button class="icon-button close-dialog" aria-label="Close photograph">${icon('x')}</button></div><span class="eyebrow">${String(index+1).padStart(2,'0')} / ${String(detailList.length).padStart(2,'0')}${isMoonPhoto?'':` &nbsp; ${categoryName(photo.category)}`}</span><h2>${escapeHTML(photo.title)}</h2><p>${escapeHTML(photo.location || 'Location not specified')}<br>${escapeHTML(photo.date || 'Date not specified')}</p>${notice}<div class="tags${isMoonPhoto?' moon-photo-tags':''}">${tags}</div>${photoRatingMarkup(photo.id)}<p class="source-label">${source}</p></div></div>`;
  detailTouch?.destroy();
  detailTouch=bindDetailTouch($('#photo-detail .detail-viewport'));
  const detailImage = takeDetailPreload(photo,$('#photo-detail .detail-image img'));
  if (detailImage) detailImage.fetchPriority = 'high';
  $('#photo-detail h2').id='photo-dialog-title';
  ensurePanzoom().catch(()=>{});
  globalThis.lucide?.createIcons($('#photo-dialog'));
  siteI18n.apply($('#photo-dialog'));
  if (!isMoonPhoto) syncPhotoHash(photo.id);
  if (!$('#photo-dialog').open) {
    stopSlideAutoplay();
    $('#photo-dialog').showModal();
  }
  if (!ratingPreviewEnabled()) loadCommunityRating($('#photo-dialog .photo-rating'));
  if (detailImage) trackDetailImageLoading(detailImage);
  else if (photo.storage_path || photo.edited_storage_path) addDetailRetry($('#photo-detail .photo-unavailable'));
  hydratePhotoImages($('#photo-detail'));
  // Join the current display's signing microtask, after queuing the visible image first.
  if (detailImage) warmNextDetail();
}
function stepPhoto(step) {
  detailDirection=step;
  const index=detailList.indexOf(activePhotoId);
  showPhoto(detailList[(index+step+detailList.length)%detailList.length],true);
}
const PHOTO_WATERMARK_TEXT = '© Jiaqi LI · lijiaqi.art';
function drawPhotoWatermark(context, width, height) {
  const fontSize = Math.max(11, Math.round(Math.min(width, height) * 0.022));
  const padX = Math.max(10, Math.round(fontSize * 0.9));
  const padY = Math.max(8, Math.round(fontSize * 0.75));
  context.save();
  context.font = `500 ${fontSize}px "Helvetica Neue", Arial, sans-serif`;
  context.textAlign = 'right';
  context.textBaseline = 'bottom';
  context.shadowColor = 'rgba(0, 0, 0, 0.55)';
  context.shadowBlur = Math.max(2, Math.round(fontSize * 0.2));
  context.shadowOffsetX = 0;
  context.shadowOffsetY = 1;
  context.fillStyle = 'rgba(255, 255, 255, 0.62)';
  context.fillText(PHOTO_WATERMARK_TEXT, width - padX, height - padY);
  context.restore();
}
function compressPhoto(file, {maxDimension = 4000, quality = .9, watermark = false} = {}) {
  return new Promise((resolve,reject) => {
    const image = new Image();
    const url = URL.createObjectURL(file);
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Unable to read this photo. Please choose another.')); };
    image.onload = () => {
      URL.revokeObjectURL(url);
      const scale = Math.min(1,maxDimension/Math.max(image.naturalWidth,image.naturalHeight));
      const canvas = document.createElement('canvas'); canvas.width = Math.round(image.naturalWidth*scale); canvas.height = Math.round(image.naturalHeight*scale);
      const context = canvas.getContext('2d');
      if (!context) { reject(new Error('This browser does not support image processing.')); return; }
      context.fillStyle = '#ffffff'; context.fillRect(0,0,canvas.width,canvas.height); context.drawImage(image,0,0,canvas.width,canvas.height);
      if (watermark) drawPhotoWatermark(context,canvas.width,canvas.height);
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Image processing failed. Please choose the photo again.')),'image/jpeg',quality);
    };
    image.src = url;
  });
}
async function copyContactAccount(button) {
  if (button.disabled) return;
  button.disabled=true;
  let copied=false;
  try {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(button.dataset.copyAccount);
      copied=true;
    } catch {
      const account=button.closest('.contact-account')?.querySelector('.contact-id');
      if (account?.isConnected) {
        const selection=getSelection();
        const range=document.createRange();
        range.selectNodeContents(account);
        selection.removeAllRanges();
        selection.addRange(range);
        try {copied=document.execCommand('copy');} catch {}
        if (copied) selection.removeAllRanges();
      }
    }
    notify(siteI18n.t(copied?'Account copied':'Copy unavailable. Please copy the account manually.'));
  } finally {
    button.disabled=false;
    if (button.isConnected && document.activeElement===document.body) button.focus({preventScroll:true});
  }
}
let slideGesture = null;
document.addEventListener('pointerdown',event=>{
  const stage = event.target.closest('.slideshow:not(#startup-photo) .slide-stage');
  slideGesture = event.pointerType==='touch' && event.isPrimary && stage ?
    {pointerId:event.pointerId,x:event.clientX,y:event.clientY,stage}:null;
});
document.addEventListener('pointercancel',event=>{
  if (slideGesture?.pointerId===event.pointerId) slideGesture=null;
});
document.addEventListener('pointerup',event=>{
  const gesture = slideGesture;
  if (!gesture || gesture.pointerId!==event.pointerId) return;
  slideGesture = null;
  const dx = event.clientX-gesture.x;
  const dy = event.clientY-gesture.y;
  if (!gesture.stage.isConnected || Math.abs(dx)<45 || Math.abs(dx)<=Math.abs(dy)*1.5) return;
  const suppressClick = click=>{click.preventDefault();click.stopImmediatePropagation();};
  gesture.stage.addEventListener('click',suppressClick,{capture:true,once:true});
  setTimeout(()=>gesture.stage.removeEventListener('click',suppressClick,true),0);
  const direction = dx<0?1:-1;
  slideIndex += direction;
  renderSlide(direction);
});
let photoLinkResetTimer = 0;
async function copyPhotoLink(button) {
  if (button.disabled) return;
  button.disabled = true;
  const url = photoShareURL(button.dataset.copyPhotoLink);
  let copied = false;
  try {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(url);
      copied = true;
    } catch {
      const helper = document.createElement('textarea');
      helper.value = url;
      helper.setAttribute('readonly', '');
      helper.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;pointer-events:none';
      const host = button.closest('dialog') || document.body;
      host.append(helper);
      helper.focus({preventScroll:true});
      helper.select();
      try { copied = document.execCommand('copy'); } catch {}
      helper.remove();
    }
    const message = siteI18n.t(copied ? 'Link copied' : 'Copy unavailable. Please copy the link from the address bar.');
    const feedback = button.closest('.detail-actions')?.querySelector('.detail-share-feedback');
    if (feedback) feedback.textContent = message;
    if (copied) {
      button.innerHTML = icon('check');
      icons();
      clearTimeout(photoLinkResetTimer);
      photoLinkResetTimer = setTimeout(() => {
        if (button.isConnected) {
          button.innerHTML = icon('link-2');
          icons();
        }
        if (feedback?.isConnected) feedback.textContent = '';
      }, 1800);
    }
    notify(message);
  } finally {
    button.disabled = false;
    if (button.isConnected && document.activeElement === document.body) button.focus({preventScroll:true});
  }
}
function renderCopyrightDialog() {
  const dialog = $('#copyright-dialog');
  if (!dialog) return;
  const year = new Date().getFullYear();
  dialog.innerHTML = `<div class="copyright-dialog-head">
      <div>
        <span class="eyebrow">COPYRIGHT &amp; USAGE</span>
        <h2 id="copyright-dialog-title">All Images &amp; Original Text</h2>
      </div>
      <button type="button" class="icon-button close-dialog" aria-label="Close copyright notice" title="Close copyright notice">${icon('x')}</button>
    </div>
    <div class="copyright-dialog-body">
      <p>All photographs, captions, and original text on this website are the intellectual property of Jiaqi LI, unless explicitly credited otherwise (such as the Apollo 11 NASA archival photograph).</p>
      <p>Images are presented for personal viewing only. Any reproduction, redistribution, commercial use, resale, or use for AI model training without prior written consent is prohibited.</p>
      <p><span>For print inquiries, licensing, exhibitions, or editorial use, please reach out via</span> <a href="#/about?section=contact" data-contact>Get in touch</a>.</p>
    </div>
    <p class="copyright-dialog-foot">© ${year} Jiaqi LI · All Rights Reserved</p>`;
  icons();
  siteI18n.apply(dialog);
}
function openCopyrightDialog() {
  const dialog = $('#copyright-dialog');
  if (!dialog) return;
  renderCopyrightDialog();
  if (!dialog.open) dialog.showModal();
}
function renderStickerDialog() {
  const dialog = $('#sticker-dialog');
  if (!dialog) return;
  const wordmarkSrc = 'assets/branding/stickers/sticker-wordmark.png';
  const qrSrc = 'assets/branding/stickers/sticker-qr.png';
  const downloadSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v12"/><path d="m7 11 5 5 5-5"/><path d="M5 20h14"/></svg>';
  dialog.innerHTML = `<div class="copyright-dialog-head">
      <div>
        <span class="eyebrow">SHARE · LIJIAQI.ART</span>
        <h2 id="sticker-dialog-title">Stickers &amp; QR</h2>
      </div>
      <button type="button" class="icon-button close-dialog" aria-label="Close sticker card" title="Close sticker card">${icon('x')}</button>
    </div>
    <div class="sticker-wall-frame">
      ${stickerWallMarkup()}
      <div class="sticker-wall-bar">
        <span class="sticker-wall-meta">Scan to open lijiaqi.art</span>
        <div class="sticker-wall-actions">
          <a class="button button-outline sticker-download" href="${wordmarkSrc}" download="jiaqi-li-sticker-wordmark.png">${downloadSvg}<span>Wordmark PNG</span></a>
          <a class="button button-outline sticker-download" href="${qrSrc}" download="jiaqi-li-sticker-qr.png">${downloadSvg}<span>QR PNG</span></a>
        </div>
      </div>
    </div>`;
  icons();
  siteI18n.apply(dialog);
}
function openStickerDialog() {
  const dialog = $('#sticker-dialog');
  if (!dialog) return;
  renderStickerDialog();
  if (!dialog.open) dialog.showModal();
}
document.addEventListener('click', async event => {
  const locationFilter=$('#location-filter');
  if (locationFilter?.open && !locationFilter.contains(event.target)) locationFilter.open=false;
  const locationChoice=event.target.closest('[data-filter-country]');
  if (locationChoice) {
    const target=worksHash({country:locationChoice.dataset.filterCountry,place:locationChoice.dataset.filterPlace || ''});
    locationFilter.open=false;
    if (location.hash!==target) location.hash=target;
    return;
  }
  const connectMode = event.target.closest('[data-connect-mode]');
  if (connectMode) {
    const mode = connectMode.dataset.connectMode;
    document.querySelectorAll('[data-connect-mode]').forEach(button => {
      button.setAttribute('aria-selected', String(button.dataset.connectMode === mode));
    });
    const privatePanel = $('#contact-form-panel');
    const guestbookPanel = $('#guestbook-form-panel');
    if (privatePanel) privatePanel.hidden = mode !== 'private';
    if (guestbookPanel) guestbookPanel.hidden = mode !== 'guestbook';
    return;
  }
  const copyrightNotice = event.target.closest('[data-copyright-notice]');
  if (copyrightNotice) {
    openCopyrightDialog();
    return;
  }
  if (event.target === $('#sticker-dialog')) { $('#sticker-dialog').close(); return; }
  const stickerTrigger = event.target.closest('[data-sticker-dialog]');
  if (stickerTrigger) {
    openStickerDialog();
    return;
  }
  const weeklyUpdate=event.target.closest('[data-weekly-update]');
  if (weeklyUpdate) {
    openWeeklyUpdate();
    return;
  }
  const copyLink = event.target.closest('[data-copy-photo-link]');
  if (copyLink) {
    await copyPhotoLink(copyLink);
    return;
  }
  const copyAccount=event.target.closest('[data-copy-account]');
  if (copyAccount) {
    await copyContactAccount(copyAccount);
    return;
  }
  const collectionView = event.target.closest('[data-collection-view]');
  if (collectionView) {
    location.hash = worksHash({view:collectionView.dataset.collectionView});
    return;
  }
  const contactLink = event.target.closest('[data-contact]');
  if (contactLink) {
    if ($('#copyright-dialog')?.open) $('#copyright-dialog').close();
    if (location.hash === contactLink.getAttribute('href')) {
      event.preventDefault();
      scrollToContact();
      return;
    }
  }
  const close = event.target.closest('.close-dialog');
  if (close) { close.closest('dialog').close(); return; }
  const slideStep = event.target.closest('[data-slide-step]');
  if (slideStep) { const direction = Number(slideStep.dataset.slideStep); slideIndex += direction; renderSlide(direction); }
  const homePhoto=event.target.closest('.slide-open[data-home-photo]');
  if (homePhoto) {showPhoto(homePhoto.dataset.homePhoto,false,true);return;}
  const photoButton = event.target.closest('[data-photo]');
  if (photoButton) {
    if (photoButton.closest('#weekly-update-dialog')) $('#weekly-update-dialog').close();
    showPhoto(photoButton.dataset.photo);
  }
  const step = event.target.closest('[data-step]');
  if (step) stepPhoto(Number(step.dataset.step));
  const tag = event.target.closest('#photo-dialog a.tag');
  if (tag) $('#photo-dialog').close();
  const removeFilter = event.target.closest('[data-remove-filter]');
  if (removeFilter) location.hash = removeFilter.dataset.removeFilter === 'tag' ? worksHash({tag:''}) :
    removeFilter.dataset.removeFilter === 'country' ? worksHash({country:'',place:''}) : worksHash({country:selectedCountry(),place:''});
  if (event.target.closest('#clear-filters,[data-clear-filters]')) {
    searchText = '';
    const target = worksHash({category:'all',tag:'',country:'',place:'',query:''});
    if (location.hash === target) render(); else location.hash = target;
  }
});
function refreshGalleryTools() {
  if (!$('#search')) return;
  const template = document.createElement('template');
  template.innerHTML = galleryTools();
  for (const selector of ['.categories','.gallery-filters']) {
    const current = $(`#main ${selector}`);
    if (!current.contains(document.activeElement)) current.replaceWith($(selector,template.content));
  }
  siteI18n.apply($('#main .gallery-tools'));
  icons();
}
function refreshPublicView(changed) {
  if (changed) {
    if ($('#search') && $('#photo-grid')) {
      refreshGalleryTools();
      renderGrid();
      syncDeepLinkPhoto();
    } else render();
    syncWeeklyUpdate();
    return;
  }
  syncDeepLinkPhoto();
  syncWeeklyUpdate();
  const photosById = new Map(allPhotos().map(photo=>[photo.id,photo]));
  for (const button of document.querySelectorAll('[data-photo]')) {
    const photo = photosById.get(button.dataset.photo);
    const image = button.querySelector('img');
    if (!photo || !image || photo.image_error) continue;
    if (image.dataset.cloudPhoto || image.dataset.gridSrc) continue;
    const source = photoURL(photo,'thumb');
    if (image.getAttribute('src')!==source) image.src=source;
    image.dataset.fallbackSrc=photoURL(photo);
  }
  hydratePhotoImages(document);
}
function updateSearch(event) {
  if (event.target.id !== 'search' || event.isComposing) return;
  searchText = event.target.value;
  refreshGalleryTools();
  renderGrid();
}
$('#main').addEventListener('input',updateSearch);
$('#main').addEventListener('compositionend',updateSearch);
$('#main').addEventListener('focusout',event=>{
  const filters=event.target.closest('.gallery-filters');
  if (filters && !filters.contains(event.relatedTarget)) queueMicrotask(refreshGalleryTools);
});
$('#main').addEventListener('change',event => {
  if (event.target.id === 'date-order') location.hash = worksHash({dateOrder:event.target.value});
  if (event.target.id === 'tag-filter') location.hash = worksHash({tag:event.target.value});
});
document.querySelectorAll('dialog').forEach(dialog => {
  dialog.addEventListener('click',event => { if (event.target === dialog) { const bounds = dialog.getBoundingClientRect(); if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close(); } });
});
$('#photo-dialog').addEventListener('close',event=>{
  if (event.currentTarget.open) return;
  clearTimeout(photoLinkResetTimer);
  cancelDetailLoad();
  clearDetailZoom();
  detailTouch?.destroy();
  detailTouch=null;
  releaseDetailPreload();
  detailList=[];
  activePhotoId=null;
  $('#photo-detail').replaceChildren();
  if (location.hash === renderedHash && route().photo) {
    if (typeof history.state?.viewerBaseHash==='string') history.back();
    else syncPhotoHash('');
  }
});
$('#photo-dialog').addEventListener('change',event=>{
  const input=event.target.closest('.photo-rating input[type="radio"]');
  if (!input) return;
  const group=input.closest('.photo-rating');
  const saved=savePhotoRating(group.dataset.photoRating,Number(input.value));
  group.dataset.selected=input.value;
  updatePhotoRating(group,input.value,{animate:true,saveError:!saved});
  const preview=group.parentElement.querySelector('.rating-community-preview');
  if (ratingPreviewEnabled()) {
    if (preview) preview.hidden=false;
    return;
  }
  submitCommunityRating(group,Number(input.value));
});
$('#photo-dialog').addEventListener('click',event=>{
  const retry=event.target.closest('[data-rating-retry]');
  if (retry) {
    const group=retry.closest('.photo-rating');
    if (group && Number(group.dataset.selected)) submitCommunityRating(group,Number(group.dataset.selected));
    return;
  }
  const input=event.target.closest('.photo-rating input[type="radio"]');
  if (input && !ratingPreviewEnabled()) {
    const group=input.closest('.photo-rating');
    if (group && !group.dataset.submitting && group.dataset.selected===input.value && !group.querySelector('[data-rating-retry]').hidden) {
      submitCommunityRating(group,Number(input.value));
    }
  }
});
$('#photo-dialog').addEventListener('pointerover',event=>{
  const label=event.target.closest('.photo-rating label[data-rating]');
  if (!label) return;
  const group=label.closest('.photo-rating');
  updatePhotoRating(group,label.dataset.rating);
});
$('#photo-dialog').addEventListener('pointerout',event=>{
  const group=event.target.closest('.photo-rating');
  if (!group) return;
  const next=event.relatedTarget?.closest?.('.photo-rating label[data-rating]');
  if (next && group.contains(next)) {
    updatePhotoRating(group,next.dataset.rating);
    return;
  }
  updatePhotoRating(group,group.dataset.selected);
});
$('#photo-dialog').addEventListener('focusin',event=>{
  const input=event.target.closest('.photo-rating input[type="radio"]');
  if (input) updatePhotoRating(input.closest('.photo-rating'),input.value);
});
$('#photo-dialog').addEventListener('focusout',event=>{
  const group=event.target.closest('.photo-rating');
  if (group && !group.contains(event.relatedTarget)) updatePhotoRating(group,group.dataset.selected);
});
$('#moon-album').addEventListener('close',()=>{
  if ($('#moon-album').open) return;
  $('#moon-album').replaceChildren();
  syncWeeklyUpdate();
});
$('#weekly-update-dialog').addEventListener('close',()=>{
  const week=$('#weekly-update-dialog').dataset.weekStart;
  if (week) rememberWeeklyUpdate(week);
  syncWeeklyUpdate();
});
document.addEventListener('keydown',event => {
  const locationFilter=$('#location-filter');
  if (event.key==='Escape' && locationFilter?.open && locationFilter.contains(event.target)) {
    event.preventDefault();
    locationFilter.open=false;
    locationFilter.querySelector(':scope > summary').focus();
    return;
  }
  if (event.target.closest('.slideshow:not(#startup-photo)') && ['ArrowLeft','ArrowRight'].includes(event.key)) {
    event.preventDefault();
    slideIndex += event.key === 'ArrowLeft' ? -1 : 1;
    renderSlide(event.key === 'ArrowLeft' ? -1 : 1);
    return;
  }
  if (!$('#photo-dialog').open) {
    if (event.key==='Escape' && $('#moon-album').open) {
      event.preventDefault();
      $('#moon-album').close();
    }
    return;
  }
  if (event.key === 'Escape') { event.preventDefault(); $('#photo-dialog').close(); }
  if (detailList.length>1 && ['ArrowLeft','ArrowRight'].includes(event.key)) { event.preventDefault(); stepPhoto(event.key === 'ArrowLeft' ? -1 : 1); }
});
window.addEventListener('hashchange',() => {
  if (location.hash===viewerBaseHash) {
    viewerBaseHash=undefined;
    renderedHash=location.hash;
    if ($('#photo-dialog').open) $('#photo-dialog').close();
    return;
  }
  viewerBaseHash=history.state?.viewerBaseHash;
  if (viewerBaseHash===renderedHash && route().photo) {
    renderedHash=location.hash;
    syncDeepLinkPhoto();
    return;
  }
  if ($('#main .admin-shell') && location.hash !== renderedHash && !cloud.canLeave()) {
    history.replaceState(null,'',location.href.split('#')[0] + renderedHash);
    return;
  }
  renderedHash = location.hash;
  searchText = route().search;
  if ($('#photo-dialog').open) $('#photo-dialog').close();
  if ($('#moon-album').open) $('#moon-album').close();
  if ($('#copyright-dialog')?.open) $('#copyright-dialog').close();
  if ($('#sticker-dialog')?.open) $('#sticker-dialog').close();
  window.scrollTo({top:0,behavior:'instant'});
  render(true);
});
window.addEventListener('languagechange',()=>{
  if (route().isAdmin) {
    document.title = siteI18n.t('Manage photographs · Jiaqi LI');
    return;
  }
  if (route().isMap) {
    document.title=siteI18n.t('Map · Jiaqi LI');
    globalThis.siteMap?.localize();
  } else render();
  localizeMoonAlbum();
  if ($('#copyright-dialog')?.open) renderCopyrightDialog();
  if ($('#sticker-dialog')?.open) renderStickerDialog();
  if ($('#photo-dialog').open && activePhotoId) showPhoto(activePhotoId,true);
});
$('#year').textContent = new Date().getFullYear();
document.addEventListener('error',event=>{
  const image = event.target;
  if (!(image instanceof HTMLImageElement)) return;
  if (!image.dataset.retryAttempted && (image.dataset.cloudPhoto || image.dataset.fallbackSrc) && navigator.onLine!==false) {
    image.dataset.retryAttempted='true';
    const failedURL = image.src;
    setTimeout(async()=>{
      if (!image.isConnected || image.src!==failedURL) return;
      try {
        const source = image.dataset.cloudPhoto
          ? await cloud.resolveImage(image.dataset.cloudPhoto,image.dataset.cloudVariant,failedURL)
          : failedURL;
        if (image.isConnected && image.src===failedURL) image.src=source;
      } catch (error) {
        console.warn('Photograph retry failed:',error);
        if (image.isConnected && image.src===failedURL) usePhotoFallback(image);
      }
    },300);
    return;
  }
  usePhotoFallback(image);
},true);
function usePhotoFallback(image) {
  if (image.dataset.cloudPhoto) {
    if (navigator.onLine===false) {
      showImageUnavailable(image);
      return;
    }
    if (image.dataset.cloudFallbackAttempted) {
      cloud.imageFailure(image.dataset.cloudPhoto,new Error(`Image request failed: ${image.currentSrc || image.src}`));
      showImageUnavailable(image);
      return;
    }
    image.dataset.cloudFallbackAttempted='true';
    if (image.dataset.cloudVariant==='original') {
      showImageUnavailable(image);
      return;
    }
    cloud.resolveImage(image.dataset.cloudPhoto,'original').then(url=>{
      if (image.isConnected) image.src=url;
    }).catch(error=>{
      if (!image.isConnected) return;
      console.error('Original cloud photograph could not load:',error);
      cloud.imageFailure(image.dataset.cloudPhoto,error);
      showImageUnavailable(image);
    });
    return;
  }
  if (!image.dataset.fallbackSrc) {
    if (image.closest('#photo-detail,#moon-album')) showImageUnavailable(image);
    return;
  }
  const fallback = image.dataset.fallbackSrc;
  delete image.dataset.fallbackSrc;
  if (image.getAttribute('src') !== fallback) image.src = fallback;
}
function startJournal() {
  render();
  cloud.start();
}
if (typeof cloud!=='undefined') startJournal();
else $('#photo-data').addEventListener('load',startJournal,{once:true});
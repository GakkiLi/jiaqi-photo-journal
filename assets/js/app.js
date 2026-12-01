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
const defaultBiography = "I'm Jiaqi Li, a photographer based in Shanghai. My work focuses on black-and-white street photography, urban life, and light and shadow. I photograph with a Leica M9 paired with a 35mm lens and a Hasselblad 503CX paired with an 80mm lens. Working primarily in Shanghai and surrounding cities, I create images defined by strong contrast, geometric composition, and a quiet attention to human moments. Through a minimalist visual language, I explore the relationship between people, architecture, and atmosphere.\n\nAlongside my photographic practice, I'm building a platform to share ongoing projects, photobooks, and curated series. My work is driven by consistency, observation, and storytelling — creating images that are both visually striking and emotionally grounded.";
let profile = {name:'Jiaqi LI',english:'PHOTOGRAPHER',location:'Shanghai, China',bio:defaultBiography,email:''};
let searchText = new URLSearchParams(location.hash.split('?')[1] || '').get('q') || '';
let activePhotoId = null;
let detailList = [];
let toastTimer;
let slideIndex = 0;
let slideRequest = 0;
const slidePreloads = new Map();
const weeklyUpdateTimeZone = 'Asia/Shanghai';
let weeklyUpdatePromptTimer = 0;
let weeklyUpdateSeenThisSession = '';
let weeklyStorageWarningShown = false;
function preloadSlide(url, priority = 'low') {
  if (slidePreloads.has(url)) {
    const cached = slidePreloads.get(url);
    if (priority === 'high') cached.image.fetchPriority = 'high';
    return cached.promise;
  }
  const image = new Image();
  image.decoding = 'async';
  image.fetchPriority = priority;
  let cancel;
  let settled = false;
  const pending = new Promise((resolve,reject) => {
    const timer = setTimeout(()=>cancel(),15000);
    cancel = ()=>{
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      image.removeAttribute('src');
      reject(new Error('Photograph loading timed out or was cancelled.'));
    };
    image.src = url;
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
  // Keep room for the current display image plus thumb/display pairs for immediate neighbors.
  if (slidePreloads.size > 8) {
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
  try {
    url = photo.storage_path || photo.edited_storage_path ? await cloud.resolveImage(photo.id,variant) : photoURL(photo,variant);
    return await preloadSlide(url,priority);
  }
  catch (error) {
    if (priority !== 'high') throw error;
    const fallback = photo.storage_path || photo.edited_storage_path ? await cloud.resolveImage(photo.id,'original') : photoURL(photo);
    if (url === fallback) throw error;
    return preloadSlide(fallback,priority);
  }
}
function photoMarkup(photo, variant = 'original', attributes = '') {
  const alt=photo===moonPhoto ? siteI18n.t(moonPhoto.alt) : photo.title;
  if (photo.image_error) {
    const label = siteI18n.t('Image unavailable');
    return `<span class="photo-unavailable" role="img" aria-label="${escapeHTML(label+': '+alt)}">${icon('image-off')}<span>${escapeHTML(label)}</span></span>`;
  }
  if (photo.storage_path || photo.edited_storage_path) {
    return `<img data-cloud-photo="${escapeHTML(photo.id)}" data-cloud-variant="${variant}" alt="${escapeHTML(alt)}" ${attributes}>`;
  }
  return `<img src="${escapeHTML(photoURL(photo,variant))}" ${variant!=='original'?`data-fallback-src="${escapeHTML(photoURL(photo))}"`:''} alt="${escapeHTML(alt)}" ${attributes}>`;
}
let cloudPhotoObserver;
let detailZoomCleanup = ()=>{};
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
  let zoom;
  const update=()=>{
    if (!zoom) return;
    const scale=zoom.getScale();
    const maximum=zoom.getOptions().maxScale;
    viewport.dataset.zoomScale=String(scale);
    viewport.dataset.zoomMax=String(maximum);
    tools.querySelector('output').textContent=`${Math.round(scale/maximum*100)}%`;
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
    const maximum=Math.max(1,1/(fitted*ratio));
    if (zoom) {
      zoom.setOptions({maxScale:maximum});
      zoom.reset({animate:false,contain:undefined});
      update();
    }
    return maximum;
  };
  const maximum=fit();
  if (!maximum) return;
  zoom=Panzoom(image,{minScale:1,maxScale:maximum,step:.12,contain:'outside',canvas:true,panOnlyWhenZoomed:true,cursor:'default'});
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
function trackDetailImageLoading(image) {
  const stage = image.closest('.detail-image');
  if (!stage) return;
  stage.setAttribute('aria-busy','true');
  const reveal = () => {
    if (image.isConnected && stage.querySelector('img') === image) {
      stage.removeAttribute('aria-busy');
      requestAnimationFrame(()=>{if (image.isConnected) mountDetailZoom(image);});
    }
  };
  const finish = () => {
    if (typeof image.decode === 'function') {
      image.decode().catch(()=>{}).then(reveal);
    } else {
      reveal();
    }
  };
  if (image.complete && image.naturalWidth) {
    reveal();
  } else {
    image.addEventListener('load',finish,{once:true});
  }
}
function showImageUnavailable(image) {
  if (image.closest('.detail-viewport')) clearDetailZoom();
  image.closest('.detail-image')?.removeAttribute('aria-busy');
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
  icons();
}
function retryCloudPhotoImages(root = document) {
  root.querySelectorAll('.photo-unavailable[data-cloud-photo]').forEach(unavailable=>{
    const image=document.createElement('img');
    image.dataset.cloudPhoto=unavailable.dataset.cloudPhoto;
    image.dataset.cloudVariant=unavailable.dataset.cloudVariant;
    image.alt=unavailable.dataset.cloudAlt;
    unavailable.replaceWith(image);
    trackDetailImageLoading(image);
  });
  hydratePhotoImages(root);
}
function requestCloudPhoto(image) {
  if (!image.isConnected || image.dataset.cloudLoading) return;
  image.dataset.cloudLoading = 'true';
  const load = async()=>{
    try {
      return await cloud.resolveImage(image.dataset.cloudPhoto,image.dataset.cloudVariant);
    } catch (error) {
      if (image.dataset.cloudVariant==='original') throw error;
      return cloud.resolveImage(image.dataset.cloudPhoto,'original');
    }
  };
  load().then(url=>{
    if (image.isConnected) image.src=url;
  }).catch(error=>{
    cloud.imageFailure(image.dataset.cloudPhoto,error);
    if (image.isConnected) showImageUnavailable(image);
  });
}
function hydratePhotoImages(root = document) {
  const images = root.querySelectorAll('img[data-cloud-photo]:not([data-cloud-queued])');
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
    cloudPhotoObserver.observe(image);
  });
}
globalThis.hydratePhotoImages = hydratePhotoImages;
globalThis.retryCloudPhotoImages = retryCloudPhotoImages;
function route() {
  const [path, query = ''] = (location.hash.slice(1) || '/').split('?');
  const params = new URLSearchParams(query);
  const category = path.startsWith('/category/') ? path.split('/')[2] : 'all';
  const isCollection = path === '/works' || categories.some(item=>item.id!=='all' && path===`/category/${item.id}`);
  return {path,category,tag:params.get('tag') || '',location:params.get('location') || '',search:params.get('q') || '',view:params.get('view')==='months'?'months':'default',dateOrder:params.get('order')==='oldest'?'oldest':'newest',isCollection,isHome:path === '/',isAbout:path === '/about',isAdmin:path === '/admin',isMap:path === '/map',valid:['/','/works','/about','/admin','/map'].includes(path) || isCollection};
}
function categoryName(id) { return categories.find(category => category.id === id)?.name || 'All Works'; }
function worksHash({category=route().category,tag=route().tag,place=route().location,query=searchText,view=route().view,dateOrder=route().dateOrder}={}) {
  const path = category === 'all' ? '/works' : `/category/${category}`;
  const params = new URLSearchParams();
  if (tag) params.set('tag',tag);
  if (place) params.set('location',place);
  if (query) params.set('q',query);
  if (view === 'months') {
    params.set('view','months');
    if (dateOrder === 'oldest') params.set('order','oldest');
  }
  return `#${path}${params.size ? `?${params}` : ''}`;
}
function tagLink(tag) { return worksHash({category:'all',tag}); }
function tagMarkup(tags) { return tags.map(tag => `<a class="tag" href="${tagLink(tag)}"># ${escapeHTML(tag)}</a>`).join(''); }
function filterOptions(key) {
  const current = route();
  const matches = matchingPhotos({
    category:key === 'categories' ? 'all' : current.category,
    tag:key === 'tags' ? '' : current.tag,
    place:key === 'locations' ? '' : current.location
  });
  const counts = new Map();
  for (const photo of matches) {
    const values = key === 'tags' ? new Set(photo.tags) : [photo.location].filter(Boolean);
    for (const value of values) counts.set(value,(counts.get(value) || 0) + 1);
  }
  const selected = key === 'tags' ? current.tag : key === 'locations' ? current.location : '';
  if (selected && !counts.has(selected)) counts.set(selected,0);
  return [...counts].sort(([first],[second])=>first.localeCompare(second,undefined,{sensitivity:'base'}));
}
function photoCard(photo, index) {
  return `<article class="photo-card"><button class="photo-open" data-photo="${photo.id}" aria-label="View photograph: ${escapeHTML(photo.title)}">${photoMarkup(photo,'thumb','loading="lazy" fetchpriority="low" decoding="async"')}<span class="image-arrow">${icon('arrow-up-right')}</span></button><div class="photo-meta"><h3>${escapeHTML(photo.title)}</h3><span>${escapeHTML(photo.date.replaceAll('-','.'))}</span></div><p class="photo-caption">${icon('map-pin')}${escapeHTML(photo.location || 'Location not specified')}</p><div class="tags">${tagMarkup(photo.tags)}</div></article>`;
}
function matchingPhotos({category=route().category,tag=route().tag,place=route().location,query=searchText}={}) {
  const normalizedQuery = query.trim().toLocaleLowerCase();
  return allPhotos().filter(photo => (category === 'all' || photo.category === category) && (!tag || photo.tags.includes(tag)) && (!place || photo.location === place) && (!normalizedQuery || [photo.title,photo.location,...photo.tags].join(' ').toLocaleLowerCase().includes(normalizedQuery)));
}
function filteredPhotos() {
  const photos = matchingPhotos();
  const current = route();
  if (!current.isCollection || current.view !== 'months') return photos;
  return photos.sort((first,second)=>{
    const firstDate = captureDate(first);
    const secondDate = captureDate(second);
    if (!firstDate) return secondDate?1:0;
    if (!secondDate) return -1;
    return current.dateOrder==='oldest'?firstDate.localeCompare(secondDate):secondDate.localeCompare(firstDate);
  });
}
function captureDate(photo) {
  const value = String(photo.date || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000-')) return '';
  const date = new Date(value+'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10)===value?value:'';
}
function monthLabel(month) {
  if (!month) return siteI18n.t('Date not specified');
  return new Intl.DateTimeFormat(siteI18n.language==='zh'?'zh-CN':siteI18n.language,{
    year:'numeric',month:'long',timeZone:'UTC'
  }).format(new Date(month+'-01T00:00:00Z'));
}
function monthlyPhotos(photos) {
  const groups = new Map();
  for (const photo of photos) {
    const month = captureDate(photo).slice(0,7);
    if (!groups.has(month)) groups.set(month,[]);
    groups.get(month).push(photo);
  }
  return [...groups].map(([month,items])=>{
    const heading = `photo-month-${month || 'unspecified'}`;
    const label = escapeHTML(monthLabel(month));
    return `<section class="photo-month" aria-labelledby="${heading}" data-month="${month || 'unspecified'}"><header class="photo-month-heading"><h2 id="${heading}">${month?`<time datetime="${month}">${label}</time>`:label}</h2><span>${siteI18n.countPhotos(items.length)}</span></header><div class="photo-grid">${items.map(photoCard).join('')}</div></section>`;
  }).join('');
}
function collectionViewTools() {
  const current = route();
  const monthly = current.view==='months';
  return `<div class="collection-view-controls"><div class="collection-view" role="group" aria-label="Collection view"><button type="button" data-collection-view="default" aria-pressed="${!monthly}">${icon('layout-grid')}<span>Default order</span></button><button type="button" data-collection-view="months" aria-pressed="${monthly}">${icon('calendar-days')}<span>By month</span></button></div>${monthly?`<label class="filter-control"><span>Date order</span><select id="date-order" aria-label="Date order"><option value="newest" ${current.dateOrder==='newest'?'selected':''}>Newest first</option><option value="oldest" ${current.dateOrder==='oldest'?'selected':''}>Oldest first</option></select></label>`:''}</div>`;
}
function renderGrid() {
  const photos = filteredPhotos();
  const home = route().isHome;
  const shown = home && !searchText ? photos.slice(0,6) : photos;
  const monthly = route().isCollection && route().view==='months' && shown.length>0;
  $('#photo-grid').classList.toggle('photo-months',monthly);
  $('#photo-grid').innerHTML = shown.length ? monthly?monthlyPhotos(shown):shown.map(photoCard).join('') : `<div class="empty-state">${icon('scan-search')}<h3>No moments found</h3><button class="button button-outline" id="clear-filters">View all works${icon('arrow-right')}</button></div>`;
  const summary = $('#collection-summary');
  if (summary) {
    const current = route();
    const filters = [current.tag ? `# ${current.tag}` : '',current.location].filter(Boolean);
    summary.textContent = `${siteI18n.countPhotos(photos.length)} · ${[categoryName(current.category),...filters].join(' · ')}`;
  }
  icons();
  siteI18n.apply($('#main'));
  hydratePhotoImages($('#photo-grid'));
}
function galleryTools() {
  const current = route();
  const categoryMatches = matchingPhotos({category:'all'});
  const categoryCounts = new Map(categories.map(category => [category.id,category.id === 'all' ? categoryMatches.length : categoryMatches.filter(photo=>photo.category===category.id).length]));
  const tags = filterOptions('tags');
  const places = filterOptions('locations');
  const hasFilters = current.tag || current.location;
  return `<div class="gallery-tools"><nav class="categories" aria-label="Photography categories">${categories.map(category => { const count=categoryCounts.get(category.id) || 0; const active=current.category===category.id; return count ? `<a class="category-link ${active?'active':''}" href="${worksHash({category:category.id})}" ${active?'aria-current="page"':''}>${category.name}<span>${String(count).padStart(2,'0')}</span></a>` : `<span class="category-link unavailable" aria-disabled="true" title="No matching photographs">${category.name}<span>00</span></span>`; }).join('')}</nav><div class="gallery-filters" aria-label="Additional filters"><label class="filter-control"><span>Tag</span><select id="tag-filter" aria-label="Filter by tag"><option value="">All tags</option>${tags.map(([tag,count])=>`<option value="${escapeHTML(tag)}" ${current.tag===tag?'selected':''}>${escapeHTML(tag)} (${count})</option>`).join('')}</select></label><label class="filter-control"><span>Location</span><select id="location-filter" aria-label="Filter by location"><option value="">All locations</option>${places.map(([place,count])=>`<option value="${escapeHTML(place)}" ${current.location===place?'selected':''}>${escapeHTML(place)} (${count})</option>`).join('')}</select></label></div><label class="search-box">${icon('search')}<input id="search" type="search" placeholder="Find a moment" aria-label="Search photos, tags or locations" value="${escapeHTML(searchText)}"></label></div>${hasFilters ? `<div class="active-filter"><span>Filtered by</span>${current.tag ? `<button type="button" data-remove-filter="tag"># ${escapeHTML(current.tag)} ${icon('x')}</button>` : ''}${current.location ? `<button type="button" data-remove-filter="location">${icon('map-pin')}${escapeHTML(current.location)} ${icon('x')}</button>` : ''}<button type="button" class="clear-filter" data-clear-filters>Clear all</button></div>` : ''}`;
}
function slideshowPhotos() {
  return allPhotos().filter(photo=>!photo.image_error)
    .sort((first,second)=>captureDate(second).localeCompare(captureDate(first)));
}
async function renderSlide(direction = 0) {
  const photos = slideshowPhotos();
  const request = ++slideRequest;
  const image = $('#slideshow-image');
  if (!image) return;
  image.closest('.slideshow').hidden = photos.length === 0;
  if (!photos.length) {
    slideIndex = 0;
    image.closest('.slide-stage').setAttribute('aria-busy','false');
    return;
  }
  slideIndex = (slideIndex + photos.length) % photos.length;
  const index = slideIndex;
  const stage = image.closest('.slide-stage');
  const checkOriginalAvailability = photo=>cloud.resolveImage(photo.id,'original').catch(error=>{
    cloud.imageFailure(photo.id,error);
    if (request===slideRequest) renderSlide();
  });
  if (!stage.querySelector('.slide-preview')) {
    stage.insertAdjacentHTML('afterbegin', `<button class="slide-preview slide-preview-prev" data-slide-step="-1" aria-label="View previous photograph"><img alt="" decoding="async"></button><button class="slide-preview slide-preview-next" data-slide-step="1" aria-label="View next photograph"><img alt="" decoding="async"></button>`);
  }
  stage.setAttribute('aria-busy','true');
  let photo;
  try {
    photo = photos[index];
    const nextImage = (await preloadPhoto(photo,'display','high')).cloneNode();
    nextImage.alt = photo.title;
    // A later click or a page re-render supersedes this entire three-image set.
    if (request !== slideRequest || !stage.isConnected) return;
    stage.querySelector('.slide-transition-snapshot')?.remove();
    stage.getAnimations({subtree:true}).forEach(animation=>animation.cancel());
    const animate = direction !== 0 && image.complete && image.naturalWidth > 0 &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Snapshot only the outgoing main image so side previews stay out of the paint-heavy transition.
    let snapshot;
    if (animate) {
      snapshot = image.cloneNode(true);
      snapshot.removeAttribute('id');
      snapshot.className = 'slide-transition-snapshot slide-transition-main';
      snapshot.alt = '';
      snapshot.setAttribute('aria-hidden','true');
    }
    nextImage.id = 'slideshow-image';
    image.replaceWith(nextImage);
    for (const [offset,selector] of [[-1,'.slide-preview-prev'],[1,'.slide-preview-next']]) {
      const button = stage.querySelector(selector);
      const neighbor = photos[(index + offset + photos.length) % photos.length];
      button.hidden = true;
      button.title = `${offset === -1 ? 'Previous' : 'Next'}: ${neighbor.title}`;
      if (photos.length > 1) {
        preloadPhoto(neighbor,'thumb').then(loaded=>{
          if (request !== slideRequest || !stage.isConnected) return;
          const preview = loaded.cloneNode();
          preview.alt = '';
          button.querySelector('img').replaceWith(preview);
          button.hidden = false;
        }).catch(error=>{
          console.warn('Adjacent photograph preview failed:',error);
          if (neighbor.storage_path || neighbor.edited_storage_path) checkOriginalAvailability(neighbor);
        });
        // Warm the neighbor display copy so the next click rarely waits on network/decode.
        preloadPhoto(neighbor,'display').catch(()=>{
          if (neighbor.storage_path || neighbor.edited_storage_path) checkOriginalAvailability(neighbor);
        });
      }
    }
    stage.dataset.index = String(index);
    const open=stage.querySelector('.slide-open');
    open.dataset.homePhoto=photo.id;
    open.dataset.i18nAriaLabel=`View photograph: ${photo.title}`;
    open.setAttribute('aria-label',siteI18n.t(open.dataset.i18nAriaLabel));
    open.disabled=false;
    $('#slide-title').textContent = photo.title;
    $('#slide-counter').textContent = `${String(index+1).padStart(2,'0')} / ${String(photos.length).padStart(2,'0')}`;
    if (snapshot) {
      const options = {duration:480,easing:'cubic-bezier(.22,1,.36,1)'};
      const distance = Math.min(stage.clientWidth*.07,80) * Math.sign(direction);
      const incoming = nextImage.animate([
        {opacity:0,translate:`${distance}px 0`},
        {opacity:1,translate:'0px 0'}
      ],options);
      stage.append(snapshot);
      const outgoing = snapshot.animate([
        {opacity:1,translate:'0px 0'},
        {opacity:0,translate:`${-distance}px 0`}
      ],options);
      Promise.all([incoming.finished,outgoing.finished]).then(
        ()=>snapshot.remove(),
        ()=>snapshot.remove()
      );
    }
  } catch (error) {
    if (request !== slideRequest || !stage.isConnected) return;
    console.error('Carousel photographs could not load:',error);
    if (photo?.storage_path || photo?.edited_storage_path) {
      cloud.imageFailure(photo.id,error);
      renderSlide();
      return;
    }
    notify('Unable to load the next photographs. Please check your connection and try again.');
  } finally {
    if (request === slideRequest && stage.isConnected) stage.setAttribute('aria-busy','false');
  }
}
function render(refreshGuestbook=false) {
  const current = route();
  document.querySelectorAll('[data-nav]').forEach(link => {
    const active = link.dataset.nav === (current.isHome ? 'home' : current.isAbout ? 'about' : current.isMap ? 'map' : 'works');
    link.classList.toggle('active', active);
    if (active) link.setAttribute('aria-current','page'); else link.removeAttribute('aria-current');
  });
  if (current.isMap) {
    const globeMode=new URLSearchParams(location.hash.split('?')[1] || '').get('globe');
    $('[data-nav="map"]').setAttribute('href',globeMode==='0'?'#/map?globe=0':globeMode==='1'?'#/map?globe=1':'#/map');
  } else siteMap.dispose();
  $('.brand-name').innerHTML = `${escapeHTML(profile.name)}<span>PHOTOGRAPHY</span>`;
  $('.footer-name').textContent = profile.name;
  document.title = siteI18n.t(`${current.isHome ? 'Jiaqi LI · Photo Journal' : current.isAbout ? 'About · Jiaqi LI' : current.isMap ? 'Map · Jiaqi LI' : current.tag ? '#' + current.tag + ' · Jiaqi LI' : current.location ? current.location + ' · Jiaqi LI' : current.category === 'all' ? 'Works · Jiaqi LI' : `${categoryName(current.category)} · Jiaqi LI`}`);
  if (current.isAdmin) {
    document.title = siteI18n.t('Manage photographs · Jiaqi LI');
    cloud.renderAdmin();
  } else if (!current.valid) {
    $('#main').innerHTML = `<div class="page-shell empty-state"><span class="eyebrow">404 / NOT FOUND</span><h3>No footprints here yet</h3><a class="button button-dark" href="#/">Back to home${icon('arrow-right')}</a></div>`;
  } else if (current.isMap) {
    document.title = siteI18n.t('Map · Jiaqi LI');
    $('#main').innerHTML = `<div class="page-shell map-shell"><div class="page-heading"><div><span class="eyebrow">LOCATION ARCHIVE</span><h1>Photographic places</h1><p>Explore the places behind the photographs.</p></div><span class="page-index">Map.</span></div><div class="world-map-wrap"><div class="map-controls" role="group" aria-label="Map controls"><button type="button" data-map-zoom="in" aria-label="Zoom in" title="Zoom in">${icon('plus')}</button><button type="button" data-map-zoom="out" aria-label="Zoom out" title="Zoom out">${icon('minus')}</button><button type="button" data-map-zoom="reset" aria-label="Reset map" title="Reset map">${icon('scan')}</button><span id="map-zoom-level" aria-live="polite">100%</span></div><canvas id="world-map-dots" aria-hidden="true"></canvas><svg id="world-map" viewBox="0 0 1100 540" role="group" aria-label="World map with photograph locations"></svg><p id="map-empty" class="map-empty">No location data yet<span>Add a city or region to a published photograph to place it on the map.</span></p></div><nav id="map-place-list" class="map-place-list" aria-label="Map locations"></nav><p class="map-credit">Map data © Natural Earth · Geocoding © OpenStreetMap contributors</p></div>`;
    siteMap.render($('#world-map'),$('#map-empty'),allPhotos(),worksHash,openMoonAlbum);
  } else if (current.isHome) {
    const weeklyPhotos=weeklyUpdatePhotos();
    $('#main').innerHTML = `<div class="portfolio-home"><section class="slideshow" aria-label="Selected photographs" aria-roledescription="carousel" tabindex="0"><div class="slide-stage"><button type="button" class="slide-open" aria-label="View photograph" title="View photograph" disabled><img id="slideshow-image" alt="" fetchpriority="high"><span class="slide-zoom-hint" aria-hidden="true">${icon('zoom-in')}</span></button></div><div class="slide-bar"><span id="slide-title"></span><div class="slide-controls"><button class="icon-button" data-slide-step="-1" aria-label="Previous slide" title="Previous slide">${icon('arrow-left')}</button><span id="slide-counter" aria-live="polite"></span><button class="icon-button" data-slide-step="1" aria-label="Next slide" title="Next slide">${icon('arrow-right')}</button></div><a href="#/works" class="text-link">Explore the collection ${icon('arrow-up-right')}</a></div></section><section class="home-statement"><span class="eyebrow">${escapeHTML(profile.location)} / ${escapeHTML(profile.english)}</span><h1>${escapeHTML(profile.name)}</h1><p>${escapeHTML(profile.bio.split(/\.\s/)[0] + (profile.bio.includes('. ') ? '.' : ''))}</p><a href="#/about" class="text-link">About the photographer ${icon('arrow-up-right')}</a></section><section class="home-selected" aria-label="Recent photographs"><div class="section-heading"><div class="home-section-title"><h2>Selected photographs</h2>${weeklyPhotos.length?`<button type="button" class="weekly-update-link" data-weekly-update aria-haspopup="dialog">${icon('calendar-days')}<span>This week</span></button>`:''}</div><a href="#/works" class="text-link">All works ${icon('arrow-up-right')}</a></div><div class="photo-grid" id="photo-grid"></div></section></div>`;
    renderSlide();
    renderGrid();
  } else if (current.isAbout) {
    $('#main').innerHTML = `<div class="page-shell"><div class="page-heading"><div><span class="eyebrow">BEHIND THE LENS</span><h1>Beyond the frame</h1></div><span class="page-index">About.</span></div><section class="about-layout"><div class="about-image"><img src="Leica_Photo/optimized/L1000209.jpg-display.jpg" data-fallback-src="${imageURL('L1000209.jpg')}" alt="Black-and-white photograph of a bird on a wire against the sky"><span>STAY CURIOUS. KEEP WANDERING.</span></div><div class="about-copy"><span class="eyebrow">${escapeHTML(profile.english)} / PHOTO JOURNAL</span><h2>${escapeHTML(profile.name)}</h2><p>${escapeHTML(profile.bio)}</p><div class="about-info"><span>${icon('map-pin')}${escapeHTML(profile.location)}</span>${profile.email ? `<a href="mailto:${escapeHTML(profile.email)}">${icon('mail')}Get in touch</a>` : ''}</div><div class="about-stats"><div><strong>${String(allPhotos().length).padStart(2,'0')}</strong><span>Photographs</span></div><div><strong>04</strong><span>Perspectives</span></div><div><strong>${new Set(allPhotos().flatMap(photo => photo.tags)).size}</strong><span>Tags</span></div></div></div></section></div>`;
    $('#main .page-shell').insertAdjacentHTML('beforeend', `<section class="contact-section" id="contact" tabindex="-1" aria-labelledby="contact-heading"><span class="eyebrow">LET'S CONNECT</span><h2 id="contact-heading">Get in touch</h2><p>For collaborations, prints, or simply to say hello.</p><dl class="contact-list"><div><dt>${icon('mail')}Email</dt><dd><a href="mailto:lijiaqi19941130@gmail.com">lijiaqi19941130@gmail.com</a></dd></div><div><dt>${icon('instagram')}Instagram</dt><dd><a href="https://www.instagram.com/lijiaqi1130/" target="_blank" rel="noopener noreferrer">@lijiaqi1130 ${icon('arrow-up-right')}</a></dd></div><div><dt>${icon('message-circle')}WeChat</dt><dd><div class="contact-account"><span class="contact-id">lijiaqi_1130</span><button type="button" class="icon-button contact-copy" data-copy-account="lijiaqi_1130" aria-label="Copy WeChat ID" title="Copy WeChat ID">${icon('copy')}</button></div><span class="contact-hint">Add me by WeChat ID</span></dd></div><div><dt>${icon('book-open-text')}Rednote</dt><dd><div class="contact-account"><span class="contact-id">5344047068</span><button type="button" class="icon-button contact-copy" data-copy-account="5344047068" aria-label="Copy Rednote ID" title="Copy Rednote ID">${icon('copy')}</button></div><span class="contact-hint">Find me by Rednote ID</span></dd></div></dl></section>`);
    $('#main .page-shell').insertAdjacentHTML('beforeend','<section class="guestbook-section" id="guestbook" aria-labelledby="guestbook-title"></section>');
  } else {
    const header = `<div class="page-heading"><div><span class="eyebrow">${current.category === 'all' ? 'THE VISUAL ARCHIVE' : 'A DIFFERENT PERSPECTIVE'}</span><h1>${current.tag ? 'Moments tagged ' + escapeHTML(current.tag) : current.category === 'all' ? 'The collected moments' : categoryName(current.category)}</h1><p>${({nature:'Open skies, quiet waters, and the world beyond the city.',street:'Human moments within the rhythms of the city.',life:'Small observations from everyday life.',architecture:'Finding order between light, lines, and space.'})[current.category] || 'A conversation with the world, one frame at a time.'}</p></div><span class="page-index">${current.category === 'all' ? '01' : '0' + categories.findIndex(category => category.id === current.category)}</span></div>`;
    $('#main').innerHTML = `<div class="page-shell">${header}<section aria-label="Photographs">${galleryTools()}${current.isCollection?collectionViewTools():''}<div class="photo-grid" id="photo-grid"></div><p class="collection-summary" id="collection-summary"></p></section></div>`;
    renderGrid();
  }
  globalThis.sitePWA?.mount(document);
  icons();
  siteI18n.apply(document);
  if ($('#guestbook')) {
    if (globalThis.siteGuestbook) siteGuestbook.mountPublic($('#guestbook'),refreshGuestbook);
    else {
      console.error('Guestbook script could not load.');
      $('#guestbook').removeAttribute('aria-labelledby');
      $('#guestbook').setAttribute('role','status');
      $('#guestbook').textContent=siteI18n.t('Guestbook is unavailable. Please reload.');
    }
  }
  syncWeeklyUpdate();
  if (current.isAbout && new URLSearchParams(location.hash.split('?')[1]).get('section') === 'contact') scrollToContact();
}
function scrollToContact() {
  const contact = $('#contact');
  if (!contact) return;
  contact.focus({preventScroll:true});
  contact.scrollIntoView({block:'start',behavior:'instant'});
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
function showPhoto(id, keepList = false, useCarousel = false) {
  const isMoonPhoto=id===moonPhoto.id && $('#moon-album').open && route().isMap;
  const photo = isMoonPhoto ? moonPhoto : allPhotos().find(item => item.id === id);
  if (!photo) return;
  clearDetailZoom();
  activePhotoId = id;
  if (!keepList) {
    $('#photo-dialog').dataset.sequence=isMoonPhoto?'moon':useCarousel?'carousel':'collection';
    detailList=isMoonPhoto?[id]:(useCarousel?slideshowPhotos():filteredPhotos()).map(item=>item.id);
    if (!detailList.includes(id)) detailList.push(id);
  }
  const index = detailList.indexOf(id);
  const notice=isMoonPhoto?`<p class="moon-credit-notice">${escapeHTML(siteI18n.t('Easter egg: this photograph was taken by NASA, not by me.'))}</p>`:'';
  const tags=isMoonPhoto?photo.tags.map(tag=>`<span class="tag">#${escapeHTML(tag)}</span>`).join(''):tagMarkup(photo.tags);
  const source=isMoonPhoto?'<a href="https://science.nasa.gov/resource/apollo-11-bootprint/" target="_blank" rel="noopener noreferrer">NASA · AS11-40-5878</a>':
    `Personal collection · ${photo.image ? 'Leica_Photo' : 'Cloud photographs'}`;
  const loaderMarkup = '<div class="detail-loader" aria-hidden="true"><span class="um-sand-turn"><span class="cap cap-top"></span><span class="cap cap-bottom"></span><span class="bulb bulb-top"></span><span class="bulb bulb-bottom"></span><span class="sand sand-top"></span><span class="sand sand-bottom"></span><span class="stream"></span></span></div>';
  const prevButton = detailList.length > 1 ? `<button type="button" class="icon-button detail-arrow prev" data-step="-1" aria-label="Previous photograph">${icon('chevron-left')}</button>` : '';
  const nextButton = detailList.length > 1 ? `<button type="button" class="icon-button detail-arrow next" data-step="1" aria-label="Next photograph">${icon('chevron-right')}</button>` : '';
  $('#photo-detail').innerHTML = `<div class="detail-layout"><div class="detail-image"><div class="detail-viewport" tabindex="0" aria-label="Photograph detail"><div class="detail-zoom-frame">${photoMarkup(photo,'original','draggable="false"')}</div>${loaderMarkup}</div><div class="detail-toolbar">${prevButton}<div class="detail-zoom-controls" role="group" aria-label="Image zoom"><button type="button" class="icon-button" data-detail-zoom="out" aria-label="Zoom photograph out" title="Zoom photograph out" disabled>${icon('zoom-out')}</button><output aria-label="Image pixel scale" title="Image pixel scale">--</output><button type="button" class="icon-button" data-detail-zoom="in" aria-label="Zoom photograph in" title="Zoom photograph in" disabled>${icon('zoom-in')}</button><button type="button" class="icon-button" data-detail-zoom="reset" aria-label="Fit photograph" title="Fit photograph" disabled>${icon('scan')}</button></div>${nextButton}</div></div><div class="detail-info"><button class="icon-button close-dialog" aria-label="Close photograph">${icon('x')}</button><span class="eyebrow">${String(index+1).padStart(2,'0')} / ${String(detailList.length).padStart(2,'0')}${isMoonPhoto?'':` &nbsp; ${categoryName(photo.category)}`}</span><h2>${escapeHTML(photo.title)}</h2><p>${escapeHTML(photo.location || 'Location not specified')}<br>${escapeHTML(photo.date || 'Date not specified')}</p>${notice}<div class="tags${isMoonPhoto?' moon-photo-tags':''}">${tags}</div><p class="source-label">${source}</p></div></div>`;
  const detailImage = $('#photo-detail .detail-image img');
  $('#photo-detail h2').id='photo-dialog-title';
  ensurePanzoom().catch(()=>{});
  if (detailImage) trackDetailImageLoading(detailImage);
  icons();
  siteI18n.apply($('#photo-dialog'));
  if (!$('#photo-dialog').open) $('#photo-dialog').showModal();
  hydratePhotoImages($('#photo-detail'));
}
function stepPhoto(step) { const index = detailList.indexOf(activePhotoId); showPhoto(detailList[(index + step + detailList.length) % detailList.length],true); }
function compressPhoto(file, {maxDimension = 2400, quality = .9} = {}) {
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
  const stage = event.target.closest('.slide-stage');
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
document.addEventListener('click', async event => {
  const weeklyUpdate=event.target.closest('[data-weekly-update]');
  if (weeklyUpdate) {
    openWeeklyUpdate();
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
  if (contactLink && location.hash === contactLink.getAttribute('href')) {
    event.preventDefault();
    scrollToContact();
    return;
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
  if (removeFilter) location.hash = removeFilter.dataset.removeFilter === 'tag' ? worksHash({tag:''}) : worksHash({place:''});
  if (event.target.closest('#clear-filters,[data-clear-filters]')) {
    searchText = '';
    const target = worksHash({category:'all',tag:'',place:'',query:''});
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
}
function refreshPublicView(changed) {
  syncWeeklyUpdate();
  if (changed) {
    if ($('#search') && $('#photo-grid')) {
      refreshGalleryTools();
      renderGrid();
    } else render();
    return;
  }
  for (const button of document.querySelectorAll('[data-photo]')) {
    const photo = allPhotos().find(item=>item.id===button.dataset.photo);
    const image = button.querySelector('img');
    if (!photo || !image || photo.image_error) continue;
    if (image.dataset.cloudPhoto) continue;
    const source = photoURL(photo,'thumb');
    if (image.getAttribute('src')!==source) image.src=source;
    image.dataset.fallbackSrc=photoURL(photo);
  }
  const detail = $('#photo-detail img');
  const active = allPhotos().find(photo=>photo.id===activePhotoId);
  if ($('#photo-dialog').open && detail && active && !detail.dataset.cloudPhoto && detail.getAttribute('src')!==photoURL(active)) detail.src=photoURL(active);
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
  if (event.target.closest('.gallery-filters')) queueMicrotask(refreshGalleryTools);
});
$('#main').addEventListener('change',event => {
  if (event.target.id === 'date-order') location.hash = worksHash({dateOrder:event.target.value});
  if (event.target.id === 'tag-filter') location.hash = worksHash({tag:event.target.value});
  if (event.target.id === 'location-filter') location.hash = worksHash({place:event.target.value});
});
document.querySelectorAll('dialog').forEach(dialog => {
  dialog.addEventListener('click',event => { if (event.target === dialog) { const bounds = dialog.getBoundingClientRect(); if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close(); } });
});
$('#photo-dialog').addEventListener('close',clearDetailZoom);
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
  if (event.target.closest('.slideshow') && ['ArrowLeft','ArrowRight'].includes(event.key)) {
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
let renderedHash = location.hash;
window.addEventListener('hashchange',() => {
  if ($('#main .admin-shell') && location.hash !== renderedHash && !cloud.canLeave()) {
    history.replaceState(null,'',location.href.split('#')[0] + renderedHash);
    return;
  }
  renderedHash = location.hash;
  searchText = route().search;
  if ($('#photo-dialog').open) $('#photo-dialog').close();
  if ($('#moon-album').open) $('#moon-album').close();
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
    siteMap.localize();
  } else render();
  localizeMoonAlbum();
  if ($('#photo-dialog').open && activePhotoId) showPhoto(activePhotoId,true);
});
$('#year').textContent = new Date().getFullYear();
document.addEventListener('error',event=>{
  const image = event.target;
  if (!(image instanceof HTMLImageElement)) return;
  if (image.dataset.cloudPhoto) {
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
      console.error('Original cloud photograph could not load:',error);
      cloud.imageFailure(image.dataset.cloudPhoto,error);
      if (image.isConnected) showImageUnavailable(image);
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
},true);
render();
cloud.start();
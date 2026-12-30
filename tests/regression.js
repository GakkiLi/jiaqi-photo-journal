// Author: Jiaqi LI
(() => {
  const script = document.currentScript;
  if (script?.dataset.fixture) {
    const options = JSON.parse(script.dataset.fixture);
    if (options.guestbookScriptMissing) {
      const append=document.head.append.bind(document.head);
      document.head.append=(...nodes)=>{
        const script=nodes.find(node=>node.src?.includes('guestbook.js'));
        if (script) queueMicrotask(()=>script.onerror());
        else append(...nodes);
      };
    }
    const state = {reads:0,signReads:0,signPaths:[],pendingSignResponses:[],writes:0,fixtureWrites:0,confirmations:0,accept:false,topologyReads:0,violations:[],objects:new Map(),operations:[]};
    const tab = globalThis.sessionStorage;
    const previewKey = 'jiaqi-public-previews-v1';
    state.previews = options.previews ?? null;
    Object.defineProperty(globalThis,'sessionStorage',{value:{
      getItem:key=>key===previewKey ? state.previews : tab.getItem(key),
      setItem:(key,value)=>key===previewKey ? state.previews=String(value) : tab.setItem(key,value),
      removeItem:key=>key===previewKey ? state.previews=null : tab.removeItem(key)
    }});
    state.ratingVotes=new Map();
    state.ratingAttempts=0;
    state.ratingSubmissions=0;
    (options.ratingSeed || []).forEach((rating,index)=>state.ratingVotes.set(`test-first:seed-${index}`,rating));
    const NativeDate = globalThis.Date;
    if (options.themeNow) {
      globalThis.Date = class extends NativeDate {
        constructor(...args) { if (args.length) super(...args); else super(options.themeNow); }
        static now() { return new NativeDate(options.themeNow).getTime(); }
      };
    }
    NativeDate.prototype.getHours = function() { return options.themeLocalHour ?? 12; };
    state.previewFailure=Boolean(options.previewFailure);
    state.signReadsReleased=false;
    state.releaseSignReads=()=>{
      state.signReadsReleased=true;
      const pending=state.pendingSignResponses.splice(0);
      pending.forEach(resolve=>resolve());
    };
    globalThis.IntersectionObserver=class {
      constructor(callback) { this.callback=callback; }
      observe(target) { queueMicrotask(()=>this.callback([{target,isIntersecting:true}])); }
      unobserve() {}
      disconnect() {}
    };
    state.holdPublicRead=Boolean(options.holdPublicRead);
    state.pendingPublicReads=[];
    if (options.capturePublicRefreshTimer) {
      const now=performance.now.bind(performance);
      state.clockOffset=0;
      performance.now=()=>now()+state.clockOffset;
      const nativeSetInterval=globalThis.setInterval.bind(globalThis);
      globalThis.setInterval=(callback,delay,...args)=>{
        if (delay===180000) state.triggerPublicRefresh=()=>callback(...args);
        return nativeSetInterval(callback,delay,...args);
      };
    }
    globalThis.regressionState = state;
    const nativeMatchMedia=globalThis.matchMedia.bind(globalThis);
    globalThis.matchMedia=query=>query==='(any-pointer: coarse)'?
      {matches:Boolean(options.touchViewer)}:query==='(display-mode: standalone)'?
      {matches:Boolean(options.standalone),addEventListener:()=>{}}:
      query==='(prefers-reduced-motion: reduce)'?
        {matches:Boolean(options.reducedMotion),addEventListener:()=>{},removeEventListener:()=>{}}:nativeMatchMedia(query);
    Object.defineProperty(navigator,'standalone',{value:Boolean(options.standalone),configurable:true});
    Object.defineProperty(navigator,'onLine',{get:()=>!state.offline,configurable:true});
    state.errors=[];
    globalThis.addEventListener('error',event=>{if (event.error) state.errors.push(event.error.message);});
    globalThis.addEventListener('unhandledrejection',event=>state.errors.push(String(event.reason?.message || event.reason)));
    state.copies=[];
    state.clipboardCalls=0;
    state.fallbackSelections=[];
    Object.defineProperty(navigator,'clipboard',{value:options.clipboard==='missing'?undefined:{writeText:async value=>{
      state.clipboardCalls++;
      if (options.clipboard==='reject') throw new Error('Fixture clipboard denied');
      if (options.clipboard==='pending') await new Promise(resolve=>{state.completeCopy=resolve;});
      state.copies.push(value);
    }},configurable:true});
    document.execCommand=command=>{
      if (command!=='copy') throw new Error('Unexpected fixture command');
      const selected=getSelection().toString();
      state.fallbackSelections.push(selected);
      if (options.legacyCopyResult) state.copies.push(selected);
      return Boolean(options.legacyCopyResult);
    };
    document.addEventListener('securitypolicyviolation',event=>state.violations.push(event.violatedDirective));
    const records = [
      {id:'test-first',title:'Shanghai street',category:'street',tags:['Leica'],location:'Shanghai',location_status:'confirmed',location_latitude:31.2304,location_longitude:121.4737,taken_on:'2026-01-02',bundled_filename:'L1000209.jpg',published:true,sort_order:10},
      {id:'test-second',title:'Second photo',category:'nature',tags:['Nature'],location:'',taken_on:null,bundled_filename:'L1000011.jpg',published:true,sort_order:20},
      {id:'test-draft',title:'Private draft',category:'life',tags:[],location:'',taken_on:null,bundled_filename:'L1000014.jpg',published:false,sort_order:30}
    ].map(record=>({...record,location_country_code:null,edited_storage_path:null,edited_image_variants:false,edit_adjustments:{},edit_version:1}));
    if (options.carouselThird) Object.assign(records[2],{id:'test-third',title:'Third photo',published:true});
    if (options.savedPlaceCandidates) Object.assign(records[1],{
      location:'Marseille, France',location_status:'confirmed',location_latitude:43.2965,location_longitude:5.3698
    });
    if (options.unplacedLocation) Object.assign(records[0],{
      location:'Unresolved fixture location',location_status:'unconfirmed',location_latitude:null,location_longitude:null
    });
    if (options.weeklyUpdate) {
      records[0].created_at=new Date().toISOString();
      records[1].created_at=new Date(Date.now()-8*86400000).toISOString();
      records[2].created_at=new Date().toISOString();
    }
    if (options.cloudVariants) Object.assign(records[0],{
      bundled_filename:null,storage_path:'00000000-0000-0000-0000-000000000002.jpg',image_variants:true
    });
    if (options.backup) records.forEach(photo=>Object.assign(photo,{
      storage_path:null,image_variants:false,created_at:'2026-01-01T00:00:00+00:00',
      location_status:photo.location_status || 'legacy',
      location_latitude:photo.location_latitude ?? null,location_longitude:photo.location_longitude ?? null
    }));
    state.records=records;
    state.guestbookEntries=options.guestbook ? [
      ...Array.from({length:12},(_,index)=>({
        id:`00000000-0000-4000-8000-${String(index+1).padStart(12,'0')}`,
        display_name:index===11?'Name':`Visitor ${index+1}`,
        message:index===11?'Home':`Message ${index+1}`,
        created_at:new Date(Date.UTC(2026,0,index+1,12)).toISOString(),
        published:true,approved_at:new Date(Date.UTC(2026,0,index+2,12)).toISOString()
      })),
      ...Array.from({length:2},(_,index)=>({
        id:`00000000-0000-4000-8000-${String(index+101).padStart(12,'0')}`,
        display_name:`Pending ${index+1}`,message:`Private message ${index+1}`,
        created_at:new Date(Date.UTC(2026,1,index+1,12)).toISOString(),
        published:false,approved_at:null
      }))
    ] : [];
    state.guestbookRevision=0;
    state.contactInquiries=options.contactInquiries ? [
      {
        id:'00000000-0000-4000-8000-000000000501',
        sender_name:'Alice',
        sender_email:'alice@example.com',
        subject:'Print inquiry',
        message:'Interested in an A3 print.',
        created_at:'2026-02-10T10:00:00.000Z',
        read_at:null
      },
      {
        id:'00000000-0000-4000-8000-000000000502',
        sender_name:'Bob',
        sender_email:'bob@example.com',
        subject:'',
        message:'Hello from Paris.',
        created_at:'2026-02-09T10:00:00.000Z',
        read_at:'2026-02-09T12:00:00.000Z'
      }
    ] : [];
    const contactPage=parameters=>state.contactInquiries
      .filter(entry=>(parameters.p_unread_only===null ||
          (parameters.p_unread_only ? entry.read_at===null : entry.read_at!==null)) &&
        (!parameters.p_before_created_at || entry.created_at<parameters.p_before_created_at ||
          entry.created_at===parameters.p_before_created_at && entry.id<parameters.p_before_id))
      .sort((a,b)=>b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id))
      .slice(0,parameters.p_limit || 11)
      .map(entry=>({...entry}));
    state.holdGuestbookAdminRead=Boolean(options.holdGuestbookAdminRead);
    const guestbookPage=(parameters,admin)=>state.guestbookEntries
      .filter(entry=>(admin || entry.published) &&
        (parameters.p_published===null || entry.published===parameters.p_published) &&
        (!parameters.p_before_created_at || entry.created_at<parameters.p_before_created_at ||
          entry.created_at===parameters.p_before_created_at && entry.id<parameters.p_before_id))
      .sort((first,second)=>second.created_at.localeCompare(first.created_at) || second.id.localeCompare(first.id))
      .slice(0,parameters.p_limit).map(entry=>structuredClone(entry));
    if (options.legacyKoreaName) {
      const originalRegionName=Intl.DisplayNames.prototype.of;
      Intl.DisplayNames.prototype.of=function(code){
        return code==='KR' && this.resolvedOptions().locale.startsWith('en')?'Korea, South':originalRegionName.call(this,code);
      };
    }
    if (options.countryCompatibility) {
      const originalRegionName=Intl.DisplayNames.prototype.of;
      const alternateNames={CN:'China mainland',FR:'French Republic',JP:'State of Japan',KR:'Korea, South',MC:'Principality of Monaco'};
      Intl.DisplayNames.prototype.of=function(code){
        return this.resolvedOptions().type==='region' && Object.hasOwn(alternateNames,code)?
          alternateNames[code]:originalRegionName.call(this,code);
      };
    }
    if (options.countryCodeGroups || options.countryCodeLocations) {
      const originalRegionName=Intl.DisplayNames.prototype.of;
      Intl.DisplayNames.prototype.of=function(code){
        if (this.resolvedOptions().type==='region' && code==='PT') return 'Portuguese Republic';
        if (this.resolvedOptions().type==='region' && code==='PE') return 'Republic of Peru';
        return originalRegionName.call(this,code);
      };
    }
    if (options.globePlaces || options.countryPlaces || options.countryEdgeCases || options.koreanAliases || options.countryCompatibility || options.countryCodeGroups) {
      const base=records[0];
      state.placeSpecs=options.globePlaces?[
        ['Shanghai, China',1],['Shanghai East, China',1],['Shanghai South, China',1],
        ['Shanghai West, China',1],['Kyoto, Japan',1],['Tokyo, Japan',1]
      ]:options.koreanAliases?[
        ['Seoul, South Korea',1],['Busan, Republic of Korea',1],['Incheon, Korea (South)',1],
        ['Daegu, Korea, Republic of',1],['Daejeon, South\u00a0Korea',1],['Gwangju, South-Korea',1],
        ['Jeju，韩国',1],['Suwon, 韓國',1],['Ulsan, 대한민국',1],['Sejong, 한국',1],
        ['Pyongyang, North Korea',1],['Custom studio',1]
      ]:options.countryCodeGroups?[
        ['Lisbon, Portugal',2],['Lima, Peru',1],['Ambiguous place',2],
        ['Invalid code, China',1],['Old city, China',1],['Toronto, Canada',1]
      ]:options.countryCompatibility?[
        ['Dongying, Shandong Province, China',1],['Dunhuang, Gansu Province, China',5],
        ['Fuzhou, Fujian Province, China',3],['Hangzhou, Zhejiang, China',10],
        ['Quanzhou, Fujian Province, China',5],['Shanghai, China',10],
        ['Wuxi, Jiangsu Province, China',2],['Wuzhen, Jiaxing, Zhejiang, China',4],
        ['Xinchang, Shaoxing, Zhejiang, China',2],['Yandangshan, Wenzhou, Zhejiang, China',5],
        ['Orsay, Île-de-France, France',2],['Tokyo, Japan',7],['Seoul, South Korea',1],
        ['Monaco City, Monaco',1]
      ]:options.countryEdgeCases?[
        ['Shanghai',1],['Compiègne',1],['Hangzhou，浙江，中国',1],
        ['Busan, Republic of Korea',1],['A very long district <img src=x onerror=alert(1)>, France',1],
        ['Studio, District',1],['My studio',1],['constructor',1]
      ]:[
        ['Dongying, Shandong Province, China',1],['Shanghai, China',6],['Hangzhou, Zhejiang, China',3],
        ['Kyoto, Kyoto Prefecture, Japan',7],['Arashiyama, Kyoto, Kyoto Prefecture, Japan',2],
        ['Seoul, South Korea',1],['Compiègne, Hauts-de-France, France',2],['Osaka, Osaka Prefecture, Japan',14],
        ['Dunhuang, Gansu Province, China',5],['Wuzhen, Jiaxing, Zhejiang, China',2],
        ["Marseille, Provence-Alpes-Côte d'Azur, France",1],['Nice, Provence-Alpes-Côte d\'Azur, France',1],
        ['Wuxi, Jiangsu Province, China',2],['Hiroshima, Hiroshima Prefecture, Japan',1],
        ['Xinchang, Shaoxing, Zhejiang, China',2],['Yandangshan, Wenzhou, Zhejiang, China',5]
      ];
      records.splice(0,records.length,...state.placeSpecs.flatMap(([location,count],placeIndex)=>
        Array.from({length:count},(_,photoIndex)=>({...base,id:`country-${placeIndex}-${photoIndex}`,
          location,sort_order:placeIndex*100+photoIndex}))));
      if (options.countryCodeGroups) {
        const codes={'country-0-0':'PT','country-1-0':'PE','country-2-0':'US','country-2-1':'CA',
          'country-3-0':'ZZ','country-5-0':'US'};
        records.forEach(photo=>{photo.location_country_code=codes[photo.id] || null;});
      }
      if (options.globePlaces) {
        const coordinates=[[31.2304,121.4737],[31.231,121.4742],[31.2297,121.4728],
          [31.2301,121.475],[35.0116,135.7681],[35.6762,139.6503]];
        records.forEach((photo,index)=>{
          [photo.location_latitude,photo.location_longitude]=coordinates[index];
        });
      }
      records.push({...base,id:'country-draft',location:'Private city, France',published:false,sort_order:9000});
      records.push({...base,id:'country-pending',location:'Pending city, Japan',location_status:'pending',
        location_latitude:null,location_longitude:null,sort_order:9010});
      const displayNames=options.globePlaces?
        ['Shanghai','Hangzhou','Suzhou','Nanjing','Kyoto','Tokyo']:
        options.koreanAliases?
        ['Seoul','Busan','Incheon','Daegu','Daejeon','Gwangju','Jeju','Suwon','Ulsan','Sejong','Pyongyang','Custom studio']:
        options.countryCodeGroups?['Lisbon, Portugal','Lima, Peru','Ambiguous place','Invalid code, China','Old city','Toronto, Canada']:
        options.countryCompatibility?state.placeSpecs.map(([location])=>location.slice(0,location.lastIndexOf(', '))):
        options.countryEdgeCases?['Shanghai','Compiègne','Hangzhou, 浙江','Busan','A very long district <img src=x onerror=alert(1)>','Studio, District','My studio','constructor']:
        ['Dongying, Shandong Province','Shanghai','Hangzhou, Zhejiang','Kyoto, Kyoto Prefecture','Arashiyama, Kyoto, Kyoto Prefecture','Seoul','Compiègne, Hauts-de-France','Osaka, Osaka Prefecture','Dunhuang, Gansu Province','Wuzhen, Jiaxing, Zhejiang',"Marseille, Provence-Alpes-Côte d'Azur","Nice, Provence-Alpes-Côte d'Azur",'Wuxi, Jiangsu Province','Hiroshima, Hiroshima Prefecture','Xinchang, Shaoxing, Zhejiang','Yandangshan, Wenzhou, Zhejiang'];
      state.countryDisplayNames=new Map(state.placeSpecs.map(([name],index)=>[name,displayNames[index]]));
    }
    if (options.webglUnavailable) {
      const getContext=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args) {
        return ['webgl','webgl2','experimental-webgl'].includes(type)?null:getContext.call(this,type,...args);
      };
    }
    if (options.largeCollection) {
      const base=records[0];
      const files=['L1000209.jpg','L1000011.jpg','L1000014.jpg','L1000040.jpg'];
      records.splice(0,records.length,...Array.from({length:47},(_,index)=>({
        ...base,id:`batch-${index}`,title:`Work ${index}`,sort_order:index,
        bundled_filename:files[index%files.length],location:index<31?'Paris':'Shanghai'
      })));
      state.preloads=[];
      if (options.cloudPair) {
        for (const index of [7,8]) Object.assign(records[index],{
          bundled_filename:null,storage_path:`00000000-0000-0000-0000-00000000000${index}.jpg`,image_variants:true
        });
        state.signBatches=[];
      }
    }
    if (options.timeline) {
      const base=records[0];
      records.splice(0,records.length,...[
        {id:'month-jan-late',title:'January late',taken_on:'2026-01-25',sort_order:10},
        {id:'month-dec',title:'December',category:'nature',tags:['Nature'],location:'Paris',taken_on:'2025-12-31',sort_order:20},
        {id:'month-undated',title:'Undated work',category:'nature',taken_on:null,sort_order:30},
        {id:'month-jan-early',title:'January early',taken_on:'2026-01-02',sort_order:40},
        {id:'month-feb',title:'February',category:'nature',taken_on:'2026-02-01',sort_order:50},
        {id:'month-invalid',title:'Invalid legacy date',taken_on:'2026-02-31',sort_order:60},
        {id:'month-jan-same',title:'January same day',taken_on:'2026-01-25',sort_order:70},
        {id:'month-draft',title:'Private future draft',taken_on:'2027-01-01',published:false,sort_order:80}
      ].map(photo=>({...base,...photo})));
      if (options.undated) records.forEach(photo=>{photo.taken_on=null;photo.created_at='2026-10-01T00:00:00Z';});
    }
    if (options.countryFilters) {
      const base=records[0];
      records.splice(0,records.length,...[
        {id:'filter-shanghai',location:'Shanghai, China',location_country_code:'CN'},
        {id:'filter-hangzhou',location:'Hangzhou, China',location_country_code:null},
        {id:'filter-paris',location:'Paris, France',location_country_code:'FR'},
        {id:'filter-ambiguous-fr',location:'Shared place',location_country_code:'FR'},
        {id:'filter-ambiguous-cn',location:'Shared place',location_country_code:'CN'},
        {id:'filter-unknown',location:'Unknown studio',location_country_code:null},
        {id:'filter-invalid',location:'Invalid, China',location_country_code:'ZZ'},
        {id:'filter-empty',location:'',location_country_code:null},
        {id:'filter-draft',location:'Draft, China',location_country_code:'CN',published:false}
      ].map((photo,index)=>({...base,sort_order:index,...photo})));
    }
    if (options.brokenImage) Object.assign(records[1],{bundled_filename:null,storage_path:'00000000-0000-0000-0000-000000000001.jpg'});
    const canvas=document.createElement('canvas');
    canvas.width=32;canvas.height=24;
    canvas.getContext('2d').fillRect(0,0,32,24);
    const fixtureImage=canvas.toDataURL('image/jpeg');
    const backupImage=Uint8Array.from(atob(fixtureImage.split(',')[1]),character=>character.charCodeAt(0));
    if (options.backup) {
      Object.assign(records[0],{bundled_filename:null,storage_path:'00000000-0000-0000-0000-000000000002.jpg'});
      state.objects.set(records[0].storage_path,new Blob([backupImage],{type:'image/jpeg'}));
      state.backupDownloads=[];
      const createObjectURL=URL.createObjectURL.bind(URL);
      URL.createObjectURL=blob=>{state.backupDownload=blob;return createObjectURL(blob);};
      HTMLAnchorElement.prototype.click=function(){
        state.backupDownloadName=this.download;
        state.backupDownloads.push({name:this.download,blob:state.backupDownload});
      };
    }
    const NativeImage=globalThis.Image;
    const imageSource=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');
    if (options.previewCache) {
      const signedSources=new WeakMap();
      Object.defineProperty(HTMLImageElement.prototype,'src',{...imageSource,
        get(){return signedSources.get(this) || imageSource.get.call(this);},
        set(value){
          if (!String(value).includes('supabase.co')) {
            signedSources.delete(this);
            imageSource.set.call(this,value);
            return;
          }
          signedSources.set(this,value);
          if (options.failFirstThumbnail && value.includes('-thumb.jpg') && !state.thumbnailFailed) {
            state.thumbnailFailed=true;
            this.loading='eager';
            imageSource.set.call(this,'data:image/jpeg;base64,AA==');
          } else imageSource.set.call(this,fixtureImage);
        }
      });
    }
    globalThis.Image=function(...dimensions){
      const image=new NativeImage(...dimensions);
      let source='';
      Object.defineProperty(image,'src',{
        get:()=>imageSource.get.call(image),
        set:value=>{
          source=String(value);
          state.preloads?.push(source);
          if (options.cloudPair && source.includes('008-display.jpg')) state.predicted=image;
          const moonImageUnavailable=options.moonAssetUnavailable && source.includes('/assets/moon-albedo.png');
          imageSource.set.call(image,moonImageUnavailable?'assets/moon-albedo-missing-regression.png':
            source.startsWith('Leica_Photo/') || (options.imageEditing || options.previewCache) && source.includes('supabase.co')?fixtureImage:value);
        }
      });
      image.decode=()=>{
        const loaded=image.complete && image.naturalWidth?Promise.resolve():new Promise((resolve,reject)=>{
          image.addEventListener('load',resolve,{once:true});
          image.addEventListener('error',reject,{once:true});
        });
        return options.delayDisplay && source.includes('L1000011.jpg-display.jpg')?
          loaded.then(()=>new Promise(resolve=>{state.releaseDisplay=resolve;})):loaded;
      };
      return image;
    };
    globalThis.Image.prototype=NativeImage.prototype;
    const storage = new Map();
    if (options.savedTheme) storage.set('jiaqi-photo-theme',options.savedTheme);
    if (options.savedRating) storage.set('jiaqi-photo-ratings',JSON.stringify({'test-first':options.savedRating}));
    Object.defineProperty(globalThis,'localStorage',{value:{getItem:key=>storage.get(key) ?? null,setItem:(key,value)=>storage.set(key,String(value))}});
    globalThis.confirm = ()=>{state.confirmations++;return state.accept;};
    const nativeFetch = globalThis.fetch.bind(globalThis);
    globalThis.fetch = async (input,init)=>{
      const url = new URL(input instanceof Request ? input.url : input,document.baseURI);
      const method = init?.method || (input instanceof Request ? input.method : 'GET');
      if (options.backup && url.pathname.includes('/Leica_Photo/')) return new Response(
        url.pathname.endsWith(`/${state.invalidBundledName}`)?'invalid image':backupImage,{headers:{'Content-Type':'image/jpeg'}});
      if (url.hostname.endsWith('.supabase.co')) {
        if (method==='POST' && url.pathname==='/rest/v1/rpc/portfolio_record_page_view') {
          state.pageViewPosts=(state.pageViewPosts || 0)+1;
          if (options.analyticsMissing) return Response.json({code:'PGRST202',message:'Fixture analytics migration missing'},{status:404});
          return new Response(null,{status:204});
        }
        if (method==='POST' && (url.pathname==='/rest/v1/rpc/portfolio_photo_rating' || url.pathname==='/rest/v1/rpc/portfolio_submit_photo_rating')) {
          const name=url.pathname.slice('/rest/v1/rpc/'.length);
          const parameters=JSON.parse(init.body);
          if (options.ratingMissing) return Response.json({code:'PGRST202',message:'Fixture rating migration missing'},{status:404});
          if (options.ratingFailure && (options.ratingFailure!=='first-submit' || state.ratingAttempts===0) &&
            name==='portfolio_submit_photo_rating') {
            state.ratingAttempts++;
            return Response.json({message:'Fixture rating submission failed'},{status:503});
          }
          const photoId=parameters.p_photo_id;
          const voter=parameters.p_token;
          if (name==='portfolio_submit_photo_rating') {
            state.ratingAttempts++;
            state.ratingSubmissions++;
            state.ratingVotes.set(`${photoId}:${voter}`,parameters.p_rating);
          }
          const ownRating=state.ratingVotes.get(`${photoId}:${voter}`) ?? null;
          if (ownRating===null) return Response.json({rating:null,count:null,average:null});
          const votes=[...state.ratingVotes.entries()].filter(([key])=>key.startsWith(`${photoId}:`)).map(([,rating])=>rating);
          const count=votes.length;
          return Response.json({
            rating:ownRating,count:count>=5?count:null,
            average:count>=5?Math.round(votes.reduce((sum,value)=>sum+value,0)/count*10)/10:null
          });
        }
        if (method==='POST' && url.pathname==='/rest/v1/rpc/portfolio_guestbook_page') {
          state.guestbookReads=(state.guestbookReads || 0)+1;
          if (options.guestbookMissing) return Response.json({code:'PGRST202',message:'Fixture guestbook migration missing'},{status:404});
          if (state.guestbookReadFailure) return Response.json({message:'Fixture guestbook outage'},{status:503});
          return Response.json(guestbookPage(JSON.parse(init.body),false));
        }
        if (method==='POST' && url.pathname==='/rest/v1/rpc/portfolio_submit_guestbook' && options.guestbook) {
          if (state.guestbookSubmitFailure) return Response.json({message:'Fixture guestbook outage'},{status:503});
          const submitted=JSON.parse(init.body);
          state.fixtureWrites++;
          state.operations.push({type:'guestbook-submit'});
          state.guestbookEntries.push({
            id:`00000000-0000-4000-8000-${String(200+state.fixtureWrites).padStart(12,'0')}`,
            display_name:submitted.p_name,message:submitted.p_message,
            created_at:new Date().toISOString(),published:false,approved_at:null
          });
          state.guestbookRevision++;
          return Response.json({status:'pending'});
        }
        if (method==='POST' && url.pathname==='/rest/v1/rpc/portfolio_submit_contact_inquiry') {
          if (options.contactMissing) return Response.json({code:'PGRST202',message:'Fixture contact migration missing'},{status:404});
          if (state.contactSubmitFailure) return Response.json({message:'Fixture contact outage'},{status:503});
          const submitted=JSON.parse(init.body);
          state.fixtureWrites++;
          state.operations.push({type:'contact-submit',email:submitted.p_email});
          state.contactInquiries.push({
            id:`00000000-0000-4000-8000-${String(600+state.fixtureWrites).padStart(12,'0')}`,
            sender_name:submitted.p_name,
            sender_email:submitted.p_email,
            subject:submitted.p_subject || '',
            message:submitted.p_message,
            created_at:new Date().toISOString(),
            read_at:null
          });
          return Response.json({status:'received'});
        }
        if (method==='POST' && url.pathname==='/storage/v1/object/sign/portfolio-images') {
          state.signReads++;
          const paths=JSON.parse(init.body).paths;
          state.signPaths.push(...paths);
          state.signBatches?.push(paths);
          if (options.holdSignReads && !state.signReadsReleased) await new Promise(resolve=>state.pendingSignResponses.push(resolve));
          if (options.signBatchFailure || state.signReads<=options.transientSignFailures) return Response.json({message:'Fixture signing outage'},{status:503});
          if (options.previewCache) return Response.json(paths.map(path=>({path,signedURL:`/object/sign/portfolio-images/${path}?token=fixture`})));
          return Response.json(paths.map(path=>({path,error:'Fixture missing object',signedURL:null})));
        }
        if (method !== 'GET' || url.pathname !== '/rest/v1/portfolio_photos') {
          state.writes++;
          throw new Error('Real cloud operations are forbidden in regression tests.');
        }
        state.reads++;
        if (state.reads===1) state.readBeforeRender=!!document.querySelector('.startup') || document.readyState==='loading';
        const shouldFail=state.failPublicRead || state.reads <= (options.failures || 0);
        if (state.holdConcurrentPublicReads) {
          const pending={fail:shouldFail,release:null};
          await new Promise(resolve=>{
            pending.release=resolve;
            state.pendingPublicReads.push(pending);
          });
          if (pending.fail) {
            state.failedPublicReads=(state.failedPublicReads || 0)+1;
            return Response.json({message:'Fixture outage'},{status:503});
          }
        }
        if (state.holdPublicRead) await new Promise(resolve=>{state.releasePublicRead=resolve;});
        if (shouldFail) {
          state.failedPublicReads=(state.failedPublicReads || 0)+1;
          return Response.json({message:'Fixture outage'},{status:503});
        }
        if (options.missingCountryColumn && url.searchParams.get('select')?.includes('location_country_code')) {
          return Response.json({code:'42703',message:'column portfolio_photos.location_country_code does not exist'},{status:400});
        }
        return Response.json(records.filter(record=>record.published));
      }
      if (url.pathname.endsWith('/vendor/world-atlas-2.0.2-countries-110m.json')) {
        state.topologyReads++;
        if (state.topologyReads <= (options.topologyFailures || 0)) return Response.json({},{status:503});
        const geometries=[{type:'Polygon',id:'001',arcs:[[0]]}];
        const arcs=[[[-15,-20],[-15,45],[55,45],[55,-20],[-15,-20]]];
        if (options.globePlaces) {
          geometries.push({type:'Polygon',id:'010',arcs:[[1]]});
          arcs.push([[-180,-60],[-120,-65],[-60,-70],[0,-72],[60,-70],[120,-65],[180,-60],
            [180,-90],[-180,-90],[-180,-60]]);
        }
        state.topology={type:'Topology',objects:{countries:{type:'GeometryCollection',geometries}},arcs};
        return Response.json(state.topology);
      }
      if (url.hostname==='cdn.jsdelivr.net' && url.pathname.endsWith('/countries-110m.json')) {
        state.externalMapRequests=(state.externalMapRequests || 0)+1;
        state.externalMapURLs??=[];
        state.externalMapURLs.push(url.href);
        throw new Error('World map data must be loaded from the same origin.');
      }
      if (url.hostname === 'photon.komoot.io') {
        const properties=options.countryCodeLocations?[
          {name:'Lisbon',country:'Portugal',countrycode:'pt'},
          {name:'Countryless place',country:'Unknown land',countrycode:'zz'},
          {name:'No country metadata'}
        ]:options.locationSearch?[
          {name:'Kyoto',city:'Kyoto',state:'Kyoto Prefecture',country:'Japan',countrycode:'jp'},
          {name:'Canal promenade and old town photographs',city:'An extremely long metropolitan district and surrounding town',state:'Provence-Alpes-Côte d\'Azur',country:'France',countrycode:'FR'},
          {name:'An exceptionally detailed place name '.repeat(6),city:'Busan',state:'Region',country:'Republic of Korea',countrycode:'kr'},
          {name:'An emoji place 😀 '.repeat(12),city:'Tokyo',country:'Japan',countrycode:'JP'},
          {name:'Town',city:'City',country:'Invalid country name '.repeat(8)}
        ]:[];
        state.searchFeatures=properties;
        return Response.json({features:properties.map(properties=>({type:'Feature',properties,geometry:{type:'Point',coordinates:[135.77,35.01]}}))});
      }
      if (url.origin === new URL(document.baseURI).origin && url.pathname === '/api/weather') {
        if (options.weatherFailure) throw new Error('Simulated weather outage');
        return Response.json({mode: options.weather || 'none'});
      }
      if (url.origin === new URL(document.baseURI).origin && url.pathname === '/api/theme-timezone') {
        state.themeRequested = true;
        if (options.holdTheme) await new Promise(resolve=>{state.releaseTheme=resolve;});
        if (options.themeFailure) throw new Error('Simulated timezone outage');
        return Response.json({timezone:options.themeTimezone || null});
      }
      if (url.origin !== new URL(document.baseURI).origin) throw new Error('Unexpected external test request.');
      return nativeFetch(input,init);
    };
    const forbid = ()=>{state.writes++;throw new Error('Mutations are forbidden in regression tests.');};
    const write = operation=>{
      if (!options.mutable || !options.admin) return forbid();
      state.fixtureWrites++;
      state.operations.push(operation);
    };
    globalThis.supabase = {createClient:()=>({
      auth:{
        getSession:async()=>{
          if (options.authFailure) throw new Error('Fixture authentication outage');
          return {data:{session:options.admin?{user:{id:'cf2eda19-9dac-4e1e-bd05-89e093147526'}}:null}};
        },
        onAuthStateChange:()=>{},signInWithPassword:forbid,signOut:forbid
      },
      from:()=>({select:fields=>({
        order(){return this;},
        limit:async()=>options.oldSchema && fields==='edit_version'?{error:{code:'42703'}}:
          options.missingCountryColumn && fields.includes('location_country_code')?{error:{code:'42703'}}:{error:null},
        range:async()=>{
          if (state.blockAdminReads) await new Promise(resolve=>{state.releaseAdminRead=resolve;});
          if (options.missingCountryColumn && fields.includes('location_country_code')) {
            return {data:null,error:{code:'42703',message:'column portfolio_photos.location_country_code does not exist'}};
          }
          return options.adminFailure?{data:null,error:{message:'Fixture admin outage'}}:{data:structuredClone(records),error:null};
        }
      }),
      update:patch=>{
        const filters={};
        const execute=async()=>{
          const record=records.find(photo=>Object.entries(filters).every(([field,value])=>photo[field]===value));
          if (!record) return {data:null,error:null};
          write({type:'update',id:record.id,patch:structuredClone(patch)});
          Object.assign(record,patch);
          if ('edited_storage_path' in patch || 'edit_adjustments' in patch) record.edit_version++;
          return {data:{id:record.id},error:null};
        };
        const selection={single:execute,maybeSingle:execute};
        const query={eq(field,value){filters[field]=value;return this;},select(){return selection;}};
        return query;
      },
      delete:()=>({eq:(field,id)=>({select:()=>({single:async()=>{
        write({type:'delete',id});
        const index=records.findIndex(photo=>photo.id===id);
        if (index<0) return {error:{message:'Fixture record no longer exists'}};
        records.splice(index,1);
        return {data:{id},error:null};
      }})})}),insert:forbid}),
      rpc:async(name,parameters)=>{
        if (name==='portfolio_photo_rating' || name==='portfolio_submit_photo_rating') {
          if (options.ratingMissing) return {error:{code:'PGRST202',message:'Fixture rating migration missing'}};
          if (options.ratingFailure && (options.ratingFailure!=='first-submit' || state.ratingAttempts===0) &&
            name==='portfolio_submit_photo_rating') {
            state.ratingAttempts++;
            return {error:{message:'Fixture rating submission failed'}};
          }
          const photoId=parameters.p_photo_id;
          const voter=parameters.p_token;
          if (name==='portfolio_submit_photo_rating') {
            state.ratingAttempts++;
            state.ratingSubmissions++;
            state.ratingVotes.set(`${photoId}:${voter}`,parameters.p_rating);
          }
          const ownRating=state.ratingVotes.get(`${photoId}:${voter}`) ?? null;
          if (ownRating===null) return {data:{rating:null,count:null,average:null},error:null};
          const votes=[...state.ratingVotes.entries()].filter(([key])=>key.startsWith(`${photoId}:`)).map(([,rating])=>rating);
          const count=votes.length;
          return {data:{
            rating:ownRating,count:count>=5?count:null,
            average:count>=5?Math.round(votes.reduce((sum,value)=>sum+value,0)/count*10)/10:null
          },error:null};
        }
        if (name==='portfolio_get_page_views') {
          if (!options.admin) return forbid();
          if (options.analyticsMissing) return {error:{code:'PGRST202',message:'Could not find the function public.portfolio_get_page_views'}};
          return {data:options.analyticsData || {total:420,last_30_days:180,last_7_days:45,last_24_hours:9,since:'2026-11-01T00:00:00Z'},error:null};
        }
        if (name==='portfolio_get_page_view_series') {
          if (!options.admin) return forbid();
          if (options.analyticsMissing || options.analyticsSeriesMissing) {
            return {error:{code:'PGRST202',message:'Could not find the function public.portfolio_get_page_view_series'}};
          }
          const g = parameters?.p_granularity || 'day';
          const tz = parameters?.p_tz || 'UTC';
          const counts = { hour: 24, day: 30, month: 12, year: 5 };
          const n = counts[g] || 30;
          const base = Date.UTC(2026, 10, 30, 12, 0, 0);
          const stepMs = { hour: 3600e3, day: 86400e3, month: 30 * 86400e3, year: 365 * 86400e3 }[g] || 86400e3;
          const points = Array.from({ length: n }, (_, i) => ({
            bucket: new Date(base - (n - 1 - i) * stepMs).toISOString(),
            views: (i % 5) * 3 + 2
          }));
          return { data: { granularity: g, timezone: tz, points }, error: null };
        }
        if (name==='portfolio_contact_inquiries_page') {
          if (!options.admin) return forbid();
          if (options.contactMissing) return {error:{code:'PGRST202',message:'Fixture contact migration missing'}};
          return {data:contactPage(parameters),error:null};
        }
        if (name==='portfolio_manage_contact_inquiry') {
          if (!options.admin || !options.mutable) return forbid();
          const entry=state.contactInquiries.find(item=>item.id===parameters.p_id);
          if (!entry) return {error:{message:'Fixture inquiry not found'}};
          write({type:'contact-manage',action:parameters.p_action,id:entry.id});
          if (parameters.p_action==='mark-read') entry.read_at=new Date().toISOString();
          else if (parameters.p_action==='mark-unread') entry.read_at=null;
          else if (parameters.p_action==='delete') state.contactInquiries=state.contactInquiries.filter(item=>item!==entry);
          return {data:{action:parameters.p_action},error:null};
        }
        if (name==='portfolio_guestbook_page') {
          if (!options.admin) return forbid();
          if (state.holdGuestbookAdminRead) await new Promise(resolve=>{state.releaseGuestbookAdminRead=resolve;});
          if (options.guestbookMissing) return {error:{code:'PGRST202',message:'Fixture guestbook migration missing'}};
          if (state.guestbookAdminFailure) return {error:{message:'Fixture guestbook outage'}};
          const page=guestbookPage(parameters,true);
          if (parameters.p_published===null && state.changeDuringGuestbookBackup) {
            state.guestbookRevision++;
            state.changeDuringGuestbookBackup=false;
          }
          return {data:page,error:null};
        }
        if (name==='portfolio_guestbook_revision') {
          if (!options.admin) return forbid();
          return {data:String(state.guestbookRevision),error:null};
        }
        if (name==='portfolio_moderate_guestbook') {
          if (!options.guestbook || !options.admin || !options.mutable) return forbid();
          const entry=state.guestbookEntries.find(item=>item.id===parameters.p_id);
          if (!entry || parameters.p_action==='approve' && entry.published) return {error:{message:'Fixture message changed'}};
          write({type:'guestbook-moderate',action:parameters.p_action,id:entry.id});
          if (parameters.p_action==='approve') Object.assign(entry,{published:true,approved_at:new Date().toISOString()});
          else state.guestbookEntries=state.guestbookEntries.filter(item=>item!==entry);
          state.guestbookRevision++;
          return {data:{action:parameters.p_action},error:null};
        }
        if (name==='portfolio_restore_guestbook') {
          if (!options.guestbook || !options.admin || !options.mutable) return forbid();
          let restored=0;
          for (const entry of parameters.p_entries) {
            if (state.guestbookEntries.some(item=>item.id===entry.id)) continue;
            state.guestbookEntries.push({...structuredClone(entry),published:false,approved_at:null});
            restored++;
          }
          write({type:'guestbook-restore',count:restored});
          state.guestbookRevision++;
          return {data:{restored,skipped:parameters.p_entries.length-restored},error:null};
        }
        if (name==='portfolio_restore_backup' && options.backup) {
          if (!parameters.p_photos) return {data:{version:1},error:null};
          if (JSON.stringify(parameters.p_expected)!==JSON.stringify(records)) return {error:{message:'Photographs changed after the restore preview. Preview again.'}};
          write({type:'restore'});
          for (const photo of parameters.p_photos) {
            const existing=records.find(item=>item.id===photo.id);
            if (existing) Object.assign(existing,structuredClone(photo),{published:existing.published,edit_version:existing.edit_version+1});
            else records.push({...structuredClone(photo),published:false,edit_version:1});
          }
          return {data:{version:1,restored:parameters.p_photos.length},error:null};
        }
        if (name==='portfolio_append_photo_with_tags') {
          if (options.missingUploadTags) return {error:{code:'PGRST202',message:'Fixture RPC missing'}};
          if (!parameters.p_photo_id && !parameters.p_photo) return {data:{version:1},error:null};
          if (!options.mutable || !options.admin) return forbid();
          write({type:'append',id:parameters.p_photo_id});
          records.push({...structuredClone(parameters.p_photo),id:parameters.p_photo_id,published:false,image_variants:false,
            sort_order:Math.max(...records.map(photo=>photo.sort_order),0)+10,edit_version:parameters.p_photo.tags.length?2:1});
          return options.uncertainInsert?{error:{message:'Fixture response lost after commit'}}:{data:{id:parameters.p_photo_id},error:null};
        }
        if (name!=='portfolio_order_photos') return forbid();
        if (parameters.p_action==='check') return {data:{version:options.oldSchema?1:2,country_codes:options.missingCountryRPC?undefined:1},error:null};
        if (!options.mutable || !options.admin) return forbid();
        if (parameters.p_action==='append') {
          write({type:'append',id:parameters.p_photo_id});
          records.push({...structuredClone(parameters.p_photo),id:parameters.p_photo_id,tags:[],published:false,image_variants:false,
            sort_order:Math.max(...records.map(photo=>photo.sort_order),0)+10,edit_version:1});
          return options.uncertainInsert?{error:{message:'Fixture response lost after commit'}}:{data:{id:parameters.p_photo_id},error:null};
        }
        if (parameters.p_action!=='save') return forbid();
        const record=records.find(photo=>photo.id===parameters.p_photo_id);
        const payload=parameters.p_photo;
        if (payload.expected_edit_version!==record.edit_version) {
          return {error:{message:'This photograph changed in another session. Refresh the list before saving.'}};
        }
        if (parameters.p_expected_order!==record.sort_order) {
          return {error:{message:'The order changed in another session. Refresh the list before saving.'}};
        }
        const {expected_edit_version,...saved}=payload;
        Object.assign(record,structuredClone(saved),{edit_version:record.edit_version+1});
        write({type:'save',id:record.id});
        return {data:{id:record.id},error:null};
      },storage:{from:()=>({
        createSignedUrls:async paths=>({data:paths.map(path=>options.imageEditing?
          {path,signedUrl:`https://ejvwbttrqakzgzjshlqq.supabase.co/storage/v1/object/sign/portfolio-images/${path}`}:
          {path,error:'Fixture missing object',signedUrl:null}),error:null}),
        createSignedUrl:async()=>({data:null,error:{message:'Fixture missing object'}}),
        upload:async(path,blob,uploadOptions)=>{
          write({type:'upload',path,upsert:Boolean(uploadOptions?.upsert)});
          if (options.uploadFailure || state.previewFailure && path.endsWith('-display.jpg')) return {error:{message:'Fixture upload failed'}};
          if (!uploadOptions?.upsert && state.objects.has(path)) return {error:{status:400,statusCode:'409',message:'Fixture object already exists'}};
          state.objects.set(path,blob);
          return {error:null};
        },
        download:async path=>{
          if (state.failedDownloadPath===path) return {data:null,error:{message:'Fixture download failed'}};
          const data=state.objects.get(path);
          return data ? {data,error:null} : {data:null,error:{message:'Fixture object missing',status:400,statusCode:'404'}};
        },
        remove:async paths=>{
          write({type:'remove',paths});
          if (options.cleanupFailure) return {error:{message:'Fixture cleanup failed'}};
          paths.forEach(path=>state.objects.delete(path));
          return {error:null};
        }
      })}
    })};
    return;
  }

  const root = new URL('../',location.href);
  const button = document.querySelector('#run-tests');
  const status = document.querySelector('#test-status');
  const results = document.querySelector('#test-results');
  const assert = (condition,message)=>{if (!condition) throw new Error(message);};
  const waitFor = async (predicate,label='fixture')=>{
    const deadline = Date.now()+15000;
    while (!predicate()) {
      if (Date.now()>deadline) throw new Error('Timed out waiting for '+label+'.');
      await new Promise(resolve=>setTimeout(resolve,30));
    }
  };
  async function refreshOnline(view,document,state) {
    const status=document.querySelector('#cloud-status');
    let updated=false;
    const observer=new view.MutationObserver(()=>{updated=true;});
    observer.observe(status,{childList:true});
    try {
      const previous=state.reads;
      view.dispatchEvent(new view.Event('online'));
      await waitFor(()=>state.reads>previous && updated && status.textContent==='' &&
        !status.hasAttribute('data-loading'),'completed online refresh');
    } finally {
      observer.disconnect();
    }
  }
  async function fixture(options,check) {
    const response = await fetch(new URL(`index.html?regression=${Date.now()}`,root),{cache:'no-store'});
    if (!response.ok) throw new Error('Serve the project root over HTTP before running checks.');
    const documentCopy = new DOMParser().parseFromString(await response.text(),'text/html');
    documentCopy.querySelector('script[src*="supabase-"]')?.remove();
    documentCopy.querySelectorAll('link[href*="fonts."],link[rel="preconnect"]').forEach(link=>link.remove());
    if (options.cachedMapBackground) {
      const cachedStyle=documentCopy.createElement('style');
      cachedStyle.textContent=':root .world-map-wrap{background:#d8d8d4}';
      documentCopy.head.insertBefore(cachedStyle,documentCopy.querySelector('#theme-style'));
    }
    const base = documentCopy.createElement('base');
    base.href = root.href;
    const bootstrap = documentCopy.createElement('script');
    bootstrap.src = new URL(`tests/regression.js?fixture=${Date.now()}`,root).href;
    bootstrap.dataset.fixture = JSON.stringify(options);
    documentCopy.head.prepend(base,bootstrap);
    const frame = document.createElement('iframe');
    frame.title = 'Isolated portfolio test';
    frame.style.cssText = `position:fixed;left:-2000px;top:0;width:${options.width || 1280}px;height:900px;`;
    const loaded = new Promise(resolve=>{frame.onload=resolve;});
    frame.srcdoc = '<!doctype html>' + documentCopy.documentElement.outerHTML;
    document.body.append(frame);
    try {
      await loaded;
      const view = frame.contentWindow;
      const document = frame.contentDocument;
      await waitFor(()=>view.regressionState?.reads>0 && !document.querySelector('#main').textContent.includes('Connecting to Supabase'));
      if (options.backup) await view.siteAdminTools?.();
      await check({view,document,state:view.regressionState});
      assert(view.regressionState.writes===0,'A test attempted a cloud mutation.');
      assert(view.regressionState.violations.length===0,'Content Security Policy blocked a resource.');
      assert(view.regressionState.errors.length===0,'Uncaught application error: '+view.regressionState.errors.join('; '));
    } finally {
      frame.contentDocument?.querySelector('#main')?.replaceChildren();
      frame.remove();
    }
  }
  async function submitUpload(view,document,title='Upload fixture',category='street',file=null) {
    view.location.hash='/admin';
    await waitFor(()=>document.querySelector('#cloud-upload'));
    if (!file) {
      const canvas=document.createElement('canvas');
      canvas.width=64;canvas.height=48;
      canvas.getContext('2d').fillRect(0,0,64,48);
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg'));
      file=new view.File([blob],'fixture.jpg',{type:'image/jpeg'});
    }
    const transfer=new view.DataTransfer();
    transfer.items.add(file);
    document.querySelector('#cloud-upload [name="file"]').files=transfer.files;
    document.querySelector('#cloud-upload [name="title"]').value=title;
    document.querySelector('#cloud-upload [name="category"]').value=category;
    document.querySelector('#cloud-upload').requestSubmit();
  }
  async function detailZoomFixture(view,document,width,height) {
    await waitFor(()=>document.querySelector('[data-photo="test-first"]'),'photo card');
    document.querySelector('[data-photo="test-first"]').click();
    const image=document.querySelector('#photo-detail img');
    const canvas=document.createElement('canvas');
    canvas.width=width;canvas.height=height;
    const context=canvas.getContext('2d');
    context.fillStyle='#555';context.fillRect(0,0,width,height);
    context.fillStyle='#ddd';context.fillRect(width/2,0,width/2,height);
    image.src=canvas.toDataURL('image/jpeg');
    await image.decode();
    await new Promise(resolve=>view.requestAnimationFrame(resolve));
    await waitFor(()=>!image.closest('.detail-image').hasAttribute('aria-busy') &&
      image.closest('.detail-viewport').dataset.zoomScale==='1','zoom initialization');
    await new Promise(resolve=>view.requestAnimationFrame(resolve));
    return image;
  }
  function dragGlobe(view,svg,dx,dy=0) {
    const bounds=svg.getBoundingClientRect();
    const x=bounds.left+bounds.width/2;
    const y=bounds.top+bounds.height/2;
    for (const [type,clientX,clientY,buttons] of [
      ['pointerdown',x,y,1],['pointermove',x+dx,y+dy,1],['pointerup',x+dx,y+dy,0]
    ]) svg.dispatchEvent(new view.PointerEvent(type,{
      pointerId:23,pointerType:'mouse',isPrimary:true,button:0,buttons,clientX,clientY,bubbles:true,cancelable:true
    }));
  }
  function globePixels(canvas) {
    const gl=canvas.getContext('webgl2');
    const pixels=new Uint8Array(canvas.width*canvas.height*4);
    gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    return pixels;
  }
  async function focusMoon(view,document,zoomEarth=false,onTransition) {
    view.location.hash='/map';
    await waitFor(()=>document.querySelector('#world-map-globe')?.dataset.focus==='earth','Earth globe');
    const svg=document.querySelector('#world-map');
    const canvas=document.querySelector('#world-map-globe');
    const moon=document.querySelector('#moon-target');
    if (zoomEarth) document.querySelector('[data-map-zoom="in"]').click();
    const reachable=()=>moon.getAttribute('display')!=='none' && (!onTransition ||
      Math.hypot(Number(canvas.dataset.moonScreenX)-550,Number(canvas.dataset.moonScreenY)-270)>60);
    for (let attempt=0;attempt<36 && !reachable();attempt++) {
      dragGlobe(view,svg,90);
      await new Promise(resolve=>setTimeout(resolve,1));
    }
    assert(reachable(),'The Moon could not be reached by rotating Earth.');
    const start={x:Number(canvas.dataset.moonScreenX),y:Number(canvas.dataset.moonScreenY)};
    const farDensity=[Number(canvas.dataset.moonMarePointCount),Number(canvas.dataset.moonHighlandPointCount)];
    const farFrame=zoomEarth?globePixels(canvas):null;
    moon.dispatchEvent(new view.MouseEvent('click',{button:0,bubbles:true,cancelable:true}));
    if (onTransition) await onTransition({svg,canvas,start});
    await waitFor(()=>canvas.dataset.focus==='moon' &&
      document.querySelector('#earth-target').getAttribute('display')!=='none','Moon focus');
    return {svg,canvas,moon,farDensity,farFrame,earth:document.querySelector('#earth-target'),marker:document.querySelector('#moon-location-marker')};
  }
  const cases = [
    ['Leaf navigation follows routes, flips in both directions and respects reduced motion',async()=>{
      const aligned=(leaf,active)=>{
        const a=active.getBoundingClientRect(),b=leaf.getBoundingClientRect();
        return Math.abs(a.left-b.left)<1 && Math.abs(a.top-b.top)<1 &&
          Math.abs(a.width-b.width)<1 && Math.abs(a.height-b.height)<1;
      };
      await fixture({},async({view,document})=>{
        const nav=document.querySelector('.site-header nav');
        const leaf=nav.querySelector('.nav-leaf');
        const link=name=>nav.querySelector(`[data-nav="${name}"]`);
        assert(!leaf.hidden && aligned(leaf,link('home')) && !leaf.getAnimations().length,'Initial leaf is not aligned or animated.');
        assert(nav.querySelectorAll('a[href][data-nav]').length===4 && leaf.getAttribute('aria-hidden')==='true','Navigation semantics changed.');
        view.location.hash='/about';
        await waitFor(()=>link('about').getAttribute('aria-current')==='page','About navigation');
        const first=leaf.getAnimations()[0];
        assert(first && first.effect.getKeyframes().some(frame=>frame.transform?.includes('rotateY(-90deg)')),
          'Forward navigation did not flip the leaf.');
        first.pause();
        first.currentTime=220;
        view.location.hash='/';
        await waitFor(()=>link('home').getAttribute('aria-current')==='page','Home navigation');
        const second=leaf.getAnimations()[0];
        assert(first.playState==='idle' && second,'Rapid navigation did not replace the first flip.');
        assert(second.effect.getKeyframes().some(frame=>frame.transform?.includes('rotateY(90deg)')),
          'Reverse navigation did not reverse the flip.');
        second.finish();
        assert(aligned(leaf,link('home')),'Leaf did not settle on the active link.');
        view.location.hash='/category/street';
        await waitFor(()=>link('works').getAttribute('aria-current')==='page','category navigation');
        leaf.getAnimations().forEach(animation=>animation.finish());
        assert(aligned(leaf,link('works')),'Category page does not highlight Works.');
        view.siteI18n.set('fr');
        await new Promise(resolve=>view.requestAnimationFrame(resolve));
        assert(aligned(leaf,link('works')) && !leaf.getAnimations().length,'Language change moved or replayed the leaf.');
        view.frameElement.style.width='360px';
        await waitFor(()=>aligned(leaf,link('works')) && nav.offsetWidth<360,'responsive leaf');
        document.querySelector('#theme-toggle').click();
        assert(getComputedStyle(leaf).backgroundColor!==getComputedStyle(nav).backgroundColor,'Dark theme leaf lacks contrast.');
      });
      await fixture({reducedMotion:true},async({view,document})=>{
        const leaf=document.querySelector('.nav-leaf');
        view.location.hash='/about';
        await waitFor(()=>document.querySelector('[data-nav="about"]').getAttribute('aria-current')==='page','reduced-motion navigation');
        assert(!leaf.getAnimations().length && aligned(leaf,document.querySelector('[data-nav="about"]')),
          'Reduced-motion navigation did not snap to the active link.');
      });
    }],
    ['Theme automatic selection follows device and IP time without overriding manual choice',async()=>{
      for (const [hour,expected] of [[7,'dark'],[8,'light'],[19,'light'],[20,'dark']]) {
        await fixture({themeLocalHour:hour,themeFailure:true},async({document})=>{
          assert(document.documentElement.dataset.theme===expected,`Device hour ${hour} should use ${expected}.`);
        });
      }
      for (const [time,expected] of [['2026-03-01T11:59:00Z','light'],['2026-03-01T12:00:00Z','dark']]) {
        await fixture({themeNow:time,themeTimezone:'Asia/Shanghai',themeLocalHour:expected==='light'?20:12},async({document})=>{
          await waitFor(()=>document.documentElement.dataset.theme===expected,'IP timezone theme');
          assert(document.querySelector('meta[name="theme-color"]').content===(expected==='light'?'#fafaf8':'#0b0b0b'),
            'Browser theme color did not follow the automatic theme.');
        });
      }
      await fixture({themeNow:'2026-03-01T12:00:00Z',themeTimezone:'Asia/Shanghai',holdTheme:true},async({document,state})=>{
        assert(document.documentElement.dataset.theme==='light','Device time was not used while timezone was pending.');
        document.querySelector('#theme-toggle').click();
        document.querySelector('#theme-toggle').click();
        state.releaseTheme();
        await new Promise(resolve=>setTimeout(resolve,100));
        assert(document.documentElement.dataset.theme==='light','Late timezone response overrode manual choice.');
      });
      await fixture({themeTimezone:'Invalid/Timezone',themeLocalHour:20},async({document})=>{
        await new Promise(resolve=>setTimeout(resolve,100));
        assert(document.documentElement.dataset.theme==='dark','Invalid timezone did not retain the device-time fallback.');
      });
    }],
    ['Theme timezone edge response is private and contains only the timezone',async()=>{
      const {default:handler}=await import(new URL('netlify/edge-functions/theme-timezone.js',root).href);
      const response=handler(null,{geo:{timezone:'Asia/Shanghai',latitude:31,longitude:121}});
      const payload=await response.json();
      assert(JSON.stringify(payload)==='{"timezone":"Asia/Shanghai"}','Timezone response exposed unexpected location data.');
      assert(response.headers.get('cache-control')==='private, no-store','Timezone response can be cached.');
      const missing=await handler(null,{}).json();
      assert(missing.timezone===null,'Missing geolocation was not reported.');
    }],
    ['Theme toggle and photo dialog expose their active state and accessible name',async()=>{
      await fixture({},async({view,document})=>{
        const toggle=document.querySelector('#theme-toggle');
        assert(document.documentElement.dataset.theme==='light' && toggle.getAttribute('aria-pressed')==='false','Light theme is reported as pressed.');
        assert(toggle.getAttribute('aria-label')==='Dark theme' && toggle.title==='Switch to dark theme','Theme toggle name does not describe the toggle state and action.');
        toggle.click();
        assert(document.documentElement.dataset.theme==='dark' && toggle.getAttribute('aria-pressed')==='true','Enabled dark theme is not reported as pressed.');
        assert(view.localStorage.getItem('jiaqi-photo-theme')===null,'Dark theme was saved for future page loads.');
        assert(toggle.getAttribute('aria-label')==='Dark theme' && toggle.title==='Switch to light theme','Theme toggle name changed or its action title is wrong.');
        toggle.click();
        assert(document.documentElement.dataset.theme==='light' && toggle.getAttribute('aria-pressed')==='false','Returning to light theme did not clear pressed state.');
        view.siteI18n.set('zh');
        assert(toggle.getAttribute('aria-label')==='深色主题' && toggle.title==='切换到深色主题','Theme toggle did not localize its state and action in Chinese.');
        view.siteI18n.set('fr');
        assert(toggle.getAttribute('aria-label')==='Thème sombre' && toggle.title==='Passer au thème sombre','Theme toggle did not localize its state and action in French.');
        view.siteI18n.set('en');
        await waitFor(()=>document.querySelector('[data-photo="test-first"]'),'photo card');
        document.querySelector('[data-photo="test-first"]').click();
        const dialog=document.querySelector('#photo-dialog');
        const title=document.querySelector('#photo-dialog-title');
        assert(dialog.getAttribute('aria-labelledby')===title?.id && title.textContent==='Shanghai street','Photo dialog is not labelled by its current title.');
        document.querySelector('[data-step="1"]').click();
        assert(document.querySelector('#photo-dialog-title').textContent==='Second photo','Dialog title association was not refreshed for the next photo.');
      });
      await fixture({savedTheme:'dark'},async({document})=>{
        assert(document.documentElement.dataset.theme==='light','A previously saved dark theme overrode the light default.');
        assert(document.querySelector('meta[name="theme-color"]').content==='#fafaf8','The initial browser theme color is not light.');
      });
    }],
    ['Detail touch zoom anchors a double tap and keeps pinch and drag out of navigation',()=>fixture({width:390,touchViewer:true},async({view,document})=>{
      Object.defineProperty(view,'devicePixelRatio',{value:3,configurable:true});
      const image=await detailZoomFixture(view,document,1200,800);
      const viewport=image.closest('.detail-viewport');
      const bounds=image.getBoundingClientRect();
      const x=bounds.left+bounds.width*.7,y=bounds.top+bounds.height/2;
      const touch=(type,id,clientX,clientY=y)=>image.dispatchEvent(new view.PointerEvent(type,{
        pointerId:id,pointerType:'touch',clientX,clientY,bubbles:true,cancelable:true
      }));
      const doubleTap=()=>{
        for (let i=0;i<2;i++) {
          touch('pointerdown',1,x);
          touch('pointerup',1,x);
        }
      };
      doubleTap();
      await waitFor(()=>Number(viewport.dataset.zoomScale)===2,'twofold mobile zoom');
      const enlarged=image.getBoundingClientRect();
      assert(Math.abs(enlarged.left+enlarged.width*.7-x)<2,'Double tap lost its focal point.');
      touch('pointerdown',1,x);
      touch('pointermove',1,x-110);
      touch('pointerup',1,x-110);
      await waitFor(()=>image.getBoundingClientRect().left<enlarged.left-10,'zoomed touch pan');
      doubleTap();
      await waitFor(()=>Number(viewport.dataset.zoomScale)===1,'double tap reset');
      touch('pointerdown',1,x-50);
      touch('pointerdown',2,x+50);
      touch('pointermove',1,x-110);
      touch('pointerup',2,x+50);
      touch('pointerup',1,x-150);
      await waitFor(()=>Number(viewport.dataset.zoomScale)>1.4,'pinch enlarged image');
      assert(document.querySelector('#photo-dialog').open && image.isConnected,'Pinch also navigated.');
      view.frameElement.style.width='844px';
      view.frameElement.style.height='390px';
      await waitFor(()=>Number(viewport.dataset.zoomScale)===1,'rotation restored fit');
    })],
    ['Detail touch swipe follows the finger, cancels, steps once and dismisses down',()=>fixture({width:320,touchViewer:true},async({view,document})=>{
      view.location.hash='/works?order=oldest';
      await waitFor(()=>document.querySelector('.photo-month [data-photo="test-first"]'),'touch gallery');
      const filters=document.querySelector('.gallery-filters');
      filters.querySelectorAll('select').forEach(select=>select.add(new view.Option('A long location or tag name','long')));
      assert(filters.getBoundingClientRect().right<=view.innerWidth,'Wide filter labels pushed the mobile viewer off screen.');
      document.querySelector('[data-photo="test-first"]').click();
      const dialog=document.querySelector('#photo-dialog');
      const touch=(type,clientX,clientY)=>dialog.querySelector('.detail-viewport').dispatchEvent(new view.PointerEvent(type,{
        pointerId:1,pointerType:'touch',clientX,clientY,bubbles:true,cancelable:true
      }));
      const frame=dialog.querySelector('.detail-zoom-frame');
      touch('pointerdown',200,100);
      touch('pointermove',100,105);
      assert(frame.style.transform.includes('translateX'),'Image did not follow horizontal movement.');
      touch('pointercancel',100,105);
      assert(!frame.style.transform && frame.isConnected,'Cancelled swipe changed photo.');
      touch('pointerdown',200,100);
      touch('pointermove',100,105);
      touch('pointerup',80,105);
      assert(dialog.querySelector('[data-copy-photo-link="test-second"]'),'Swipe did not advance exactly one photo.');
      touch('pointerdown',120,80);
      touch('pointermove',124,185);
      touch('pointerup',124,190);
      await waitFor(()=>!dialog.open && view.location.hash==='#/works?order=oldest','swipe dismissal with gallery filters');
    })],
    ['Detail zoom uses pointer-centered wheel zoom, native pixel limits, bounded dragging and reset',()=>fixture({},async({view,document})=>{
      const image=await detailZoomFixture(view,document,3200,2000);
      const viewport=image.closest('.detail-viewport');
      const frame=image.parentElement;
      const original=frame.getBoundingClientRect();
      const wheel=new view.WheelEvent('wheel',{deltaY:-100,clientX:original.left+original.width*.75,clientY:original.top+original.height*.5,bubbles:true,cancelable:true});
      viewport.dispatchEvent(wheel);
      await waitFor(()=>Number(viewport.dataset.zoomScale)>1,'wheel zoom');
      assert(wheel.defaultPrevented,'Wheel zoom also scrolled the dialog.');
      assert(image.getBoundingClientRect().left<original.left,'Pointer-centered wheel did not pan the image.');
      const increase=document.querySelector('[data-detail-zoom="in"]');
      for (let attempt=0;attempt<40 && !increase.disabled;attempt++) {
        increase.click();
        await new Promise(resolve=>view.requestAnimationFrame(resolve));
      }
      assert(increase.disabled && document.querySelector('.detail-zoom-controls output').textContent==='100%','Native pixel cap was not reached.');
      assert(image.getBoundingClientRect().width*(view.devicePixelRatio || 1)<=image.naturalWidth+2,'Zoom upscaled beyond the actual image pixels.');
      const before=image.getBoundingClientRect();
      const pointer=(type,target,clientX,clientY)=>target.dispatchEvent(new view.PointerEvent(type,{pointerId:8,pointerType:'mouse',isPrimary:true,button:0,buttons:type==='pointerup'?0:1,clientX,clientY,bubbles:true,cancelable:true}));
      pointer('pointerdown',frame,original.left+original.width/2,original.top+original.height/2);
      pointer('pointermove',document,original.left+original.width/2+40,original.top+original.height/2+25);
      pointer('pointerup',document,original.left+original.width/2+40,original.top+original.height/2+25);
      await waitFor(()=>Math.abs(image.getBoundingClientRect().left-before.left)>1,'dragged image');
      const dragged=image.getBoundingClientRect();
      assert(dragged.left<=original.left+1 && dragged.right>=original.right-1 && dragged.top<=original.top+1 && dragged.bottom>=original.bottom-1,'Dragging revealed blank space inside the photo frame.');
      document.querySelector('[data-detail-zoom="reset"]').click();
      await waitFor(()=>Number(viewport.dataset.zoomScale)===1,'fit reset');
      viewport.dispatchEvent(new view.WheelEvent('wheel',{deltaY:100,clientX:original.left,clientY:original.top,bubbles:true,cancelable:true}));
      await new Promise(resolve=>view.requestAnimationFrame(resolve));
      assert(Number(viewport.dataset.zoomScale)===1,'Wheel shrank below the fitted photograph.');
    })],
    ['Detail zoom recalculates for high-density screens and resize, localizes tools and resets on navigation',()=>fixture({},async({view,document})=>{
      Object.defineProperty(view,'devicePixelRatio',{value:1.5,configurable:true});
      const image=await detailZoomFixture(view,document,2400,1600);
      const viewport=image.closest('.detail-viewport');
      const maximum=Number(viewport.dataset.zoomMax);
      const fitWidth=image.parentElement.getBoundingClientRect().width;
      assert(Math.abs(maximum*fitWidth*1.5-2400)<1,'150% scaling did not respect native pixels.');
      Object.defineProperty(view,'devicePixelRatio',{value:3,configurable:true});
      view.dispatchEvent(new view.Event('resize'));
      await waitFor(()=>Number(viewport.dataset.zoomMax)===1,'high-density native pixel cap');
      assert(Math.abs(image.parentElement.getBoundingClientRect().width-800)<1,'Image exceeded its native width at 300%.');
      Object.defineProperty(view,'devicePixelRatio',{value:2,configurable:true});
      view.dispatchEvent(new view.Event('resize'));
      await waitFor(()=>Math.abs(Number(viewport.dataset.zoomMax)-maximum*1.5/2)<.01,'200% pixel limit');
      document.querySelector('[data-detail-zoom="in"]').click();
      await waitFor(()=>Number(viewport.dataset.zoomScale)>1,'button zoom');
      view.frameElement.style.width='390px';
      await waitFor(()=>Number(viewport.dataset.zoomScale)===1,'responsive fit reset');
      assert(document.documentElement.scrollWidth<=view.innerWidth,'Zoom tools overflow the mobile viewport.');
      view.siteI18n.set('zh');
      assert(document.querySelector('[data-detail-zoom="in"]').title==='放大照片','Photo zoom reused the map label or was not localized.');
      document.querySelector('[data-step="1"]').click();
      await waitFor(()=>document.querySelector('.detail-viewport').dataset.zoomScale==='1','next-photo fit');
      const nextViewport=document.querySelector('.detail-viewport');
      document.querySelector('.close-dialog').click();
      await new Promise(resolve=>view.requestAnimationFrame(resolve));
      const wheel=new view.WheelEvent('wheel',{deltaY:-100,bubbles:true,cancelable:true});
      nextViewport.dispatchEvent(wheel);
      assert(!wheel.defaultPrevented,'Closed viewer retained its wheel listener.');
    })],
    ['Detail zoom respects small cropped images and keeps unavailable-photo controls disabled',()=>fixture({brokenImage:true},async({view,document})=>{
      const image=await detailZoomFixture(view,document,240,160);
      const viewport=image.closest('.detail-viewport');
      assert(Number(viewport.dataset.zoomMax)===1,'Small cropped image was unnecessarily enlarged.');
      assert([...document.querySelectorAll('[data-detail-zoom]')].every(button=>button.disabled),'Small image enables unsupported zoom actions.');
      document.querySelector('[data-step="1"]').click();
      await waitFor(()=>document.querySelector('.detail-zoom-frame .photo-unavailable'),'unavailable original');
      assert([...document.querySelectorAll('[data-detail-zoom]')].every(button=>button.disabled),'Failed image enables zoom controls.');
    })],
    ['Detail viewer fits short desktop and mobile viewports without outer scrollbars or overlapping the photo',()=>fixture({},async({view,document})=>{
      await detailZoomFixture(view,document,3200,2000);
      for (const size of [{width:834,height:548},{width:600,height:400}]) {
        view.frameElement.style.width=`${size.width}px`;
        view.frameElement.style.height=`${size.height}px`;
        await waitFor(()=>view.innerWidth===size.width && view.innerHeight===size.height,'resized viewer viewport');
        await new Promise(resolve=>view.requestAnimationFrame(resolve));
        const dialog=document.querySelector('#photo-dialog');
        const layout=document.querySelector('.detail-layout');
        const imageArea=document.querySelector('.detail-image').getBoundingClientRect();
        const info=document.querySelector('.detail-info').getBoundingClientRect();
        assert(dialog.scrollWidth<=dialog.clientWidth && dialog.scrollHeight-dialog.clientHeight<=2 && getComputedStyle(dialog).overflowY==='hidden','Outer photo dialog shows scrollbars.');
        assert(layout.scrollWidth<=layout.clientWidth,'Photo layout scrolls horizontally.');
        assert(document.documentElement.scrollWidth<=view.innerWidth,'Photo viewer overflows the page horizontally.');
        if (size.width>760) assert(info.left>=imageArea.right-1,'Photo information overlaps the desktop image.');
        else assert(info.top>=imageArea.bottom-1,'Photo information overlaps the mobile image.');
        const image=document.querySelector('.detail-zoom-frame img').getBoundingClientRect();
        const viewport=document.querySelector('.detail-viewport').getBoundingClientRect();
        assert(image.width<=viewport.width+1 && image.height<=viewport.height+1,'Fitted photograph exceeds its viewport.');
      }
    })],
    ['Brand navigation opens About with localized labels and protects unsaved edits',()=>fixture({admin:true},async({view,document,state})=>{
      const brand=document.querySelector('a.brand');
      assert(brand.getAttribute('href')==='#/about','Brand does not link to About.');
      assert(brand.contains(document.querySelector('.brand-logo')) && brand.contains(document.querySelector('.brand-name')),'Avatar and name do not share the link.');
      for (const [language,label] of [['zh','关于 Jiaqi LI'],['fr','À propos de Jiaqi LI'],['en','About Jiaqi LI']]) {
        document.querySelector(`[data-language="${language}"]`).click();
        assert(brand.getAttribute('aria-label')===label,'Brand label did not follow the language.');
        assert(brand.getAttribute('title')===label,'Brand hover tooltip did not follow the language.');
      }
      brand.focus();
      assert(document.activeElement===brand,'Brand link cannot receive keyboard focus.');
      view.location.hash=brand.getAttribute('href');
      await waitFor(()=>document.title==='About · Jiaqi LI','About navigation');
      view.location.hash='/admin';
      await waitFor(()=>document.querySelector('#cloud-upload'));
      const title=document.querySelector('#cloud-upload [name="title"]');
      title.value='Unsaved brand navigation';
      view.location.hash=brand.getAttribute('href');
      await waitFor(()=>state.confirmations===1 && view.location.hash==='#/admin');
      assert(title.value==='Unsaved brand navigation','Cancelled brand navigation lost the edit.');
      state.accept=true;
      view.location.hash=brand.getAttribute('href');
      await waitFor(()=>document.title==='About · Jiaqi LI','confirmed About navigation');
    })],
    ['Home interaction hands an open startup photo to the full carousel viewer',()=>fixture({holdPublicRead:true},async({document,state})=>{
      await waitFor(()=>state.releasePublicRead,'held public refresh');
      const viewer=document.querySelector('#startup-viewer');
      const image=document.createElement('img');
      image.dataset.photoId='test-first';
      viewer.append(image);
      viewer.showModal();
      state.holdPublicRead=false;
      state.releasePublicRead();
      await waitFor(()=>document.querySelector('#photo-dialog[open] [data-copy-photo-link="test-first"]'),'startup viewer handoff');
      assert(!viewer.open && document.querySelector('#photo-dialog').dataset.sequence==='carousel','Early viewer did not transfer carousel controls.');
    })],
    ['Public refresh distinguishes a pending first load from an empty gallery',()=>fixture({holdPublicRead:true},async({view,document,state})=>{
      await waitFor(()=>state.releasePublicRead,'held public refresh');
      assert(state.readBeforeRender && state.reads===1,'Startup did not reuse a single early photo request.');
      assert(!view.siteMap && !view.siteGuestbook && !view.siteContact,'Home loaded optional route scripts.');
      assert(!view.createPhotoWorkspace && !document.querySelector('script[src*="workspace.js"]'),'Home loaded the admin workspace.');
      const pending=document.querySelector('.slideshow');
      assert(pending.inert && pending.getBoundingClientRect().height>0 &&
        document.querySelector('.site-footer').getBoundingClientRect().top>=view.innerHeight,
        'The pending carousel did not reserve space or exposed active controls.');
      const status=document.querySelector('#cloud-status');
      assert(status.textContent==='' && !status.hasAttribute('data-loading'),
        'Initial public refresh displayed a global loading banner.');
      assert(document.querySelector('#photo-grid [role="status"]')?.textContent.includes('Loading published photographs') &&
        !document.querySelector('#clear-filters'),'Pending photos were presented as an empty gallery.');
      state.records.forEach(photo=>{photo.published=false;});
      state.holdPublicRead=false;
      state.releasePublicRead();
      await waitFor(()=>document.querySelector('#clear-filters') &&
        !document.querySelector('#photo-grid [role="status"]'),'confirmed empty gallery');
      assert(document.querySelector('.slideshow').hidden,'Empty gallery retained the pending carousel.');
    })],
    ['Public refresh automatic triggers stay silent and update photographs',()=>fixture({capturePublicRefreshTimer:true},async({view,document,state})=>{
      await waitFor(()=>document.querySelector('[data-photo="test-first"]') &&
        document.querySelector('#cloud-status').textContent==='','initial public load');
      Object.defineProperty(document,'hidden',{value:false,configurable:true});
      const status=document.querySelector('#cloud-status');
      const triggers=[
        ()=>state.triggerPublicRefresh(),
        ()=>document.dispatchEvent(new view.Event('visibilitychange')),
        ()=>view.dispatchEvent(new view.Event('online'))
      ];
      assert(typeof state.triggerPublicRefresh==='function','Periodic public refresh was not scheduled.');
      const startupReads=state.reads;
      document.dispatchEvent(new view.Event('visibilitychange'));
      assert(state.reads===startupReads,'A quick tab switch repeated the initial public read.');
      for (let index=0;index<triggers.length;index++) {
        state.clockOffset+=11000;
        const title=`Refreshed photo ${index}`;
        state.records[0].title=title;
        state.holdPublicRead=true;
        delete state.releasePublicRead;
        const previous=state.reads;
        triggers[index]();
        await waitFor(()=>state.reads>previous && state.releasePublicRead,'held automatic public refresh');
        state.triggerPublicRefresh();
        document.dispatchEvent(new view.Event('visibilitychange'));
        assert(state.reads===previous+1,'Overlapping automatic triggers issued duplicate reads.');
        assert(status.textContent==='' && !status.hasAttribute('data-loading'),
          'Automatic refresh displayed a loading status.');
        assert(document.querySelector('[data-photo="test-first"]'),'Automatic refresh hid the existing photograph.');
        state.holdPublicRead=false;
        state.releasePublicRead();
        await waitFor(()=>document.querySelector('[data-photo="test-first"]')?.getAttribute('aria-label')===`View photograph: ${title}`,
          'automatically refreshed photograph');
        assert(status.textContent==='' && !status.hasAttribute('data-loading'),
          'Successful automatic refresh left a status message.');
      }
    })],
    ['Public refresh reports automatic failures and preserves retry feedback',()=>fixture({},async({view,document,state})=>{
      await waitFor(()=>document.querySelector('[data-photo="test-first"]') &&
        document.querySelector('#cloud-status').textContent==='','initial public load');
      const status=document.querySelector('#cloud-status');
      state.failPublicRead=true;
      view.dispatchEvent(new view.Event('online'));
      await waitFor(()=>status.querySelector('button'),'automatic refresh failure');
      assert(status.textContent.includes('Fixture outage') && !status.hasAttribute('data-loading'),
        'Automatic refresh failure was not reported.');
      assert(document.querySelector('[data-photo="test-first"]'),'Automatic refresh failure hid existing photographs.');

      state.failPublicRead=false;
      state.holdPublicRead=true;
      delete state.releasePublicRead;
      view.dispatchEvent(new view.Event('online'));
      await waitFor(()=>state.releasePublicRead,'held automatic recovery');
      assert(status.textContent.includes('Fixture outage') && status.querySelector('button') &&
        !status.hasAttribute('data-loading'),'Automatic recovery hid the previous error while loading.');
      state.holdPublicRead=false;
      state.releasePublicRead();
      await waitFor(()=>status.textContent==='' && !status.hasAttribute('data-loading'),'automatic recovery');

      state.failPublicRead=true;
      view.dispatchEvent(new view.Event('online'));
      await waitFor(()=>status.querySelector('button'),'second automatic refresh failure');
      state.failPublicRead=false;
      state.holdPublicRead=true;
      delete state.releasePublicRead;
      status.querySelector('button').click();
      await waitFor(()=>state.releasePublicRead,'held manual retry');
      assert(status.hasAttribute('data-loading') && status.textContent.includes('Loading published photographs'),
        'Manual retry did not show loading feedback.');
      assert(view.getComputedStyle(status).position==='fixed','Manual retry loading status occupies page layout space.');
      state.holdPublicRead=false;
      state.releasePublicRead();
      await waitFor(()=>status.textContent==='' && !status.hasAttribute('data-loading'),'manual retry completion');
    })],
    ['Older public refresh failures cannot overwrite newer refresh success',()=>fixture({},async({view,document,state})=>{
      view.location.hash='/works';
      await waitFor(()=>document.querySelector('[data-photo="test-first"]') &&
        document.querySelector('#cloud-status').textContent==='','initial public load');
      const status=document.querySelector('#cloud-status');
      state.holdConcurrentPublicReads=true;
      state.failPublicRead=true;
      view.dispatchEvent(new view.Event('online'));
      await waitFor(()=>state.pendingPublicReads.length===1,'older held public refresh');

      state.failPublicRead=false;
      state.records[0].title='Newest successful refresh';
      view.dispatchEvent(new view.Event('offline'));
      view.dispatchEvent(new view.Event('online'));
      await waitFor(()=>state.pendingPublicReads.length===2,'newer held public refresh');

      state.pendingPublicReads[1].release();
      await waitFor(()=>document.querySelector('.photo-meta h3')?.textContent==='Newest successful refresh',
        'newer public refresh success');
      assert(status.textContent==='' && !status.hasAttribute('data-loading'),
        'Successful refresh left a loading or error status.');

      const failures=state.failedPublicReads || 0;
      state.pendingPublicReads[0].release();
      await waitFor(()=>state.failedPublicReads>failures,'older public refresh failure');
      await new Promise(resolve=>setTimeout(resolve,0));
      assert(status.textContent==='' && !status.hasAttribute('data-loading'),
        'An older failure overwrote the latest successful refresh.');
      assert(document.querySelector('[data-photo="test-first"]'),'A stale failed request hid the latest photographs.');
    })],
    ['Unsaved forms survive language changes and cancelled navigation',()=>fixture({admin:true},async({view,document,state})=>{
      view.location.hash='/admin';
      await waitFor(()=>document.querySelector('#cloud-upload'));
      const title=document.querySelector('#cloud-upload [name="title"]');
      title.value='Unsaved title';
      const input=document.querySelector('#cloud-upload [name="file"]');
      const transfer=new view.DataTransfer();
      transfer.items.add(new view.File(['test'],'test.jpg',{type:'image/jpeg'}));
      input.files=transfer.files;
      document.querySelector('[data-language="zh"]').click();
      assert(document.querySelector('#cloud-upload [name="title"]')===title,'Language replaced the form.');
      assert(input.files.length===1,'Language lost the selected file.');
      view.location.hash='/works';
      await waitFor(()=>state.confirmations===1 && view.location.hash==='#/admin');
      assert(title.value==='Unsaved title','Cancelled navigation lost the title.');
      state.accept=true;
      view.location.hash='/works';
      await waitFor(()=>document.querySelector('#photo-grid'));
    })],
    ['Existing photo edits survive language switching and cancelled navigation',()=>fixture({admin:true},async({view,document,state})=>{
      view.location.hash='/admin';
      await waitFor(()=>document.querySelector('[data-edit-id="test-first"]'));
      document.querySelector('[data-edit-id="test-first"]').click();
      const title=document.querySelector('#cloud-edit [name="title"]');
      title.value='Edited title';
      title.dispatchEvent(new view.FocusEvent('focusout',{bubbles:true}));
      document.querySelector('#cloud-edit [name="published"]').checked=false;
      document.querySelector('[data-language="fr"]').click();
      assert(document.querySelector('#cloud-edit [name="title"]')===title,'Language replaced the photo editor.');
      view.location.hash='/map';
      await waitFor(()=>state.confirmations===1 && view.location.hash==='#/admin');
      assert(title.value==='Edited Title',`Cancelled navigation changed the edited title to ${JSON.stringify(title.value)}.`);
      assert(!document.querySelector('#cloud-edit [name="published"]').checked,'Publication checkbox was reset.');
    })],
    ['Image adjustments save a derivative, preserve originals, and restore without losing metadata input',()=>fixture({admin:true,mutable:true,imageEditing:true},async({view,document,state})=>{
      view.location.hash='/admin';
      await waitFor(()=>document.querySelector('[data-edit-id="test-first"]'));
      document.querySelector('[data-edit-id="test-first"]').click();
      const editor=document.querySelector('[data-image-editor]');
      editor.open=true;
      await waitFor(()=>editor.querySelector('[data-image-editor-status]').textContent.includes('Preview ready'),'image adjustment preview');
      const presetKey='jiaqi-photo-last-image-adjustment';
      const applyButton=editor.querySelector('[data-apply-last-adjustment]');
      assert(view.getComputedStyle(applyButton).display==='none','Apply was visible without a saved adjustment.');
      view.siteI18n.set('zh');
      const localized=[editor.querySelector('summary').textContent,
        editor.querySelector('[name="brightness"]').closest('label').textContent,
        editor.querySelector('[data-admin-action="save-image"]').textContent];
      assert(localized[0]==='调整照片' && localized[1].includes('亮度') && localized[2]==='保存图片调整',
        `The image editor did not localize its controls: ${JSON.stringify(localized)}.`);
      const title=document.querySelector('#cloud-edit [name="title"]');
      title.value='Unsaved metadata remains';
      const brightness=editor.querySelector('[name="brightness"]');
      brightness.value='18';
      brightness.dispatchEvent(new view.Event('input',{bubbles:true}));
      editor.querySelector('[name="cropLeft"]').value='10';
      editor.querySelector('[name="rotation"]').value='90';
      editor.querySelector('[name="flipHorizontal"]').checked=true;
      assert(editor.querySelector('[data-adjustment-output="brightness"]').value==='18','Slider value was not shown.');
      editor.querySelector('[data-admin-action="save-image"]').click();
      assert(editor.querySelector('[data-image-editor-status]').textContent==='正在保存图片调整……','Save did not show a pending status.');
      const photo=state.records.find(record=>record.id==='test-first');
      await waitFor(()=>photo.edited_storage_path && !document.querySelector('[data-admin-action="save-image"]').disabled,'saved image adjustment');
      assert(editor.querySelector('[data-image-editor-status]').textContent==='图片调整已保存，原图仍保留。',
        'The editor did not show localized confirmation after the save.');
      assert(!applyButton.hidden && applyButton.textContent==='套用上次保存的调整','A successful save did not reveal the localized Apply button.');
      assert(JSON.stringify(photo.edit_adjustments)===view.localStorage.getItem(presetKey),'The confirmed settings were not persisted in the browser.');
      view.siteI18n.set('en');
      assert(photo.edited_storage_path && photo.edited_image_variants && photo.edit_adjustments.brightness===18,
        'The new image or adjustment settings were not saved.');
      assert(photo.bundled_filename==='L1000209.jpg' && !photo.storage_path,'Editing replaced the bundled original.');
      assert(state.objects.size===3,'The edited image and its previews were not uploaded.');
      assert(title.value==='Unsaved Metadata Remains','Saving the image discarded unrelated unsaved metadata.');
      state.accept=true;
      editor.querySelector('[data-admin-action="restore-image"]').click();
      await waitFor(()=>photo.edited_storage_path===null && state.objects.size===0 && !applyButton.disabled,'restored original');
      assert(photo.bundled_filename==='L1000209.jpg' && photo.edit_version===3,'Restore changed the original or failed to version the edit.');
      assert(title.value==='Unsaved Metadata Remains','Restoring the image discarded unrelated unsaved metadata.');
      const cloudPhoto=state.records.find(record=>record.id==='test-second');
      Object.assign(cloudPhoto,{bundled_filename:null,storage_path:'00000000-0000-0000-0000-000000000022.jpg'});
      await refreshOnline(view,document,state);
      document.querySelector('[data-edit-id="test-second"]').click();
      const cloudEditor=document.querySelector('[data-image-editor]');
      cloudEditor.open=true;
      await waitFor(()=>cloudEditor.querySelector('[data-image-editor-status]').textContent.includes('Preview ready'),'cloud image preview');
      const canvas=cloudEditor.querySelector('canvas'), writesBeforeApply=state.fixtureWrites;
      assert(cloudEditor.querySelector('[name="brightness"]').value==='0' && canvas.width>canvas.height,
        'Opening the next photo applied the preset automatically.');
      cloudEditor.querySelector('[data-apply-last-adjustment]').click();
      assert(cloudEditor.querySelector('[name="brightness"]').value==='18' &&
        cloudEditor.querySelector('[data-adjustment-output="cropLeft"]').value==='10' &&
        cloudEditor.querySelector('[name="rotation"]').value==='90' &&
        cloudEditor.querySelector('[name="flipHorizontal"]').checked && canvas.width<canvas.height,
        'Apply did not update the controls, crop readout, and preview.');
      assert(state.fixtureWrites===writesBeforeApply && !cloudPhoto.edited_storage_path,
        'Applying the preset saved the photo instead of only previewing it.');
      cloudEditor.querySelector('[name="brightness"]').value='9';
      cloudEditor.querySelector('[name="brightness"]').dispatchEvent(new view.Event('input',{bubbles:true}));
      cloudEditor.querySelector('[data-admin-action="save-image"]').click();
      await waitFor(()=>cloudPhoto.edited_storage_path && !cloudEditor.querySelector('[data-admin-action="save-image"]').disabled,'saved cloud image adjustment');
      const secondPreset=view.localStorage.getItem(presetKey);
      assert(JSON.parse(secondPreset).brightness===9 && cloudPhoto.edit_adjustments.rotation===90,
        'Saving the next photo did not keep the applied settings or replace the previous preset.');
      assert(cloudPhoto.storage_path==='00000000-0000-0000-0000-000000000022.jpg' &&
        cloudPhoto.edited_storage_path && cloudPhoto.edit_version===2,'Cloud editing replaced its original instead of saving a derivative.');
      cloudEditor.querySelector('[data-admin-action="restore-image"]').click();
      await waitFor(()=>cloudPhoto.edited_storage_path===null && state.objects.size===0 &&
        !cloudEditor.querySelector('[data-admin-action="save-image"]').disabled,'restored cloud original');
      assert(cloudPhoto.storage_path==='00000000-0000-0000-0000-000000000022.jpg' && cloudPhoto.edit_version===3,
        'Restoring the cloud image changed the uploaded original.');
      cloudPhoto.edit_version++;
      cloudEditor.querySelector('[data-admin-action="save-image"]').click();
      await waitFor(()=>cloudEditor.querySelector('[data-image-editor-status]').textContent.includes('changed in another session'),'failed save feedback');
      assert(view.localStorage.getItem(presetKey)===secondPreset,'An unconfirmed save replaced the last successful preset.');
    })],
    ['Photo titles are normalized on blur without changing mixed-case names or Chinese',()=>fixture({admin:true,mutable:true},async({view,document,state})=>{
      view.location.hash='/admin';
      await waitFor(()=>document.querySelector('#cloud-upload [name="title"]'));
      const uploadTitle=document.querySelector('#cloud-upload [name="title"]');
      uploadTitle.value='the light of the moon: a study in the city';
      uploadTitle.dispatchEvent(new view.FocusEvent('focusout',{bubbles:true}));
      assert(uploadTitle.value==='The Light of the Moon: A Study in the City','Upload title did not use English title capitalization.');
      uploadTitle.value='the iPhone in the city';
      uploadTitle.dispatchEvent(new view.FocusEvent('focusout',{bubbles:true}));
      assert(uploadTitle.value==='The iPhone in the City','Mixed-case proper name was changed.');
      uploadTitle.value='中文标题';
      uploadTitle.dispatchEvent(new view.FocusEvent('focusout',{bubbles:true}));
      assert(uploadTitle.value==='中文标题','Chinese title was changed.');
      await waitFor(()=>document.querySelector('[data-edit-id="test-first"]'),'existing photo edit button');
      state.accept=true;
      document.querySelector('[data-edit-id="test-first"]').click();
      await waitFor(()=>document.querySelector('#cloud-edit [name="title"]'),'existing photo title input');
      const editTitle=document.querySelector('#cloud-edit [name="title"]');
      editTitle.value='a day at the lake';
      editTitle.dispatchEvent(new view.FocusEvent('focusout',{bubbles:true}));
      assert(editTitle.value==='A Day at the Lake','Existing photo title was not normalized.');
      document.querySelector('#cloud-edit').requestSubmit();
      await waitFor(()=>state.records[0].title==='A Day at the Lake','normalized photo title save');
    })],
    ['Busy admin operations block navigation until completion',()=>fixture({admin:true},async({view,document,state})=>{
      view.location.hash='/admin';
      await waitFor(()=>document.querySelector('#cloud-upload'));
      state.blockAdminReads=true;
      document.querySelector('[data-admin-action="refresh"]').click();
      await waitFor(()=>state.releaseAdminRead);
      view.location.hash='/works';
      await waitFor(()=>view.location.hash==='#/admin');
      assert(state.confirmations===0,'Busy navigation prompted instead of blocking.');
      assert(document.querySelector('#cloud-upload [name="title"]').disabled,'Busy controls were enabled.');
      state.blockAdminReads=false;
      state.releaseAdminRead();
      await waitFor(()=>!document.querySelector('#cloud-upload [name="title"]').disabled);
      view.location.hash='/works';
      await waitFor(()=>document.querySelector('#photo-grid'));
    })],
    ['Stale photo versions cannot overwrite a newer title or publication state',()=>fixture({admin:true,mutable:true},async({view,document,state})=>{
      view.location.hash='/admin';
      await waitFor(()=>document.querySelector('[data-edit-id="test-first"]'));
      document.querySelector('[data-edit-id="test-first"]').click();
      const title=document.querySelector('#cloud-edit [name="title"]');
      title.value='Old editor input';
      title.dispatchEvent(new view.FocusEvent('focusout',{bubbles:true}));
      state.records[0].title='Saved in another window';
      state.records[0].published=false;
      state.records[0].edit_version=2;
      await refreshOnline(view,document,state);
      assert(document.querySelector('[name="expected_edit_version"]').value==='1','Background reads changed the editor version.');
      document.querySelector('#cloud-edit').requestSubmit();
      await waitFor(()=>document.querySelector('#admin-message').textContent.includes('another session'));
      assert(state.fixtureWrites===0,'Stale save changed the database fixture.');
      assert(state.records[0].title==='Saved in another window' && !state.records[0].published,'New content was overwritten.');
      assert(title.value==='Old Editor Input',`Conflict changed unsaved input to ${JSON.stringify(title.value)}.`);
    })],
    ['Current photo versions can save metadata and publication state',()=>fixture({admin:true,mutable:true},async({view,document,state})=>{
      view.location.hash='/admin';
      await waitFor(()=>document.querySelector('[data-edit-id="test-first"]'));
      document.querySelector('[data-edit-id="test-first"]').click();
      document.querySelector('#cloud-edit [name="title"]').value='A valid saved title';
      document.querySelector('#cloud-edit [name="published"]').checked=false;
      document.querySelector('#cloud-edit').requestSubmit();
      await waitFor(()=>state.fixtureWrites===1 && !document.querySelector('#cloud-edit'));
      assert(state.records[0].title==='A valid saved title' && !state.records[0].published,'Save did not update metadata.');
      assert(state.records[0].edit_version===2,'Saved version did not increment.');
    })],
    ['Missing migration stops editing without any writes',()=>fixture({admin:true,mutable:true,oldSchema:true},async({view,document,state})=>{
      view.location.hash='/admin';
      await waitFor(()=>document.querySelector('[data-edit-id="test-first"]'));
      document.querySelector('[data-edit-id="test-first"]').click();
      const title=document.querySelector('#cloud-edit [name="title"]');
      title.value='Do not save';
      title.dispatchEvent(new view.FocusEvent('focusout',{bubbles:true}));
      document.querySelector('#cloud-edit').requestSubmit();
      await waitFor(()=>document.querySelector('#admin-message').textContent.includes('database/migrations/supabase-edit-conflicts.sql'));
      assert(state.fixtureWrites===0,'Unmigrated database received a write.');
      assert(title.value==='Do Not Save',`Migration error changed input to ${JSON.stringify(title.value)}.`);
    })],
    ['Upload, publish, unpublish and delete operate on fixture data only',()=>fixture({admin:true,mutable:true},async({view,document,state})=>{
      await submitUpload(view,document);
      await waitFor(()=>document.querySelector('#cloud-edit') && !document.querySelector('#cloud-edit [name="title"]').disabled);
      const photo=state.records.find(record=>record.title==='Upload fixture');
      assert(photo && !photo.published,'Upload was not a private draft.');
      assert(state.objects.size===3 && photo.image_variants,'Image copies were not generated.');
      document.querySelector('#cloud-edit [name="published"]').checked=true;
      document.querySelector('#cloud-edit').requestSubmit();
      await waitFor(()=>photo.published && !document.querySelector('#cloud-edit'));
      view.location.hash='/works';
      await waitFor(()=>document.querySelector(`[data-photo="${photo.id}"]`));
      view.location.hash='/admin';
      await waitFor(()=>document.querySelector(`[data-edit-id="${photo.id}"]`));
      document.querySelector(`[data-edit-id="${photo.id}"]`).click();
      document.querySelector('#cloud-edit [name="published"]').checked=false;
      document.querySelector('#cloud-edit').requestSubmit();
      await waitFor(()=>!photo.published && !document.querySelector('#cloud-edit'));
      view.location.hash='/works';
      await waitFor(()=>document.querySelector('#photo-grid'));
      assert(!document.querySelector(`[data-photo="${photo.id}"]`),'Unpublished upload remained public.');
      view.location.hash='/admin';
      await waitFor(()=>document.querySelector(`[data-edit-id="${photo.id}"]`));
      document.querySelector(`[data-edit-id="${photo.id}"]`).click();
      state.accept=true;
      document.querySelector('[data-admin-action="delete"]').click();
      await waitFor(()=>!state.records.some(record=>record.id===photo.id) && state.objects.size===0);
      assert(state.operations.some(operation=>operation.type==='remove' && operation.paths.length===3),'Deletion did not clean up all image copies.');
    })],
    ['50 MiB source uploads retain 4000-pixel image detail',()=>fixture({admin:true,mutable:true},async({view,document,state})=>{
      view.location.hash='/admin';
      await waitFor(()=>document.querySelector('#cloud-upload'));
      const label=document.querySelector('#cloud-upload');
      assert(label.textContent.includes('50 MB') && label.textContent.includes('4000 pixels') &&
        label.textContent.includes('20 MiB'),'Upload limits are not displayed accurately.');
      const encoded=await new Promise(resolve=>{
        const canvas=document.createElement('canvas');
        canvas.width=2;canvas.height=2;
        canvas.getContext('2d').fillRect(0,0,2,2);
        canvas.toBlob(resolve,'image/jpeg');
      });
      const largeFile=new view.File([new Uint8Array(50*1024*1024)],'large-source.jpg',{type:'image/jpeg'});
      const originalCompressor=view.compressPhoto;
      view.compressPhoto=async()=>encoded;
      try {
        await submitUpload(view,document,'Large source','street',largeFile);
        await waitFor(()=>state.records.some(record=>record.title==='Large source' && record.image_variants));
      } finally {
        view.compressPhoto=originalCompressor;
      }
      const photo=state.records.find(record=>record.title==='Large source');
      assert(photo && state.objects.has(photo.storage_path),'A 50 MiB source file was rejected before compression.');
      const sourceCanvas=document.createElement('canvas');
      sourceCanvas.width=4001;sourceCanvas.height=3;
      sourceCanvas.getContext('2d').fillRect(0,0,4001,3);
      const sourceBlob=await new Promise(resolve=>sourceCanvas.toBlob(resolve,'image/jpeg'));
      const compressed=await view.compressPhoto(new view.File([sourceBlob],'dimension-test.jpg',{type:'image/jpeg'}));
      const image=new view.Image();
      const url=view.URL.createObjectURL(compressed);
      try {
        await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=url;});
        assert(image.naturalWidth===4000 && image.naturalHeight===3,'Default upload compression did not retain the 4000-pixel edge.');
      } finally { view.URL.revokeObjectURL(url); }
    })],
    ['Preview failure preserves the private original and partial previews can be retried',()=>fixture({admin:true,mutable:true,previewFailure:true},async({view,document,state})=>{
      await submitUpload(view,document,'Partial previews');
      await waitFor(()=>document.querySelector('#admin-message').textContent.includes('Preview generation failed'));
      const photo=state.records.find(record=>record.title==='Partial previews');
      assert(photo && !photo.published && !photo.image_variants,'Preview failure lost or published the draft.');
      assert(state.objects.has(photo.storage_path),'Preview failure deleted the original.');
      assert(!state.operations.some(operation=>operation.type==='remove'),'Preview failure performed destructive cleanup.');
      const thumb=photo.storage_path.replace('.jpg','-thumb.jpg');
      const display=photo.storage_path.replace('.jpg','-display.jpg');
      const originalThumb=state.objects.get(thumb);
      assert(originalThumb && !state.objects.has(display),'Fixture did not leave a partial preview.');
      state.previewFailure=false;
      state.accept=true;
      state.failedDownloadPath=thumb;
      document.querySelector('[data-admin-action="optimize"]').click();
      await waitFor(()=>document.querySelector('#admin-message').textContent.includes('Fixture download failed'));
      assert(!photo.image_variants && !state.objects.has(display),'Unverified existing preview was marked complete.');
      state.failedDownloadPath=null;
      document.querySelector('[data-admin-action="optimize"]').click();
      await waitFor(()=>photo.image_variants && document.querySelector('#admin-message').textContent.includes('Images optimized'));
      assert(state.objects.get(thumb)===originalThumb && state.objects.has(display),'Retry overwrote the existing preview or missed the display copy.');
      assert(state.objects.has(photo.storage_path) && !photo.published,'Retry changed the original or publication state.');
    })],
    ['Uncertain insert responses never delete a potentially committed original',()=>fixture({admin:true,mutable:true,uncertainInsert:true},async({view,document,state})=>{
      await submitUpload(view,document,'Uncertain draft');
      await waitFor(()=>document.querySelector('#admin-message').textContent.includes('metadata was not confirmed'));
      const photo=state.records.find(record=>record.title==='Uncertain draft');
      assert(photo && state.objects.has(photo.storage_path),'Uncertain response lost a committed image.');
      assert(!state.operations.some(operation=>operation.type==='remove'),'Uncertain insert automatically deleted storage.');
      assert(document.querySelector('#cloud-upload [name="file"]').files.length===1,'Uncertain response cleared the selected file.');
    })],
    ['Failed original uploads do not create metadata',()=>fixture({admin:true,mutable:true,uploadFailure:true},async({view,document,state})=>{
      await submitUpload(view,document,'Rejected upload');
      await waitFor(()=>document.querySelector('#admin-message').textContent.includes('Fixture upload failed'));
      assert(!state.records.some(record=>record.title==='Rejected upload'),'Failed upload inserted metadata.');
      assert(!state.operations.some(operation=>operation.type==='append'),'Failed upload called append.');
    })],
    ['Storage cleanup failure does not restore deleted metadata',()=>fixture({admin:true,mutable:true,brokenImage:true,cleanupFailure:true},async({view,document,state})=>{
      view.location.hash='/admin';
      await waitFor(()=>document.querySelector('[data-edit-id="test-second"]'));
      document.querySelector('[data-edit-id="test-second"]').click();
      state.accept=true;
      document.querySelector('[data-admin-action="delete"]').click();
      await waitFor(()=>document.querySelector('#admin-message').textContent.includes('file cleanup failed'));
      assert(!state.records.some(record=>record.id==='test-second'),'Cleanup failure restored the record.');
      assert(state.operations.findIndex(operation=>operation.type==='delete')<state.operations.findIndex(operation=>operation.type==='remove'),'Files were deleted before access was removed.');
    })],
    ['Tag picker reuses saved tags and keeps manual editing in sync',()=>fixture({admin:true},async({view,document,state})=>{
      view.location.hash='/admin';
      await waitFor(()=>document.querySelector('[data-edit-id="test-first"]'));
      document.querySelector('[data-edit-id="test-first"]').click();
      const picker=document.querySelector('#cloud-edit .tag-picker');
      const input=picker.querySelector('[name="tags"]');
      const search=picker.querySelector('.tag-search');
      const choices=[...picker.querySelectorAll('.tag-option')];
      const choice=name=>choices.find(option=>option.querySelector('input').value===name);
      view.frameElement.style.width='320px';
      assert(choice('Nature').getBoundingClientRect().height>=44,'Tag checkbox target is too small on mobile.');
      assert(document.documentElement.scrollWidth<=view.innerWidth,'Tag picker overflows the mobile viewport.');
      view.siteI18n.set('zh');
      assert(choice('Nature').querySelector('span').textContent==='Nature','Saved tag text was translated instead of retaining its stored value.');
      assert(picker.querySelector('.tag-search').parentElement.textContent.includes('搜索已有标签'),'Tag picker label was not localized.');
      assert(choice('Leica').querySelector('input').checked,'Existing tag was not selected.');
      search.value='nature';search.dispatchEvent(new view.Event('input',{bubbles:true}));
      assert(choice('Leica').hidden && !choice('Nature').hidden,'Existing tag search failed.');
      choice('Nature').querySelector('input').click();
      assert(input.value==='Leica, Nature','Selecting a tag did not append it.');
      input.value='Custom, Leica';input.dispatchEvent(new view.Event('input',{bubbles:true}));
      assert(choice('Leica').querySelector('input').checked && !choice('Nature').querySelector('input').checked,'Manual tags did not update checkboxes.');
      search.value='';search.dispatchEvent(new view.Event('input',{bubbles:true}));
      choice('Leica').querySelector('input').click();
      assert(input.value==='Custom','Deselecting removed or changed a custom tag.');
      view.location.hash='/works';
      await waitFor(()=>state.confirmations===1 && view.location.hash==='#/admin');
      assert(input.value==='Custom','Cancelled navigation lost selected tags.');
    })],
    ['Tag picker uploads chosen and custom tags in one private draft',()=>fixture({admin:true,mutable:true},async({view,document,state})=>{
      view.location.hash='/admin';
      await waitFor(()=>document.querySelector('#cloud-upload .tag-picker'));
      const picker=document.querySelector('#cloud-upload .tag-picker');
      picker.querySelector('.tag-option input[value="Nature"]').click();
      const input=picker.querySelector('[name="tags"]');
      input.value+=', New tag';input.dispatchEvent(new view.Event('input',{bubbles:true}));
      const category=document.querySelector('#cloud-upload [name="category"]');
      const location=document.querySelector('#cloud-upload .location-picker');
      assert((picker.compareDocumentPosition(category)&view.Node.DOCUMENT_POSITION_FOLLOWING)!==0 &&
        (category.compareDocumentPosition(location)&view.Node.DOCUMENT_POSITION_FOLLOWING)!==0,
      'Category was not placed between tags and location.');
      await submitUpload(view,document,'Tagged draft','architecture');
      await waitFor(()=>state.records.some(record=>record.title==='Tagged draft') && document.querySelector('#cloud-edit'));
      const draft=state.records.find(record=>record.title==='Tagged draft');
      assert(JSON.stringify(draft.tags)===JSON.stringify(['Nature','New tag']) &&
        draft.category==='architecture' && !draft.published,'Upload metadata was not saved with the private draft.');
      assert(document.querySelector('#cloud-edit [name="tags"]').value==='Nature, New tag','Draft editor did not show saved tags.');
      assert(!document.querySelector('#cloud-edit select[name="category"]') &&
        document.querySelector('#cloud-edit input[name="category"]').value==='architecture',
      'The upload category was offered for selection again before publishing.');
      document.querySelector('#cloud-edit [name="published"]').checked=true;
      document.querySelector('#cloud-edit').requestSubmit();
      await waitFor(()=>draft.published && !document.querySelector('#cloud-edit'));
      assert(draft.category==='architecture','Publishing changed the selected category.');
    })],
    ['Tag picker checks upload migration before uploading a file',()=>fixture({admin:true,mutable:true,missingUploadTags:true},async({view,document,state})=>{
      await submitUpload(view,document,'No migration');
      await waitFor(()=>document.querySelector('#admin-message').textContent.includes('database/migrations/supabase-upload-tags.sql'));
      assert(!state.operations.some(operation=>operation.type==='upload' || operation.type==='append'),'An object was uploaded without tag migration.');
      assert(document.querySelector('#cloud-upload [name="file"]').files.length===1,'Missing migration cleared the selected file.');
    })],
    ['Tag picker treats search as navigation state and prevents exceeding the tag limit',()=>fixture({admin:true},async({view,document,state})=>{
      view.location.hash='/admin';
      await waitFor(()=>document.querySelector('#cloud-upload .tag-picker'));
      let picker=document.querySelector('#cloud-upload .tag-picker');
      picker.querySelector('.tag-search').value='Leica';
      picker.querySelector('.tag-search').dispatchEvent(new view.Event('input',{bubbles:true}));
      view.location.hash='/works';
      await waitFor(()=>document.querySelector('#photo-grid'));
      assert(state.confirmations===0,'Searching available tags incorrectly counted as an unsaved edit.');
      view.location.hash='/admin';
      await waitFor(()=>document.querySelector('#cloud-upload .tag-picker'));
      picker=document.querySelector('#cloud-upload .tag-picker');
      const input=picker.querySelector('[name="tags"]');
      input.value=Array.from({length:12},(_,index)=>'Custom '+index).join(', ');
      input.dispatchEvent(new view.Event('input',{bubbles:true}));
      const checkbox=picker.querySelector('.tag-option input[value="Leica"]');
      checkbox.click();
      assert(!checkbox.checked && !input.value.includes('Leica'),'Tag selection exceeded the limit or changed the form.');
      assert(document.querySelector('#toast').textContent.includes('12 tags'),'Tag limit did not provide feedback.');
    })],
    ['Clean admin navigation does not prompt; dirty unload is protected',()=>fixture({admin:true},async({view,document,state})=>{
      view.location.hash='/admin';
      await waitFor(()=>document.querySelector('#cloud-upload'));
      view.location.hash='/about';
      await waitFor(()=>document.querySelector('#contact'));
      assert(state.confirmations===0,'Clean form prompted.');
      view.location.hash='/admin';
      await waitFor(()=>document.querySelector('#cloud-upload'));
      document.querySelector('#cloud-upload [name="title"]').value='Unsaved';
      const event=new view.Event('beforeunload',{cancelable:true});
      view.dispatchEvent(event);
      assert(event.defaultPrevented,'Unload was not prevented.');
    })],
    ['Public reads retry a transient first load without a manual refresh',()=>fixture({failures:1},async({document,state})=>{
      await waitFor(()=>document.querySelectorAll('[data-photo]').length===2,'automatic initial retry');
      assert(state.reads===2 && !document.querySelector('#cloud-status button'),'First read did not recover cleanly.');
    })],
    ['Public reads recover after initial failure even when authentication fails',()=>fixture({failures:2,authFailure:true},async({view,document,state})=>{
      await waitFor(()=>document.querySelector('#cloud-status button'));
      assert(!document.querySelector('#photo-grid [role="status"],#clear-filters'),'The initial failure still looks pending or empty.');
      document.querySelector('#cloud-status button').click();
      await waitFor(()=>document.querySelectorAll('[data-photo]').length===2);
      assert(!document.querySelector('[data-photo="test-draft"]'),'A draft was exposed.');
      await refreshOnline(view,document,state);
    })],
    ['Admin read failure does not hide public photos',()=>fixture({admin:true,adminFailure:true},async({document})=>{
      await waitFor(()=>document.querySelectorAll('[data-photo]').length===2);
      assert(!document.querySelector('[data-photo="test-draft"]'),'A draft was exposed.');
    })],
    ['Paper Fold skips fast loads, stays briefly once shown, and does not delay slow loads',()=>fixture({cloudVariants:true,holdSignReads:true},async({view,document})=>{
      const dialog=document.querySelector('#photo-dialog');
      await waitFor(()=>document.querySelector('[data-photo="test-first"]'),'photo card');
      const card=document.querySelector('[data-photo="test-first"]');
      assert(!document.querySelector('link[href*="detail-viewer.css"]'),'Viewer styles loaded before any photo interaction.');
      card.focus();
      await waitFor(()=>document.querySelector('link[href*="detail-viewer.css"]')?.sheet,'viewer styles on keyboard focus');
      const hasLoader=stage=>stage.hasAttribute('data-loader-visible');
      const isBusy=stage=>stage.getAttribute('aria-busy')==='true';
      function open() {
        card.click();
        const stage=dialog.querySelector('.detail-image');
        assert(isBusy(stage) && !hasLoader(stage) && view.getComputedStyle(stage.querySelector('.detail-loader')).visibility==='hidden' &&
          view.getComputedStyle(stage.querySelector('img')).opacity==='0',
          'Paper Fold appeared before the delay, or the image was not marked as loading.');
        return stage;
      }
      async function finish(stage) {
        const image=stage.querySelector('img');
        image.decode=()=>Promise.resolve();
        image.dispatchEvent(new view.Event('load'));
        await Promise.resolve();
      }

      const fast=open();
      await finish(fast);
      assert(!isBusy(fast) && !hasLoader(fast),'Fast image waited for Paper Fold.');

      const started=view.performance.now();
      const brief=open();
      let shownAt, hiddenAt;
      const observer=new view.MutationObserver(()=>{
        if (hasLoader(brief)) shownAt=view.performance.now();
        else hiddenAt=view.performance.now();
      });
      observer.observe(brief,{attributes:true,attributeFilter:['data-loader-visible']});
      try {
        await waitFor(()=>shownAt!==undefined,'delayed Paper Fold');
        assert(shownAt-started>=150,'Paper Fold appeared too early.');
        await finish(brief);
        assert(isBusy(brief) && hasLoader(brief),'Paper Fold disappeared as soon as the image finished.');
        await waitFor(()=>hiddenAt!==undefined,'minimum Paper Fold display');
        assert(!isBusy(brief) && hiddenAt-shownAt>=349,'Paper Fold did not remain visible for 350 ms.');
      } finally {
        observer.disconnect();
      }

      const slow=open();
      await waitFor(()=>hasLoader(slow),'slow Paper Fold');
      await new Promise(resolve=>setTimeout(resolve,350));
      assert(isBusy(slow) && hasLoader(slow),'Paper Fold disappeared before the slow image finished.');
      await finish(slow);
      assert(!isBusy(slow) && !hasLoader(slow),'A slow image waited for another Paper Fold cycle.');

      const replaced=open();
      await waitFor(()=>hasLoader(replaced),'Paper Fold before switching');
      await finish(replaced);
      const next=replaced.querySelector('[data-step="1"]');
      assert(next,'The fixture has no next photograph.');
      next.click();
      assert(dialog.querySelector('.detail-image')!==replaced && !isBusy(replaced) && !hasLoader(replaced),
        'Switching photographs did not cancel the old Paper Fold.');
      const closed=open();
      dialog.close();
      await waitFor(()=>!isBusy(closed),'closed viewer cleanup');
      assert(!hasLoader(closed),'Closing the viewer left Paper Fold visible.');

      const thumb=card.querySelector('img');
      const sample=document.createElement('canvas');
      sample.width=120;
      sample.height=80;
      sample.getContext('2d').fillRect(0,0,120,80);
      thumb.loading='eager';
      thumb.src=sample.toDataURL();
      await thumb.decode();
      const pending=open();
      const preview=pending.querySelector('.detail-preview');
      assert(preview?.getContext('2d').getImageData(0,0,1,1).data[3]===255,'Viewer did not reuse the thumbnail pixels.');
      await new Promise(resolve=>setTimeout(resolve,200));
      assert(isBusy(pending) && !hasLoader(pending) && view.getComputedStyle(preview).opacity==='1',
        'Paper Fold obscured the preview while the display image was pending.');
      await finish(pending);
      await waitFor(()=>!preview.isConnected,'preview fade completion');
      assert(!isBusy(pending),'Viewer remained busy after the preview faded.');
      const switched=open();
      switched.querySelector('[data-step="1"]').click();
      assert(!switched.querySelector('.detail-preview'),'Switching photos did not cancel the pending preview.');
    })],
    ['Cloud image URLs are signed only for requested variants and reused until expiry',async()=>{
      const options={cloudVariants:true,previewCache:true};
      await fixture({...options,failFirstThumbnail:true},async({document,state})=>{
        await waitFor(()=>state.thumbnailFailed && document.querySelector('[data-photo="test-first"] img')?.naturalWidth,'thumbnail recovery');
        assert(state.signPaths.filter(path=>path.endsWith('-thumb.jpg')).length===2 &&
          !state.signPaths.includes(state.records[0].storage_path),'Thumbnail did not renew its failed URL before fallback.');
      });
      await fixture({...options,transientSignFailures:1},async({document,state})=>{
        await waitFor(()=>document.querySelector('.slide-open')?.dataset.homePhoto==='test-first','automatic signing retry');
        assert(state.signPaths.filter(path=>path.endsWith('-display.jpg')).length===2 &&
          !state.signPaths.includes(state.records[0].storage_path),'Transient failure skipped the display retry or requested an original.');
      });
      let previews;
      await fixture(options,async({view,document,state})=>{
        await waitFor(()=>document.querySelector('.slide-open')?.dataset.homePhoto==='test-first' && state.signPaths.length===2,'fresh preview signatures');
        view.dispatchEvent(new view.Event('pagehide'));
        previews=state.previews;
        assert(JSON.parse(previews).length===2,'Expected both requested previews to survive reload.');
      });
      await fixture({...options,previews},async({view,document,state})=>{
        await waitFor(()=>document.querySelector('.slide-open')?.dataset.homePhoto==='test-first','restored preview');
        assert(state.reads>0 && state.signReads===0,'Reload skipped metadata or signed cached previews again.');
        view.dispatchEvent(new view.Event('pagehide'));
        assert(state.previews===previews,'Reload extended the signature lifetime.');
      });
      const expired=JSON.parse(previews);
      expired.forEach(([,entry])=>{entry.expiresAt=0;});
      await fixture({...options,previews:JSON.stringify(expired)},async({state})=>{
        await waitFor(()=>state.signPaths.length===2,'renewed expired previews');
      });
      await fixture({cloudVariants:true,holdSignReads:true},async({view,document,state})=>{
      const original='00000000-0000-0000-0000-000000000002.jpg';
      const thumb=original.replace(/\.jpg$/,'-thumb.jpg');
      const display=original.replace(/\.jpg$/,'-display.jpg');
      await waitFor(()=>state.signPaths.includes(display) && state.signPaths.includes(thumb),'visible image signatures');
      assert(!state.signPaths.includes(original),'The original was signed before the photograph was opened.');
      document.querySelector('[data-photo="test-first"]').click();
      const stage=document.querySelector('#photo-detail .detail-image');
      assert(stage.querySelector('img').dataset.cloudLoading==='true','Open viewer waited for viewport observation.');
      assert(stage.getAttribute('aria-busy')==='true','Viewer did not indicate that the display image is loading.');
      const loader=stage.querySelector('.detail-loader');
      await waitFor(()=>document.querySelector('link[href*="detail-viewer.css"]')?.sheet,'viewer styles on direct open');
      await waitFor(()=>view.getComputedStyle(loader).visibility==='visible','Paper Fold loading indicator');
      assert(loader?.getAttribute('aria-hidden')==='true' && loader.querySelectorAll('.um-paper-fold .leaf').length===3 &&
        view.getComputedStyle(stage.querySelector('img')).opacity==='0',
        'Paper Fold was not shown while the photograph was hidden.');
      assert(!state.signPaths.includes(original),'Public viewer signed the unwatermarked original.');
      state.releaseSignReads();
      await waitFor(()=>stage.querySelector('.photo-unavailable') && !stage.hasAttribute('aria-busy'),'image failure placeholder');
      await waitFor(()=>view.getComputedStyle(loader).visibility==='hidden','Paper Fold hidden after image failure');
      await waitFor(()=>state.pendingSignResponses.length===0,'image signing fixtures');
      });
    }],
    ['Watermarked previews bake the watermark into public copies while preserving originals',()=>fixture({admin:true,mutable:true},async({view,document,state})=>{
      const sourceCanvas=document.createElement('canvas');
      sourceCanvas.width=640; sourceCanvas.height=480;
      const sourceContext=sourceCanvas.getContext('2d');
      sourceContext.fillStyle='#181818';
      sourceContext.fillRect(0,0,640,480);
      const sourceBlob=await new Promise(resolve=>sourceCanvas.toBlob(resolve,'image/jpeg',.95));
      const sample=new view.File([sourceBlob],'watermark-test.jpg',{type:'image/jpeg'});
      const cleanBlob=await view.compressPhoto(sample,{maxDimension:640,quality:.9,watermark:false});
      const watermarkedBlob=await view.compressPhoto(sample,{maxDimension:640,quality:.9,watermark:true});
      const decodeCorner=async blob=>{
        const image=new view.Image();
        const url=view.URL.createObjectURL(blob);
        try {
          await new Promise((resolve,reject)=>{ image.onload=resolve; image.onerror=reject; image.src=url; });
          const canvas=document.createElement('canvas');
          canvas.width=image.naturalWidth; canvas.height=image.naturalHeight;
          const context=canvas.getContext('2d');
          context.drawImage(image,0,0);
          return context.getImageData(Math.floor(canvas.width*0.5),Math.floor(canvas.height*0.8),
            Math.ceil(canvas.width*0.5),Math.ceil(canvas.height*0.2)).data;
        } finally { view.URL.revokeObjectURL(url); }
      };
      const cleanCorner=await decodeCorner(cleanBlob);
      const markedCorner=await decodeCorner(watermarkedBlob);
      let diff=0;
      for (let i=0;i<cleanCorner.length;i+=4) {
        if (Math.abs(cleanCorner[i]-markedCorner[i])+Math.abs(cleanCorner[i+1]-markedCorner[i+1])+Math.abs(cleanCorner[i+2]-markedCorner[i+2])>15) diff++;
      }
      assert(diff>20,'Watermarked copy did not draw visible watermark pixels in the bottom-right corner.');

      await submitUpload(view,document,'Watermarked upload');
      await waitFor(()=>state.records.some(record=>record.title==='Watermarked upload' && record.image_variants),'completed watermarked upload');
      const photo=state.records.find(record=>record.title==='Watermarked upload');
      const originalBlob=state.objects.get(photo.storage_path);
      const thumb=photo.storage_path.replace('.jpg','-thumb.jpg');
      const display=photo.storage_path.replace('.jpg','-display.jpg');
      const firstThumb=state.objects.get(thumb);
      const firstDisplay=state.objects.get(display);
      assert(originalBlob && firstThumb && firstDisplay,'Upload did not store original and watermarked previews.');

      state.accept=true;
      document.querySelector('[data-admin-action="watermark"]').click();
      await waitFor(()=>document.querySelector('#admin-message').textContent.includes('Watermarks applied'));
      assert(state.objects.get(photo.storage_path)===originalBlob,'Watermark regeneration modified the clean original.');
      assert(state.operations.some(op=>op.type==='remove' && op.paths.includes(display)) &&
        state.operations.some(op=>op.type==='upload' && op.path===display && !op.upsert),
        'Watermark regeneration did not replace the display preview via remove + insert.');
      assert(state.objects.get(thumb)!==firstThumb && state.objects.get(display)!==firstDisplay,
        'Watermark regeneration did not replace existing previews.');
    })],
    ['Admin version history expands to display semantic versions and release descriptions',()=>fixture({admin:true},async({view,document})=>{
      view.location.hash='/admin';
      await waitFor(()=>document.querySelector('#changelog-admin details.admin-changelog'),'admin changelog panel');
      const details=document.querySelector('#changelog-admin details.admin-changelog');
      assert(!details.open,'Version history should start collapsed.');
      const meta=details.querySelector('.admin-changelog-meta').textContent;
      assert(/^v\d+\.\d+\.\d+ · \d+$/.test(meta),'Version history summary did not show a semantic version badge.');
      details.querySelector('summary').click();
      assert(details.open,'Clicking version history summary did not expand the panel.');
      const entries=[...details.querySelectorAll('.changelog-entry')];
      assert(entries.length>=70 && entries.some(item=>item.querySelector('.changelog-version')?.textContent==='v1.0.0'),
        'Version history did not list releases down to v1.0.0.');
      assert(entries.some(item=>item.querySelector('.changelog-details li')),
        'Version history did not render commit descriptions.');
      details.querySelector('[data-changelog-filter="major-minor"]').click();
      assert(details.querySelectorAll('.metro-spur-row').length===0 && details.querySelectorAll('.metro-station').length>=20,
        'Main line filter did not hide patch spur stops.');
      details.querySelector('[data-changelog-filter="all"]').click();
      assert(details.querySelectorAll('.metro-spur-row').length>0,'All lines filter did not restore patch spur stops.');
      view.siteI18n.set('zh');
      assert(details.querySelector('.admin-changelog-title').textContent==='版本更新记录',
        'Version history heading was not localized.');
    })],
    ['Photo ratings work per photograph, persist locally, and localize',()=>fixture({},async({view,document})=>{
      await waitFor(()=>document.querySelector('[data-photo="test-first"]'),'photo card');
      document.querySelector('[data-photo="test-first"]').click();
      const dialog=document.querySelector('#photo-dialog');
      let rating=dialog.querySelector('.photo-rating');
      assert(dialog.querySelector('.rating-community-preview[hidden]'),
        'Community ratings were shown before the visitor had voted.');
      assert(rating && rating.querySelectorAll('input[type="radio"]').length===5 &&
        rating.querySelector('legend').textContent==='Rate this photograph' &&
        rating.querySelector('.photo-rating-copy').textContent==='Rate this photograph' &&
        rating.querySelector('.photo-rating-note').textContent==='One rating per photograph. You can change your score later.',
        'The accessible five-pebble rating did not start in its unrated state.');
      const secondLabel=rating.querySelector('label[data-rating="2"]');
      secondLabel.dispatchEvent(new view.PointerEvent('pointerover',{bubbles:true}));
      assert(rating.querySelector('.photo-rating-copy').textContent==='2/5 · Poor camera you have.',
        'Hovering a pebble did not preview its score.');
      secondLabel.dispatchEvent(new view.PointerEvent('pointerout',{bubbles:true}));
      assert(rating.querySelector('.photo-rating-copy').textContent==='Rate this photograph',
        'Leaving an unrated pebble did not restore the unrated prompt.');

      const descriptions=[
        'Try another hobby.',
        'Poor camera you have.',
        'Fine, just fine.',
        'Not bad.',
        'Like it.'
      ];
      for (const [index,description] of descriptions.entries()) {
        rating.querySelector(`input[value="${index+1}"]`).click();
        assert(rating.querySelector('.photo-rating-copy').textContent===`${index+1}/5 · ${description}`,
          `Rating ${index+1} did not show its requested English description.`);
        await waitFor(()=>!rating.dataset.submitting,`submitted rating ${index+1}`);
      }
      const fourth=rating.querySelector('input[value="4"]');
      fourth.click();
      await waitFor(()=>!rating.dataset.submitting,'changed photo rating');
      assert(rating.dataset.selected==='4' && rating.querySelector('.photo-rating-copy').textContent==='4/5 · Not bad.',
        'Selecting a pebble did not show the requested score and description.');
      const stored=JSON.parse(view.localStorage.getItem('jiaqi-photo-ratings'));
      assert(stored['test-first']===4,'The photo rating was not saved locally by photo ID.');
      secondLabel.dispatchEvent(new view.PointerEvent('pointerover',{bubbles:true}));
      secondLabel.dispatchEvent(new view.PointerEvent('pointerout',{bubbles:true}));
      assert(rating.dataset.selected==='4' && rating.querySelector('.photo-rating-copy').textContent==='4/5 · Not bad.',
        'Hover preview replaced the visitor’s selected rating.');

      view.siteI18n.set('zh');
      rating=dialog.querySelector('.photo-rating');
      assert(rating.querySelector('.photo-rating-copy').textContent==='4/5 · 行' &&
        rating.querySelector('legend').textContent==='为这张照片评分' &&
        rating.querySelector('.photo-rating-note').textContent==='每张照片可评一次，之后可以修改分数。',
        'The saved score or rating control did not localize to Chinese.');
      ['摄影的第一桶金是卖相机','相机问题','NPC','行','不错'].forEach((description,index)=>{
        const label=rating.querySelector(`label[data-rating="${index+1}"]`);
        label.dispatchEvent(new view.PointerEvent('pointerover',{bubbles:true}));
        assert(rating.querySelector('.photo-rating-copy').textContent===`${index+1}/5 · ${description}`,
          `Rating ${index+1} did not show its requested Chinese description.`);
      });
      view.siteI18n.set('fr');
      rating=dialog.querySelector('.photo-rating');
      assert(rating.querySelector('.photo-rating-copy').textContent==='4/5 · Pas mal.' &&
        rating.querySelector('.photo-rating-note').textContent==='Une note par photo, modifiable à tout moment.',
        'The saved score description did not localize to French.');
      [
        'Essaie un autre passe-temps.',
        'C’est la faute de l’appareil.',
        'Ça va, sans plus.',
        'Pas mal.',
        'J’aime bien.'
      ].forEach((description,index)=>{
        const label=rating.querySelector(`label[data-rating="${index+1}"]`);
        label.dispatchEvent(new view.PointerEvent('pointerover',{bubbles:true}));
        assert(rating.querySelector('.photo-rating-copy').textContent===`${index+1}/5 · ${description}`,
          `Rating ${index+1} did not show its French description.`);
      });

      dialog.querySelector('[data-step="1"]').click();
      rating=dialog.querySelector('.photo-rating');
      assert(rating.dataset.photoRating==='test-second' && rating.dataset.selected==='0' &&
        rating.querySelector('.photo-rating-copy').textContent==='Noter cette photographie',
        'A different photograph inherited another photo’s rating.');
      dialog.querySelector('[data-step="-1"]').click();
      rating=dialog.querySelector('.photo-rating');
      assert(rating.dataset.selected==='4' && rating.querySelector('input[value="4"]').checked,
        'Returning to a photograph did not restore its saved rating.');
    })],
    ['Community rating preview shows sample data after a personal rating',()=>fixture({},async({view,document})=>{
      assert(view.ratingPreviewEnabled(new URL('http://127.0.0.1/?rating-preview=1')) &&
        !view.ratingPreviewEnabled(new URL('http://127.0.0.1/')) &&
        !view.ratingPreviewEnabled(new URL('https://example.com/?rating-preview=1')),
        'The sample preview was not restricted to opted-in local hosts.');
      view.ratingPreviewEnabled=()=>true;
      await waitFor(()=>document.querySelector('[data-photo="test-first"]'),'photo card');
      document.querySelector('[data-photo="test-first"]').click();
      const dialog=document.querySelector('#photo-dialog');
      let sample=dialog.querySelector('.rating-community-preview');
      assert(sample?.hidden,'Community sample was shown before the visitor rated the photo.');
      dialog.querySelector('.photo-rating input[value="4"]').click();
      assert(!sample.hidden && sample.textContent.includes('4.4') &&
        sample.textContent.includes('12 ratings') && sample.textContent.includes('Preview · sample data, not real ratings'),
        'The community mockup did not show a clearly labelled example after rating.');
      view.frameElement.style.width='390px';
      await waitFor(()=>view.innerWidth===390,'mobile preview width');
      assert(document.documentElement.scrollWidth<=view.innerWidth &&
        sample.getBoundingClientRect().right<=view.innerWidth,
        'The community mockup overflows the mobile viewport.');
      view.siteI18n.set('zh');
      sample=dialog.querySelector('.rating-community-preview');
      assert(!sample.hidden && sample.textContent.includes('社区评分') && sample.textContent.includes('12 份评分') &&
        sample.textContent.includes('预览 · 示例数据，并非真实评分'),'The community mockup did not localize.');
      dialog.querySelector('[data-step="1"]').click();
      assert(dialog.querySelector('.rating-community-preview').hidden,
        'The community mockup was shown for an unrated photograph.');
      dialog.querySelector('[data-step="-1"]').click();
      assert(!dialog.querySelector('.rating-community-preview').hidden,
        'The community mockup did not return for a previously rated photograph.');
    })],
    ['Anonymous community ratings appear after five votes and can be changed per photograph',()=>fixture({ratingSeed:[5,4,4,3]},async({view,document,state})=>{
      await waitFor(()=>document.querySelector('[data-photo="test-first"]'),'photo card');
      document.querySelector('[data-photo="test-first"]').click();
      const dialog=document.querySelector('#photo-dialog');
      const group=dialog.querySelector('.photo-rating');
      const community=dialog.querySelector('[data-community-rating]');
      assert(community.hidden,'A visitor who has not voted saw the community result.');
      group.querySelector('input[value="4"]').click();
      await waitFor(()=>state.ratingSubmissions===1 && !community.hidden,'five-vote community result');
      assert(community.querySelector('[data-community-average]').textContent==='4.0' &&
        community.querySelector('[data-community-count]').textContent==='· 5 ratings',
        'The five-vote average or count is incorrect.');
      const voterToken=view.localStorage.getItem('jiaqi-photo-rating-voter');
      assert(/^[0-9a-f]{64}$/.test(voterToken),'The anonymous voter credential is invalid.');
      group.querySelector('input[value="2"]').click();
      await waitFor(()=>state.ratingSubmissions===2 &&
        community.querySelector('[data-community-average]').textContent==='3.6','changed community rating');
      assert(state.ratingVotes.size===5,'Changing a rating added another vote instead of replacing it.');
      dialog.querySelector('[data-step="1"]').click();
      await waitFor(()=>dialog.querySelector('h2').textContent==='Second photo','next photograph');
      assert(dialog.querySelector('[data-community-rating]').hidden,'A rating was shared between photographs.');
      dialog.querySelector('[data-step="-1"]').click();
      await waitFor(()=>dialog.querySelector('.photo-rating').dataset.selected==='2' &&
        !dialog.querySelector('[data-community-rating]').hidden,'restored anonymous rating');
      assert(view.localStorage.getItem('jiaqi-photo-rating-voter')===voterToken,
        'The anonymous credential changed between photographs.');
    })],
    ['A previously saved browser rating is automatically submitted to the community',()=>fixture({savedRating:4,ratingSeed:[5,4,4,3]},async({document,state})=>{
      await waitFor(()=>document.querySelector('[data-photo="test-first"]'),'photo card');
      document.querySelector('[data-photo="test-first"]').click();
      const dialog=document.querySelector('#photo-dialog');
      assert(!dialog.querySelector('[data-rating-submit]'),'Manual saved-rating submit button should not exist.');
      await waitFor(()=>state.ratingSubmissions===1 &&
        dialog.querySelector('[data-community-rating] [data-community-average]').textContent==='4.0',
        'auto-submitted previously saved rating');
      assert(dialog.querySelector('.photo-rating').dataset.selected==='4',
        'Auto-submitting a saved rating changed the visitor’s selected score.');
    })],
    ['Community rating remains private before five votes and can retry a failed submission',()=>fixture({ratingFailure:'first-submit'},async({view,document,state})=>{
      await waitFor(()=>document.querySelector('[data-photo="test-first"]'),'photo card');
      document.querySelector('[data-photo="test-first"]').click();
      const dialog=document.querySelector('#photo-dialog');
      const group=dialog.querySelector('.photo-rating');
      group.querySelector('input[value="5"]').click();
      const failure=group.querySelector('.photo-rating-cloud-error');
      await waitFor(()=>failure.textContent.includes('could not be submitted'),'rating submission failure');
      assert(view.localStorage.getItem('jiaqi-photo-ratings')?.includes('"test-first":5') &&
        dialog.querySelector('[data-community-rating]').hidden &&
        !group.querySelector('[data-rating-retry]').hidden,
        'A failed vote was not kept locally with a retry option.');
      group.querySelector('[data-rating-retry]').click();
      await waitFor(()=>state.ratingSubmissions===1 && !dialog.querySelector('[data-community-rating]').hidden,
        'rating retry');
      assert(dialog.querySelector('[data-community-rating] [data-community-status]').textContent.includes('five ratings'),
        'A summary was exposed before the five-vote minimum.');
    })],
    ['Missing community rating migration reports setup guidance without losing the local score',()=>fixture({ratingMissing:true},async({view,document})=>{
      await waitFor(()=>document.querySelector('[data-photo="test-first"]'),'photo card');
      document.querySelector('[data-photo="test-first"]').click();
      const group=document.querySelector('.photo-rating');
      group.querySelector('input[value="3"]').click();
      await waitFor(()=>group.querySelector('.photo-rating-cloud-error').textContent.includes('not configured'),
        'missing ratings migration notice');
      assert(view.localStorage.getItem('jiaqi-photo-ratings')?.includes('"test-first":3') &&
        !group.querySelector('[data-rating-retry]').hidden,
        'The visitor cannot recover a locally saved rating after database setup.');
    })],
    ['Community rating layout fits short desktop photo viewers without scrolling',()=>fixture({},async({view,document})=>{
      view.ratingPreviewEnabled=()=>true;
      await detailZoomFixture(view,document,3200,2000);
      const dialog=document.querySelector('#photo-dialog');
      view.frameElement.style.width='1021px';
      view.frameElement.style.height='691px';
      await waitFor(()=>view.innerWidth===1021 && view.innerHeight===691,'resized photo viewer');
      const viewport=dialog.querySelector('.detail-viewport');
      await waitFor(()=>viewport.dataset.zoomScale==='1','resized viewer fit');
      await new Promise(resolve=>view.requestAnimationFrame(()=>view.requestAnimationFrame(resolve)));
      const initialInfo=dialog.querySelector('.detail-info');
      assert(dialog.querySelector('.rating-community-preview').hidden &&
        initialInfo.scrollHeight<=initialInfo.clientHeight+1,'The unrated preview requires scrolling.');
      const zoomIn=dialog.querySelector('[data-detail-zoom="in"]');
      assert(!zoomIn.disabled,`Preview zoom unavailable (maximum ${viewport.dataset.zoomMax}).`);
      zoomIn.click();
      await waitFor(()=>Number(viewport.dataset.zoomScale)>1,'preview viewer zoom');
      const initialViewport=viewport.getBoundingClientRect();
      dialog.querySelector('.photo-rating input[value="1"]').click();
      await new Promise(resolve=>view.requestAnimationFrame(()=>view.requestAnimationFrame(resolve)));
      assert(Number(viewport.dataset.zoomScale)>1 && viewport.getBoundingClientRect().height===initialViewport.height,
        'Showing the community sample changed the zoom or image area.');
      dialog.querySelector('[data-detail-zoom="reset"]').click();
      await waitFor(()=>viewport.dataset.zoomScale==='1','preview viewer zoom reset');
      for (const language of ['en','zh','fr']) {
        view.siteI18n.set(language);
        const info=dialog.querySelector('.detail-info');
        const tags=info.querySelector('.tags');
        for (const name of ['Light and Shadow','Street','Architecture','Photography']) {
          const tag=document.createElement('a');
          tag.className='tag';
          tag.href='#/works';
          tag.textContent=`# ${name}`;
          tags.append(tag);
        }
        for (const {width,height} of [{width:1021,height:691},{width:834,height:548},{width:1280,height:720}]) {
          view.frameElement.style.width=`${width}px`;
          view.frameElement.style.height=`${height}px`;
          await waitFor(()=>view.innerWidth===width && view.innerHeight===height,'resized photo viewer');
          await new Promise(resolve=>view.requestAnimationFrame(resolve));
          assert(info.scrollHeight<=info.clientHeight+1,
            `${language} community rating requires scrolling at ${width}×${height}.`);
          const infoBounds=info.getBoundingClientRect();
          for (const element of [info.querySelector('.close-dialog'),info.querySelector('.photo-rating'),
            info.querySelector('.rating-community-preview'),info.querySelector('.source-label')]) {
            const bounds=element.getBoundingClientRect();
            assert(bounds.top>=infoBounds.top-1 && bounds.bottom<=infoBounds.bottom+1,
              `${language} viewer content is clipped at ${width}×${height}.`);
          }
          assert(info.querySelector('.close-dialog').getBoundingClientRect().height>=32,
            'The close button was compressed to fit.');
          const viewport=dialog.querySelector('.detail-viewport').getBoundingClientRect();
          const toolbar=dialog.querySelector('.detail-toolbar').getBoundingClientRect();
          assert(viewport.width>0 && viewport.height>0 && toolbar.top>=viewport.bottom-1,
            'The photograph and toolbar overlap.');
        }
      }
      view.frameElement.style.width='834px';
      view.frameElement.style.height='300px';
      await waitFor(()=>view.innerWidth===834 && view.innerHeight===300,'very short photo viewer');
      const info=dialog.querySelector('.detail-info');
      assert(view.getComputedStyle(info).overflowY==='auto' && info.scrollHeight>info.clientHeight,
        'Very short viewports should retain a scrollable fallback.');
      info.scrollTop=info.scrollHeight;
      assert(info.querySelector('.source-label').getBoundingClientRect().bottom<=info.getBoundingClientRect().bottom+1,
        'The source cannot be reached in the scrollable fallback.');
    })],
    ['A missing original leaves healthy images visible and the broken record editable',()=>fixture({admin:true,brokenImage:true},async({view,document})=>{
      await waitFor(()=>document.querySelector('[data-photo="test-second"] .photo-unavailable'));
      assert(document.querySelector('[data-photo="test-first"] img'),'A healthy image disappeared.');
      view.frameElement.style.width='320px';
      const missing=document.querySelector('[data-photo="test-second"] .photo-unavailable');
      assert(missing.getBoundingClientRect().bottom<=missing.closest('button').getBoundingClientRect().bottom+1,'Placeholder exceeds the mobile image slot.');
      await waitFor(()=>document.querySelector('#slide-counter').textContent==='01 / 01');
      document.querySelector('[data-photo="test-second"]').click();
      assert(document.querySelector('#photo-detail .photo-unavailable'),'Viewer did not explain the missing image.');
      document.querySelector('.close-dialog').click();
      view.location.hash='/admin';
      await waitFor(()=>document.querySelector('[data-edit-id="test-second"]'));
      document.querySelector('[data-edit-id="test-second"]').click();
      assert(document.querySelector('#cloud-edit [name="title"]').value==='Second photo','Broken record cannot be edited.');
      assert(document.querySelector('.admin-item .photo-unavailable'),'Admin did not mark the missing image.');
    })],
    ['Signing outages do not block metadata refresh or keep withdrawn works visible',()=>fixture({brokenImage:true,signBatchFailure:true},async({view,document,state})=>{
      view.location.hash='/works';
      await waitFor(()=>document.querySelector('[data-photo="test-second"] .photo-unavailable'));
      assert(document.querySelector('[data-photo="test-first"] img'),'Signing outage hid a healthy image.');
      assert(document.querySelector('#cloud-status button'),'Signing outage has no retry.');
      state.records[0].published=false;
      view.dispatchEvent(new view.Event('online'));
      await waitFor(()=>!document.querySelector('[data-photo="test-first"]'));
      assert(document.querySelector('[data-photo="test-second"]'),'Failed image metadata was lost.');
      await waitFor(()=>document.querySelector('[data-photo="test-second"] .photo-unavailable'),'placeholder after signing retries');
      assert(!document.querySelector('[data-photo="test-draft"]'),'A draft was exposed.');
    })],
    ['Search keeps the input node and waits for composition to finish',()=>fixture({},async({view,document})=>{
      view.location.hash='/works?tag=Leica';
      await waitFor(()=>document.querySelector('#search'));
      const input=document.querySelector('#search');
      input.focus();
      input.value='No matching photo';
      input.dispatchEvent(new view.InputEvent('input',{bubbles:true,isComposing:true}));
      assert(document.querySelectorAll('[data-photo]').length===1,'Search ran during composition.');
      input.dispatchEvent(new view.CompositionEvent('compositionend',{bubbles:true}));
      assert(document.querySelectorAll('[data-photo]').length===0,'Composition result was not searched.');
      input.value='Shanghai';
      input.dispatchEvent(new view.InputEvent('input',{bubbles:true}));
      assert(document.querySelector('#search')===input,'Search input was replaced.');
      assert(document.activeElement===input,'Search lost focus.');
      assert(document.querySelectorAll('.active-filter').length===1,'Active filters were duplicated.');
      assert(document.querySelectorAll('[data-photo]').length===1,'Search returned the wrong photos.');
    })],
    ['Refresh preserves search focus, selection, and ongoing composition when metadata changes',()=>fixture({},async({view,document,state})=>{
      view.location.hash='/works';
      await waitFor(()=>document.querySelector('#search'));
      const input=document.querySelector('#search');
      input.value='Shanghai';
      input.dispatchEvent(new view.InputEvent('input',{bubbles:true}));
      input.focus();input.setSelectionRange(2,5);
      state.records[0].title='Shanghai updated';
      view.dispatchEvent(new view.Event('online'));
      await waitFor(()=>document.querySelector('.photo-meta h3').textContent==='Shanghai updated');
      assert(document.querySelector('#search')===input,'Refresh replaced the search input.');
      assert(document.activeElement===input,'Refresh lost search focus.');
      assert(input.selectionStart===2 && input.selectionEnd===5,'Refresh lost the selection.');
      input.value='Composing text';
      input.dispatchEvent(new view.InputEvent('input',{bubbles:true,isComposing:true}));
      state.records[0].title='Shanghai updated again';
      view.dispatchEvent(new view.Event('online'));
      await waitFor(()=>document.querySelector('.photo-meta h3').textContent==='Shanghai updated again');
      assert(input.value==='Composing text' && document.activeElement===input,'Refresh disrupted composition.');
      input.dispatchEvent(new view.CompositionEvent('compositionend',{bubbles:true}));
      assert(document.querySelectorAll('[data-photo]').length===0,'Composition result was not applied.');
    })],
    ['Unchanged metadata refresh preserves the zoomed map',()=>fixture({},async({view,document,state})=>{
      view.location.hash='/map';
      await waitFor(()=>document.querySelector('.map-marker'));
      document.querySelector('[data-map-zoom="in"]').click();
      const svg=document.querySelector('#world-map');
      const bounds=svg.getAttribute('viewBox');
      await refreshOnline(view,document,state);
      assert(document.querySelector('#world-map')===svg,'Refresh recreated the map.');
      assert(svg.getAttribute('viewBox')===bounds,'Refresh reset the map zoom.');
    })],
    ['Language menu supports arrow keys and Escape with focus restoration',()=>fixture({},async({view,document})=>{
      const toggle=document.querySelector('#language-toggle');
      toggle.focus();
      toggle.dispatchEvent(new view.KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true,cancelable:true}));
      assert(document.activeElement.dataset.language==='en','ArrowDown did not open the menu.');
      document.activeElement.dispatchEvent(new view.KeyboardEvent('keydown',{key:'End',bubbles:true,cancelable:true}));
      const options=document.querySelectorAll('#language-menu [data-language]');
      assert(document.activeElement===options[options.length-1],'End did not reach the last option.');
      document.activeElement.dispatchEvent(new view.KeyboardEvent('keydown',{key:'Home',bubbles:true,cancelable:true}));
      assert(document.activeElement===options[0],'Home did not return to the first option.');
      document.activeElement.dispatchEvent(new view.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
      assert(document.querySelector('#language-menu').hidden,'Escape did not close the menu.');
      assert(document.activeElement===toggle,'Escape did not restore focus.');
    })],
    ['Carousel swipes navigate once and ignore vertical or cancelled gestures',()=>fixture({},async({view,document})=>{
      await waitFor(()=>document.querySelector('.slide-stage')?.dataset.index==='0');
      const stage=document.querySelector('.slide-stage');
      const pointer=(type,x,y)=>stage.dispatchEvent(new view.PointerEvent(type,{bubbles:true,pointerType:'touch',pointerId:1,isPrimary:true,clientX:x,clientY:y}));
      pointer('pointerdown',200,100);
      pointer('pointerup',190,220);
      assert(stage.dataset.index==='0','Vertical scrolling changed slides.');
      pointer('pointerdown',200,100);
      pointer('pointercancel',100,100);
      pointer('pointerup',100,100);
      assert(stage.dataset.index==='0','Cancelled gesture changed slides.');
      pointer('pointerdown',200,100);
      pointer('pointerup',100,105);
      stage.querySelector('[data-slide-step="1"]').click();
      await waitFor(()=>stage.dataset.index==='1');
      assert(document.querySelector('#slide-counter').textContent==='02 / 02','Swipe navigated twice.');
    })],
    ['Home interaction sorts carousel capture dates newest first without changing collection order',()=>fixture({timeline:true},async({document,state})=>{
      const expected=['month-feb','month-jan-late','month-jan-same','month-jan-early','month-dec','month-undated','month-invalid'];
      await waitFor(()=>document.querySelector('.slide-open')?.dataset.homePhoto===expected[0],'newest carousel photograph');
      const selected=[...document.querySelectorAll('[data-photo]')].map(item=>item.dataset.photo);
      assert(selected.length===6 && new Set(selected).size===6 && selected.every(id=>expected.includes(id)),
        'Home selected-work grid did not pick 6 unique published photographs.');
      document.querySelector('.slide-open').click();
      for (const [index,id] of expected.entries()) {
        assert(document.querySelector('.detail-info h2').textContent===state.records.find(photo=>photo.id===id).title,'Carousel viewer capture-date order is incorrect.');
        if (index<expected.length-1) document.querySelector('[data-step="1"]').click();
      }
      document.querySelector('.close-dialog').click();
      for (const id of expected.slice(1)) {
        document.querySelector('.slide-controls [data-slide-step="1"]').click();
        await waitFor(()=>document.querySelector('.slide-open').dataset.homePhoto===id,'capture-date carousel step');
      }
      assert(JSON.stringify([...document.querySelectorAll('[data-photo]')].map(item=>item.dataset.photo))===JSON.stringify(selected),
        'Carousel stepping changed the selected-work grid.');
      assert(document.querySelector('#slide-counter').textContent==='07 / 07','Private draft entered carousel order.');
    })],
    ['Home interaction opens the displayed photo and preserves viewer order and localization',()=>fixture({},async({view,document,state})=>{
      await waitFor(()=>document.querySelector('.slide-open')?.dataset.homePhoto==='test-first' && !document.querySelector('.slide-open').disabled,'home photo button');
      document.querySelector('.slide-open').click();
      assert(document.querySelector('#photo-dialog').open && document.querySelector('.detail-info h2').textContent==='Shanghai street','Home main image did not open its photograph.');
      document.querySelector('[data-step="1"]').click();
      assert(document.querySelector('.detail-info h2').textContent==='Second photo','Home viewer did not use carousel order.');
      state.records[0].title='Updated first photo';
      await refreshOnline(view,document,state);
      assert(document.querySelector('#photo-dialog').dataset.sequence==='carousel','Refresh changed the home viewer sequence.');
      assert(document.querySelector('.detail-info h2').textContent==='Second photo','Refresh changed the open photograph.');
      document.querySelector('#photo-dialog').dispatchEvent(new view.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
      assert(!document.querySelector('#photo-dialog').open,'Escape did not close the home viewer.');
      view.siteI18n.set('zh');
      await waitFor(()=>!document.querySelector('.slide-open').disabled,'localized home photo button');
      assert(document.querySelector('.slide-open').getAttribute('aria-label').startsWith('查看照片: '),'Home button label was not localized.');
    })],
    ['Weekly update shows this week’s published photographs once and remains manually accessible',()=>fixture({weeklyUpdate:true},async({view,document,state})=>{
      const dialog=document.querySelector('#weekly-update-dialog');
      await waitFor(()=>dialog.open,'weekly update');
      const cards=[...dialog.querySelectorAll('.weekly-update-card')];
      assert(cards.length===1 && cards[0].querySelector('[data-photo]').dataset.photo==='test-first',
        'The update included a prior-week photo or an unpublished draft.');
      assert(cards[0].querySelector('p').textContent.includes('Shanghai'),'The update omitted the photograph location.');
      assert(document.querySelector('.home-section-title [data-weekly-update]'),'The home section does not provide a discreet update entry.');
      assert(document.querySelectorAll('.site-header [data-nav]').length===4,'The update added a top-level navigation item.');
      view.siteI18n.set('zh');
      assert(dialog.querySelector('#weekly-update-title').textContent==='本周影像' &&
        document.querySelector('[data-weekly-update]').textContent.includes('本周动态'),
        'The weekly update did not follow the selected language.');
      view.siteI18n.set('en');
      view.frameElement.style.width='360px';
      await waitFor(()=>view.innerWidth===360,'responsive weekly update');
      assert(dialog.getBoundingClientRect().right<=view.innerWidth &&
        document.documentElement.scrollWidth<=view.innerWidth,'The weekly update overflows a narrow viewport.');
      view.frameElement.style.width='1280px';
      await waitFor(()=>view.innerWidth===1280,'restored weekly update viewport');
      dialog.querySelector('[data-weekly-update-close]').click();
      assert(!dialog.open,'The close button did not dismiss the weekly update.');
      await refreshOnline(view,document,state);
      assert(!dialog.open,'The update appeared again after being dismissed this week.');
      document.querySelector('[data-weekly-update]').click();
      assert(dialog.open,'The weekly update entry did not reopen the update.');
      dialog.querySelector('[data-photo="test-first"]').click();
      assert(!dialog.open && document.querySelector('#photo-dialog').open &&
        document.querySelector('#photo-dialog-title').textContent==='Shanghai street',
        'Selecting an update photograph did not open its detail viewer.');
    })],
    ['Home interaction keeps the visible photo clickable until the next image finishes loading',()=>fixture({delayDisplay:true},async({view,document,state})=>{
      await waitFor(()=>document.querySelector('.slide-open')?.dataset.homePhoto==='test-first' && state.releaseDisplay,'delayed neighbor display');
      const button=document.querySelector('.slide-open');
      const stage=document.querySelector('.slide-stage');
      const loader=stage.querySelector('.slide-loader');
      const sand=loader?.querySelector('.um-sand-turn');
      assert(sand && loader.getAttribute('aria-hidden')==='true' && view.getComputedStyle(loader).visibility==='hidden',
        'Carousel Sand Turn did not start hidden after loading.');
      document.querySelector('.slide-controls [data-slide-step="1"]').click();
      assert(stage.getAttribute('aria-busy')==='true' && view.getComputedStyle(loader).visibility==='visible' &&
        sand.getAnimations({subtree:true}).length===4,'Carousel Sand Turn did not animate while loading.');
      assert(button.dataset.homePhoto==='test-first','Loading changed the button before the picture.');
      button.click();
      assert(document.querySelector('.detail-info h2').textContent==='Shanghai street','Click during loading opened the wrong photo.');
      document.querySelector('.close-dialog').click();
      state.releaseDisplay();
      await waitFor(()=>button.dataset.homePhoto==='test-second','incoming photograph');
      await waitFor(()=>stage.getAttribute('aria-busy')==='false','carousel loading completed');
      assert(view.getComputedStyle(loader).visibility==='hidden' && sand.getAnimations({subtree:true}).length===4 &&
        sand.getAnimations({subtree:true}).every(animation=>animation.playState==='paused'),
        'Carousel loader remained visible or its reusable animations were cancelled.');
      button.click();
      assert(document.querySelector('.detail-info h2').textContent==='Second photo','Click after loading did not open the new photo.');
    })],
    ['Home interaction preloads the next display copy after opening a wide viewer',()=>fixture({width:390,delayDisplay:true},async({view,document,state})=>{
      await waitFor(()=>document.querySelector('.slide-preview-next img')?.naturalWidth,'mobile thumbnail');
      Object.defineProperty(view.navigator,'connection',{value:{effectiveType:'4g'}});
      view.frameElement.style.width='1280px';
      await waitFor(()=>view.matchMedia('(min-width: 701px)').matches,'wide viewport');
      assert(!state.releaseDisplay,'Neighbor already requested before opening the viewer.');
      document.querySelector('.slide-open').click();
      await waitFor(()=>state.releaseDisplay,'next viewer display preload');
      assert(!document.querySelector('.detail-image').hasAttribute('aria-busy'),'Preload blocked the current photo.');
      state.releaseDisplay();
    })],
    ['HD viewer bounds a stalled image and retries without closing the dialog',()=>fixture({largeCollection:true,cloudPair:true,previewCache:true,holdSignReads:true},async({view,document,state})=>{
      view.location.hash='/works';
      await waitFor(()=>document.querySelector('.photo-month [data-photo="batch-7"]'),'cloud display card');
      const original=view.setTimeout;
      let expire;
      view.setTimeout=(callback,delay,...args)=>{
        if (delay===22000) expire=callback;
        return original.call(view,callback,delay,...args);
      };
      try {
        document.querySelector('[data-photo="batch-7"]').click();
        await waitFor(()=>expire && state.signPaths.some(path=>path.endsWith('007-display.jpg')),'stalled display');
        expire();
      } finally { view.setTimeout=original; }
      const retry=document.querySelector('#photo-dialog[open] .photo-unavailable button');
      assert(retry && !document.querySelector('#photo-detail [aria-busy="true"]'),'Timeout left the viewer busy or without a retry action.');
      state.releaseSignReads();
      retry.click();
      await waitFor(()=>document.querySelector('#photo-dialog[open] .detail-image:not([aria-busy]) img')?.naturalWidth,'in-dialog retry');
      assert(document.querySelector('#photo-detail img').dataset.cloudPhoto==='batch-7','Retry opened a different photograph.');
    })],
    ['Home interaction replaces stranded signatures after reconnect',()=>fixture({cloudVariants:true,previewCache:true,holdSignReads:true},async({view,document,state})=>{
      await waitFor(()=>state.pendingSignResponses.length && document.querySelector('.slideshow'),'blocked initial signature');
      const releaseOld=state.pendingSignResponses.shift();
      state.offline=true;
      view.dispatchEvent(new view.Event('offline'));
      await waitFor(()=>document.querySelector('#cloud-status button'),'interrupted display');
      state.offline=false;
      view.dispatchEvent(new view.Event('online'));
      await waitFor(()=>state.signPaths.filter(path=>path.endsWith('-display.jpg')).length===2,'fresh display signing');
      releaseOld();
      await new Promise(resolve=>setTimeout(resolve,20));
      assert(!document.querySelector('.slide-open')?.dataset.homePhoto,'Obsolete signing response painted after reconnect.');
      state.releaseSignReads();
      await waitFor(()=>document.querySelector('.slide-open')?.dataset.homePhoto==='test-first','reconnected display');
      assert(!state.signPaths.includes(state.records[0].storage_path),'Network interruption requested the original.');
    })],
    ['Home interaction gives the display priority over local and cloud cards',async()=>{
      for (const [width,scroll] of [[390,false],[390,true],[1280,false],[1280,true]]) {
        await fixture({width,cloudVariants:true,previewCache:true,holdSignReads:true},async({view,document,state})=>{
          await waitFor(()=>state.signPaths.length && document.querySelector('#photo-grid img'),'first display request');
          const local=document.querySelector('[data-photo="test-second"] img');
          assert(state.signPaths.length===1 && state.signPaths[0].endsWith('-display.jpg') && !local.hasAttribute('src'),
            'A grid thumbnail competed with the full display image.');
          if (scroll) view.dispatchEvent(new view.Event('scroll'));
          else state.releaseSignReads();
          await waitFor(()=>local.hasAttribute('src') && state.signPaths.some(path=>path.endsWith('-thumb.jpg')),'released cards');
          if (scroll) state.releaseSignReads();
          await waitFor(()=>document.querySelector('.slide-open')?.dataset.homePhoto==='test-first','full display');
        });
      }
    }],
    ['Home interaction on a narrow screen defers the neighboring display image until requested',()=>fixture({width:390,delayDisplay:true},async({document,state})=>{
      await waitFor(()=>document.querySelector('.slide-open')?.dataset.homePhoto==='test-first','first mobile carousel image');
      await waitFor(()=>document.querySelector('.slide-preview-next img')?.naturalWidth,'mobile thumbnail');
      assert(!state.releaseDisplay,'The mobile carousel decoded the neighboring display image before it was requested.');
      document.querySelector('.slide-controls [data-slide-step="1"]').click();
      await waitFor(()=>state.releaseDisplay,'requested mobile display image');
      state.releaseDisplay();
      await waitFor(()=>document.querySelector('.slide-open')?.dataset.homePhoto==='test-second','second mobile carousel image');
    })],
    ['Carousel hides stale previews until the new neighbor loads or fails',async()=>{
      for (const [direction,fail] of [[1,false],[-1,true]]) {
        await fixture({width:390},async({view,document})=>{
          await waitFor(()=>document.querySelector('.slide-open')?.dataset.homePhoto==='test-first' &&
            document.querySelector('.slide-preview-next img')?.naturalWidth,'initial carousel');
          const preload=view.preloadPhoto;
          let release;
          view.preloadPhoto=(photo,variant,...args)=>{
            if (photo.id==='test-first' && variant==='thumb') {
              return new Promise((resolve,reject)=>{
                release=()=>fail ? reject(new view.DOMException('Thumbnail unavailable','EncodingError')) :
                  preload(photo,variant,...args).then(resolve,reject);
              });
            }
            return preload(photo,variant,...args);
          };
          const selector=direction===1?'.slide-preview-next':'.slide-preview-prev';
          const preview=document.querySelector(selector);
          const oldImage=preview.querySelector('img');
          document.querySelector(`.slide-controls [data-slide-step="${direction}"]`).click();
          await waitFor(()=>document.querySelector('.slide-open').dataset.homePhoto==='test-second' && release,'pending neighbor');
          assert(preview.hidden,'The old neighbor remained visible beside the new main photo.');
          release();
          if (fail) {
            await new Promise(resolve=>setTimeout(resolve,50));
            assert(preview.hidden,'A failed thumbnail left the stale preview visible.');
          } else {
            await waitFor(()=>!preview.hidden && preview.querySelector('img')!==oldImage,'updated neighbor');
          }
        });
      }
    }],
    ['Carousel hides an incorrect outgoing preview after rapid steps',()=>fixture({width:390,carouselThird:true},async({view,document})=>{
      await waitFor(()=>document.querySelector('.slide-open')?.dataset.homePhoto==='test-first' &&
        document.querySelector('.slide-preview-next img')?.naturalWidth,'initial carousel');
      const preload=view.preloadPhoto;
      let releaseDisplay;
      let releaseThumb;
      view.preloadPhoto=(photo,variant,...args)=>{
        if (photo.id==='test-second' && variant==='display') {
          return new Promise((resolve,reject)=>{releaseDisplay=()=>preload(photo,variant,...args).then(resolve,reject);});
        }
        if (photo.id==='test-second' && variant==='thumb') {
          return new Promise((resolve,reject)=>{releaseThumb=()=>preload(photo,variant,...args).then(resolve,reject);});
        }
        return preload(photo,variant,...args);
      };
      const next=document.querySelector('.slide-controls [data-slide-step="1"]');
      next.click();
      next.click();
      await waitFor(()=>document.querySelector('.slide-open').dataset.homePhoto==='test-third' && releaseThumb,'skipped carousel slide');
      const preview=document.querySelector('.slide-preview-prev');
      assert(preview.hidden,'The outgoing main image was reused as the wrong neighbor.');
      releaseThumb();
      await waitFor(()=>!preview.hidden,'correct previous neighbor');
      releaseDisplay();
      await new Promise(resolve=>setTimeout(resolve,50));
      assert(document.querySelector('.slide-open').dataset.homePhoto==='test-third','An obsolete request changed the main photo.');
    })],
    ['Home interaction excludes unavailable originals from carousel viewing without hiding their cards',()=>fixture({brokenImage:true},async({document})=>{
      await waitFor(()=>document.querySelector('.slide-open')?.dataset.homePhoto==='test-first','single available carousel photo');
      await waitFor(()=>document.querySelector('[data-photo="test-second"] .photo-unavailable'),'failed original verification');
      document.querySelector('.slide-open').click();
      assert(document.querySelector('.detail-info .eyebrow').textContent.includes('01 / 01'),'Unavailable original was added to carousel viewer order.');
      assert(!document.querySelector('.detail-arrow'),'Single-photo carousel viewer has unnecessary arrows.');
      document.querySelector('.close-dialog').click();
      document.querySelector('[data-photo="test-second"]').click();
      assert(document.querySelector('#photo-detail .photo-unavailable'),'Unavailable home grid card could not open its metadata.');
      assert(document.querySelector('.detail-info .eyebrow').textContent.includes('02 / 02'),'Grid card did not restore collection order.');
    })],
    ['Home interaction auto-advances the carousel every 6 seconds and pauses on hover or open dialog',()=>fixture({},async({view,document})=>{
      Object.defineProperty(document,'hidden',{value:false,configurable:true});
      await waitFor(()=>document.querySelector('.slide-stage')?.dataset.index==='0' &&
        document.querySelector('.slide-stage').getAttribute('aria-busy')==='false','initial carousel slide');
      const slideshow=document.querySelector('.slideshow');
      const originalSetTimeout=view.setTimeout;
      const originalClearTimeout=view.clearTimeout;
      let autoplayCallback=null;
      let autoplayId=0;
      let nextId=90000;
      view.setTimeout=(fn,delay,...args)=>{
        if (delay===6000) {
          autoplayCallback=fn;
          autoplayId=++nextId;
          return autoplayId;
        }
        return originalSetTimeout(fn,delay,...args);
      };
      view.clearTimeout=id=>{
        if (id && id===autoplayId) { autoplayCallback=null; autoplayId=0; return; }
        return originalClearTimeout(id);
      };
      try {
        slideshow.dispatchEvent(new view.MouseEvent('mouseenter'));
        assert(!autoplayCallback,'Hovering the carousel did not clear autoplay.');
        slideshow.dispatchEvent(new view.MouseEvent('mouseleave'));
        assert(typeof autoplayCallback==='function','Leaving the carousel did not schedule 6s autoplay.');
        const advance=autoplayCallback;
        autoplayCallback=null;
        advance();
        await waitFor(()=>document.querySelector('.slide-stage').dataset.index==='1' &&
          document.querySelector('.slide-stage').getAttribute('aria-busy')==='false','auto-advanced slide');
        assert(typeof autoplayCallback==='function','Autoplay did not reschedule after advancing.');
        document.querySelector('.slide-open').click();
        assert(document.querySelector('#photo-dialog').open && !autoplayCallback,'Opening the detail viewer did not pause autoplay.');
        document.querySelector('#photo-dialog .close-dialog').click();
        await waitFor(()=>!document.querySelector('#photo-dialog').open && typeof autoplayCallback==='function','resumed autoplay after closing dialog');
      } finally {
        view.setTimeout=originalSetTimeout;
        view.clearTimeout=originalClearTimeout;
      }
    })],
    ['Contact interaction validates and submits private inquiries without exposing personal accounts',()=>fixture({},async({view,document,state})=>{
      view.location.hash='/about';
      await waitFor(()=>document.querySelector('#contact-form'),'contact form');
      assert(!document.querySelector('.contact-list'),'Personal contact links should be hidden.');
      assert(!document.querySelector('[data-copy-account]'),'Personal account copy buttons should be hidden.');
      const form=document.querySelector('#contact-form');
      form.elements.name.value='Jiaqi Visitor';
      form.elements.email.value='not-an-email';
      form.elements.message.value='Hello!';
      form.requestSubmit();
      await waitFor(()=>document.querySelector('[data-contact-status]').textContent.includes('valid email'),'invalid email status');
      assert(state.contactInquiries.length===0,'Invalid email submitted an inquiry.');
      form.elements.email.value='visitor@example.com';
      form.elements.subject.value='Print inquiry';
      form.requestSubmit();
      await waitFor(()=>document.querySelector('[data-contact-status]').textContent.includes('Message received'),'submission confirmation');
      assert(state.contactInquiries.length===1,'Submitted contact inquiry was not recorded.');
      assert(form.elements.name.value==='' && form.elements.email.value==='' && form.elements.message.value==='','Contact form did not reset after submission.');
      view.siteI18n.set('zh');
      assert(document.querySelector('#contact-form button[type="submit"]').textContent.includes('发送私信'),'Contact submit button was not localized.');
    })],
    ['Contact interaction admin inbox lists, marks read, and deletes private inquiries',()=>fixture({admin:true,mutable:true,contactInquiries:true},async({view,document,state})=>{
      view.location.hash='/admin';
      await waitFor(()=>document.querySelectorAll('#contact-admin .contact-admin-entry').length===1,'unread contact inquiry');
      assert(document.querySelector('#contact-admin .contact-admin-meta a').getAttribute('href').startsWith('mailto:alice%40example.com'),'Reply mailto link is incorrect.');
      document.querySelector('[data-contact-admin-action="mark-read"]').click();
      await waitFor(()=>document.querySelectorAll('#contact-admin .contact-admin-entry').length===0,'marked read disappears from unread');
      document.querySelector('[data-contact-mode="all"]').click();
      await waitFor(()=>document.querySelectorAll('#contact-admin .contact-admin-entry').length===2,'all contact inquiries');
      state.accept=true;
      document.querySelector('[data-contact-admin-action="delete"]').click();
      await waitFor(()=>document.querySelectorAll('#contact-admin .contact-admin-entry').length===1,'deleted contact inquiry');
    })],
    ['Contact interaction reports missing contact migration without breaking admin',()=>fixture({admin:true,contactMissing:true},async({view,document})=>{
      view.location.hash='/admin';
      await waitFor(()=>document.querySelector('[data-contact-admin-status]')?.textContent.includes('Database update required'),'missing contact migration notice');
      assert(document.querySelector('#cloud-upload'),'Missing contact migration blocked photo administration.');
    })],
    ['Monthly view batches long groups, keeps totals and cancels obsolete cards',()=>fixture({largeCollection:true},async({view,document})=>{
      const firstBatch=new Promise(resolve=>{
        const observer=new view.MutationObserver(()=>{
          const cards=document.querySelectorAll('.photo-month .photo-card');
          if (!cards.length) return;
          observer.disconnect();
          resolve(cards.length);
        });
        observer.observe(document.querySelector('#main'),{subtree:true,childList:true});
      });
      view.location.hash='/works';
      await waitFor(()=>document.querySelector('.photo-month'),'monthly batch');
      assert(await firstBatch<47,'All cards were built synchronously.');
      assert(document.querySelector('.photo-month-heading>span').textContent==='47 photographs','Partial monthly count.');
      await waitFor(()=>document.querySelectorAll('.photo-month .photo-card').length===47,'remaining cards');
      const ids=[...document.querySelectorAll('.photo-month [data-photo]')].map(button=>button.dataset.photo);
      assert(ids.every((id,i)=>id===`batch-${i}`),'Batches changed ordering or duplicated cards.');
      view.location.hash='/works?view=location';
      await waitFor(()=>document.querySelectorAll('[data-location] .photo-card').length===47,'location batches');
      assert(document.querySelectorAll('.photo-month[data-location]').length===2 && document.querySelector('[data-location="Paris"] .photo-month-heading>span').textContent==='31 photographs','Location group split at batch boundary.');
      const search=document.querySelector('#search');
      for (const value of ['Work','Work 46']) {
        search.value=value;
        search.dispatchEvent(new view.Event('input',{bubbles:true}));
      }
      await new Promise(resolve=>view.requestAnimationFrame(()=>view.requestAnimationFrame(resolve)));
      assert(document.querySelectorAll('.photo-card').length===1 && document.querySelector('[data-photo="batch-46"]'),'Old batch leaked through the new filter.');
    })],
    ['HD viewer signs the pair together and adopts the predicted display',()=>fixture({largeCollection:true,cloudPair:true,previewCache:true,width:1100},async({view,document,state})=>{
      Object.defineProperty(view.navigator,'connection',{value:{effectiveType:'4g',saveData:false}});
      view.location.hash='/works';
      await waitFor(()=>document.querySelector('.photo-month [data-photo="batch-7"]'),'cloud pair');
      document.querySelector('[data-photo="batch-7"]').click();
      await waitFor(()=>state.predicted?.naturalWidth,'predicted display');
      assert(state.signBatches.some(paths=>paths.some(path=>path.endsWith('007-display.jpg')) &&
        paths.some(path=>path.endsWith('008-display.jpg'))),'Neighbor signing waited for the current download.');
      document.querySelector('.detail-arrow.next').click();
      const displayed=document.querySelector('#photo-detail img');
      assert(displayed===state.predicted && displayed.dataset.cloudPhoto==='batch-8' && displayed.alt==='Work 8' &&
        displayed.fetchPriority==='high' && !displayed.draggable,'Prepared image was discarded or lost its viewer attributes.');
      assert(!state.signPaths.some(path=>path.endsWith('007.jpg') || path.endsWith('008.jpg')),'Viewer signed an original.');
      document.querySelector('#photo-dialog').close();
      await waitFor(()=>!document.querySelector('#photo-detail img'),'pair cleanup');
      state.predicted=null;
      document.querySelector('[data-photo="batch-7"]').click();
      await waitFor(()=>state.predicted?.naturalWidth,'second prediction');
      const now=view.Date.now();
      view.Date.now=()=>now+301000;
      document.querySelector('.detail-arrow.next').click();
      assert(document.querySelector('#photo-detail img')!==state.predicted,'An expired prediction was reused.');
      await waitFor(()=>state.signPaths.filter(path=>path.endsWith('008-display.jpg')).length===2,'fresh display signature');
    })],
    ['Mobile detail preloads only in the last direction and respects slow connections',()=>fixture({width:390,largeCollection:true},async({view,document,state})=>{
      const connection={effectiveType:'4g',saveData:false};
      Object.defineProperty(view.navigator,'connection',{value:connection});
      view.location.hash='/works';
      await waitFor(()=>document.querySelector('.photo-month [data-photo="batch-1"]'),'first Works batch');
      const open=async selector=>{
        document.querySelector(selector).click();
        await waitFor(()=>document.querySelector('#photo-dialog[open] .detail-image:not([aria-busy]) img')?.naturalWidth,'viewer image');
        await new Promise(resolve=>view.requestAnimationFrame(()=>view.requestAnimationFrame(resolve)));
      };
      state.preloads.length=0;
      await open('[data-photo="batch-1"]');
      assert(!state.preloads.some(path=>path.endsWith('-display.jpg')),'Phone requested a neighbor on first open.');
      await open('.detail-arrow.next');
      assert(state.preloads.at(-1)?.endsWith('L1000040.jpg-display.jpg'),'Forward neighbor was not prepared.');
      await open('.detail-arrow.prev');
      assert(state.preloads.at(-1)?.endsWith('L1000209.jpg-display.jpg'),'Reverse neighbor was not prepared.');
      state.preloads.length=0;
      connection.saveData=true;
      await open('.detail-arrow.next');
      connection.saveData=false;
      connection.effectiveType='3g';
      await open('.detail-arrow.prev');
      assert(!state.preloads.some(path=>path.includes('Leica_Photo/')),'Restricted connection requested a neighbor.');
      document.querySelector('#photo-dialog').close();
      await waitFor(()=>!document.querySelector('#photo-detail img'),'closed detail release');
    })],
    ['Monthly view is the default Works view and switches cleanly with By location',()=>fixture({timeline:true},async({view,document})=>{
      const original=['month-jan-late','month-dec','month-undated','month-jan-early','month-feb','month-invalid','month-jan-same'];
      const ids=()=>[...document.querySelectorAll('[data-photo]')].map(button=>button.dataset.photo);
      view.location.hash='/works';
      await waitFor(()=>document.querySelector('[data-collection-view="months"]') && document.querySelectorAll('.photo-month').length===4);
      assert(!document.querySelector('[data-collection-view="default"]'),'Default order button should be removed.');
      assert(document.querySelector('[data-collection-view="months"]').getAttribute('aria-pressed')==='true','By month is not active by default.');
      assert(document.querySelector('[data-collection-view="location"]').getAttribute('aria-pressed')==='false','By location should start inactive.');
      assert(document.querySelectorAll('[data-nav]').length===4,'A fifth navigation tab was added.');
      assert(JSON.stringify([...document.querySelectorAll('.photo-month')].map(group=>group.dataset.month))===JSON.stringify(['2026-02','2026-01','2025-12','unspecified']),'Months are not newest-first with undated last.');
      assert(JSON.stringify(ids())===JSON.stringify(['month-feb','month-jan-late','month-jan-same','month-jan-early','month-dec','month-undated','month-invalid']),'Date or same-day order is incorrect.');
      document.querySelector('[data-photo="month-feb"]').click();
      document.querySelector('[data-step="1"]').click();
      assert(document.querySelector('.detail-info h2').textContent==='January late','Viewer order differs from monthly order.');
      document.querySelector('.close-dialog').click();
      document.querySelector('[data-collection-view="location"]').click();
      await waitFor(()=>document.querySelector('[data-location]') && !document.querySelector('#date-order'));
      assert(document.querySelector('[data-collection-view="location"]').getAttribute('aria-pressed')==='true','By location did not activate.');
      const locationGroups=[...document.querySelectorAll('[data-location]')].map(group=>group.dataset.location);
      assert(locationGroups.length>0 && locationGroups.every((place,index)=>index===0 || place==='unspecified' || locationGroups[index-1].localeCompare(place,undefined,{sensitivity:'base'})<=0),
        'Location groups are not sorted alphabetically with unspecified last.');
      document.querySelector('[data-collection-view="months"]').click();
      await waitFor(()=>document.querySelectorAll('.photo-month[data-month]').length===4 && document.querySelector('#date-order'));
      view.location.hash='/?view=months';
      await waitFor(()=>document.querySelector('.slideshow'));
      assert(!document.querySelector('.collection-view'),'Home gained a collection view control.');
      const homeIds=ids();
      assert(homeIds.length===6 && new Set(homeIds).size===6 && homeIds.every(id=>original.includes(id)),
        'Home selected-work grid did not show 6 unique published photographs.');
    })],
    ['Oldest-first monthly links and localized month labels preserve exact calendar months',()=>fixture({timeline:true},async({view,document})=>{
      view.location.hash='/works?view=months&order=oldest';
      await waitFor(()=>document.querySelectorAll('.photo-month').length===4);
      assert(document.querySelector('.photo-month').dataset.month==='2025-12','Direct URL did not restore oldest-first.');
      const ids=[...document.querySelectorAll('[data-photo]')].map(button=>button.dataset.photo);
      assert(JSON.stringify(ids)===JSON.stringify(['month-dec','month-jan-early','month-jan-late','month-jan-same','month-feb','month-undated','month-invalid']),'Oldest-first or undated order is incorrect.');
      for (const [language,label,undated] of [['en','February 2026','Date not specified'],['zh','2026年2月','未注明日期'],['fr','février 2026','Date non renseignée']]) {
        view.siteI18n.set(language);
        assert(document.querySelector('[data-month="2026-02"] h2').textContent===label,'Month label was shifted or not localized.');
        assert(document.querySelector('[data-month="unspecified"] h2').textContent===undated,'Undated label was not localized.');
        assert(document.querySelector('[data-month="2026-02"] time').getAttribute('datetime')==='2026-02','Machine-readable month is missing.');
      }
      assert(!document.querySelector('[data-photo="month-draft"]'),'A future draft appeared in the timeline.');
      document.querySelector('#date-order').value='newest';
      document.querySelector('#date-order').dispatchEvent(new view.Event('change',{bubbles:true}));
      await waitFor(()=>document.querySelector('.photo-month').dataset.month==='2026-02');
    })],
    ['Timeline mode survives category, tag, location, search and clear-filter actions',()=>fixture({timeline:true},async({view,document})=>{
      view.location.hash='/works?view=months';
      await waitFor(()=>document.querySelector('.photo-month'),'initial monthly view');
      view.location.hash=document.querySelector('.categories a[href^="#/category/street"]').getAttribute('href');
      await waitFor(()=>document.querySelector('.category-link.active')?.getAttribute('href').startsWith('#/category/street'),'timeline category rendering');
      assert(view.location.hash.includes('view=months'),'Category change discarded the view.');
      const tag=document.querySelector('#tag-filter');
      tag.value='Leica';tag.dispatchEvent(new view.Event('change',{bubbles:true}));
      await waitFor(()=>!tag.isConnected && document.querySelector('#tag-filter').value==='Leica','timeline tag rendering');
      document.querySelector('#location-filter > summary').click();
      document.querySelector('[data-filter-country="CN"]').closest('.location-country').querySelector('summary').click();
      document.querySelector('[data-filter-country="CN"]:not([data-filter-place])').click();
      await waitFor(()=>new URLSearchParams(view.location.hash.split('?')[1]).get('country')==='CN' && document.querySelector('.location-filter-value').textContent==='China','timeline country rendering');
      document.querySelector('#location-filter > summary').click();
      document.querySelector('[data-filter-place="Shanghai"]').closest('.location-country').querySelector('summary').click();
      document.querySelector('[data-filter-place="Shanghai"]').click();
      await waitFor(()=>document.querySelector('.location-filter-value')?.textContent==='Shanghai','timeline location rendering');
      assert(view.location.hash.includes('view=months'),'Tag or location change discarded the monthly view.');
      const input=document.querySelector('#search');
      input.value='January early';input.dispatchEvent(new view.InputEvent('input',{bubbles:true}));
      assert(document.querySelectorAll('[data-photo]').length===1 && document.querySelector('.photo-month').dataset.month==='2026-01','Search did not filter the monthly groups.');
      input.value='No matching photo';input.dispatchEvent(new view.InputEvent('input',{bubbles:true}));
      assert(!document.querySelector('.photo-month') && document.querySelector('.empty-state'),'Empty monthly results are incorrect.');
      document.querySelector('#clear-filters').click();
      await waitFor(()=>document.querySelectorAll('[data-photo]').length===7,'cleared timeline filters');
      assert(view.location.hash==='#/works?view=months','Clear filters discarded the monthly view or retained a filter.');
    })],
    ['Capture-date refresh updates month groups without interrupting composition',()=>fixture({timeline:true},async({view,document,state})=>{
      view.location.hash='/works?view=months';
      await waitFor(()=>document.querySelector('.photo-month'));
      const input=document.querySelector('#search');
      input.value='January';input.dispatchEvent(new view.InputEvent('input',{bubbles:true}));
      input.focus();input.value='Still composing';
      input.dispatchEvent(new view.InputEvent('input',{bubbles:true,isComposing:true}));
      state.records[0].taken_on='2026-03-01';
      state.records[0].edit_version++;
      view.dispatchEvent(new view.Event('online'));
      await waitFor(()=>document.querySelector('[data-month="2026-03"]'));
      assert(document.querySelector('#search')===input && document.activeElement===input,'Monthly refresh replaced or blurred search.');
      assert(input.value==='Still composing','Monthly refresh replaced composition text.');
      input.dispatchEvent(new view.CompositionEvent('compositionend',{bubbles:true}));
      assert(!document.querySelector('[data-photo]'),'Composition result was not searched.');
    })],
    ['Missing capture dates never fall back to upload dates',()=>fixture({timeline:true,undated:true},async({view,document})=>{
      view.location.hash='/works?view=months&order=oldest';
      await waitFor(()=>document.querySelector('.photo-month'));
      assert(document.querySelectorAll('.photo-month').length===1 && document.querySelector('.photo-month').dataset.month==='unspecified','Upload timestamps were used as capture dates.');
      assert(document.querySelectorAll('[data-photo]').length===7,'Undated works were hidden.');
      assert(document.querySelector('.photo-month-heading>span').textContent==='7 photographs','Undated count is incorrect.');
    })],
    ['PWA manifest and avatar icons support a scoped standalone application',()=>fixture({},async({document})=>{
      const response=await fetch(new URL('manifest.webmanifest',root));
      const manifest=await response.json();
      assert(manifest.display==='standalone' && new URL(manifest.scope,root).href===root.href,'PWA scope or display mode is incorrect.');
      assert(new URL(manifest.start_url,root).hash==='#/','PWA does not start at Home.');
      assert(manifest.shortcuts.some(shortcut=>new URL(shortcut.url,root).hash==='#/admin'),'Administrator shortcut is missing.');
      assert(document.querySelector('link[rel="manifest"]'),'Page does not expose the application manifest.');
      const icons=[...manifest.icons,{src:document.querySelector('link[rel="apple-touch-icon"]').getAttribute('href'),sizes:'180x180'}];
      for (const icon of icons) {
        const response=await fetch(new URL(icon.src,root));
        assert(response.ok,'Application icon is missing.');
        const image=await createImageBitmap(await response.blob());
        const [width,height]=icon.sizes.split('x').map(Number);
        assert(image.width===width && image.height===height,'Application icon has the wrong dimensions.');
        const canvas=document.createElement('canvas');
        canvas.width=width;canvas.height=height;
        const context=canvas.getContext('2d');
        context.drawImage(image,0,0);
        const pixels=context.getImageData(0,0,width,height).data;
        let painted=0;
        for (let offset=0;offset<pixels.length;offset+=4) {
          assert(pixels[offset+3]===255,'Application icon has a transparent background.');
          if (pixels[offset]<240) {
            painted++;
            if (icon.purpose==='maskable') {
              const point=offset/4;
              assert(Math.hypot(point%width-width/2,Math.floor(point/width)-height/2)<=width*.4+1,'Maskable icon content exceeds the safe circle.');
            }
          }
        }
        assert(painted>0,'Application avatar icon is blank.');
        image.close();
      }
    })],
    ['PWA browser and installed modes expose administration without adding a public tab or bypassing sign-in',async()=>{
      for (const standalone of [false,true]) await fixture({standalone},async({view,document})=>{
        view.location.hash='/about';
        await waitFor(()=>document.querySelector('#contact'),'About contact');
        const link=document.querySelector('#contact .pwa-admin-link');
        assert(link,`Administration link is missing in ${standalone?'installed':'browser'} mode.`);
        assert(link.querySelector('svg.lucide-lock-keyhole'),'Administration link icon did not render.');
        view.sitePWA.mount(document);
        view.dispatchEvent(new view.Event('appinstalled'));
        assert(document.querySelectorAll('#contact .pwa-admin-link').length===1,'Administration link was duplicated.');
        assert(document.querySelectorAll('[data-nav]').length===4,'Administration added a public navigation tab.');
        view.siteI18n.set('zh');
        assert(link.textContent==='照片管理','Management link was not localized.');
        view.location.hash=link.getAttribute('href');
        await waitFor(()=>document.querySelector('#cloud-login'),'administrator sign-in');
        assert(!document.querySelector('#cloud-upload'),'Administration link bypassed authentication.');
      });
    }],
    ['PWA offline status preserves unsaved forms and disappears after reconnecting',()=>fixture({admin:true},async({view,document,state})=>{
      view.location.hash='/about';
      await waitFor(()=>document.querySelector('#contact'));
      view.location.hash='/admin';
      await waitFor(()=>document.querySelector('#cloud-upload'));
      assert(document.querySelector('[data-admin-action="move-up"] svg.lucide-arrow-up') &&
        document.querySelector('[data-admin-action="move-down"] svg.lucide-arrow-down'),
        'Admin reorder buttons did not render arrow icons.');
      const input=document.querySelector('#cloud-upload [name="title"]');
      input.value='Unsaved offline input';
      state.offline=true;
      view.dispatchEvent(new view.Event('offline'));
      const banner=document.querySelector('#pwa-network-status');
      assert(!banner.hidden && banner.textContent.includes('offline'),'Offline status is missing.');
      view.siteI18n.set('zh');
      assert(banner.textContent.includes('当前离线'),'Offline status is not localized.');
      assert(document.querySelector('#cloud-upload [name="title"]')===input && input.value==='Unsaved offline input','Offline status discarded unsaved edits.');
      state.offline=false;
      view.dispatchEvent(new view.Event('online'));
      assert(banner.hidden && input.value==='Unsaved offline input','Reconnection discarded input or left stale offline status.');
    })],
    ['PWA worker bounds network navigation and never handles APIs, uploads or private image caches',async()=>{
      const worker=new Worker(new URL('tests/pwa-worker.js',root));
      const pending=new Map();
      let sequence=0;
      const ready=new Promise((resolve,reject)=>{
        worker.onerror=event=>reject(new Error(event.message));
        worker.onmessage=event=>{
          if (event.data.ready) resolve();
          const task=pending.get(event.data.id);
          if (task) {pending.delete(event.data.id);event.data.error?task.reject(new Error(event.data.error)):task.resolve(event.data);}
        };
      });
      const request=value=>new Promise((resolve,reject)=>{
        const id=++sequence;
        pending.set(id,{resolve,reject});
        worker.postMessage({id,...value});
      });
      try {
        await ready;
        const lifecycle=await request({type:'lifecycle'});
        assert(lifecycle.skip===1 && lifecycle.claim===1 && lifecycle.cacheAccess===0,'Worker lifecycle accessed caches or failed activation.');
        const online=await request({request:{method:'GET',mode:'navigate',url:new URL('index.html',root).href}});
        assert(online.handled && online.body==='network response' && online.requests[0].cache==='default','Entry navigation bypassed HTTP freshness.');
        const reload=await request({request:{method:'GET',mode:'navigate',url:root.href,cache:'reload'}});
        assert(reload.requests[0].cache==='reload','Explicit reload did not bypass the cached entry.');
        const retry=await request({request:{method:'GET',mode:'navigate',url:new URL('?pwa-retry=1',root).href}});
        assert(retry.requests[0].cache==='no-store','Retry did not force a fresh navigation.');
        const stalled=await request({stall:'headers',request:{method:'GET',mode:'navigate',url:new URL('index.html',root).href}});
        assert(stalled.status===503 && stalled.aborts===1 && stalled.timeoutMs===12000,'A stalled navigation did not abort and show the bounded-time fallback.');
        assert(stalled.body.includes('could not be reached'),'The navigation fallback does not explain the connection failure.');
        const stalledBody=await request({stall:'body',request:{method:'GET',mode:'navigate',url:new URL('index.html',root).href}});
        assert(stalledBody.status===503 && stalledBody.aborts===2 && stalledBody.body.includes('could not be reached'),
          'The worker stopped timing out once response headers arrived.');
        const serverError=await request({httpStatus:502,request:{method:'GET',mode:'navigate',url:new URL('index.html',root).href}});
        assert(serverError.status===503 && serverError.body.includes('could not be reached'),'Server failure did not show the retry page.');
        const offline=await request({offline:true,request:{method:'GET',mode:'navigate',url:new URL('index.html#/admin',root).href}});
        assert(offline.status===503 && offline.headers['cache-control']==='no-store','Offline navigation is cached or pretends success.');
        assert(offline.body.includes('Jiaqi LI') && !/<script|<form|password|portfolio_photos/i.test(offline.body),'Offline page contains scripts, forms or private data.');
        const offlineDocument=new DOMParser().parseFromString(offline.body,'text/html');
        const offlineStyle=offlineDocument.querySelector('style').textContent;
        assert(offlineStyle.includes('color-scheme:only light') && offlineStyle.includes('background:#fafaf8') &&
          offlineStyle.includes('color:#191919') && !offlineStyle.includes('prefers-color-scheme:dark'),
          'Offline navigation does not remain light under a dark system theme.');
        const firstRetry=offlineDocument.querySelector('a').href;
        const repeated=await request({offline:true,request:{method:'GET',mode:'navigate',url:firstRetry}});
        const secondRetry=new DOMParser().parseFromString(repeated.body,'text/html').querySelector('a').href;
        assert(new URL(firstRetry).searchParams.has('pwa-retry') && firstRetry!==secondRetry,'Offline retry can get stuck on the same document URL.');
        for (const item of [
          {method:'POST',mode:'cors',url:'https://ejvwbttrqakzgzjshlqq.supabase.co/storage/v1/object/portfolio-images/draft.jpg'},
          {method:'GET',mode:'cors',url:'https://ejvwbttrqakzgzjshlqq.supabase.co/rest/v1/portfolio_photos'},
          {method:'GET',mode:'cors',url:'https://ejvwbttrqakzgzjshlqq.supabase.co/storage/v1/object/sign/private-draft.jpg'},
          {method:'GET',mode:'no-cors',url:new URL('Leica_Photo/L1000209.jpg',root).href},
          {method:'GET',mode:'navigate',url:'https://example.com/'}
        ]) {
          const result=await request({request:item,offline:true});
          assert(!result.handled && result.requests.length===0 && result.cacheAccess===0,'Worker intercepted a non-navigation request or accessed cache storage.');
        }
      } finally {worker.terminate();}
    }],
    ['Site metadata is valid and does not invent hash-route sitemap pages',()=>fixture({},async({document})=>{
      const canonical=document.querySelector('link[rel="canonical"]').href;
      assert(canonical==='https://lijiaqi.art/','Unexpected canonical URL.');
      assert(document.querySelector('meta[property="og:url"]').content===canonical,'Open Graph URL differs from canonical.');
      const person=JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent);
      assert(person['@type']==='Person' && person.name==='Jiaqi LI','Invalid photographer structured data.');
      const response=await fetch(new URL('sitemap.xml',root));
      const sitemap=new DOMParser().parseFromString(await response.text(),'application/xml');
      assert(!sitemap.querySelector('parsererror'),'Sitemap XML is invalid.');
      const urls=[...sitemap.getElementsByTagNameNS('*','loc')].map(element=>element.textContent.trim());
      assert(urls.length===1 && urls[0]===canonical,'Sitemap includes unsupported routes.');
    })],
    ['Location selection preserves full country names in bounded Unicode-safe save values',()=>fixture({locationSearch:true},async({view,state})=>{
      view.location.hash='/map';
      await waitFor(()=>view.siteMap,'on-demand map module');
      const candidates=await view.siteMap.searchLocations('Kyoto',new view.AbortController().signal);
      assert(candidates.length===4,'Invalid oversized country metadata was not rejected.');
      assert(candidates[0].label==='Kyoto, Kyoto Prefecture, Japan' && candidates[0].value===candidates[0].label,'Short location labels were changed.');
      for (let index=0;index<candidates.length;index++) {
        const candidate=candidates[index];
        const properties=state.searchFeatures[index];
        assert(candidate.value.length<=80 && candidate.value.endsWith(', '+properties.country),'Compaction truncated a country or exceeded the limit.');
        assert(candidate.label.includes(properties.name.trim()),'Search candidate no longer shows the full original place name.');
        assert(candidate.coordinates[0]===35.01 && candidate.coordinates[1]===135.77,'Compaction changed the chosen coordinates.');
        for (const character of candidate.value) {
          const point=character.codePointAt(0);
          assert(!(point>=0xD800 && point<=0xDFFF),'Compaction split a Unicode character.');
        }
      }
      assert(candidates[1].value.startsWith(state.searchFeatures[1].name),'Optional region text was preserved instead of the place name.');
      assert(candidates[2].value.includes('...') && candidates[2].value.endsWith('Republic of Korea'),'An oversized place name lost its full country.');
    })],
    ['Location selection uses the compact value rather than truncating the displayed search label',()=>fixture({admin:true,locationSearch:true},async({view,document})=>{
      view.location.hash='/admin';
      await waitFor(()=>document.querySelector('#cloud-upload'),'location upload form');
      const picker=document.querySelector('#cloud-upload .location-picker');
      const input=picker.querySelector('[name="location"]');
      input.value='Canal promenade';
      input.dispatchEvent(new view.Event('input',{bubbles:true}));
      picker.querySelector('.location-search').click();
      await waitFor(()=>picker.querySelectorAll('.location-candidate').length===4,'long location candidates');
      const candidate=picker.querySelectorAll('.location-candidate')[1];
      assert(candidate.textContent.length>80,'Test did not exercise an oversized candidate.');
      candidate.click();
      assert(input.value.length<=80 && input.value.endsWith(', France'),'Picker still truncates the original label and drops the country.');
      assert(picker.querySelector('[name="location_status"]').value==='confirmed','Selected coordinates were not confirmed.');
      const values=view.siteLocations.values(new view.FormData(document.querySelector('#cloud-upload')));
      assert(values.location===input.value && values.location_latitude===35.01 && values.location_longitude===135.77 &&
        values.location_country_code==='FR','Saved form values differ from the selected candidate.');
    })],
    ['Country codes persist from search through upload, editing, saved places and both maps',()=>fixture({admin:true,mutable:true,countryCodeLocations:true},async({view,document,state})=>{
      view.location.hash='/admin';
      await waitFor(()=>document.querySelector('#cloud-upload .location-picker'),'country-code upload form');
      let picker=document.querySelector('#cloud-upload .location-picker');
      let input=picker.querySelector('[name="location"]');
      input.value='Lisbon';input.dispatchEvent(new view.Event('input',{bubbles:true}));
      picker.querySelector('.location-search').click();
      await waitFor(()=>picker.querySelectorAll('.location-candidate').length===3,'country-code search results');
      picker.querySelector('.location-candidate').click();
      assert(picker.querySelector('[name="location_country_code"]').value==='PT','Photon country code was not selected.');
      await submitUpload(view,document,'Portugal fixture');
      await waitFor(()=>document.querySelector('#cloud-edit [name="location_country_code"]'),'uploaded country editor');
      const photo=state.records.find(record=>record.title==='Portugal fixture');
      assert(photo?.location==='Lisbon, Portugal' && photo.location_country_code==='PT','Upload did not persist the selected country code.');
      assert(document.querySelector('#cloud-edit [name="location_country_code"]').value==='PT','Editing lost the saved country code.');
      document.querySelector('#cloud-edit [name="published"]').checked=true;
      document.querySelector('#cloud-edit').requestSubmit();
      await waitFor(()=>photo.published && !document.querySelector('#cloud-edit'),'published country-code photo');
      assert(photo.location_country_code==='PT','Saving unrelated edits removed the country code.');
      picker=document.querySelector('#cloud-upload .location-picker');
      const saved=picker.querySelector('.location-saved');
      const option=[...saved.options].find(item=>item.value && JSON.parse(item.value).name==='Lisbon, Portugal');
      assert(option,'The new location was not offered as a saved place.');
      saved.value=option.value;saved.dispatchEvent(new view.Event('change',{bubbles:true}));
      assert(picker.querySelector('[name="location_country_code"]').value==='PT','Saved place did not reuse the country code.');
      input=picker.querySelector('[name="location"]');
      input.value='A different place';input.dispatchEvent(new view.Event('input',{bubbles:true}));
      assert(!picker.querySelector('[name="location_country_code"]').value && !picker.querySelector('[name="location_latitude"]').value,
        'Changing the place retained stale country or coordinate metadata.');
      state.accept=true;
      for (const mode of ['0','1']) {
        view.location.hash=`/map?globe=${mode}`;
        await waitFor(()=>document.querySelector('[data-map-mode]')?.dataset.mapMode===(mode==='0'?'globe':'flat') &&
          document.querySelector('[data-country="PT"] .map-place-link'),'Portugal map group');
        const link=document.querySelector('[data-country="PT"] .map-place-link');
        assert(link.dataset.mapPlace==='Lisbon, Portugal' && link.querySelector('.map-place-name').textContent==='Lisbon, Portugal',
          'A stored code did not take precedence or an unrecognized suffix was removed.');
        assert(new URLSearchParams(new URL(link.href).hash.split('?')[1]).get('location')==='Lisbon, Portugal','Country code changed the location filter.');
      }
    })],
    ['Country codes allow manual correction when geocoder metadata is missing or invalid',()=>fixture({admin:true,countryCodeLocations:true},async({view,document})=>{
      view.location.hash='/admin';
      await waitFor(()=>document.querySelector('#cloud-upload .location-picker'),'country correction form');
      const picker=document.querySelector('#cloud-upload .location-picker');
      const input=picker.querySelector('[name="location"]');
      input.value='Countryless';input.dispatchEvent(new view.Event('input',{bubbles:true}));
      picker.querySelector('.location-search').click();
      await waitFor(()=>picker.querySelectorAll('.location-candidate').length===3,'countryless results');
      picker.querySelectorAll('.location-candidate')[1].click();
      const country=picker.querySelector('[name="location_country_code"]');
      view.frameElement.style.width='320px';
      await new Promise(resolve=>view.requestAnimationFrame(resolve));
      const bounds=country.getBoundingClientRect();
      assert(bounds.width>0 && bounds.left>=0 && bounds.right<=view.innerWidth+1,'Country selection overflows a mobile viewport.');
      assert(!country.value && picker.querySelector('.location-status').textContent.includes('Select a country'),
        'An invalid geocoder country code was silently accepted.');
      view.siteI18n.set('zh');
      assert(picker.querySelector('.location-status').textContent.includes('请选择国家或地区'),'The missing-country warning was not localized.');
      view.siteI18n.set('en');
      assert(picker.querySelector('.location-status').textContent.includes('Select a country'),'The missing-country warning did not switch back to English.');
      country.value='PT';country.dispatchEvent(new view.Event('change',{bubbles:true}));
      picker.querySelector('.location-latitude').value='38.7';
      picker.querySelector('.location-longitude').value='-9.1';
      picker.querySelector('.location-set').click();
      let values=view.siteLocations.values(new view.FormData(document.querySelector('#cloud-upload')));
      assert(values.location_country_code==='PT' && values.location_latitude===38.7,'Manual coordinates discarded the selected country.');
      view.siteI18n.set('zh');
      assert(country.value==='PT' && country.querySelector('[value="CN"]').textContent==='中国','Language change lost the country or failed to localize choices.');
      const invalid=new view.FormData(document.querySelector('#cloud-upload'));
      invalid.set('location_country_code','ZZ');
      let rejected=false;
      try {view.siteLocations.values(invalid);} catch {rejected=true;}
      assert(rejected,'An unsupported country code was accepted.');
      input.value='Changed place';input.dispatchEvent(new view.Event('input',{bubbles:true}));
      values=view.siteLocations.values(new view.FormData(document.querySelector('#cloud-upload')));
      assert(values.location_country_code===null,'Editing the place name retained a stale country.');
    })],
    ['Country code migration gates uploads and saves while old public data remains readable',async()=>{
      await fixture({admin:true,mutable:true,missingCountryColumn:true},async({view,document,state})=>{
        await submitUpload(view,document,'Must not upload');
        await waitFor(()=>document.querySelector('#admin-message').textContent.includes('supabase-location-countries.sql'),'missing-country migration message');
        assert(state.fixtureWrites===0 && state.objects.size===0 && state.reads>=2,'Missing migration wrote data or prevented legacy reads.');
      });
      await fixture({admin:true,mutable:true,missingCountryRPC:true},async({view,document,state})=>{
        view.location.hash='/admin';
        await waitFor(()=>document.querySelector('[data-edit-id="test-first"]'));
        document.querySelector('[data-edit-id="test-first"]').click();
        document.querySelector('#cloud-edit [name="title"]').value='Unsaved Change';
        document.querySelector('#cloud-edit').requestSubmit();
        await waitFor(()=>document.querySelector('#admin-message').textContent.includes('supabase-location-countries.sql'),'missing-country RPC message');
        const title=document.querySelector('#cloud-edit [name="title"]').value;
        assert(state.fixtureWrites===0 && title==='Unsaved Change',
          `An outdated country RPC saved data or discarded the editor: writes=${state.fixtureWrites}, title=${JSON.stringify(title)}.`);
      });
    }],
    ['Saved places omit single-word city presets but retain other saved locations',()=>fixture({admin:true,savedPlaceCandidates:true},async({view,document})=>{
      view.location.hash='/admin';
      await waitFor(()=>document.querySelector('#cloud-upload .location-picker'));
      const options=[...document.querySelector('#cloud-upload .location-saved').options]
        .map(option=>option.value?JSON.parse(option.value).name:'');
      for (const name of ['Shanghai','Hangzhou','Arashiyama','Osaka','Kyoto','Nice','Compiegne']) {
        assert(!options.includes(name),`${name} remained in Saved places.`);
      }
      assert(options.includes('Marseille, France'),'Other saved places were removed.');
      assert(!document.querySelector('.location-delete'),'The saved-place deletion control was not removed.');
    })],
    ['Country groups keep all sixteen exact location links, totals and alphabetical rows',()=>fixture({countryPlaces:true},async({view,document,state})=>{
      view.location.hash='/map';
      await waitFor(()=>document.querySelectorAll('.map-place-link').length===16,'country location links');
      assert(document.querySelectorAll('.map-country-group').length===4,'Country group count is incorrect.');
      assert(document.querySelectorAll('.map-marker').length===16,'Grouping changed the map markers.');
      const widths=[...document.querySelectorAll('.map-place-link')].map(link=>link.getBoundingClientRect().width);
      assert(Math.max(...widths)-Math.min(...widths)<1,'Country groups use inconsistent column widths.');
      for (const [code,total] of [['CN',26],['FR',4],['JP',24],['KR',1]]) {
        const group=document.querySelector(`[data-country="${code}"]`);
        assert(group?.querySelector('.map-country-total').textContent===`${total} photograph${total===1?'':'s'}`,'Country total is incorrect: '+code);
        const names=[...group.querySelectorAll('.map-place-name')].map(element=>element.textContent);
        const sorted=[...names].sort(new Intl.Collator('en',{sensitivity:'base'}).compare);
        assert(JSON.stringify(names)===JSON.stringify(sorted),'Locations are not alphabetized within '+code);
      }
      for (const link of document.querySelectorAll('.map-place-link')) {
        const name=link.dataset.mapPlace;
        const expected=state.placeSpecs.find(([location])=>location===name);
        assert(expected,'A location name was rewritten.');
        assert(link.querySelector('.map-place-name').textContent===state.countryDisplayNames.get(name),'Country suffix was not removed only from the visible label.');
        assert(link.getAttribute('title')===name,'Full location is not available on hover.');
        assert(link.querySelector('.map-place-count').textContent===`${expected[1]} photograph${expected[1]===1?'':'s'}`,'Location count is incorrect.');
        const params=new URLSearchParams(new URL(link.href).hash.split('?')[1]);
        assert(params.get('location')===name,'A country group changed an exact location URL.');
      }
      assert(!document.querySelector('.map-place-list').textContent.includes('Private city'),'Draft location was exposed.');
      assert(!document.querySelector('.map-place-list').textContent.includes('Pending city'),'Pending location was exposed.');
      const link=document.querySelector('[data-country="FR"] .map-place-link');
      const location=link.dataset.mapPlace;
      view.location.hash=link.getAttribute('href');
      await waitFor(()=>document.querySelector('#photo-grid'),'location-filtered works');
      assert(document.querySelector('.location-filter-value').textContent===location,'Location navigation did not restore the exact filter.');
    })],
    ['Country filters support country, exact place, unknown and legacy links',()=>fixture({countryFilters:true,width:375},async({view,document})=>{
      view.location.hash='/works?view=months';
      await waitFor(()=>document.querySelector('#location-filter'),'country filters');
      const ids=()=>[...document.querySelectorAll('[data-photo]')].map(button=>button.dataset.photo).sort();
      const choose=async(country,place='')=>{
        document.querySelector('#location-filter > summary').click();
        const element=[...document.querySelectorAll('[data-filter-country]')].find(button=>button.dataset.filterCountry===country && (button.dataset.filterPlace || '')===place);
        assert(element,'Country or place option is missing.');
        element.closest('.location-country')?.querySelector('summary').click();
        element.click();
        await waitFor(()=>!element.isConnected,'location filter update');
      };
      assert(!document.querySelector('#country-filter') && document.querySelectorAll('#location-filter').length===1,'Location filtering uses more than one control.');
      document.querySelector('#location-filter > summary').click();
      assert(document.querySelector('#location-filter').open && !document.querySelector('.location-country[open]'),'Menu did not start with collapsed countries.');
      assert(document.querySelector('.location-menu').getBoundingClientRect().right<=view.innerWidth,'Location menu overflows on mobile.');
      const menu=document.querySelector('#location-filter');
      menu.querySelector(':scope > summary').dispatchEvent(new view.FocusEvent('focusout',{bubbles:true,relatedTarget:menu.querySelector('.location-country summary')}));
      await Promise.resolve();
      assert(menu.isConnected && menu.open,'Moving focus within the menu closed it.');
      document.querySelector('#location-filter > summary').focus();
      document.querySelector('#location-filter > summary').dispatchEvent(new view.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
      assert(!document.querySelector('#location-filter').open,'Escape did not close the menu.');
      await choose('CN');
      assert(JSON.stringify(ids())===JSON.stringify(['filter-ambiguous-cn','filter-hangzhou','filter-shanghai']),'Country filter missed or included photographs.');
      assert(document.querySelector('[data-filter-country="CN"]:not([data-filter-place])').textContent.includes('(3)'),'Country count is incorrect.');
      assert(!document.querySelector('[data-filter-country="CN"][data-filter-place="Paris, France"]'),'Locations from another country appeared.');
      await choose('CN','Shared place');
      assert(JSON.stringify(ids())===JSON.stringify(['filter-ambiguous-cn']),'Country and exact location were not combined.');
      assert(view.location.hash.includes('view=months'),'Filters discarded the collection view.');
      await choose('FR');
      assert(JSON.stringify(ids())===JSON.stringify(['filter-ambiguous-fr','filter-paris']) && !view.location.hash.includes('location='),'Changing country did not clear the previous place.');
      await choose('unspecified');
      assert(JSON.stringify(ids())===JSON.stringify(['filter-empty','filter-invalid','filter-unknown']),'Unknown country included guessed or excluded missing locations.');
      view.siteI18n.set('zh');
      assert(document.querySelector('.location-filter-value').textContent.includes('未注明国家'),'Unknown country was not localized.');
      assert(document.querySelector('[data-filter-country="unspecified"]:not([data-filter-place])').textContent.includes('所有地点'),'Country-wide choice was not localized.');
      assert(document.querySelector('[data-remove-filter="country"]').textContent.includes('未注明国家'),'Country filter chip was not localized.');
      document.querySelector('[data-clear-filters]').click();
      await waitFor(()=>!view.location.hash.includes('country='),'clear country filter');
      view.location.hash='/works?location=Shared%20place';
      await waitFor(()=>document.querySelector('.location-filter-value')?.textContent==='Shared place','legacy ambiguous location');
      assert(JSON.stringify(ids())===JSON.stringify(['filter-ambiguous-cn','filter-ambiguous-fr']),'Legacy exact location link lost photographs in different countries.');
      view.location.hash='/works?location=Shanghai%2C%20China';
      await waitFor(()=>document.querySelector('.location-filter-value')?.textContent==='Shanghai, China','legacy location');
      assert(ids().length===1,'Legacy exact location did not restore its filter.');
      document.querySelector('[data-remove-filter="location"]').click();
      await waitFor(()=>new URLSearchParams(view.location.hash.split('?')[1]).get('country')==='CN' && document.querySelector('.location-filter-value')?.textContent==='中国','remove legacy place filter');
      assert(ids().length===3,'Removing a legacy place did not retain the selected country.');
    })],
    ['Country groups localize country names without rewriting places or guessing unknown countries',()=>fixture({countryEdgeCases:true},async({view,document})=>{
      view.location.hash='/map';
      await waitFor(()=>document.querySelectorAll('.map-place-link').length===8,'edge-case countries');
      assert(document.querySelector('[data-country="CN"] .map-country-total').textContent==='2 photographs','Saved presets or Chinese country names were not recognized.');
      assert(document.querySelector('[data-country="FR"] .map-country-total').textContent==='2 photographs','Accented preset or full country name was not recognized.');
      assert(document.querySelector('[data-country="KR"]'),'Country alias was not recognized.');
      assert(document.querySelector('.map-country-group:last-child').dataset.country==='unspecified','Unknown countries are not grouped last.');
      const unknown=document.querySelector('[data-country="unspecified"]');
      assert(unknown.querySelector('.map-country-total').textContent==='3 photographs','Unknown locations were assigned a guessed country.');
      assert(unknown.querySelector('[data-map-place="constructor"] .map-place-name').textContent==='constructor','A custom location was treated as a preset.');
      assert(!document.querySelector('.map-place-list img'),'A location name was parsed as HTML.');
      for (const [language,china,korea,unknown] of [
        ['en','China','South Korea','Country not specified'],['zh','中国','韩国','未注明国家'],['fr','Chine','Corée du Sud','Pays non renseigné']
      ]) {
        view.siteI18n.set(language);
        await waitFor(()=>document.querySelector('[data-country="CN"] h2')?.textContent===china,'localized country heading');
        assert(document.querySelector('[data-country="KR"] h2').textContent===korea,'Korean country heading was not localized.');
        assert(document.querySelector('[data-country="unspecified"] h2').textContent===unknown,'Unknown-country heading was not localized.');
        const place=document.querySelector('.map-place-link[data-map-place="Hangzhou，浙江，中国"]');
        assert(place.querySelector('.map-place-name').textContent==='Hangzhou, 浙江' && place.getAttribute('title')==='Hangzhou，浙江，中国','Display shortening changed the full Chinese location.');
      }
    })],
    ['Country groups recognize Korean aliases independently of browser region names',()=>fixture({koreanAliases:true,legacyKoreaName:true},async({view,document,state})=>{
      view.location.hash='/map';
      await waitFor(()=>document.querySelectorAll('.map-place-link').length===12,'Korean country aliases');
      const korea=document.querySelector('[data-country="KR"]');
      assert(korea?.querySelectorAll('.map-place-link').length===10,'A Korean name variant was not recognized.');
      assert(korea.querySelector('.map-country-total').textContent==='10 photographs','Korean alias count is incorrect.');
      assert(document.querySelector('[data-country="KP"] .map-place-link').dataset.mapPlace==='Pyongyang, North Korea','North Korea was grouped with South Korea.');
      assert(document.querySelector('[data-country="unspecified"] .map-place-name').textContent==='Custom studio','A Korean location remained unclassified.');
      for (const link of document.querySelectorAll('.map-place-link')) {
        const name=link.dataset.mapPlace;
        assert(state.placeSpecs.some(([original])=>original===name),'Country matching rewrote a location.');
        assert(link.querySelector('.map-place-name').textContent===state.countryDisplayNames.get(name),'Korean suffix display is incorrect.');
        assert(new URLSearchParams(new URL(link.href).hash.split('?')[1]).get('location')===name,'Country normalization changed a filter URL.');
      }
      view.siteI18n.set('zh');
      await waitFor(()=>document.querySelector('[data-country="KR"] h2')?.textContent==='韩国','localized Korean group');
    })],
    ['Country groups stay correct in standalone mode with alternate browser region names',()=>fixture({standalone:true,countryCompatibility:true},async({view,document,state})=>{
      view.frameElement.style.width='390px';
      view.location.hash='/map';
      await waitFor(()=>document.querySelectorAll('.map-place-link').length===14,'standalone map country links');
      const china=document.querySelector('[data-country="CN"]');
      assert(china?.querySelector('h2').textContent==='China','The English China group is missing.');
      assert(china.querySelectorAll('.map-place-link').length===10,'Not all ten China locations are grouped.');
      for (const [code,total] of [['CN',47],['FR',2],['JP',7],['KR',1],['MC',1]]) {
        assert(document.querySelector(`[data-country="${code}"] .map-country-total`)?.textContent===
          `${total} photograph${total===1?'':'s'}`,`Incorrect standalone group total for ${code}.`);
      }
      assert(!document.querySelector('[data-country="unspecified"]'),'A known country was not recognized.');
      for (const link of document.querySelectorAll('.map-place-link')) {
        const place=link.dataset.mapPlace;
        assert(link.querySelector('.map-place-name').textContent===state.countryDisplayNames.get(place),'The visible label still repeats the country.');
        assert(new URLSearchParams(new URL(link.href).hash.split('?')[1]).get('location')===place,'The saved place filter was changed.');
      }
      for (const [language,label] of [['zh','中国'],['fr','Chine']]) {
        view.siteI18n.set(language);
        await waitFor(()=>china.querySelector('h2').textContent===label,'stable localized China heading');
      }
    })],
    ['Country groups use saved codes and expose conflicts without guessing',()=>fixture({countryCodeGroups:true},async({view,document,state})=>{
      for (const mode of ['0','1']) {
        view.location.hash=`/map?globe=${mode}`;
        await waitFor(()=>document.querySelector('[data-map-mode]')?.dataset.mapMode===(mode==='0'?'globe':'flat') &&
          document.querySelectorAll('.map-place-link').length===6,'country-code map places');
        for (const [code,total] of [['PT',2],['PE',1],['CN',1],['US',1],['unspecified',3]]) {
          assert(document.querySelector(`[data-country="${code}"] .map-country-total`)?.textContent===
            `${total} photograph${total===1?'':'s'}`,`Incorrect country-code group: ${code}.`);
        }
        assert(document.querySelector('[data-country="PT"] .map-place-name').textContent==='Lisbon, Portugal',
          'An unrecognized country suffix was blindly shortened.');
        assert(document.querySelector('[data-country="US"] .map-place-name').textContent==='Toronto, Canada',
          'A suffix for a different country was removed.');
        assert(document.querySelector('[data-country="CN"] .map-place-name').textContent==='Old city',
          'Legacy name matching no longer works.');
        assert(document.querySelector('[data-country="unspecified"] [data-map-place="Ambiguous place"]') &&
          document.querySelector('[data-country="unspecified"] [data-map-place="Invalid code, China"]'),
          'Invalid or conflicting codes were guessed from names.');
      }
      view.siteI18n.set('fr');
      await waitFor(()=>document.querySelector('[data-country="PT"] .map-country-total').textContent==='2 photos','localized coded country');
      assert(document.querySelector('.map-country-group:last-child').dataset.country==='unspecified','Unknown country group was not kept last.');
      state.records.find(photo=>photo.id==='country-0-0').location_country_code='ES';
      const previousReads=state.reads;
      view.dispatchEvent(new view.Event('online'));
      await waitFor(()=>state.reads>previousReads && document.querySelector('[data-country="ES"] [data-map-place="Lisbon, Portugal"]'),
        'country-code-only map refresh');
      assert(!document.querySelector('[data-country="PT"]'),'Changing only a country code left a stale map group.');
    })],
    ['Country groups keep mobile rows readable and unchanged refresh preserves map zoom',()=>fixture({countryPlaces:true},async({view,document,state})=>{
      view.location.hash='/map';
      await waitFor(()=>document.querySelectorAll('.map-place-link').length===16,'mobile country groups');
      view.frameElement.style.width='320px';
      const list=document.querySelector('#map-place-list');
      assert(document.documentElement.scrollWidth<=view.innerWidth,'Grouped list overflows the mobile viewport.');
      for (const link of list.querySelectorAll('.map-place-link')) {
        const name=link.querySelector('.map-place-name').getBoundingClientRect();
        const count=link.querySelector('.map-place-count').getBoundingClientRect();
        assert(name.right<=count.left+1,'Location text overlaps its count.');
        assert(link.getBoundingClientRect().height>=44,'Location link lost its touch target.');
      }
      document.querySelector('[data-map-zoom="in"]').click();
      const svg=document.querySelector('#world-map');
      const bounds=svg.getAttribute('viewBox');
      await refreshOnline(view,document,state);
      assert(document.querySelector('#map-place-list')===list,'Unchanged refresh rebuilt the country list.');
      assert(svg.getAttribute('viewBox')===bounds,'Unchanged country data reset zoom.');
    })],
    ['Map interaction links pointer and keyboard highlights without changing navigation or zoom',()=>fixture({countryPlaces:true},async({view,document,state})=>{
      view.location.hash='/map?globe=0';
      await waitFor(()=>document.querySelectorAll('.map-marker').length===16,'linked map markers');
      const list=document.querySelector('.map-place-link');
      const marker=[...document.querySelectorAll('.map-marker')].find(node=>node.dataset.mapPlace===list.dataset.mapPlace);
      const other=[...document.querySelectorAll('.map-marker')].find(node=>node!==marker);
      const enter=node=>node.dispatchEvent(new view.PointerEvent('pointerenter',{pointerType:'mouse'}));
      const leave=node=>node.dispatchEvent(new view.PointerEvent('pointerleave',{pointerType:'mouse'}));
      const href=list.getAttribute('href');
      const svg=document.querySelector('#world-map');
      const bounds=svg.getAttribute('viewBox');
      const zoomLevel=document.querySelector('#map-zoom-level');
      assert(view.getComputedStyle(zoomLevel).userSelect==='none','Map zoom percentage can be selected while dragging.');
      assert(view.getComputedStyle(list).userSelect!=='none','Map location text became unselectable.');
      enter(list);
      assert(marker.classList.contains('is-linked') && list.classList.contains('is-linked'),'List hover did not highlight its marker.');
      assert(!other.classList.contains('is-linked'),'Hover highlighted unrelated markers.');
      leave(list);
      assert(!marker.classList.contains('is-linked'),'List pointer exit left a stale highlight.');
      enter(marker);
      assert(list.classList.contains('is-linked'),'Marker hover did not highlight its list row.');
      const avatarRules=[...document.styleSheets].flatMap(sheet=>{try{return [...sheet.cssRules];}catch{return [];}});
      const avatarOutlineRules=avatarRules.filter(rule=>rule.selectorText==='.map-marker.is-linked .map-marker-logo');
      assert(avatarOutlineRules.every(rule=>!rule.style.outline || rule.style.outline==='none'),'Highlighted map avatar is styled with an outline.');
      leave(marker);
      const focus=node=>{
        node.focus();
        if (!document.hasFocus()) node.dispatchEvent(new view.FocusEvent('focus'));
      };
      const blur=node=>{
        node.blur();
        if (!document.hasFocus()) node.dispatchEvent(new view.FocusEvent('blur'));
      };
      focus(list);
      assert(marker.classList.contains('is-linked'),'List keyboard focus did not highlight its marker.');
      blur(list);
      focus(marker);
      assert(list.classList.contains('is-linked'),'Marker keyboard focus did not highlight its list row.');
      blur(marker);
      list.dispatchEvent(new view.PointerEvent('pointerenter',{pointerType:'touch'}));
      assert(!marker.classList.contains('is-linked'),'A touch hover left a sticky highlight.');
      assert(list.getAttribute('href')===href && marker.getAttribute('href')===href,'Highlighting changed exact location links.');
      assert(svg.getAttribute('viewBox')===bounds && view.location.hash==='#/map?globe=0','Highlighting changed map navigation or zoom.');
      enter(list);
      await refreshOnline(view,document,state);
      assert(document.querySelector('.map-place-link')===list && marker.classList.contains('is-linked'),'Unchanged refresh discarded the linked highlight.');
      leave(list);
      const dragStart=new view.Event('dragstart',{bubbles:true,cancelable:true});
      marker.dispatchEvent(dragStart);
      assert(dragStart.defaultPrevented,'Dragging a map marker started a native link drag.');
      const click=new view.MouseEvent('click',{bubbles:true,cancelable:true});
      let clickAllowed=false;
      marker.addEventListener('click',event=>{
        clickAllowed=!event.defaultPrevented;
        event.preventDefault();
      },{once:true});
      marker.dispatchEvent(click);
      assert(clickAllowed,'A normal marker click was canceled with native dragging.');
      for (let step=0;step<3;step++) document.querySelector('[data-map-zoom="in"]').click();
      const kyoto=document.querySelector('.map-marker[data-map-place="Kyoto, Kyoto Prefecture, Japan"] .map-marker-logo');
      const hiroshima=document.querySelector('.map-marker[data-map-place="Hiroshima, Hiroshima Prefecture, Japan"] .map-marker-logo');
      assert(kyoto?.getAttribute('display')!=='none' && hiroshima?.getAttribute('display')!=='none','Nearby Kyoto and Hiroshima markers unexpectedly fell back to dots.');
      const center=icon=>{
        const bounds=icon.getBoundingClientRect();
        return [bounds.left+bounds.width/2,bounds.top+bounds.height/2];
      };
      const [kyotoX,kyotoY]=center(kyoto);
      const [hiroshimaX,hiroshimaY]=center(hiroshima);
      assert(Math.hypot(kyotoX-hiroshimaX,kyotoY-hiroshimaY)>=32,'Nearby marker avatars overlap.');
    })],
    ['Map shutter replaces only the avatar at its original size and animates once on click before navigation',()=>fixture({},async({view,document})=>{
      view.location.hash='/map?globe=0';
      await waitFor(()=>document.querySelector('.map-marker-logo'));
      const marker=document.querySelector('.map-marker');
      const icon=marker.querySelector('.map-marker-logo');
      const href=marker.getAttribute('href');
      assert(icon.localName==='svg' && icon.querySelectorAll('[data-shutter-blade]').length===6,'Avatar was not replaced with a six-blade shutter.');
      assert(icon.getAttribute('display')==='none','Original low-zoom dot behavior changed.');
      assert(document.querySelector('.map-leaders') && !document.querySelector('.map-cluster,.map-cluster-dialog'),'Original marker layout was replaced.');
      document.querySelector('[data-map-zoom="in"]').click();
      assert(icon.getAttribute('display')==='none','Flat-map avatars appeared before 200% zoom.');
      document.querySelector('[data-map-zoom="in"]').click();
      assert(icon.getAttribute('display')==='none','Flat-map avatars appeared below the shared 200% threshold.');
      document.querySelector('[data-map-zoom="in"]').click();
      const svg=document.querySelector('#world-map');
      const screenSize=()=>icon.width.baseVal.value*svg.getBoundingClientRect().width/svg.viewBox.baseVal.width;
      assert(icon.getAttribute('display')!=='none' && Math.abs(screenSize()-22.4)<1,'Flat-map shutter does not use the shared 70% size.');
      assert(!marker.querySelector('text'),'A map marker still renders an overlapping place label.');
      const tooltip=marker.querySelector('title')?.textContent || '';
      assert(tooltip.includes('Shanghai') && tooltip.includes('1 photograph'),'The marker tooltip lost its place name or photo count.');
      for (let step=0;step<12;step++) document.querySelector('[data-map-zoom="in"]').click();
      assert(Math.abs(screenSize()-22.4)<1,'Zooming resized the shared-size shutter.');
      const pixels=async expected=>{
        const copy=icon.cloneNode(true);
        copy.setAttribute('xmlns','http://www.w3.org/2000/svg');
        copy.setAttribute('width','260');copy.setAttribute('height','260');
        copy.removeAttribute('x');copy.removeAttribute('y');
        copy.style.color=view.getComputedStyle(icon).color;
        const url=view.URL.createObjectURL(new view.Blob([new view.XMLSerializer().serializeToString(copy)],{type:'image/svg+xml'}));
        try {
          const image=new view.Image();image.src=url;await image.decode();
          const canvas=document.createElement('canvas');canvas.width=260;canvas.height=260;
          const context=canvas.getContext('2d',{willReadFrequently:true});context.drawImage(image,0,0);
          for (const [horizontal,vertical] of [[130,130],[0,0],[150,38]]) assert(context.getImageData(horizontal,vertical,1,1).data[3]===0,'Shutter center, exterior or gap is opaque.');
          const data=context.getImageData(0,0,260,260).data;
          let opaque=0;
          for (let offset=0;offset<data.length;offset+=4) {
            if (data[offset+3]!==255) continue;
            opaque++;
            assert([0,1,2].every(channel=>Math.abs(data[offset+channel]-expected)<=1),'Shutter blades have the wrong theme color.');
          }
          assert(opaque>25000,'Shutter blades are not filled.');
        } finally { view.URL.revokeObjectURL(url); }
      };
      await pixels(25);
      document.querySelector('#theme-toggle').click();
      await pixels(242);
      const originalFrame=view.requestAnimationFrame;
      const originalTimeout=view.setTimeout;
      const originalMedia=view.matchMedia;
      const blade=icon.querySelector('[data-shutter-blade]');
      const initial=blade.getAttribute('d');
      let nextFrame;
      let finish;
      let frames=0;
      let timers=0;
      let reduced=true;
      try {
        view.requestAnimationFrame=callback=>{nextFrame=callback;return ++frames;};
        view.setTimeout=(callback,delay)=>{assert(delay===160,'Reduced-motion feedback duration changed.');finish=callback;return ++timers;};
        view.matchMedia=query=>query==='(prefers-reduced-motion: reduce)'?{matches:reduced}:originalMedia(query);
        marker.dispatchEvent(new view.PointerEvent('pointerenter',{pointerType:'mouse'}));
        marker.dispatchEvent(new view.FocusEvent('focus'));
        assert(!nextFrame && !finish && blade.getAttribute('d')===initial,'Hover or focus animated the shutter.');
        marker.setAttribute('href','#/map?globe=0');
        marker.dispatchEvent(new view.MouseEvent('click',{bubbles:true,cancelable:true}));
        assert(finish && !nextFrame && blade.getAttribute('d')!==initial,'Reduced-motion click has no feedback.');
        marker.dispatchEvent(new view.MouseEvent('click',{bubbles:true,cancelable:true}));
        assert(timers===1,'Repeated click restarted the feedback.');
        finish();
        assert(blade.getAttribute('d')===initial,'Reduced-motion click did not reopen the shutter.');
        marker.setAttribute('href',href);
        reduced=false;
        const modified=new view.MouseEvent('click',{ctrlKey:true,bubbles:true,cancelable:true});
        marker.addEventListener('click',event=>{assert(!event.defaultPrevented,'Modified click was intercepted.');event.preventDefault();},{once:true});
        marker.dispatchEvent(modified);
        assert(!nextFrame,'Modified click started an animation.');
        const click=new view.MouseEvent('click',{bubbles:true,cancelable:true});
        marker.dispatchEvent(click);
        assert(click.defaultPrevented && frames===1 && view.location.hash==='#/map?globe=0','Click did not wait for the shutter animation.');
        marker.dispatchEvent(new view.MouseEvent('click',{bubbles:true,cancelable:true}));
        assert(frames===1,'Repeated click restarted the animation.');
        nextFrame(1000);
        nextFrame(1140);
        assert(blade.getAttribute('d')!==initial && view.location.hash==='#/map?globe=0','Click did not close the shutter before navigation.');
        nextFrame(1300);
        assert(blade.getAttribute('d')===initial && view.location.hash===href,'Shutter did not reopen and follow the original place link.');
      } finally {
        view.requestAnimationFrame=originalFrame;
        view.setTimeout=originalTimeout;
        view.matchMedia=originalMedia;
        marker.setAttribute('href',href);
      }
    })],
    ['Moon easter egg uses a curved transition and only self-rotation in lunar view',()=>fixture({globePlaces:true},async({view,document})=>{
      Object.defineProperty(document,'hidden',{value:false,configurable:true});
      view.frameElement.style.left='0';
      let start,middle;
      const {canvas,marker}=await focusMoon(view,document,false,async state=>{
        start=state.start;
        const now=view.performance.now();
        let clock=now+625;
        Object.defineProperty(view.performance,'now',{value:()=>clock,configurable:true});
        try {
          await new Promise(resolve=>view.requestAnimationFrame(resolve));
          middle={x:Number(state.canvas.dataset.moonScreenX),y:Number(state.canvas.dataset.moonScreenY)};
          assert(document.querySelector('#earth-target').getAttribute('display')==='none' &&
            markerIsHidden(document),'Planet controls were active during the transition.');
          clock=now+1300;
          await new Promise(resolve=>view.requestAnimationFrame(resolve));
        } finally {
          delete view.performance.now;
        }
      });
      function markerIsHidden(document) {
        return document.querySelector('#moon-location-marker').getAttribute('display')==='none' &&
          [...document.querySelectorAll('.map-marker')].every(node=>node.getAttribute('display')==='none');
      }
      const end={x:Number(canvas.dataset.moonScreenX),y:Number(canvas.dataset.moonScreenY)};
      const chord=Math.hypot(end.x-start.x,end.y-start.y);
      const deviation=Math.abs((middle.x-start.x)*(end.y-start.y)-(middle.y-start.y)*(end.x-start.x))/chord;
      assert(chord>20 && deviation>5,`The planet transition did not follow an arc (${deviation.toFixed(1)}px; ${JSON.stringify({start,middle,end})}).`);
      const earthX=Number(canvas.dataset.earthScreenX),earthY=Number(canvas.dataset.earthScreenY);
      const markerStart=marker.getAttribute('transform');
      const gl=canvas.getContext('webgl2');
      const x=Math.round(earthX/1100*canvas.width),y=Math.round((1-earthY/540)*canvas.height);
      const radius=Math.max(5,Math.round(canvas.width/1100*12));
      const pixels=()=>{
        const values=new Uint8Array(radius*radius*4*4);
        gl.readPixels(x-radius,y-radius,radius*2,radius*2,gl.RGBA,gl.UNSIGNED_BYTE,values);
        return values;
      };
      const earthBefore=pixels();
      await waitFor(()=>marker.getAttribute('transform')!==markerStart,'Moon self-rotation');
      await waitFor(()=>pixels().some((value,index)=>value!==earthBefore[index]),'Earth self-rotation');
      assert(Math.abs(Number(canvas.dataset.earthScreenX)-earthX)<1 && Math.abs(Number(canvas.dataset.earthScreenY)-earthY)<1,
        'Earth orbited or crossed the Moon while the lunar view was idle.');
      delete document.hidden;
    })],
    ['Moon rim keeps close-up dots within the silhouette in both themes',()=>fixture({globePlaces:true,reducedMotion:true},async({view,document})=>{
      const NativeDate=view.Date;
      view.Date=class extends NativeDate {
        constructor(...args) { super(...(args.length?args:['2026-11-23T12:00:00Z'])); }
      };
      const {svg,canvas}=await focusMoon(view,document);
      for (const theme of ['light','dark']) {
        if (theme==='dark') document.querySelector('#theme-toggle').click();
        for (const zoom of [100,200]) {
          document.querySelector('[data-map-zoom="reset"]').click();
          if (zoom===200) for (let count=0;count<3;count++) document.querySelector('[data-map-zoom="in"]').click();
          assert(document.querySelector('#map-zoom-level').textContent===`${zoom}%`,'The requested lunar zoom was not applied.');
          for (let angle=0;angle<2;angle++) {
            if (angle) dragGlobe(view,svg,75,25);
            const pixels=globePixels(canvas);
            const {width,height}=canvas;
            const radius=height/2*(zoom/100)*0.12/(Math.tan(20*Math.PI/180)*Math.sqrt(0.46**2-0.12**2));
            const histogram=new Uint32Array(256);
            let outside=0,samples=0;
            for (let y=0;y<height;y++) for (let x=0;x<width;x++) {
              const distance=Math.hypot(x-width/2,y-height/2)/radius;
              const offset=(y*width+x)*4;
              if (distance>1.012 && distance<1.035) {
                samples++;
                if (pixels[offset+3]>16) outside++;
              }
              if (distance<0.7 && pixels[offset+3]>250) histogram[pixels[offset]]++;
            }
            let background=0;
            for (let level=1;level<256;level++) if (histogram[level]>histogram[background]) background=level;
            let detail=0;
            for (let level=0;level<256;level++) if (Math.abs(level-background)>35) detail+=histogram[level];
            assert(samples>300 && outside/samples<0.02,
              `Lunar dots leaked beyond the silhouette (${theme}, ${zoom}%, angle ${angle}: ${outside}/${samples}).`);
            assert(detail>1000,`The lunar texture did not render (${theme}, ${zoom}%, angle ${angle}).`);
          }
        }
      }
    })],
    ['Moon easter egg keeps the Earth reachable and restores its previous view',()=>fixture({globePlaces:true,reducedMotion:true},async({view,document})=>{
      document.querySelector('#theme-toggle').click();
      const {svg,canvas,earth,marker,farDensity,farFrame}=await focusMoon(view,document,true);
      assert(Math.abs(Number(canvas.dataset.moonScreenX)-550)<1 && Math.abs(Number(canvas.dataset.moonScreenY)-270)<1,
        'The Moon is not centered.');
      assert(Number(canvas.dataset.moonMarePointCount)>farDensity[0]*4 &&
        Number(canvas.dataset.moonHighlandPointCount)>farDensity[1]*6,
        'The lunar close-up did not increase both maria and highland dot density.');
      document.querySelector('#theme-toggle').click();
      assert(Number(canvas.dataset.moonMarePointCount)>farDensity[0]*4 &&
        Number(canvas.dataset.moonHighlandPointCount)>farDensity[1]*6,'Theme switching lost the dense lunar dots.');
      document.querySelector('#theme-toggle').click();
      assert(marker.getAttribute('display')!=='none','The lunar landing site is not visible.');
      assert([...document.querySelectorAll('.map-marker')].every(node=>node.getAttribute('display')==='none'),
        'Earth locations remained visible while the Moon was centered.');
      const earthX=Number(canvas.dataset.earthScreenX),earthY=Number(canvas.dataset.earthScreenY);
      assert(earthX>0 && earthX<1100 && earthY>0 && earthY<540,'Earth is outside the visible Moon view.');
      for (let count=0;count<3;count++) document.querySelector('[data-map-zoom="in"]').click();
      assert(document.querySelector('#map-zoom-level').textContent==='200%','Moon zoom did not stop at 200%.');
      assert(Math.abs(Number(canvas.dataset.earthScreenX)-earthX)<1 && Math.abs(Number(canvas.dataset.earthScreenY)-earthY)<1,
        'Earth moved while zooming the Moon.');
      const before=marker.getAttribute('transform');
      dragGlobe(view,svg,20,10);
      assert(marker.getAttribute('transform')!==before,'Dragging did not rotate the lunar surface.');
      assert(Math.abs(Number(canvas.dataset.earthScreenX)-earthX)<1 && Math.abs(Number(canvas.dataset.earthScreenY)-earthY)<1,
        'Dragging the Moon moved Earth across the frame.');
      await new Promise(resolve=>setTimeout(resolve,0));
      earth.dispatchEvent(new view.MouseEvent('click',{button:0,bubbles:true,cancelable:true}));
      await waitFor(()=>canvas.dataset.focus==='earth' && document.querySelector('#moon-target').getAttribute('display')!=='none','Earth return');
      assert(document.querySelector('#map-zoom-level').textContent==='140%','Returning to Earth did not restore its previous zoom.');
      assert(Number(canvas.dataset.moonMarePointCount)===farDensity[0] &&
        Number(canvas.dataset.moonHighlandPointCount)===farDensity[1],
        'Returning to Earth changed the original Moon dot density.');
      assert(globePixels(canvas).every((value,index)=>value===farFrame[index]),
        'Returning to Earth changed the original globe rendering.');
      assert(marker.getAttribute('display')==='none','The lunar marker remained visible on Earth.');
      document.querySelector('[data-map-mode-toggle]').click();
      await waitFor(()=>view.location.hash==='#/map?globe=0' && !document.querySelector('#world-map-globe'),'flat map');
      assert(!document.querySelector('#moon-location-marker') && !document.querySelector('#moon-target'),
        'The lunar controls appeared on the flat map.');
    })],
    ['Moon easter egg isolates its photograph and localizes the viewer in both themes',()=>fixture({globePlaces:true,reducedMotion:true},async({view,document})=>{
      const {canvas,marker}=await focusMoon(view,document);
      const count=view.allPhotos().length;
      view.siteI18n.set('zh');
      assert(document.querySelector('#world-map-globe')===canvas && canvas.dataset.focus==='moon',
        'Changing language reset the Moon view.');
      assert(marker.getAttribute('aria-label')==='查看阿波罗 11 号照片','The lunar marker was not localized.');
      marker.dispatchEvent(new view.MouseEvent('click',{button:0,bubbles:true,cancelable:true}));
      const album=document.querySelector('#moon-album');
      await waitFor(()=>album.open,'lunar album');
      assert(album.querySelector('#moon-album-title').textContent==='阿波罗 11 号 · 静海基地' &&
        album.querySelector('.moon-album-count').textContent==='1 张照片','The lunar album was not localized.');
      const card=album.querySelector('.moon-album-card').getBoundingClientRect();
      const bounds=album.getBoundingClientRect();
      assert(Math.abs(card.left+card.width/2-bounds.left-bounds.width/2)<1,'The lunar photograph is not centered.');
      album.querySelector('[data-photo]').click();
      const dialog=document.querySelector('#photo-dialog');
      await waitFor(()=>dialog.open && dialog.querySelector('.moon-credit-notice'),'lunar detail');
      assert(dialog.querySelector('h2').textContent==='Astro Footsteps' &&
        dialog.textContent.includes('1969-07-20') &&
        dialog.textContent.includes('Mare Tranquillitatis (the Sea of Tranquility)'),'Lunar photo metadata changed.');
      assert(dialog.querySelector('.moon-credit-notice').textContent==='这张不是我拍的。','The Chinese credit notice is missing.');
      assert(JSON.stringify([...dialog.querySelectorAll('.moon-photo-tags .tag')].map(tag=>tag.textContent))===
        JSON.stringify(['#Hasselblad','#BnW']),'The lunar tags are incorrect.');
      assert(!dialog.querySelector('.detail-arrow,.moon-photo-tags a') &&
        dialog.querySelector('.source-label a')?.href==='https://science.nasa.gov/resource/apollo-11-bootprint/',
        'The single-photo controls or NASA credit are incorrect.');
      dialog.querySelector('.moon-photo-tags .tag').click();
      assert(dialog.open && view.location.hash==='#/map','A lunar tag navigated out of the easter egg.');
      view.siteI18n.set('fr');
      assert(dialog.querySelector('.moon-credit-notice').textContent==='Œuf de Pâques : cette photographie vient de la NASA, pas de moi.' &&
        album.querySelector('.moon-album-count').textContent==='1 photo','French localization did not update the open dialogs.');
      view.siteI18n.set('en');
      assert(dialog.querySelector('.moon-credit-notice').textContent==='Easter egg: this photograph was taken by NASA, not by me.' &&
        album.querySelector('.moon-album-count').textContent==='1 photograph','English localization did not update the open dialogs.');
      const notice=dialog.querySelector('.moon-credit-notice');
      await waitFor(()=>document.querySelector('link[href*="detail-viewer.css"]')?.sheet,'lunar viewer styles');
      const light={color:view.getComputedStyle(notice).color,background:view.getComputedStyle(notice).backgroundColor};
      document.querySelector('#theme-toggle').click();
      const dark={color:view.getComputedStyle(notice).color,background:view.getComputedStyle(notice).backgroundColor};
      assert(light.color!==dark.color && light.background!==dark.background && canvas.dataset.focus==='moon',
        'The lunar notice or globe did not follow the theme.');
      await waitFor(()=>Number(dialog.querySelector('.detail-viewport').dataset.zoomMax)>1,'lunar image zoom');
      dialog.querySelector('[data-detail-zoom="in"]').click();
      await waitFor(()=>Number(dialog.querySelector('.detail-viewport').dataset.zoomScale)>1,'lunar zoom in');
      view.frameElement.style.width='320px';
      view.frameElement.style.height='480px';
      await new Promise(resolve=>setTimeout(resolve,100));
      const layout=dialog.querySelector('.detail-layout');
      notice.scrollIntoView({block:'nearest'});
      const noticeBounds=notice.getBoundingClientRect(),layoutBounds=layout.getBoundingClientRect();
      assert(layout.scrollWidth<=layout.clientWidth && noticeBounds.top>=layoutBounds.top-1 && noticeBounds.bottom<=layoutBounds.bottom+1,
        'The notice is clipped on a narrow screen.');
      document.body.dispatchEvent(new view.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
      assert(!dialog.open && album.open,'Closing the photo did not return to the lunar album.');
      document.body.dispatchEvent(new view.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
      await waitFor(()=>!album.open && !album.querySelector('[data-photo]'),'lunar album cleanup');
      assert(view.allPhotos().length===count && !document.querySelector('#map-place-list').textContent.includes('Apollo'),
        `The lunar photograph leaked into the public collection or Earth location list (${count} → ${view.allPhotos().length}).`);
      view.location.hash='/works?q=Astro%20Footsteps';
      await waitFor(()=>document.querySelector('#search')?.value==='Astro Footsteps','works search');
      assert(!document.querySelector('#photo-grid [data-photo]'),'The lunar photograph appeared in Works search.');
    })],
    ['Moon easter egg shows an unavailable image without treating it as a cloud photograph',()=>fixture({globePlaces:true,reducedMotion:true},async({view,document})=>{
      const {marker}=await focusMoon(view,document);
      marker.dispatchEvent(new view.MouseEvent('click',{button:0,bubbles:true,cancelable:true}));
      const album=document.querySelector('#moon-album');
      await waitFor(()=>album.open,'lunar album');
      album.querySelector('img').src='assets/moon-photos/missing-regression-photo.jpg';
      await waitFor(()=>album.querySelector('.photo-unavailable'),'unavailable lunar thumbnail');
      assert(!album.querySelector('.photo-unavailable[data-cloud-photo]'),'A local thumbnail was marked as a cloud image.');
      album.querySelector('[data-photo]').click();
      const dialog=document.querySelector('#photo-dialog');
      dialog.querySelector('img').src='assets/moon-photos/missing-regression-photo.jpg';
      await waitFor(()=>dialog.querySelector('.photo-unavailable'),'unavailable lunar detail');
      assert(!dialog.querySelector('.photo-unavailable[data-cloud-photo]') &&
        dialog.querySelector('[data-detail-zoom="in"]').disabled,'An unavailable lunar image left zoom enabled or requested cloud data.');
    })],
    ['3D moon follows lunar phases and remains renderable',async()=>{
      const {celestialDirections,moonSurfaceOrientation,loadMoonAlbedo}=await import(new URL('assets/js/map-globe.js',root));
      const THREE=await import(new URL('vendor/three.module.min.js',root));
      const illumination=date=>{
        const {sun,moon}=celestialDirections(new Date(date));
        return (1-sun.dot(moon))/2;
      };
      assert(illumination('2026-11-09T07:02:00Z')<0.01,'The reference new moon is not dark.');
      assert(illumination('2026-11-24T14:53:00Z')>0.99,'The reference full moon is not illuminated.');
      const earlier=celestialDirections(new Date('2026-11-12T00:00:00Z'));
      const later=celestialDirections(new Date('2026-11-12T06:00:00Z'));
      assert(Math.abs(earlier.sun.dot(later.sun))<0.2 && earlier.moon.distanceTo(later.moon)>1,
        'Celestial positions did not follow Earth rotation.');
      const start=new Date('2026-11-12T00:00:00Z');
      const earthTime=new Date(start.getTime()+5*3600000);
      const moonTime=new Date(start.getTime()+50*3600000);
      const accelerated=celestialDirections(earthTime,moonTime);
      const ordinary=celestialDirections(earthTime);
      const spin=THREE.MathUtils.degToRad(360.9856235*5/24);
      const acceleratedInSpace=accelerated.moon.clone().applyAxisAngle(new THREE.Vector3(0,1,0),spin);
      const normalInSpace=ordinary.moon.clone().applyAxisAngle(new THREE.Vector3(0,1,0),spin);
      assert(accelerated.sun.distanceTo(ordinary.sun)<1e-10 &&
        earlier.moon.angleTo(acceleratedInSpace)>THREE.MathUtils.degToRad(20) &&
        earlier.moon.angleTo(normalInSpace)<THREE.MathUtils.degToRad(4),
        'The separately accelerated Moon did not move visibly while keeping the Sun on Earth time.');
      for (const directions of [earlier,later]) {
        const rotation=moonSurfaceOrientation(directions.moon,directions.moonPole);
        const nearSide=new THREE.Vector3(0,0,1).applyQuaternion(rotation);
        const north=new THREE.Vector3(0,1,0).applyQuaternion(rotation);
        assert(nearSide.dot(directions.moon)<-0.9999 && north.dot(directions.moonPole)>0.98,
          'The Moon near side and north pole do not follow the Earth-Moon orientation.');
      }
      const albedo=await loadMoonAlbedo();
      const sample=(longitude,latitude)=>{
        const x=Math.floor((longitude+180)/360*albedo.width);
        const y=Math.floor((90-latitude)/180*albedo.height);
        return albedo.pixels[(y*albedo.width+x)*4];
      };
      assert(sample(-20,20)<sample(0,-30)*0.8,'The lunar albedo map lost its mare/highland contrast.');
    }],
    ['3D Moon enters view during automatic playback without dragging',()=>fixture({globePlaces:true},async({view,document})=>{
      const originalFrame=view.requestAnimationFrame;
      const originalCancelFrame=view.cancelAnimationFrame;
      const frames=[];
      view.requestAnimationFrame=callback=>{frames.push(callback);return frames.length;};
      view.cancelAnimationFrame=()=>{};
      Object.defineProperty(document,'hidden',{value:false,configurable:true});
      view.location.hash='/map?globe=1';
      await waitFor(()=>document.querySelector('#world-map-globe')?.dataset.landLevel==='medium','3D globe');
      const canvas=document.querySelector('#world-map-globe');
      await waitFor(()=>frames.length,'automatic playback');
      const base=view.performance.now();
      let moonInViewAt=-1;
      const positions=[];
      for (let elapsed=0;elapsed<=15000;elapsed+=500) {
        const frame=frames.shift();
        assert(frame,'Automatic playback stopped before the Moon crossed the view.');
        frame(base+elapsed);
        const x=Number(canvas.dataset.moonScreenX);
        const y=Number(canvas.dataset.moonScreenY);
        const z=Number(canvas.dataset.moonScreenZ);
        positions.push({elapsed,x,y,z,occluded:canvas.dataset.moonOccludedByEarth});
        if (x>=0 && x<=1100 && y>=0 && y<=540 && z>=-1 && z<=1 &&
          canvas.dataset.moonOccludedByEarth==='false') {
          moonInViewAt=elapsed;
          break;
        }
      }
      view.requestAnimationFrame=originalFrame;
      view.cancelAnimationFrame=originalCancelFrame;
      const closestToView=positions.reduce((closest,position)=>
        Math.abs(position.y-270)<Math.abs(closest.y-270)?position:closest);
      assert(moonInViewAt>=0 && moonInViewAt<=10000,
        `The Moon did not enter the view promptly: ${moonInViewAt<0?JSON.stringify(closestToView):moonInViewAt+'ms'}`);
    })],
    ['3D automatic mode occasionally draws a dotted comet',()=>fixture({globePlaces:true},async({view,document})=>{
      const originalRandom=view.Math.random;
      const originalFrame=view.requestAnimationFrame;
      const frames=[];
      view.Math.random=()=>0;
      view.requestAnimationFrame=callback=>{frames.push(callback);return frames.length;};
      Object.defineProperty(document,'hidden',{value:false,configurable:true});
      view.location.hash='/map?globe=1';
      await waitFor(()=>document.querySelector('#world-map-globe')?.dataset.landLevel==='medium','3D globe');
      const canvas=document.querySelector('#world-map-globe');
      assert(canvas.dataset.cometVisible==='false','The comet appeared outside automatic mode.');
      await waitFor(()=>frames.length,'automatic animation');
      const base=view.performance.now();
      const renderAt=elapsed=>{
        const frame=frames.shift();
        assert(frame,'Automatic animation did not schedule its next frame.');
        frame(base+elapsed);
        return {visible:canvas.dataset.cometVisible==='true',
          progress:Number(canvas.dataset.cometProgress)};
      };
      const comet=renderAt(45100);
      assert(comet.visible && Number(canvas.dataset.cometPointCount)>=16 &&
        Number.isFinite(comet.progress),'The scheduled comet was not rendered as a dotted trail.');
      const moving=renderAt(46000);
      assert(moving.visible && moving.progress>comet.progress,
        'The comet trail did not move across the globe.');
      assert(!renderAt(50000).visible,'The comet remained visible after its flyby.');
      assert(!renderAt(94900).visible,'A second comet appeared too soon.');
      assert(renderAt(95100).visible,'Automatic playback did not schedule the next occasional comet.');
      view.requestAnimationFrame=originalFrame;
      view.Math.random=originalRandom;
    })],
    ['3D globe idle simulation pauses and resumes continuously on input',()=>fixture({globePlaces:true},async({view,document})=>{
      Object.defineProperty(document,'hidden',{value:false,configurable:true});
      const originalFrame=view.requestAnimationFrame;
      const originalCancelFrame=view.cancelAnimationFrame;
      const originalTimeout=view.setTimeout;
      const originalClearTimeout=view.clearTimeout;
      const frames=new Map();
      const idleTimers=new Map();
      let nextFrameId=0;
      let nextTimerId=-1;
      view.requestAnimationFrame=callback=>{
        const id=++nextFrameId;
        frames.set(id,callback);
        return id;
      };
      view.cancelAnimationFrame=id=>frames.delete(id);
      view.setTimeout=(callback,delay,...args)=>{
        if (delay!==3000) return originalTimeout(callback,delay,...args);
        const id=nextTimerId--;
        idleTimers.set(id,()=>callback(...args));
        return id;
      };
      view.clearTimeout=id=>{
        if (idleTimers.delete(id)) return;
        originalClearTimeout(id);
      };
      const fireIdleTimer=()=>{
        const [id,callback]=[...idleTimers.entries()].pop() || [];
        assert(callback,'The three-second idle timer was not scheduled.');
        idleTimers.delete(id);
        callback();
      };
      const advanceFrame=elapsed=>{
        const [id,callback]=frames.entries().next().value || [];
        assert(callback,'The animation did not schedule a frame.');
        frames.delete(id);
        callback(view.performance.now()+elapsed);
      };
      view.location.hash='/map?globe=1';
      await waitFor(()=>document.querySelector('#world-map-globe')?.dataset.landLevel==='medium','3D globe');
      const marker=document.querySelector('.map-marker[data-map-place="Shanghai, China"]');
      const canvas=document.querySelector('#world-map-globe');
      const gl=canvas.getContext('webgl2');
      assert(gl,'The globe renderer is unavailable.');
      const renderedPixels=()=>{
        const pixels=new Uint8Array(canvas.width*canvas.height*4);
        gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
        return pixels;
      };
      const original=marker.getAttribute('transform');
      assert(idleTimers.size===1 && frames.size===0,'Automatic mode did not wait for its idle timer.');
      fireIdleTimer();
      assert(frames.size===1,'The idle timer did not start automatic mode.');
      advanceFrame(2500);
      assert(marker.getAttribute('transform')!==original,'The Earth did not rotate during simulation.');
      const pausedMarker=marker.getAttribute('transform');
      const pausedPixels=renderedPixels();
      const outsidePointer=(target,type,x,y)=>target.dispatchEvent(new view.PointerEvent(type,{
        pointerId:23,pointerType:'mouse',isPrimary:true,bubbles:true,cancelable:true,
        clientX:x,clientY:y,button:0
      }));
      const pageRoot=document.documentElement;
      outsidePointer(document.querySelector('.site-header'),'pointermove',5,5);
      outsidePointer(document.body,'pointermove',5,view.innerHeight/2);
      outsidePointer(document.querySelector('.site-footer'),'pointermove',5,view.innerHeight-5);
      outsidePointer(pageRoot,'pointerdown',view.innerWidth-1,view.innerHeight/2);
      outsidePointer(pageRoot,'pointermove',view.innerWidth-1,view.innerHeight/2+40);
      outsidePointer(pageRoot,'pointerup',view.innerWidth-1,view.innerHeight/2+40);
      document.body.dispatchEvent(new view.WheelEvent('wheel',{deltaY:120,bubbles:true,cancelable:true}));
      assert(frames.size===1,'Activity outside the map stopped automatic playback.');
      document.querySelector('#world-map').dispatchEvent(new view.PointerEvent('pointermove',{
        pointerId:23,pointerType:'mouse',isPrimary:true,bubbles:true,cancelable:true
      }));
      assert(frames.size===0,'Mouse movement did not pause the simulation.');
      await new Promise(resolve=>setTimeout(resolve,500));
      assert(marker.getAttribute('transform')===pausedMarker,
        'The Earth-Moon system moved while paused.');
      const stillPixels=renderedPixels();
      assert(pausedPixels.every((pixel,index)=>pixel===stillPixels[index]),
        'The globe changed visually while paused.');
      await new Promise(resolve=>setTimeout(resolve,2400));
      assert(marker.getAttribute('transform')===pausedMarker,
        'The simulation resumed before three seconds of inactivity.');
      fireIdleTimer();
      advanceFrame(1000);
      const resumedMarker=marker.getAttribute('transform');
      const markerPosition=transform=>transform.match(/translate\(([-\d.]+),([-\d.]+)\)/).slice(1).map(Number);
      const markerDistance=(first,second)=>{
        const [firstX,firstY]=markerPosition(first);
        const [secondX,secondY]=markerPosition(second);
        return Math.hypot(firstX-secondX,firstY-secondY);
      };
      assert(resumedMarker!==pausedMarker && markerDistance(pausedMarker,resumedMarker)<markerDistance(original,pausedMarker),
        'The simulation did not resume continuously from its paused position.');
      document.querySelector('#world-map').dispatchEvent(new view.PointerEvent('pointerdown',{
        pointerId:23,pointerType:'mouse',isPrimary:true,button:0,bubbles:true,cancelable:true
      }));
      const lastSimulatedMarker=marker.getAttribute('transform');
      document.querySelector('#world-map').dispatchEvent(new view.PointerEvent('pointerup',{
        pointerId:23,pointerType:'mouse',isPrimary:true,button:0,bubbles:true,cancelable:true
      }));
      fireIdleTimer();
      advanceFrame(1000);
      assert(marker.getAttribute('transform')!==lastSimulatedMarker,
        'The simulation did not continue after a second idle period.');
      const hiddenMarker=marker.getAttribute('transform');
      Object.defineProperty(document,'hidden',{value:true,configurable:true});
      document.dispatchEvent(new view.Event('visibilitychange'));
      assert(frames.size===0 && marker.getAttribute('transform')===hiddenMarker,
        'Hiding the page did not pause the simulation.');
      delete document.hidden;
      view.location.hash='/map?globe=0';
      await waitFor(()=>!document.querySelector('#world-map-globe'),'simulation cleanup');
      view.requestAnimationFrame=originalFrame;
      view.cancelAnimationFrame=originalCancelFrame;
      view.setTimeout=originalTimeout;
      view.clearTimeout=originalClearTimeout;
    })],
    ['3D globe respects reduced motion',()=>fixture({globePlaces:true,reducedMotion:true},async({view,document})=>{
      const frames=[];
      view.requestAnimationFrame=callback=>{frames.push(callback);return frames.length;};
      view.location.hash='/map?globe=1';
      await waitFor(()=>document.querySelector('#world-map-globe')?.dataset.landLevel==='medium','3D globe');
      await new Promise(resolve=>setTimeout(resolve,3500));
      assert(frames.length===0,'Reduced motion did not prevent automatic simulation.');
    })],
    ['3D globe opens by default and supports rotation, zoom and mode switching',()=>fixture({globePlaces:true},async({view,document})=>{
      view.location.hash='/map';
      await waitFor(()=>document.querySelector('.map-marker[data-map-place="Shanghai, China"]') &&
        document.querySelector('#world-map-globe') && !document.querySelector('#world-map-globe').hidden &&
        document.querySelector('#world-map-globe').width>500,'3D globe render');
      const svg=document.querySelector('#world-map');
      const canvas=document.querySelector('#world-map-globe');
      const flatCanvas=document.querySelector('#world-map-dots');
      assert(!document.querySelector('.globe-simulation-clock'),'The accelerated simulation prompt is still visible.');
      assert(document.querySelector('.map-credit a[href="https://svs.gsfc.nasa.gov/4720/"]'),
        'The lunar imagery attribution is missing in globe mode.');
      assert(flatCanvas.hidden,'3D preview did not hide the flat-map canvas.');
      const svgBounds=svg.getBoundingClientRect();
      const globeBounds=canvas.getBoundingClientRect();
      assert(Math.abs(svgBounds.width-globeBounds.width)<1 && Math.abs(svgBounds.height-globeBounds.height)<1,'Globe canvas changed the map dimensions.');
      view.dispatchEvent(new view.Event('resize'));
      const ratio=Math.min(view.devicePixelRatio || 1,2);
      assert(Math.abs(canvas.width-svgBounds.width*ratio)<2 && Math.abs(canvas.height-svgBounds.height*ratio)<2,'Globe drawing resolution did not follow the viewport size.');
      const gl=canvas.getContext('webgl2');
      assert(gl,'Three.js did not initialize a WebGL2 renderer.');
      const pixels=new Uint8Array(canvas.width*canvas.height*4);
      gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      let opaquePixels=0;
      for (let index=3;index<pixels.length;index+=4) if (pixels[index]>200) opaquePixels++;
      assert(opaquePixels>10000,'The globe canvas rendered no visible sphere pixels.');
      const baseLandDots=Number(canvas.dataset.landPointCount);
      assert(canvas.dataset.landLevel==='medium' && baseLandDots>1000 && Number(canvas.dataset.oceanPointCount)>800,
        `The globe does not start with the medium land-dot layer (land ${baseLandDots}, ocean ${canvas.dataset.oceanPointCount}).`);
      assert(Number(canvas.dataset.antarcticaPointCount)>0,'The 3D globe land-dot layer omitted Antarctica.');
      const marker=document.querySelector('.map-marker[data-map-place="Shanghai, China"]');
      const allAvatarsHidden=()=>[...document.querySelectorAll('.map-marker-logo')].every(icon=>icon.getAttribute('display')==='none');
      assert(allAvatarsHidden(),'Map markers should all be dots at the initial 100% zoom.');
      assert([...document.querySelectorAll('.map-leaders line')].every(line=>view.getComputedStyle(line).opacity==='0'),
        'Dense-layout leader lines should be hidden at the initial zoom.');
      const markerBounds=marker.getBoundingClientRect();
      assert(Math.abs(markerBounds.left+markerBounds.width/2-(svgBounds.left+svgBounds.width/2))<svgBounds.width*.25,
        'The initial globe view does not center the Shanghai photo region.');
      assert(Math.abs(markerBounds.top+markerBounds.height/2-(svgBounds.top+svgBounds.height/2))<svgBounds.height*.25,
        'The initial globe view does not vertically center the Shanghai photo region.');
      document.querySelector('[data-map-zoom="in"]').click();
      assert(document.querySelector('#map-zoom-level').textContent==='140%','Globe zoom controls did not update the zoom level.');
      const mediumLandDots=Number(canvas.dataset.landPointCount);
      assert(canvas.dataset.landLevel==='medium' && mediumLandDots===baseLandDots,'Medium land-dot density changed at 140% zoom.');
      assert(allAvatarsHidden(),'Map avatars appeared before the previous zoom threshold.');
      for (let step=0;step<2;step++) document.querySelector('[data-map-zoom="in"]').click();
      document.querySelector('[data-map-zoom="in"]').click();
      assert(document.querySelector('#map-zoom-level').textContent==='384%','Globe did not reach the LOD transition test zoom.');
      const mediumOpacity=Number(canvas.dataset.mediumOpacity);
      const fineOpacity=Number(canvas.dataset.fineOpacity);
      assert(canvas.dataset.landLevel==='transition' && mediumOpacity>0 && mediumOpacity<1 &&
        fineOpacity>0 && fineOpacity<1 && Math.abs(mediumOpacity+fineOpacity-1)<.01,
        'Medium and fine land dots did not crossfade smoothly in the transition band.');
      const cameraDistance=Number(canvas.dataset.cameraDistance);
      for (let step=0;step<8;step++) document.querySelector('[data-map-zoom="in"]').click();
      assert(document.querySelector('#map-zoom-level').textContent==='800%','Globe did not reach the maximum zoom.');
      assert(Number(canvas.dataset.cameraDistance)===cameraDistance && cameraDistance>1,'Zooming moved the camera inside the globe.');
      assert(canvas.dataset.landLevel==='fine' && Number(canvas.dataset.landPointCount)>mediumLandDots,'High zoom did not use the fine land-dot layer.');
      const visibleMarkers=[...document.querySelectorAll('.map-marker')].filter(node=>node.getAttribute('display')!=='none');
      assert(visibleMarkers.length>0 && visibleMarkers.every(node=>node.querySelector('.map-marker-logo').getAttribute('display')!=='none'),
        'Some front-facing locations still use dots at maximum zoom.');
      const nearbyAvatars=[...document.querySelectorAll('.map-marker-logo')].filter(icon=>
        ['Shanghai, China','Shanghai East, China','Shanghai South, China','Shanghai West, China']
          .includes(icon.closest('.map-marker').dataset.mapPlace) && icon.getAttribute('display')!=='none');
      assert(nearbyAvatars.length>0,'Dense nearby locations still have no visible shutter icons at maximum zoom.');
      const avatarBounds=nearbyAvatars[0].getBoundingClientRect();
      assert(Math.abs(avatarBounds.width-32*48/52*0.7)<1,'Globe shutter artwork is not 70% of its original visible size.');
      const centers=visibleMarkers.map(node=>{
        const bounds=node.getBoundingClientRect();
        return [bounds.left+bounds.width/2,bounds.top+bounds.height/2];
      });
      for (let first=0;first<centers.length;first++) for (let second=first+1;second<centers.length;second++) {
        assert(Math.hypot(centers[first][0]-centers[second][0],centers[first][1]-centers[second][1])>=29,
          'Maximum-zoom shutter icons overlap.');
      }
      assert(document.querySelectorAll('.map-leaders line[opacity="1"]').length>0,'Offset maximum-zoom markers have no connector lines.');
      document.querySelector('[data-map-zoom="reset"]').click();
      assert(document.querySelector('#map-zoom-level').textContent==='100%','Globe reset did not restore the initial zoom.');
      assert(allAvatarsHidden() && canvas.dataset.landLevel==='medium' && Number(canvas.dataset.landPointCount)===baseLandDots,
        'Globe reset did not restore dots and the medium land layer.');
      const original=marker.getAttribute('transform');
      const x=svgBounds.left+svgBounds.width/2;
      const y=svgBounds.top+svgBounds.height/2;
      const pointer=(type,clientX,clientY)=>svg.dispatchEvent(new view.PointerEvent(type,{
        pointerId:7,pointerType:'mouse',isPrimary:true,button:0,buttons:type==='pointerup'?0:1,
        clientX,clientY,bubbles:true,cancelable:true
      }));
      pointer('pointerdown',x,y);
      pointer('pointermove',x+45,y+16);
      pointer('pointerup',x+45,y+16);
      assert(marker.getAttribute('transform')!==original,'Dragging the globe did not rotate its locations.');
      const mapLink=document.querySelector('[data-nav="map"]');
      const globeWrap=svg.parentElement;
      const globeHash=mapLink.getAttribute('href');
      assert(globeHash==='#/map','The Map navigation link dropped the default globe mode.');
      view.location.hash=marker.getAttribute('href');
      await waitFor(()=>document.querySelector('#photo-grid'),'marker destination');
      assert(!document.querySelector('#world-map-globe'),'Leaving the map did not dispose the globe.');
      assert(mapLink.getAttribute('href')===globeHash,'Leaving the globe reset the Map navigation target.');
      view.location.hash=globeHash;
      await waitFor(()=>document.querySelector('#world-map-globe') && !document.querySelector('#world-map-globe').hidden &&
        document.querySelector('#world-map-globe').width>500,'globe return navigation');
      const modeToggle=document.querySelector('[data-map-mode-toggle]');
      assert(modeToggle?.dataset.mapMode==='flat' && modeToggle.title==='Switch to flat map' && modeToggle.querySelector('svg'),
        '3D mode does not offer a labelled flat-map toggle.');
      assert(modeToggle.querySelector('svg').getAttribute('data-lucide')==='map','3D mode toggle icon is incorrect.');
      assert(document.querySelectorAll('.map-controls [data-map-zoom]').length===3,'Right-side map controls changed.');
      modeToggle.click();
      await waitFor(()=>view.location.hash==='#/map?globe=0' && document.querySelector('#world-map-dots') &&
        !document.querySelector('#world-map-dots').hidden,'flat-map toggle');
      assert(!document.querySelector('.map-credit a[href="https://svs.gsfc.nasa.gov/4720/"]'),
        'The lunar imagery attribution remained in flat mode.');
      const flatToggle=document.querySelector('[data-map-mode-toggle]');
      assert(flatToggle.dataset.mapMode==='globe' && flatToggle.title==='Switch to 3D globe','Flat mode does not offer a labelled globe toggle.');
      assert(flatToggle.querySelector('svg').getAttribute('data-lucide')==='orbit','Flat-map toggle repeats the language globe icon.');
      assert(document.querySelectorAll('.map-controls [data-map-zoom]').length===3,'Right-side map controls changed after switching.');
      assert(mapLink.getAttribute('href')==='#/map?globe=0','The Map navigation link dropped the flat mode.');
      view.location.hash='/about';
      await waitFor(()=>document.querySelector('#contact'),'flat-map leave navigation');
      assert(mapLink.getAttribute('href')==='#/map?globe=0','Leaving the flat map reset the navigation target.');
      view.location.hash=mapLink.getAttribute('href');
      await waitFor(()=>document.querySelector('[data-map-mode-toggle]')?.dataset.mapMode==='globe','flat-map return navigation');
      document.querySelector('[data-map-mode-toggle]').click();
      await waitFor(()=>view.location.hash==='#/map' && document.querySelector('#world-map-globe') &&
        !document.querySelector('#world-map-globe').hidden,'globe toggle');
      view.location.hash='/map?globe=1';
      await waitFor(()=>mapLink.getAttribute('href')==='#/map?globe=1' &&
        document.querySelector('#world-map-globe')?.dataset.landLevel==='medium','legacy globe link');
      assert(mapLink.getAttribute('href')==='#/map?globe=1','The legacy globe link did not preserve its navigation target.');
    })],
    ['Land-only map keeps oceans transparent, theme colors correct and dimensions stable',()=>fixture({cachedMapBackground:true},async({view,document,state})=>{
      view.location.hash='/map?globe=0';
      await waitFor(()=>document.querySelector('.map-marker'));
      const svg=document.querySelector('#world-map');
      const canvas=document.querySelector('#world-map-dots');
      const land=view.topojson.merge(state.topology,state.topology.objects.countries.geometries);
      const projection=view.d3.geoNaturalEarth1().fitExtent([[18,20],[1082,520]],land);
      const maskCanvas=document.createElement('canvas');
      maskCanvas.width=1100;maskCanvas.height=540;
      const maskContext=maskCanvas.getContext('2d');
      maskContext.beginPath();view.d3.geoPath(projection,maskContext)(land);maskContext.fill();
      const mask=maskContext.getImageData(0,0,1100,540).data;
      const pixels=(expected,phase)=>{
        const bounds=svg.getBoundingClientRect();
        const displayed=canvas.getBoundingClientRect();
        assert(Math.abs(displayed.width-bounds.width)<1 && Math.abs(displayed.height-bounds.height)<1 &&
          Math.abs(displayed.top-bounds.top)<1 && Math.abs(displayed.left-bounds.left)<1,'Canvas and marker layers do not share the same display dimensions and origin.');
        const ratio=Math.min(view.devicePixelRatio || 1,2);
        const image=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height);
        const viewport=svg.viewBox.baseVal;
        const maskAlpha=(mapX,mapY)=>mapX>=0 && mapX<1100 && mapY>=0 && mapY<540?mask[(Math.floor(mapY)*1100+Math.floor(mapX))*4+3]:0;
        let landSamples=0;
        let seaSamples=0;
        let transparent=0;
        for (let offset=3;offset<image.data.length;offset+=4) if (image.data[offset]===0) transparent++;
        assert(transparent/(canvas.width*canvas.height)>.9,'Map background is not transparent between dots.');
        for (let screenY=5.5;screenY<bounds.height;screenY+=11) {
          for (let screenX=5.5;screenX<bounds.width;screenX+=11) {
            const mapX=viewport.x+screenX/bounds.width*viewport.width;
            const mapY=viewport.y+screenY/bounds.height*viewport.height;
            const onLand=maskAlpha(mapX,mapY)>80;
            const nearby=[[-2,-2],[0,-2],[2,-2],[-2,0],[0,0],[2,0],[-2,2],[0,2],[2,2]].map(([offsetX,offsetY])=>maskAlpha(mapX+offsetX,mapY+offsetY));
            if (onLand?nearby.some(alpha=>alpha<240):nearby.some(alpha=>alpha>0)) continue;
            const offset=(Math.floor(screenY*ratio)*canvas.width+Math.floor(screenX*ratio))*4;
            const alpha=image.data[offset+3];
            if (onLand) {
              landSamples++;
              assert(alpha>0,`${phase}: missing land dot at ${screenX},${screenY}; canvas ${canvas.width}x${canvas.height}, bounds ${bounds.width}x${bounds.height}.`);
              if (alpha>240) assert(Math.abs(image.data[offset]-expected)<3 && Math.abs(image.data[offset+1]-expected)<3 && Math.abs(image.data[offset+2]-expected)<3,'Land dots have the wrong theme color.');
            } else {
              seaSamples++;
              assert(alpha===0,'An ocean dot or background fill remains.');
            }
          }
        }
        assert(landSamples>0 && seaSamples>0,'Map test did not cover both land and ocean.');
        assert(view.getComputedStyle(svg.parentElement).backgroundColor==='rgba(0, 0, 0, 0)','Map container still has an opaque background.');
      };
      const dimensions=[canvas.width,canvas.height];
      pixels(21,'initial light');
      document.querySelector('#theme-toggle').click();
      pixels(242,'dark theme');
      assert(canvas.width===dimensions[0] && canvas.height===dimensions[1],'Theme switching resized the canvas.');
      document.querySelector('[data-map-zoom="in"]').click();
      pixels(242,'zoomed dark');
      assert(document.querySelector('#map-zoom-level').textContent==='140%','Zoom controls stopped working.');
      document.querySelector('[data-map-zoom="reset"]').click();
      assert(canvas.width===dimensions[0] && canvas.height===dimensions[1],'Zooming changed the canvas dimensions.');
      view.frameElement.style.width='320px';
      view.dispatchEvent(new view.Event('themechange'));
      await waitFor(()=>canvas.width===Math.ceil(svg.getBoundingClientRect().width*Math.min(view.devicePixelRatio || 1,2)) &&
        canvas.height===Math.ceil(svg.getBoundingClientRect().height*Math.min(view.devicePixelRatio || 1,2)),'responsive canvas dimensions');
      view.dispatchEvent(new view.Event('themechange'));
      pixels(242,'mobile dark');
      document.querySelector('#theme-toggle').click();
      pixels(21,'mobile light');
    })],
    ['Map language switching keeps localized load and unresolved-location errors',async()=>{
      await fixture({topologyFailures:1},async({view,document,state})=>{
        view.siteI18n.set('zh');
        view.location.hash='/map?globe=0';
        await waitFor(()=>document.querySelector('.map-error'),'map load error');
        assert(document.querySelector('.map-error').textContent==='世界地图加载失败，请检查网络后重试。','Map load error did not use Chinese.');
        view.siteI18n.set('fr');
        assert(document.querySelector('.map-error').textContent==='La carte du monde n’a pas pu être chargée. Vérifiez votre connexion et réessayez.',
          'Map load error did not switch from Chinese to French.');
        view.siteI18n.set('en');
        assert(document.querySelector('.map-error').textContent==='The world map could not be loaded. Please check your connection and try again.' &&
          state.topologyReads===1,'Changing language retried or lost the map load error.');
      });
      for (const hash of ['/map?globe=0','/map']) {
        await fixture({unplacedLocation:true},async({view,document})=>{
          view.siteI18n.set('zh');
          view.location.hash=hash;
          await waitFor(()=>{
            const empty=document.querySelector('#map-empty');
            return empty && !empty.hidden && empty.firstChild.textContent==='无法定位这些地点';
          },'unplaced map location');
          const empty=document.querySelector('#map-empty');
          view.siteI18n.set('fr');
          assert(empty.firstChild.textContent==='Ces lieux n’ont pas pu être localisés','Unplaced-location error did not switch to French.');
          view.siteI18n.set('en');
          assert(empty.firstChild.textContent==='Locations could not be placed','Unplaced-location error did not switch to English.');
        });
      }
    }],
    ['Map dependencies load on demand and topology failures can be retried',()=>fixture({topologyFailures:1},async({view,document,state})=>{
      assert(!document.querySelector('script[src*="vendor/d3-"]'),'Homepage loaded map scripts.');
      assert(!document.querySelector('link[href*="viewfinder.css"]'),'Homepage loaded map styles.');
      view.location.hash='/map?globe=0';
      await waitFor(()=>document.querySelector('.map-error'));
      assert(document.querySelector('link[href*="viewfinder.css"]'),'Map styles were not requested.');
      view.location.hash='/about';
      await waitFor(()=>document.querySelector('#contact'));
      view.location.hash='/map?globe=0';
      await waitFor(()=>document.querySelector('.map-marker'));
      assert(state.topologyReads===2,'Failed topology remained cached.');
      assert(document.querySelectorAll('script[src*="vendor/d3-"]').length===3,'Map scripts were duplicated.');
      const canvas=document.querySelector('#world-map-dots');
      const data=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
      assert(new Set(data).size>3,'Map canvas is blank.');
      assert((state.externalMapRequests || 0)===0,
        `The map requested world geometry from an external CDN: ${(state.externalMapURLs || []).join(', ')}.`);
    })],
    ['Backup volumes round-trip together and reject missing parts',async()=>{
      await fixture({backup:true},async({view,state})=>{
        assert(view.siteBackup?.createVolumes,`Backup volume module did not load: ${state.errors.join('; ')}`);
        const source={project_url:'https://ejvwbttrqakzgzjshlqq.supabase.co',bucket:'portfolio-images'};
        const image=new Uint8Array(48*1024);
        image.set([0xff,0xd8,0xff]);
        const records=Array.from({length:5},(_,index)=>({
          id:`volume-photo-${index}`,title:`Volume photo ${index}`,category:'nature',tags:[],
          location:'',location_status:'legacy',location_latitude:null,location_longitude:null,
          location_country_code:null,taken_on:null,bundled_filename:null,
          storage_path:`00000000-0000-0000-0000-${String(index+1).padStart(12,'0')}.jpg`,
          image_variants:false,edited_storage_path:null,edited_image_variants:false,
          edit_adjustments:{},published:false,sort_order:index,created_at:'2026-01-01T00:00:00Z',edit_version:1
        }));
        const volumes=[];
        for await (const volume of view.siteBackup.createVolumes(records,[],source,
          async()=>new Blob([image]),()=>{},async()=>{},70*1024)) volumes.push(volume);
        assert(volumes.length>1 && volumes.every(volume=>volume.blob.size<=70*1024),
          'Export did not split the synthetic backup within the per-volume limit.');
        const parts=volumes.map((volume,index)=>new view.File([volume.blob],`part-${index+1}.zip`));
        const restored=await view.siteBackup.read([...parts].reverse(),source);
        assert(restored.partCount===volumes.length && restored.records.length===records.length &&
          restored.files.size===records.length,'The selected volumes did not restore as one complete backup.');
        const recovered=await restored.get(`cloud/${records[0].storage_path}`);
        assert(await view.siteBackup.digest(recovered)===await view.siteBackup.digest(image),
          'Image bytes changed across the volume round trip.');
        const expectRejected=async(selected,label)=>{
          let reason='';
          try { await view.siteBackup.read(selected,source); } catch(error) { reason=error.message; }
          assert(reason.includes('missing, duplicated, or from different backups'),
            `${label} was not rejected as an incomplete or inconsistent backup: ${reason}`);
        };
        await expectRejected(parts.slice(0,-1),'A missing final volume');
        await expectRejected([parts[0],parts[0],...parts.slice(1)],'A duplicate volume');
        const otherVolumes=[];
        for await (const volume of view.siteBackup.createVolumes(records,[],source,
          async()=>new Blob([image]),()=>{},async()=>{},70*1024)) otherVolumes.push(volume);
        const mixed=parts.slice();
        mixed[1]=new view.File([otherVolumes[1].blob],'other-part-2.zip');
        await expectRejected(mixed,'A volume from another backup');
        const legacyPath=`cloud/${records[0].storage_path}`;
        const legacyManifest={
          format:'jiaqi-photo-journal-full',version:1,exported_at:'2026-01-01T00:00:00Z',
          source,photos:[records[0]],files:[{path:legacyPath,size:image.length,sha256:await view.siteBackup.digest(image)}]
        };
        const legacyEntries={
          'manifest.json':new view.Uint8Array(new TextEncoder().encode(JSON.stringify(legacyManifest))),
          [legacyPath]:new view.Uint8Array(image)
        };
        const legacyZip=view.fflate.zipSync(legacyEntries,{level:0});
        const legacyFile=new view.File([legacyZip],'legacy.zip');
        const legacy=await view.siteBackup.read(legacyFile,source);
        assert(legacy.partCount===1 && legacy.records.length===1 && legacy.files.size===1 &&
          await view.siteBackup.digest(await legacy.get(legacyPath))===await view.siteBackup.digest(image),
          'A legacy single-volume ZIP backup did not remain readable.');
      });
    }],
    ['Backup handles metadata-only volumes and rejects oversized inventories',async()=>{
      await fixture({backup:true},async({view})=>{
        const source={project_url:'https://ejvwbttrqakzgzjshlqq.supabase.co',bucket:'portfolio-images'};
        const image=new view.Uint8Array(4096);
        image.set([0xff,0xd8,0xff]);
        const record={
          id:'metadata-first',title:'Metadata first',category:'nature',tags:[],location:'',
          bundled_filename:null,storage_path:'00000000-0000-0000-0000-000000000001.jpg',
          image_variants:false,edited_storage_path:null,edited_image_variants:false,
          edit_adjustments:{notes:'x'.repeat(4096)},published:false,sort_order:1
        };
        const volumes=[];
        for await (const volume of view.siteBackup.createVolumes([record],[],source,
          async()=>new Blob([image]),()=>{},async()=>{},8192)) volumes.push(volume);
        assert(volumes.length===2 && volumes[0].manifest.files.length===0 &&
          volumes[1].manifest.files.length===1 && volumes.every(volume=>volume.blob.size<=8192),
          'An image that fits only after the metadata was not split into a second volume.');
        const files=volumes.map((volume,index)=>new view.File([volume.blob],`part-${index+1}.zip`));
        const restored=await view.siteBackup.read(files.reverse(),source);
        assert(restored.records.length===1 &&
          await view.siteBackup.digest(await restored.get(`cloud/${record.storage_path}`))===await view.siteBackup.digest(image),
          'A metadata-only first volume did not round-trip.');
        const longNames=[1,2].map(index=>`${'x'.repeat(190)}-${index}.jpg`);
        const longNameVolumes=[];
        for await (const volume of view.siteBackup.createVolumes([],longNames,source,
          async()=>null,()=>{},async()=>{},2900)) longNameVolumes.push(volume);
        assert(longNameVolumes.length===2 && longNameVolumes.every(volume=>volume.blob.size<=2900),
          'ZIP header sizes were not accounted for when splitting long image names.');
        const longNameFiles=longNameVolumes.map((volume,index)=>new view.File([volume.blob],`long-${index}.zip`));
        assert((await view.siteBackup.read(longNameFiles,source)).files.size===2,
          'Volumes containing long image names could not be read.');
        const names=Array.from({length:10001},(_,index)=>`photo-${index}.jpg`);
        let started=false,reason='';
        try {
          for await (const volume of view.siteBackup.createVolumes([],names,source,async()=>null,
            ()=>{started=true;throw new Error('An image was requested');})) {}
        } catch(error) { reason=error.message; }
        assert(!started && reason.includes('too many files'),
          `An inventory that cannot be restored was not rejected before downloads: ${reason}`);
        const oversized={...record,edit_adjustments:{notes:'x'.repeat(32*1024*1024)}};
        started=false;reason='';
        try {
          for await (const volume of view.siteBackup.createVolumes([oversized],[],source,async()=>null,
            ()=>{started=true;throw new Error('An image was requested');})) {}
        } catch(error) { reason=error.message; }
        assert(!started && reason.includes('32 MiB'),
          `An oversized manifest was not rejected before downloads: ${reason}`);
        const legacyPath=`cloud/${record.storage_path}`;
        const legacyManifest={
          format:'jiaqi-photo-journal-full',version:1,exported_at:'2026-01-01T00:00:00Z',source,
          photos:[oversized],files:[{path:legacyPath,size:image.length,sha256:await view.siteBackup.digest(image)}]
        };
        const legacyEntries={
          'manifest.json':new view.Uint8Array(new TextEncoder().encode(JSON.stringify(legacyManifest))),
          [legacyPath]:image
        };
        const legacyFile=new view.File([view.fflate.zipSync(legacyEntries,{level:0})],'large-legacy.zip');
        const legacy=await view.siteBackup.read(legacyFile,source);
        assert(legacy.records.length===1 && legacy.files.size===1,
          'A legacy ZIP with a manifest larger than 32 MiB was not readable.');
        const volumeManifest={...legacyManifest,version:2,backup_id:'00000000-0000-4000-8000-000000000000',
          part_index:1,last_part:true};
        legacyEntries['manifest.json']=new view.Uint8Array(new TextEncoder().encode(JSON.stringify(volumeManifest)));
        const oversizedVolume=new view.File([view.fflate.zipSync(legacyEntries,{level:0})],'oversized-volume.zip');
        reason='';
        try { await view.siteBackup.read(oversizedVolume,source); } catch(error) { reason=error.message; }
        assert(reason.includes('Invalid backup manifest.'),'A new volume with an oversized manifest was accepted.');
      });
    }],
    ['Backup multi-volume downloads report their count and preview together',async()=>{
      await fixture({admin:true,mutable:true,backup:true},async({view,document,state})=>{
        view.location.hash='/admin';
        await waitFor(()=>document.querySelector('[data-admin-action="backup-export"]'));
        const createVolumes=view.siteBackup.createVolumes;
        view.siteBackup.createVolumes=(...args)=>createVolumes(...args,6144);
        document.querySelector('[data-admin-action="backup-export"]').click();
        await waitFor(()=>state.backupDownloads.length>1,'multiple backup downloads');
        await waitFor(()=>!document.querySelector('[data-admin-action="backup-preview"]').disabled,'backup export completion');
        const downloads=state.backupDownloads;
        assert(downloads.every((download,index)=>download.name.endsWith(`-part-${String(index+1).padStart(3,'0')}.zip`)),
          'Backup volume download names were not consecutive.');
        assert(document.querySelector('#admin-message').textContent.includes(`Requested ${downloads.length} backup volume downloads`),
          'The export did not report how many downloads were requested.');
        const transfer=new view.DataTransfer();
        downloads.slice().reverse().forEach(download=>transfer.items.add(new view.File([download.blob],download.name)));
        document.querySelector('#backup-file').files=transfer.files;
        document.querySelector('[data-admin-action="backup-preview"]').click();
        await waitFor(()=>document.querySelector('[data-admin-action="backup-restore"]') ||
          document.querySelector('#admin-message')?.textContent!=='Working...','multi-volume restore preview');
        assert(document.querySelector('[data-admin-action="backup-restore"]'),
          `Downloaded volumes could not be previewed together: ${document.querySelector('#admin-message')?.textContent}`);
      });
    }],
    ['Backup archives verify images and restore without exposing drafts or deleting newer photos',async()=>{
      await fixture({admin:true,mutable:true,backup:true},async({view,document,state})=>{
        view.location.hash='/admin';
        await waitFor(()=>document.querySelector('[data-admin-action="backup-export"]'));
        document.querySelector('[data-admin-action="backup-export"]').click();
        await waitFor(()=>state.backupDownload && state.backupDownloadName,'backup download');
        await waitFor(()=>!document.querySelector('[data-admin-action="backup-preview"]').disabled,'backup export completion');
        const file=new view.File([state.backupDownload],'backup.zip',{type:'application/zip'});
        const source={project_url:'https://ejvwbttrqakzgzjshlqq.supabase.co',bucket:'portfolio-images'};
        const decoded=await view.siteBackup.read(file,source);
        assert(decoded.records.length===3 && decoded.files.size>=26,'Backup omitted records or images.');
        const broken=view.fflate.unzipSync(new Uint8Array(await file.arrayBuffer()));
        broken[Object.keys(broken).find(path=>path.startsWith('cloud/'))][0]^=1;
        const corrupted=new view.File([view.fflate.zipSync(broken,{level:0})],'corrupt.zip');
        let rejected=false;
        try { await view.siteBackup.read(corrupted,source); } catch(error) { rejected=error.message.includes('verification'); }
        assert(rejected,'A corrupted backup image was accepted.');
        const damaged=new Uint8Array(await file.arrayBuffer());
        const text=new TextEncoder().encode('Shanghai street');
        const position=damaged.findIndex((byte,index)=>byte===text[0] &&
          text.every((value,offset)=>damaged[index+offset]===value));
        assert(position>=0,'Backup metadata was not found for the corruption test.');
        damaged[position]^=1;
        rejected=false;
        try { await view.siteBackup.read(new view.File([damaged],'damaged.zip'),source); }
        catch { rejected=true; }
        assert(rejected,'Corrupted backup metadata was accepted.');
        const removed=state.records.splice(1,1)[0];
        state.records[0].title='Newer title';
        state.records[0].published=false;
        state.records[0].edit_version++;
        state.records.push({...removed,id:'new-after-backup',title:'Newer photograph',sort_order:40});
        state.objects.set(state.records[0].storage_path,new Blob(['invalid image'],{type:'image/jpeg'}));
        state.invalidBundledName='L1000014.jpg';
        const transfer=new view.DataTransfer();
        transfer.items.add(file);
        document.querySelector('#backup-file').files=transfer.files;
        document.querySelector('[data-admin-action="backup-preview"]').click();
        await waitFor(()=>document.querySelector('[data-admin-action="backup-restore"]') ||
          document.querySelector('#admin-message')?.textContent!=='Working...','restore preview response');
        assert(document.querySelector('[data-admin-action="backup-restore"]'),
          `Restore preview failed: ${document.querySelector('#admin-message')?.textContent}`);
        assert(document.querySelector('#main').textContent.includes('Bundled image needs manual deployment'),
          'A damaged bundled image was not reported for manual deployment.');
        state.accept=true;
        document.querySelector('[data-admin-action="backup-restore"]').click();
        await waitFor(()=>document.querySelector('#admin-message').textContent.includes('Restore completed'),'restore completion');
        assert(state.records.find(photo=>photo.id==='test-first').title==='Shanghai street' &&
          !state.records.find(photo=>photo.id==='test-first').published,'Restore did not preserve the current publication state.');
        assert(state.records.find(photo=>photo.id===removed.id)?.published===false,'A restored photo became public.');
        assert(state.records.some(photo=>photo.id==='new-after-backup'),'Restore removed a newer photo.');
        assert(state.operations.some(item=>item.type==='upload') &&
          state.records[0].storage_path!=='00000000-0000-0000-0000-000000000002.jpg',
          'A damaged existing image was not restored to a new Storage object.');
      });
    }],
    ['Backup legacy previews skip missing images and reject stale edits',async()=>{
      await fixture({admin:true,mutable:true,backup:true},async({view,document,state})=>{
        view.location.hash='/admin';
        await waitFor(()=>document.querySelector('[data-admin-action="backup-preview"]'));
        const backup={format:'jiaqi-photo-journal-metadata',version:1,includes_images:false,
          source:{project_url:'https://ejvwbttrqakzgzjshlqq.supabase.co',bucket:'portfolio-images'},
          cloud_photos:structuredClone(state.records)};
        state.objects.clear();
        const transfer=new view.DataTransfer();
        transfer.items.add(new view.File([JSON.stringify(backup)],'old.json',{type:'application/json'}));
        document.querySelector('#backup-file').files=transfer.files;
        document.querySelector('[data-admin-action="backup-preview"]').click();
        await waitFor(()=>document.querySelector('[data-admin-action="backup-restore"]'),'legacy preview');
        assert(document.querySelector('#main').textContent.includes('Image missing or invalid in Storage'),'Missing legacy image was not reported.');
        state.records[1].title='Concurrent change';
        state.records[1].edit_version++;
        state.accept=true;
        document.querySelector('[data-admin-action="backup-restore"]').click();
        await waitFor(()=>document.querySelector('#admin-message').textContent.includes('changed after the restore preview'),'stale restore rejection');
        assert(state.fixtureWrites===0 && state.records[1].title==='Concurrent change','Stale restore changed data.');
      });
    }],
    ['Backup restore reports failed uploads and does not change metadata',async()=>{
      await fixture({admin:true,mutable:true,backup:true,uploadFailure:true},async({view,document,state})=>{
        view.location.hash='/admin';
        await waitFor(()=>document.querySelector('[data-admin-action="backup-export"]'));
        document.querySelector('[data-admin-action="backup-export"]').click();
        await waitFor(()=>state.backupDownload && state.backupDownloadName,'backup download');
        await waitFor(()=>!document.querySelector('[data-admin-action="backup-preview"]').disabled,'backup export completion');
        const file=new view.File([state.backupDownload],'backup.zip',{type:'application/zip'});
        state.objects.clear();
        const before=JSON.stringify(state.records);
        const transfer=new view.DataTransfer();
        transfer.items.add(file);
        document.querySelector('#backup-file').files=transfer.files;
        document.querySelector('[data-admin-action="backup-preview"]').click();
        await waitFor(()=>document.querySelector('[data-admin-action="backup-restore"]'),'restore preview');
        state.accept=true;
        document.querySelector('[data-admin-action="backup-restore"]').click();
        await waitFor(()=>document.querySelector('#admin-message').textContent.includes('Storage objects may need review'),'upload failure');
        assert(JSON.stringify(state.records)===before && !state.operations.some(item=>item.type==='restore'),
          'A failed image upload changed metadata.');
      });
    }],
    ['Guestbook shows approved messages in pages and preserves drafts across language changes',()=>fixture({guestbook:true},async({view,document,state})=>{
      view.location.hash='/about';
      await waitFor(()=>document.querySelectorAll('[data-guestbook-list] .guestbook-entry').length===10,'guestbook first page');
      assert(document.querySelector('[data-guestbook-list] .guestbook-entry strong').textContent==='Name' &&
        document.querySelector('[data-guestbook-list] .guestbook-entry p').textContent==='Home',
        'Guestbook messages are not ordered by submission time.');
      assert([...document.querySelectorAll('[data-guestbook-list] time')].every(time=>time.dateTime && time.textContent),
        'Published messages do not show their submission times.');
      assert(!document.querySelector('[data-guestbook-list]').textContent.includes('Private message'),
        'Pending messages appeared publicly.');
      document.querySelector('[data-guestbook-more]').click();
      await waitFor(()=>document.querySelectorAll('[data-guestbook-list] .guestbook-entry').length===12,'guestbook second page');
      assert(document.querySelector('[data-guestbook-more]').hidden,'The last page still offers more messages.');
      const form=document.querySelector('#guestbook-form');
      form.elements.name.value='Draft visitor';
      form.elements.message.value='Draft message';
      form.elements.message.dispatchEvent(new view.Event('input',{bubbles:true}));
      view.siteI18n.set('zh');
      await waitFor(()=>document.querySelector('[data-connect-mode="guestbook"]')?.textContent==='公开留言','guestbook translation');
      document.querySelector('[data-connect-mode="guestbook"]').click();
      assert(document.querySelector('#guestbook-form').elements.name.value==='Draft visitor' &&
        document.querySelector('#guestbook-form').elements.message.value==='Draft message','Language switching erased the draft.');
      assert(document.querySelector('[data-guestbook-list] .guestbook-entry p').textContent==='Home',
        'A visitor message was translated as interface text.');
      assert(state.guestbookReads===2,'Changing language reloaded or duplicated guestbook pages.');
      view.frameElement.style.width='375px';
      await waitFor(()=>view.innerWidth===375,'mobile guestbook viewport');
      assert(parseFloat(view.getComputedStyle(document.querySelector('#guestbook-form input')).fontSize)>=16 &&
        parseFloat(view.getComputedStyle(document.querySelector('#guestbook-form textarea')).fontSize)>=16 &&
        document.querySelector('#guestbook-form button').getBoundingClientRect().height>=44,
        'Guestbook form controls are too small on mobile.');
      for (let theme=0;theme<2;theme++) {
        assert(document.documentElement.scrollWidth<=document.documentElement.clientWidth,
          'The mobile guestbook overflows the page.');
        document.querySelector('#theme-toggle').click();
      }
    })],
    ['Guestbook submits for review and preserves uncertain submissions',()=>fixture({guestbook:true},async({view,document,state})=>{
      view.location.hash='/about';
      await waitFor(()=>document.querySelector('#guestbook-form button') && !document.querySelector('#guestbook-form button').disabled,'guestbook submission');
      let form=document.querySelector('#guestbook-form');
      form.elements.name.value='<Visitor>';
      form.elements.message.value='<script>not executable</script>';
      form.elements.message.dispatchEvent(new view.Event('input',{bubbles:true}));
      form.requestSubmit();
      await waitFor(()=>document.querySelector('[data-guestbook-submit-status]').textContent.includes('awaiting review'),'guestbook submission result');
      const submitted=state.guestbookEntries.find(entry=>entry.display_name==='<Visitor>');
      assert(submitted && !submitted.published && submitted.message==='<script>not executable</script>' &&
        !document.querySelector('[data-guestbook-list]').textContent.includes('<Visitor>'),
        'Submission was not kept private for review.');
      assert(!document.querySelector('[data-guestbook-list] script'),'Guestbook interpreted visitor text as HTML.');
      form=document.querySelector('#guestbook-form');
      form.elements.name.value='   ';
      form.elements.message.value='Anonymous hello';
      form.elements.message.dispatchEvent(new view.Event('input',{bubbles:true}));
      form.requestSubmit();
      await waitFor(()=>!document.querySelector('#guestbook-form button').disabled && state.guestbookEntries.some(entry=>entry.display_name==='Anonymous' && entry.message==='Anonymous hello'),'anonymous guestbook submission');
      state.guestbookSubmitFailure=true;
      form=document.querySelector('#guestbook-form');
      form.elements.name.value='Retry visitor';
      form.elements.message.value='Please retain this text';
      form.elements.message.dispatchEvent(new view.Event('input',{bubbles:true}));
      form.requestSubmit();
      await waitFor(()=>document.querySelector('[data-guestbook-submit-status]').textContent.includes('may have been received'),'uncertain submission');
      assert(document.querySelector('#guestbook-form').elements.message.value==='Please retain this text' &&
        state.guestbookEntries.filter(entry=>!entry.published).length===4,
        'A failed submission erased the draft or created another message.');
    })],
    ['Guestbook refreshes on returning to About without losing the draft or loaded pages',()=>fixture({guestbook:true},async({view,document,state})=>{
      view.location.hash='/about';
      await waitFor(()=>document.querySelectorAll('[data-guestbook-list] .guestbook-entry').length===10,
        'initial public guestbook page');
      const form=document.querySelector('#guestbook-form');
      form.elements.name.value='Returning visitor';
      form.elements.message.value='Keep this draft';
      form.elements.message.dispatchEvent(new view.Event('input',{bubbles:true}));

      view.location.hash='/works';
      await waitFor(()=>document.querySelector('#photo-grid'),'leave About');
      state.guestbookEntries.push({
        id:'00000000-0000-4000-8000-000000000250',
        display_name:'Newly approved',message:'Visible after returning',
        created_at:new Date(Date.now()+60000).toISOString(),
        published:true,approved_at:new Date().toISOString()
      });
      view.location.hash='/about';
      await waitFor(()=>document.querySelector('[data-guestbook-list] .guestbook-entry strong')?.textContent==='Newly approved',
        'refreshed public guestbook');
      assert(document.querySelectorAll('[data-guestbook-list] .guestbook-entry').length===10,
        'Returning refreshed more than the first page.');
      assert(document.querySelector('#guestbook-form').elements.name.value==='Returning visitor' &&
        document.querySelector('#guestbook-form').elements.message.value==='Keep this draft',
        'Returning to About discarded the visitor draft.');
      document.querySelector('[data-guestbook-more]').click();
      await waitFor(()=>document.querySelectorAll('[data-guestbook-list] .guestbook-entry').length===13,
        'remaining public guestbook page');
      const entries=[...document.querySelectorAll('[data-guestbook-list] .guestbook-entry strong')].map(entry=>entry.textContent);
      assert(entries.length===new Set(entries).size && entries.includes('Visitor 1'),
        'Refreshing duplicated entries or skipped the remaining older messages.');
    })],
    ['Guestbook administrators approve and delete messages without discarding photo edits',()=>fixture({guestbook:true,admin:true,mutable:true},async({view,document,state})=>{
      view.location.hash='/admin';
      await waitFor(()=>document.querySelectorAll('[data-guestbook-admin-list] .guestbook-entry').length===2 &&
        !document.querySelector('[data-guestbook-admin-refresh]').disabled,'guestbook admin');
      const uploadTitle=document.querySelector('#cloud-upload [name="title"]');
      uploadTitle.value='Unsaved photo title';
      uploadTitle.dispatchEvent(new view.Event('input',{bubbles:true}));
      const pendingId=state.guestbookEntries.find(entry=>entry.display_name==='Pending 2').id;
      document.querySelector(`[data-guestbook-action="approve"][data-guestbook-id="${pendingId}"]`).click();
      await waitFor(()=>state.guestbookEntries.find(entry=>entry.id===pendingId)?.published,'guestbook approval');
      await waitFor(()=>!document.querySelector('[data-guestbook-admin-refresh]').disabled,'guestbook approval completion');
      assert(document.querySelector('#cloud-upload [name="title"]').value==='Unsaved photo title' &&
        !state.confirmations,'Guestbook moderation discarded or interrupted a photo draft.');
      document.querySelector('[data-guestbook-filter="approved"]').click();
      await waitFor(()=>document.querySelector(`[data-guestbook-action="delete"][data-guestbook-id="${pendingId}"]`),'published guestbook');
      state.accept=true;
      document.querySelector(`[data-guestbook-action="delete"][data-guestbook-id="${pendingId}"]`).click();
      await waitFor(()=>!state.guestbookEntries.some(entry=>entry.id===pendingId),'guestbook deletion');
      assert(state.confirmations===1 && document.querySelector('#cloud-upload [name="title"]').value==='Unsaved photo title',
        'Deletion did not confirm or preserve the photo draft.');
    })],
    ['Guestbook backups reject concurrent changes and restore only missing private messages',()=>fixture({guestbook:true,admin:true,mutable:true},async({view,document,state})=>{
      view.location.hash='/admin';
      await waitFor(()=>document.querySelector('[data-guestbook-export]') &&
        !document.querySelector('[data-guestbook-export]').disabled,'guestbook backup controls');
      const createObjectURL=view.URL.createObjectURL.bind(view.URL);
      view.URL.createObjectURL=blob=>{state.guestbookDownload=blob;return createObjectURL(blob);};
      view.HTMLAnchorElement.prototype.click=function(){state.guestbookDownloadName=this.download;};
      document.querySelector('[data-guestbook-export]').click();
      await waitFor(()=>state.guestbookDownloadName && !document.querySelector('[data-guestbook-export]').disabled,'guestbook backup');
      const backup=JSON.parse(await state.guestbookDownload.text());
      assert(backup.messages.length===14 && backup.messages.some(entry=>!entry.published) &&
        backup.format==='jiaqi-photo-journal-guestbook','Backup did not include both public and pending messages.');
      state.guestbookDownload=null;
      state.guestbookDownloadName='';
      state.changeDuringGuestbookBackup=true;
      document.querySelector('[data-guestbook-export]').click();
      await waitFor(()=>document.querySelector('[data-guestbook-admin-status]').textContent.includes('changed during backup'),'concurrent guestbook backup');
      assert(!state.guestbookDownload,'A changed guestbook produced a partial backup.');
      await waitFor(()=>!document.querySelector('[data-guestbook-backup-file]').disabled,'backup retry controls');
      const missing=backup.messages.find(entry=>entry.published);
      state.guestbookEntries=state.guestbookEntries.filter(entry=>entry.id!==missing.id);
      const input=document.querySelector('[data-guestbook-backup-file]');
      const transfer=new view.DataTransfer();
      transfer.items.add(new view.File([JSON.stringify(backup)],'guestbook.json',{type:'application/json'}));
      input.files=transfer.files;
      input.dispatchEvent(new view.Event('change',{bubbles:true}));
      await waitFor(()=>!document.querySelector('[data-guestbook-restore]').hidden &&
        !document.querySelector('[data-guestbook-restore]').disabled,'guestbook restore preview');
      assert(document.querySelector('[data-guestbook-backup-preview]').textContent.includes('14 messages'),
        'Guestbook restore did not report the backup size.');
      state.accept=true;
      document.querySelector('[data-guestbook-restore]').click();
      await waitFor(()=>document.querySelector('[data-guestbook-admin-status]').textContent.includes('Restored 1 messages'),'guestbook restore');
      assert(state.guestbookEntries.find(entry=>entry.id===missing.id)?.published===false &&
        state.guestbookEntries.length===14,'Restore exposed a missing message or replaced existing messages.');
      await waitFor(()=>!document.querySelector('[data-guestbook-backup-file]').disabled,'guestbook restore completion');
      const foreign={...backup,project_url:'https://other.invalid'};
      const invalid=new view.DataTransfer();
      invalid.items.add(new view.File([JSON.stringify(foreign)],'foreign.json',{type:'application/json'}));
      input.files=invalid.files;
      input.dispatchEvent(new view.Event('change',{bubbles:true}));
      await waitFor(()=>document.querySelector('[data-guestbook-admin-status]').textContent.includes('not a guestbook backup'),'foreign backup rejection');
      assert(document.querySelector('[data-guestbook-restore]').hidden,'A foreign backup remained restorable.');
    })],
    ['Guestbook failures and slow reads do not block photographs',async()=>{
      await fixture({admin:true,guestbookMissing:true},async({view,document})=>{
        view.location.hash='/about';
        await waitFor(()=>document.querySelector('[data-guestbook-list-status]')?.textContent.includes('could not load'),'missing public guestbook');
        assert(document.querySelector('#guestbook-form button').disabled &&
          !document.querySelector('[data-guestbook-retry]').hidden && document.querySelector('.about-image img'),
          'A missing guestbook migration hid photographs or enabled submission.');
        view.location.hash='/admin';
        await waitFor(()=>document.querySelector('[data-guestbook-admin-status]')?.textContent.includes('Database update required'),'missing admin guestbook');
        assert(document.querySelector('#cloud-upload'),'The missing guestbook migration blocked photo administration.');
      });
      await fixture({admin:true,holdGuestbookAdminRead:true},async({view,document,state})=>{
        view.location.hash='/admin';
        await waitFor(()=>state.releaseGuestbookAdminRead && document.querySelector('#cloud-upload'),'delayed guestbook read');
        assert(!document.querySelector('#cloud-upload button[type="submit"]').disabled,
          'A slow guestbook read blocked photo administration.');
        state.holdGuestbookAdminRead=false;
        state.releaseGuestbookAdminRead();
        await waitFor(()=>!document.querySelector('[data-guestbook-admin-refresh]').disabled,'guestbook read completion');
      });
      await fixture({admin:true,guestbookScriptMissing:true},async({view,document})=>{
        view.location.hash='/about';
        await waitFor(()=>document.querySelector('#guestbook')?.textContent.includes('unavailable'),'missing guestbook script');
        assert(document.querySelector('.about-image img') && document.querySelector('#guestbook[role="status"]'),
          'A missing guestbook script hid the About page or its error.');
        view.location.hash='/admin';
        await waitFor(()=>document.querySelector('#guestbook-admin')?.textContent.includes('unavailable'),'missing admin guestbook script');
        assert(document.querySelector('#cloud-upload') && document.querySelector('#guestbook-admin[role="status"]'),
          'A missing guestbook script blocked photo administration or hid its error.');
      });
    }],
    ['3D map automatically falls back when WebGL or Moon imagery is unavailable',async()=>{
      for (const options of [{webglUnavailable:true},{moonAssetUnavailable:true}]) {
        await fixture({globePlaces:true,...options},async({view,document})=>{
          view.location.hash='/map';
          await waitFor(()=>view.location.hash==='#/map?globe=0' &&
            document.querySelector('#world-map-dots') && !document.querySelector('#world-map-dots').hidden &&
            document.querySelector('.map-marker'),'flat map fallback');
          assert(!document.querySelector('.map-error'),'A 3D failure replaced the working flat map with an error.');
          assert(document.querySelector('[data-map-mode-toggle]')?.dataset.mapMode==='globe',
            'The fallback map does not offer a 3D retry toggle.');
        });
      }
    }],
    ['Weather overlay renders active modes, toggles cleanly, localizes labels, and adapts dot colors across themes',()=>{
      sessionStorage.removeItem('jiaqi-photo-weather-v1');
      return fixture({weather:'snow'},async({view,document})=>{
      const toggle=document.querySelector('#weather-toggle');
      const canvas=document.querySelector('#weather-layer');
      await waitFor(()=>!toggle.hidden && !canvas.hidden,'weather overlay activation');
      assert(toggle.getAttribute('aria-pressed')==='true' && toggle.dataset.weatherMode==='snow','Weather toggle did not report active snow mode.');
      assert(canvas.dataset.dotColor==='92,94,90','Light theme weather dots should use muted charcoal rather than pure black.');
      document.querySelector('#theme-toggle').click();
      assert(canvas.dataset.dotColor==='184,186,182','Dark theme weather dots should use muted silver rather than pure white.');
      view.siteI18n.set('zh');
      assert(toggle.getAttribute('aria-label')==='天气效果' && toggle.title==='关闭天气效果','Weather toggle did not localize in Chinese.');
      view.siteI18n.set('fr');
      assert(toggle.getAttribute('aria-label')==='Effet météo' && toggle.title==='Masquer l’effet météo','Weather toggle did not localize in French.');
      toggle.click();
      assert(toggle.getAttribute('aria-pressed')==='false' && canvas.hidden,'Clicking the weather toggle did not hide the overlay.');
      assert(toggle.title==='Afficher l’effet météo','Disabled weather toggle title was not updated.');
      toggle.click();
      assert(toggle.getAttribute('aria-pressed')==='true' && !canvas.hidden,'Clicking the weather toggle again did not restore the overlay.');
      sessionStorage.removeItem('jiaqi-photo-weather-v1');
    });}],
    ['Weather overlay stays hidden when calm, unavailable, or reduced-motion is preferred',async()=>{
      for (const options of [{weather:'none'},{weatherFailure:true}]) {
        sessionStorage.removeItem('jiaqi-photo-weather-v1');
        await fixture(options,async({document})=>{
          await new Promise(resolve=>setTimeout(resolve,450));
          assert(document.querySelector('#weather-toggle').hidden && document.querySelector('#weather-layer').hidden,
            'Weather controls appeared when weather was calm or unavailable.');
          assert(document.querySelector('[data-photo="test-first"]'),'Weather failure interfered with the primary gallery.');
        });
      }
      sessionStorage.removeItem('jiaqi-photo-weather-v1');
      await fixture({weather:'rain',reducedMotion:true},async({document})=>{
        const toggle=document.querySelector('#weather-toggle');
        const canvas=document.querySelector('#weather-layer');
        await waitFor(()=>!toggle.hidden,'reduced-motion weather toggle');
        assert(toggle.getAttribute('aria-pressed')==='false' && canvas.hidden,
          'Reduced-motion preference did not keep the weather overlay paused by default.');
      });
      sessionStorage.removeItem('jiaqi-photo-weather-v1');
    }],
    ['Site views analytics records once per public session and excludes admin',async()=>{
      sessionStorage.removeItem('jiaqi-photo-viewed-v1');
      await fixture({},async({state})=>{
        await waitFor(()=>(state.pageViewPosts || 0)===1,'initial public view ping');
      });
      await fixture({},async({state})=>{
        await new Promise(resolve=>setTimeout(resolve,1050));
        assert((state.pageViewPosts || 0)===0,'Repeated page loads in the same session double-counted views.');
      });
      sessionStorage.removeItem('jiaqi-photo-viewed-v1');
      await fixture({admin:true},async({state})=>{
        await new Promise(resolve=>setTimeout(resolve,1050));
        assert((state.pageViewPosts || 0)===0,'Signed-in admin on public routes should not record a page view.');
      });
      sessionStorage.removeItem('jiaqi-photo-viewed-v1');
      await fixture({admin:true},async({view,state})=>{
        view.location.hash='/admin';
        await new Promise(resolve=>setTimeout(resolve,1050));
        assert((state.pageViewPosts || 0)===0,'Admin route load should not record a public page view.');
      });
      sessionStorage.removeItem('jiaqi-photo-viewed-v1');
    }],
    ['Site views analytics renders admin metrics in three languages and handles missing migration',async()=>{
      await fixture({admin:true,analyticsData:{total:1234,last_30_days:320,last_7_days:88,last_24_hours:12,since:'2026-11-25T00:00:00Z'}},async({view,document})=>{
        view.location.hash='/admin';
        await waitFor(()=>document.querySelector('#analytics-admin .analytics-stat-value')?.textContent.includes('1,234'),'admin analytics values');
        const values=[...document.querySelectorAll('#analytics-admin .analytics-stat-value')].map(el=>el.textContent);
        assert(values.join('|')==='1,234|320|88|12',`Unexpected analytics metric values: ${values.join('|')}`);
        assert(document.title==='Manage photographs · Jiaqi LI','English admin document title did not match.');
        view.siteI18n.set('zh');
        assert(document.querySelector('#analytics-admin-title').textContent==='网站浏览量','Analytics heading did not localize to Chinese.');
        assert(document.querySelector('.analytics-admin-note').textContent.includes('2026年'),'Analytics date did not localize to Chinese.');
        assert(document.title==='管理照片 · Jiaqi LI','Chinese admin document title did not update.');
        view.siteI18n.set('fr');
        assert(document.querySelector('#analytics-admin-title').textContent==='Visites du site','Analytics heading did not localize to French.');
        assert(document.title==='Gérer les photos · Jiaqi LI','French admin document title did not update.');
        await waitFor(()=>document.querySelectorAll('#analytics-admin .analytics-chart-dot').length===30,'default day line chart');
        const frButtons=[...document.querySelectorAll('[data-analytics-granularity]')].map(b=>b.textContent);
        assert(frButtons.join('|')==='Heure|Jour|Mois|Année',`Unexpected French granularity labels: ${frButtons.join('|')}`);
        document.querySelector('[data-analytics-granularity="hour"]').click();
        await waitFor(()=>document.querySelectorAll('#analytics-admin .analytics-chart-dot').length===24,'hour line chart');
        document.querySelector('[data-analytics-granularity="month"]').click();
        await waitFor(()=>document.querySelectorAll('#analytics-admin .analytics-chart-dot').length===12,'month line chart');
        document.querySelector('[data-analytics-granularity="year"]').click();
        await waitFor(()=>document.querySelectorAll('#analytics-admin .analytics-chart-dot').length===5,'year line chart');
        view.siteI18n.set('zh');
        const zhButtons=[...document.querySelectorAll('[data-analytics-granularity]')].map(b=>b.textContent);
        assert(zhButtons.join('|')==='小时|日|月|年',`Unexpected Chinese granularity labels: ${zhButtons.join('|')}`);
      });
      await fixture({admin:true,analyticsSeriesMissing:true},async({view,document})=>{
        view.location.hash='/admin';
        await waitFor(()=>document.querySelector('#analytics-admin .analytics-stat-value')?.textContent==='420','summary metrics still load when series RPC is missing');
        await waitFor(()=>document.querySelector('.analytics-chart-status')?.textContent.includes('supabase-analytics.sql'),'missing series RPC notice');
      });
      await fixture({admin:true,analyticsMissing:true},async({view,document})=>{
        view.location.hash='/admin';
        await waitFor(()=>document.querySelector('.analytics-admin-error')?.textContent.includes('supabase-analytics.sql'),'missing analytics migration notice');
        assert(document.querySelector('#cloud-upload'),'Missing analytics migration blocked photo administration.');
      });
    }],
    ['Photo deep link syncs URL, copies share link, opens directly and handles missing photos',async()=>{
      await fixture({},async({view,document,state})=>{
        view.location.hash='/works?tag=Leica';
        await waitFor(()=>document.querySelector('.photo-month [data-photo="test-first"]'),'tagged Works photo card');
        document.querySelector('[data-photo="test-first"]').click();
        await waitFor(()=>document.querySelector('#photo-dialog').open,'photo dialog');
        assert(view.location.hash==='#/works?tag=Leica&photo=test-first','Opening a photograph did not sync the photo hash parameter.');
        const shareButton=document.querySelector('[data-copy-photo-link="test-first"]');
        assert(shareButton,'Share link button is missing.');
        shareButton.click();
        await waitFor(()=>state.copies.length===1,'copied photo link');
        assert(state.copies[0].endsWith('#/works?tag=Leica&photo=test-first'),'Copied share URL does not match the current photograph.');
        assert(document.querySelector('.detail-share-feedback').textContent==='Link copied','Inline copy feedback did not appear.');
        document.querySelector('#photo-dialog').close();
        await waitFor(()=>view.location.hash==='#/works?tag=Leica','photo hash cleanup');
        view.location.hash='/works?photo=test-second';
        await waitFor(()=>document.querySelector('#photo-dialog').open && document.querySelector('#photo-dialog-title')?.textContent==='Second photo','deep-linked photograph');
        assert(view.location.hash==='#/works?photo=test-second','Direct photo link altered the route.');
        view.location.hash='/works?photo=nonexistent-photo';
        await waitFor(()=>view.location.hash==='#/works' && document.querySelector('#toast').textContent==='Photograph not found','missing deep-link cleanup');
        assert(!document.querySelector('#photo-dialog').open,'Missing photograph left the dialog open.');
      });
    }],
    ['Copyright notice in footer opens localized dialog and closes cleanly',()=>fixture({},async({view,document})=>{
      const trigger=document.querySelector('[data-copyright-notice]');
      assert(trigger && trigger.textContent.includes('All Images'),'Footer copyright notice trigger is missing.');
      trigger.click();
      const dialog=document.querySelector('#copyright-dialog');
      await waitFor(()=>dialog?.open,'copyright dialog');
      assert(dialog.querySelector('a[href="#/about?section=contact"]'),'Copyright dialog is missing contact form link.');
      view.siteI18n.set('zh');
      assert(trigger.textContent==='所有图片与原创文字版权所有','Footer copyright notice was not localized.');
      assert(dialog.querySelector('#copyright-dialog-title').textContent==='版权声明','Copyright dialog title was not localized.');
      dialog.querySelector('.close-dialog').click();
      await waitFor(()=>!dialog.open,'copyright dialog close');
    })]
  ];
  const caseFilter=new URLSearchParams(location.search).get('case') || '';
  const selectedCases=cases.filter(([name])=>name.includes(caseFilter));
  button.addEventListener('click',async()=>{
    button.disabled=true;
    results.replaceChildren();
    let passed=0;
    for (const [name,check] of selectedCases) {
      status.textContent=`Running: ${name}`;
      const item=document.createElement('li');
      results.append(item);
      try { await check();passed++;item.textContent=`PASS: ${name}`; }
      catch(error) {item.textContent=`FAIL: ${name}: ${error.message}`;}
    }
    status.textContent=selectedCases.length?`${passed}/${selectedCases.length} passed`:'No matching checks';
    status.dataset.result=selectedCases.length && passed===selectedCases.length?'pass':'fail';
    button.disabled=false;
  });
})();
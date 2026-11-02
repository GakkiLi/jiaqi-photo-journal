(() => {
  const script = document.currentScript;
  if (script?.dataset.fixture) {
    const options = JSON.parse(script.dataset.fixture);
    const state = {reads:0,writes:0,confirmations:0,accept:false,topologyReads:0,violations:[]};
    globalThis.regressionState = state;
    document.addEventListener('securitypolicyviolation',event=>state.violations.push(event.violatedDirective));
    const records = [
      {id:'test-first',title:'Shanghai street',category:'street',tags:['Leica'],location:'Shanghai',location_status:'confirmed',location_latitude:31.2304,location_longitude:121.4737,taken_on:'2026-01-02',bundled_filename:'L1000209.jpg',published:true,sort_order:10},
      {id:'test-second',title:'Second photo',category:'nature',tags:['Nature'],location:'',taken_on:null,bundled_filename:'L1000011.jpg',published:true,sort_order:20},
      {id:'test-draft',title:'Private draft',category:'life',tags:[],location:'',taken_on:null,bundled_filename:'L1000014.jpg',published:false,sort_order:30}
    ];
    const storage = new Map();
    Object.defineProperty(globalThis,'localStorage',{value:{getItem:key=>storage.get(key) ?? null,setItem:(key,value)=>storage.set(key,String(value))}});
    globalThis.confirm = ()=>{state.confirmations++;return state.accept;};
    const nativeFetch = globalThis.fetch.bind(globalThis);
    globalThis.fetch = async (input,init)=>{
      const url = new URL(input instanceof Request ? input.url : input,location.href);
      const method = init?.method || (input instanceof Request ? input.method : 'GET');
      if (url.hostname.endsWith('.supabase.co')) {
        if (method !== 'GET' || url.pathname !== '/rest/v1/portfolio_photos') {
          state.writes++;
          throw new Error('Real cloud operations are forbidden in regression tests.');
        }
        state.reads++;
        if (state.reads <= (options.failures || 0)) return Response.json({message:'Fixture outage'},{status:503});
        return Response.json(records.filter(record=>record.published));
      }
      if (url.hostname === 'cdn.jsdelivr.net') {
        state.topologyReads++;
        if (state.topologyReads <= (options.topologyFailures || 0)) return Response.json({},{status:503});
        return Response.json({type:'Topology',objects:{countries:{type:'GeometryCollection',geometries:[{type:'Polygon',id:'001',arcs:[[0]]}]}},arcs:[[[-15,-20],[-15,45],[55,45],[55,-20],[-15,-20]]]});
      }
      if (url.hostname === 'photon.komoot.io') return Response.json({features:[]});
      if (url.origin !== new URL(document.baseURI).origin) throw new Error('Unexpected external test request.');
      return nativeFetch(input,init);
    };
    const forbid = ()=>{state.writes++;throw new Error('Mutations are forbidden in regression tests.');};
    globalThis.supabase = {createClient:()=>({
      auth:{
        getSession:async()=>{
          if (options.authFailure) throw new Error('Fixture authentication outage');
          return {data:{session:options.admin?{user:{id:'cf2eda19-9dac-4e1e-bd05-89e093147526'}}:null}};
        },
        onAuthStateChange:()=>{},signInWithPassword:forbid,signOut:forbid
      },
      from:()=>({select:()=>({
        order(){return this;},
        range:async()=>{
          if (state.blockAdminReads) await new Promise(resolve=>{state.releaseAdminRead=resolve;});
          return options.adminFailure?{data:null,error:{message:'Fixture admin outage'}}:{data:records,error:null};
        }
      }),update:forbid,delete:forbid,insert:forbid}),
      rpc:forbid,storage:{from:()=>({upload:forbid,remove:forbid})}
    })};
    return;
  }

  const root = new URL('../',location.href);
  const button = document.querySelector('#run-tests');
  const status = document.querySelector('#test-status');
  const results = document.querySelector('#test-results');
  const assert = (condition,message)=>{if (!condition) throw new Error(message);};
  const waitFor = async predicate=>{
    const deadline = Date.now()+15000;
    while (!predicate()) {
      if (Date.now()>deadline) throw new Error('Timed out waiting for fixture.');
      await new Promise(resolve=>setTimeout(resolve,30));
    }
  };
  async function fixture(options,check) {
    const response = await fetch(new URL('index.html',root));
    if (!response.ok) throw new Error('Serve the project root over HTTP before running checks.');
    const documentCopy = new DOMParser().parseFromString(await response.text(),'text/html');
    documentCopy.querySelector('script[src*="supabase-"]').remove();
    documentCopy.querySelectorAll('link[href*="fonts."]').forEach(link=>link.remove());
    const base = documentCopy.createElement('base');
    base.href = root.href;
    const bootstrap = documentCopy.createElement('script');
    bootstrap.src = new URL('tests/regression.js',root).href;
    bootstrap.dataset.fixture = JSON.stringify(options);
    documentCopy.head.prepend(base,bootstrap);
    const frame = document.createElement('iframe');
    frame.title = 'Isolated portfolio test';
    frame.style.cssText = 'position:fixed;left:-2000px;top:0;width:1280px;height:900px;';
    const loaded = new Promise(resolve=>{frame.onload=resolve;});
    frame.srcdoc = '<!doctype html>' + documentCopy.documentElement.outerHTML;
    document.body.append(frame);
    try {
      await loaded;
      const view = frame.contentWindow;
      const document = frame.contentDocument;
      await waitFor(()=>view.regressionState?.reads>0 && !document.querySelector('#main').textContent.includes('Connecting to Supabase'));
      await check({view,document,state:view.regressionState});
      assert(view.regressionState.writes===0,'A test attempted a cloud mutation.');
      assert(view.regressionState.violations.length===0,'Content Security Policy blocked a resource.');
    } finally {
      frame.contentDocument?.querySelector('#main')?.replaceChildren();
      frame.remove();
    }
  }
  const cases = [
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
      document.querySelector('#cloud-edit [name="published"]').checked=false;
      document.querySelector('[data-language="fr"]').click();
      assert(document.querySelector('#cloud-edit [name="title"]')===title,'Language replaced the photo editor.');
      view.location.hash='/map';
      await waitFor(()=>state.confirmations===1 && view.location.hash==='#/admin');
      assert(title.value==='Edited title','Cancelled navigation lost the edited title.');
      assert(!document.querySelector('#cloud-edit [name="published"]').checked,'Publication checkbox was reset.');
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
    ['Public reads recover after initial failure even when authentication fails',()=>fixture({failures:1,authFailure:true},async({view,document,state})=>{
      await waitFor(()=>document.querySelector('#cloud-status button'));
      document.querySelector('#cloud-status button').click();
      await waitFor(()=>document.querySelectorAll('[data-photo]').length===2);
      assert(!document.querySelector('[data-photo="test-draft"]'),'A draft was exposed.');
      const previous=state.reads;
      view.dispatchEvent(new view.Event('online'));
      await waitFor(()=>state.reads>previous && document.querySelector('#cloud-status').textContent==='');
    })],
    ['Admin read failure does not hide public photos',()=>fixture({admin:true,adminFailure:true},async({document})=>{
      await waitFor(()=>document.querySelectorAll('[data-photo]').length===2);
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
    ['Language menu supports arrow keys and Escape with focus restoration',()=>fixture({},async({view,document})=>{
      const toggle=document.querySelector('#language-toggle');
      toggle.focus();
      toggle.dispatchEvent(new view.KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true,cancelable:true}));
      assert(document.activeElement.dataset.language==='en','ArrowDown did not open the menu.');
      document.activeElement.dispatchEvent(new view.KeyboardEvent('keydown',{key:'End',bubbles:true,cancelable:true}));
      assert(document.activeElement.dataset.language==='fr','End did not reach the last option.');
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
    ['Map dependencies load on demand and topology failures can be retried',()=>fixture({topologyFailures:1},async({view,document,state})=>{
      assert(!document.querySelector('script[src*="d3-"]'),'Homepage loaded map scripts.');
      view.location.hash='/map';
      await waitFor(()=>document.querySelector('.map-error'));
      view.location.hash='/about';
      await waitFor(()=>document.querySelector('#contact'));
      view.location.hash='/map';
      await waitFor(()=>document.querySelector('.map-marker'));
      assert(state.topologyReads===2,'Failed topology remained cached.');
      assert(document.querySelectorAll('script[src*="d3-"]').length===3,'Map scripts were duplicated.');
      const canvas=document.querySelector('#world-map-dots');
      const data=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
      assert(new Set(data).size>3,'Map canvas is blank.');
    })]
  ];
  button.addEventListener('click',async()=>{
    button.disabled=true;
    results.replaceChildren();
    let passed=0;
    for (const [name,check] of cases) {
      status.textContent=`Running: ${name}`;
      const item=document.createElement('li');
      results.append(item);
      try { await check();passed++;item.textContent=`PASS: ${name}`; }
      catch(error) {item.textContent=`FAIL: ${name}: ${error.message}`;}
    }
    status.textContent=`${passed}/${cases.length} passed`;
    status.dataset.result=passed===cases.length?'pass':'fail';
    button.disabled=false;
  });
})();
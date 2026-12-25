// Author: Jiaqi LI
(() => {
  const topologyURL = new URL('vendor/world-atlas-2.0.2-countries-110m.json',document.baseURI);
  const cachePrefix = 'jiaqi-map-location:';
  const cityCoordinates = {
    'shanghai':[31.2304,121.4737],'xinzhuang':[31.111,121.381],
    'beijing':[39.9042,116.4074],'hangzhou':[30.2741,120.1551],
    'suzhou':[31.2989,120.5853],'nanjing':[32.0603,118.7969],
    'chengdu':[30.5728,104.0668],'guangzhou':[23.1291,113.2644],
    'shenzhen':[22.5431,114.0579],'hong kong':[22.3193,114.1694],
    'taipei':[25.033,121.5654],'tokyo':[35.6762,139.6503],
    'kyoto':[35.0116,135.7681],'osaka':[34.6937,135.5023],
    'seoul':[37.5665,126.978],'singapore':[1.3521,103.8198],
    'bangkok':[13.7563,100.5018],'paris':[48.8566,2.3522],
    'london':[51.5072,-0.1276],'new york':[40.7128,-74.006],
    'los angeles':[34.0522,-118.2437],'san francisco':[37.7749,-122.4194],
    'berlin':[52.52,13.405],'rome':[41.9028,12.4964],
    'barcelona':[41.3874,2.1686],'sydney':[-33.8688,151.2093],
    'melbourne':[-37.8136,144.9631],'mumbai':[19.076,72.8777],
    'istanbul':[41.0082,28.9784],'moscow':[55.7558,37.6173]
  };
  let renderId = 0;
  let libraryRequest;
  let topologyRequest;
  let mapResizeObserver;
  let redrawActiveMap=()=>{};
  let activeGlobeCleanup=()=>{};
  let localizeActiveMap=()=>{};
  let countryNames;
  let shutterSequence=0;
  const markerSize=32*0.7;
  const shutterAnimations=new WeakSet();
  const countryCodes='AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'.split(' ');
  countryCodes.push('XK'); // Widely used by the geocoder for Kosovo.
  const countryCodeSet=new Set(countryCodes);
  const presetCountries={shanghai:'CN',hangzhou:'CN',arashiyama:'JP',osaka:'JP',kyoto:'JP',nice:'FR',compiegne:'FR'};
  const portfolioCountryLabels={
    CN:{en:'China',zh:'中国',fr:'Chine',ja:'中国'},
    FR:{en:'France',zh:'法国',fr:'France',ja:'フランス'},
    JP:{en:'Japan',zh:'日本',fr:'Japon',ja:'日本'},
    KR:{en:'South Korea',zh:'韩国',fr:'Corée du Sud',ja:'韓国'},
    MC:{en:'Monaco',zh:'摩纳哥',fr:'Monaco',ja:'モナコ'}
  };

  function normalize(value) {
    return value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase();
  }
  function countryNameKey(value) {
    return value.normalize('NFKD').replace(/[\u0300-\u036f\u200B-\u200D\uFEFF]/g,'').toLowerCase()
      .replace(/[\u2018\u2019]/g,"'").replace(/[-\u2010-\u2015\u2212]/g,' ').replace(/\s+/g,' ').trim();
  }
  function countryLabel(code,names) {
    return code?(portfolioCountryLabels[code]?.[siteI18n.language] ?? names.of(code)):siteI18n.t('Country not specified');
  }
  function normalizeCountryCode(value) {
    const code=typeof value==='string'?value.trim().toUpperCase():'';
    return countryCodeSet.has(code)?code:'';
  }
  function countryOptions() {
    const language=siteI18n.language==='zh'?'zh-CN':siteI18n.language;
    const names=new Intl.DisplayNames([language],{type:'region'});
    const compare=new Intl.Collator(language,{sensitivity:'base'}).compare;
    return countryCodes.map(code=>({code,name:countryLabel(code,names)}))
      .sort((first,second)=>compare(first.name,second.name));
  }
  function countryDetails(location) {
    if (!countryNames) {
      countryNames=new Map();
      for (const language of ['en','zh-CN','fr','ja']) {
        const names=new Intl.DisplayNames([language],{type:'region'});
        for (const code of countryCodes) countryNames.set(countryNameKey(names.of(code)),code);
      }
      // Saved country suffixes must not depend on the browser's localized region data.
      for (const [code,labels] of Object.entries(portfolioCountryLabels)) {
        for (const label of Object.values(labels)) countryNames.set(countryNameKey(label),code);
      }
      for (const [name,code] of Object.entries({
        'united states of america':'US','usa':'US','uk':'GB','great britain':'GB',
        'republic of korea':'KR','korea (south)':'KR','korea, republic of':'KR',
        '韓國':'KR','南韩':'KR','南韓':'KR','대한민국':'KR','한국':'KR',
        "people's republic of china":'CN','中國':'CN'
      })) countryNames.set(countryNameKey(name),code);
    }
    const parts=location.split(/[,，]/).map(part=>part.trim()).filter(Boolean);
    for (let length=parts.length;length>0;length--) {
      const code=countryNames.get(countryNameKey(parts.slice(-length).join(', ')));
      if (code) return {code,display:parts.slice(0,-length).join(', ') || location};
    }
    const preset=parts.length===1?countryNameKey(parts[0]):'';
    return {code:Object.hasOwn(presetCountries,preset)?presetCountries[preset]:'',display:location};
  }
  function renderPlaceList(container,places,locationHref) {
    const language=siteI18n.language==='zh'?'zh-CN':siteI18n.language;
    const names=new Intl.DisplayNames([language],{type:'region'});
    const compare=new Intl.Collator(language,{sensitivity:'base'}).compare;
    const groups=new Map();
    for (const place of places) {
      const detected=countryDetails(place.name);
      const code=place.countryConflict?'':place.countryCode || detected.code;
      const display=code && code===detected.code?detected.display:place.name;
      if (!groups.has(code)) groups.set(code,[]);
      groups.get(code).push({...place,display});
    }
    const sorted=[...groups].sort(([first],[second])=>!first?1:!second?-1:compare(countryLabel(first,names),countryLabel(second,names)));
    container.replaceChildren(...sorted.map(([code,items])=>{
      const section=document.createElement('section');
      section.className='map-country-group';
      section.dataset.country=code || 'unspecified';
      const header=document.createElement('header');
      header.className='map-country-heading';
      const heading=document.createElement('h2');
      heading.id=`map-country-${code || 'unspecified'}`;
      heading.textContent=countryLabel(code,names);
      section.setAttribute('aria-labelledby',heading.id);
      const total=document.createElement('span');
      total.className='map-country-total';
      total.textContent=siteI18n.countPhotos(items.reduce((count,place)=>count+place.count,0));
      header.append(heading,total);
      const list=document.createElement('ul');
      list.className='map-country-places';
      list.append(...items.sort((first,second)=>compare(first.display,second.display) || compare(first.name,second.name)).map(place=>{
        const item=document.createElement('li');
        const link=document.createElement('a');
        link.href=locationHref({place:place.name});
        link.className='map-place-link';
        link.dataset.mapPlace=place.name;
        link.title=place.name;
        link.setAttribute('aria-label',siteI18n.locationLabel(place.name,place.count));
        const dot=document.createElement('span');
        dot.className='map-place-dot';
        dot.setAttribute('aria-hidden','true');
        const name=document.createElement('span');
        name.className='map-place-name';
        name.textContent=place.display;
        const count=document.createElement('span');
        count.className='map-place-count';
        count.textContent=siteI18n.countPhotos(place.count);
        link.append(dot,name,count);
        item.append(link);
        return item;
      }));
      section.append(header,list);
      return section;
    }));
  }
  function localizePlaceList(container,places) {
    const language=siteI18n.language==='zh'?'zh-CN':siteI18n.language;
    const names=new Intl.DisplayNames([language],{type:'region'});
    const compare=new Intl.Collator(language,{sensitivity:'base'}).compare;
    const byName=new Map(places.map(place=>[place.name,place]));
    const sections=[...container.querySelectorAll('.map-country-group')];
    for (const section of sections) {
      const code=section.dataset.country==='unspecified'?'':section.dataset.country;
      section.querySelector('h2').textContent=countryLabel(code,names);
      const links=[...section.querySelectorAll('.map-place-link')];
      let total=0;
      for (const link of links) {
        const place=byName.get(link.dataset.mapPlace);
        total+=place.count;
        link.setAttribute('aria-label',siteI18n.locationLabel(place.name,place.count));
        link.querySelector('.map-place-count').textContent=siteI18n.countPhotos(place.count);
      }
      section.querySelector('.map-country-total').textContent=siteI18n.countPhotos(total);
      links.sort((first,second)=>compare(first.querySelector('.map-place-name').textContent,second.querySelector('.map-place-name').textContent) ||
        compare(first.dataset.mapPlace,second.dataset.mapPlace));
      section.querySelector('ul').append(...links.map(link=>link.closest('li')));
    }
    sections.sort((first,second)=>{
      if (first.dataset.country==='unspecified') return 1;
      if (second.dataset.country==='unspecified') return -1;
      return compare(first.querySelector('h2').textContent,second.querySelector('h2').textContent);
    });
    container.append(...sections);
  }
  function localizeUnplacedMessage(empty) {
    empty.firstChild.textContent=siteI18n.t('Locations could not be placed');
    empty.querySelector('span').textContent=siteI18n.t('Check that published photo locations contain a city or region name.');
  }
  function cachedCoordinates(location) {
    try {
      const value = localStorage.getItem(cachePrefix + normalize(location));
      return value ? JSON.parse(value) : null;
    } catch { return null; }
  }
  function drawShutter(svg,aperture=10,twist=0) {
    const point=(radius,degrees)=>{
      const radians=degrees*Math.PI/180;
      return `${(radius*Math.cos(radians)).toFixed(3)},${(radius*Math.sin(radians)).toFixed(3)}`;
    };
    svg.querySelectorAll('[data-shutter-blade]').forEach((blade,index)=>{
      const angle=index*60-90;
      blade.setAttribute('d',`M ${point(31,angle)} L ${point(31,angle+60)} L ${point(aperture,angle+115+twist)} L ${point(aperture,angle+55+twist)} Z`);
    });
  }
  function createShutter(className='map-marker-logo') {
    const id=`map-shutter-${++shutterSequence}`;
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('class',className);
    svg.setAttribute('viewBox','-26 -26 52 52');
    svg.setAttribute('aria-hidden','true');
    svg.setAttribute('focusable','false');
    const references=Array.from({length:6},(_,index)=>`<use href="#${id}-blade-${index}"/>`).join('');
    svg.innerHTML=`<defs>${Array.from({length:6},(_,index)=>`<path id="${id}-blade-${index}" data-shutter-blade/>`).join('')}<mask id="${id}-cutout" maskUnits="userSpaceOnUse" x="-26" y="-26" width="52" height="52" style="mask-type:luminance"><g fill="white">${references}</g><g fill="none" stroke="black" stroke-width="1.3" stroke-linejoin="round">${references}</g></mask></defs><circle r="24" fill="currentColor" mask="url(#${id}-cutout)"/>`;
    drawShutter(svg);
    return svg;
  }
  function animateShutter(svg,action) {
    if (shutterAnimations.has(svg)) return;
    shutterAnimations.add(svg);
    const finish=()=>{
      shutterAnimations.delete(svg);
      if (!svg.isConnected) return;
      drawShutter(svg);
      action();
    };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      drawShutter(svg,2,8);
      setTimeout(finish,160);
      return;
    }
    let started;
    const frame=now=>{
      if (!svg.isConnected) { shutterAnimations.delete(svg); return; }
      started??=now;
      const progress=Math.min((now-started)/280,1);
      const closure=Math.sin(Math.PI*progress);
      drawShutter(svg,10-closure*8,closure*8);
      if (progress<1) requestAnimationFrame(frame);
      else finish();
    };
    requestAnimationFrame(frame);
  }
  function shutterClick(event) {
    const marker=event.currentTarget;
    if (event.defaultPrevented || event.button!==0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || marker.hasAttribute('target') || marker.hasAttribute('download')) return;
    const svg=marker.querySelector('.map-marker-logo');
    const href=marker.getAttribute('href');
    if (!svg || svg.getAttribute('display')==='none' || !href?.startsWith('#')) return;
    event.preventDefault();
    animateShutter(svg,()=>{window.location.hash=href;});
  }
  function linkPlaces(svg,list,markers) {
    const targets=new Map();
    let hovered='';
    let focused='';
    const highlight=()=>{
      const active=hovered || focused;
      for (const [name,nodes] of targets) nodes.forEach(node=>node.classList.toggle('is-linked',name===active));
    };
    for (const node of [...list.querySelectorAll('.map-place-link'),...markers.nodes()]) {
      const name=node.dataset.mapPlace;
      if (!targets.has(name)) targets.set(name,[]);
      targets.get(name).push(node);
      node.addEventListener('pointerenter',event=>{
        if (event.pointerType==='touch' || svg.classList.contains('is-dragging')) return;
        hovered=name;
        highlight();
      });
      node.addEventListener('pointerleave',()=>{
        if (hovered===name) hovered='';
        highlight();
      });
      node.addEventListener('focus',()=>{focused=name;highlight();});
      node.addEventListener('blur',()=>{
        if (focused===name) focused='';
        highlight();
      });
    }
  }
  function arrangeDenseMarkers(projected,scale,markerSize) {
    const minDistance=(markerSize+8)/scale;
    const margin=(markerSize/2+6)/scale;
    const arranged=projected.filter(point=>point.visible).map(point=>({point,x:point.x,y:point.y}));
    for (let iteration=0;iteration<120;iteration++) {
      let changed=false;
      for (let firstIndex=0;firstIndex<arranged.length;firstIndex++) {
        const first=arranged[firstIndex];
        for (let secondIndex=firstIndex+1;secondIndex<arranged.length;secondIndex++) {
          const second=arranged[secondIndex];
          let dx=second.x-first.x;
          let dy=second.y-first.y;
          let distance=Math.hypot(dx,dy);
          if (distance>=minDistance) continue;
          if (distance<.01) {
            const angle=(firstIndex*2.399+secondIndex*1.618);
            dx=Math.cos(angle);
            dy=Math.sin(angle);
            distance=1;
          }
          const push=(minDistance-distance)*.34;
          const horizontal=dx/distance*push;
          const vertical=dy/distance*push;
          first.x-=horizontal;
          first.y-=vertical;
          second.x+=horizontal;
          second.y+=vertical;
          changed=true;
        }
      }
      for (const point of arranged) {
        point.x=Math.max(margin,Math.min(1100-margin,point.x));
        point.y=Math.max(margin,Math.min(540-margin,point.y));
      }
      if (!changed) break;
    }
    return new Map(arranged.map(point=>[point.point,{x:point.x,y:point.y}]));
  }
  let activeGlobeController=null;
  const isGlobeMode=()=>new URLSearchParams(location.hash.split('?')[1] || '').get('globe')!=='0';
  function installMapModeToggle(svg) {
    const mapWrap=svg.parentElement;
    let button=mapWrap.querySelector('[data-map-mode-toggle]');
    if (!button) {
      button=document.createElement('button');
      button.type='button';
      button.className='map-mode-toggle';
      button.dataset.mapModeToggle='';
      button.addEventListener('click',()=>{
        location.hash=button.dataset.mapMode==='globe'?'/map':'/map?globe=0';
      });
      mapWrap.prepend(button);
    }
    const globeMode=isGlobeMode();
    const nextMode=globeMode?'flat':'globe';
    const label=globeMode?'Switch to flat map':'Switch to 3D globe';
    button.dataset.mapMode=nextMode;
    button.dataset.i18nTitle=label;
    button.dataset.i18nAriaLabel=label;
    button.setAttribute('aria-label',label);
    button.title=label;
    button.innerHTML=`<i data-lucide="${globeMode?'map':'orbit'}" aria-hidden="true"></i>`;
    let vfButton=mapWrap.querySelector('[data-map-viewfinder-toggle]');
    if (!vfButton) {
      vfButton=document.createElement('button');
      vfButton.type='button';
      vfButton.className='map-viewfinder-toggle';
      vfButton.dataset.mapViewfinderToggle='';
      vfButton.setAttribute('aria-label','Open Leica M9 viewfinder');
      vfButton.title='Open Leica M9 viewfinder';
      vfButton.innerHTML='<i data-lucide="camera" aria-hidden="true"></i>';
      vfButton.addEventListener('click',async()=>{
        if (!activeGlobeController) return;
        const {openM9Viewfinder}=await import(new URL('assets/js/map-viewfinder.js?v=m9-framelines-4',document.baseURI));
        openM9Viewfinder({controller:activeGlobeController});
      });
      button.after(vfButton);
    }
    vfButton.hidden=!globeMode;
    globalThis.lucide?.createIcons();
  }
  async function renderGlobe(svg,empty,locations,locationHref,land,currentRender,onMoonPlace) {
    const entries=[...locations];
    const resolved=[];
    for (let index=0;index<entries.length;index+=3) {
      const batch=await Promise.all(entries.slice(index,index+3).map(async ([name,place])=>{
        try {return {name,...place,coordinates:place.coordinates || await geocode(name)};}
        catch (error) {console.warn('Map location could not be resolved:',name,error);return null;}
      }));
      resolved.push(...batch.filter(Boolean));
      if (currentRender!==renderId || !svg.isConnected) return;
    }
    const places=resolved.filter(place=>place.coordinates);
    const mapWrap=svg.parentElement;
    const placeList=mapWrap.parentElement.querySelector('#map-place-list');
    renderPlaceList(placeList,places,locationHref);
    empty.hidden=places.length>0;
    if (!places.length && locations.size) localizeUnplacedMessage(empty);

    const root=d3.select(svg);
    root.selectAll('*').remove();
    const leaders=root.append('g').attr('class','map-leaders');
    const leaderLines=leaders.selectAll('line').data(places).join('line')
      .attr('class','map-leader-line')
      .attr('data-map-place',place=>place.name);
    const markers=root.append('g').attr('class','map-markers').selectAll('a')
      .data(places).join('a')
      .attr('class','map-marker')
      .attr('data-map-place',place=>place.name)
      .attr('pointer-events','all')
      .attr('href',place=>locationHref({place:place.name}))
      .attr('aria-label',place=>siteI18n.locationLabel(place.name,place.count));
    markers.append('circle').attr('class','map-marker-hit').attr('fill','transparent').attr('pointer-events','all');
    markers.append('circle').attr('class','map-marker-dot');
    markers.append(()=>createShutter()).attr('display','none');
    markers.on('click.shutter',shutterClick);
    markers.append('title').text(place=>`${place.name} · ${siteI18n.countPhotos(place.count)}`);
    linkPlaces(svg,placeList,markers);
    localizeActiveMap=()=>{
      localizePlaceList(placeList,places);
      markers.attr('aria-label',place=>siteI18n.locationLabel(place.name,place.count))
        .select('title').text(place=>`${place.name} · ${siteI18n.countPhotos(place.count)}`);
      if (!places.length && locations.size) localizeUnplacedMessage(empty);
    };

    let controller;
    const bindActivation=(target,action)=>{
      target.on('click',event=>{
        if (event.defaultPrevented || event.button!==0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || target.attr('display')==='none') return;
        event.preventDefault();
        action();
      }).on('keydown',event=>{
        if ((event.key!=='Enter' && event.key!==' ') || event.repeat || target.attr('display')==='none') return;
        event.preventDefault();
        action();
      });
    };
    const planetTarget=(id,label,focus)=>{
      const target=root.append('g').attr('id',id).attr('class','planet-target')
        .attr('role','button').attr('tabindex',-1).attr('display','none')
        .attr('data-i18n-aria-label',label).attr('aria-label',siteI18n.t(label));
      target.append('circle').attr('fill','transparent').attr('pointer-events','all');
      bindActivation(target,()=>controller.setFocus(focus));
      return target;
    };
    const moonTarget=planetTarget('moon-target','View the Moon','moon');
    const earthTarget=planetTarget('earth-target','Return to Earth','earth');
    const lunarMarker=root.append('g').attr('id','moon-location-marker').attr('class','moon-marker')
      .attr('role','button').attr('tabindex',-1).attr('display','none').attr('aria-haspopup','dialog')
      .attr('data-i18n-aria-label','View Apollo 11 photographs')
      .attr('aria-label',siteI18n.t('View Apollo 11 photographs'));
    lunarMarker.append('circle').attr('class','map-marker-hit').attr('pointer-events','all');
    lunarMarker.append('circle').attr('class','map-marker-dot');
    lunarMarker.append(()=>createShutter('moon-marker-logo')).attr('display','none');
    bindActivation(lunarMarker,()=>{
      const shutter=lunarMarker.select('.moon-marker-logo').node();
      if (shutter.getAttribute('display')==='none') onMoonPlace();
      else animateShutter(shutter,onMoonPlace);
    });
    const positionTarget=(target,visible,x,y,radius)=>{
      target.attr('display',visible?null:'none').attr('tabindex',visible?0:-1);
      if (visible) target.select('circle').attr('cx',x).attr('cy',y).attr('r',radius);
    };

    const flatCanvas=mapWrap.querySelector('#world-map-dots');
    let globeCanvas=mapWrap.querySelector('#world-map-globe');
    if (!globeCanvas) {
      globeCanvas=document.createElement('canvas');
      globeCanvas.id='world-map-globe';
      globeCanvas.setAttribute('aria-hidden','true');
      flatCanvas.after(globeCanvas);
    }
    flatCanvas.hidden=true;
    globeCanvas.hidden=false;
    const {mountGlobe,loadMoonAlbedo}=await import(new URL('assets/js/map-globe.js?v=lunar-drag-1',document.baseURI));
    const moonAlbedo=await loadMoonAlbedo();
    if (currentRender!==renderId || !svg.isConnected) return;
    const controls=mapWrap.querySelector('.map-controls');
    const zoomLevel=controls.querySelector('#map-zoom-level');
    controller=mountGlobe({
      canvas:globeCanvas,
      svg,
      places,
      land,
      d3,
      controls,
      zoomLevel,
      moonAlbedo,
      onMoonProject:point=>{
        positionTarget(moonTarget,point.targetVisible,point.x,point.y,point.radius);
        positionTarget(earthTarget,point.earthVisible,point.earthX,point.earthY,point.earthRadius);
        lunarMarker.attr('display',point.markerVisible?null:'none').attr('tabindex',point.markerVisible?0:-1);
        if (point.markerVisible) {
          const size=markerSize/point.scale;
          const showLogo=point.zoom>=2;
          lunarMarker.attr('transform',`translate(${point.markerX},${point.markerY})`);
          lunarMarker.select('.map-marker-hit').attr('r',20/point.scale);
          lunarMarker.select('.map-marker-dot').attr('r',7/point.scale).attr('display',showLogo?'none':null);
          lunarMarker.select('.moon-marker-logo').attr('display',showLogo?null:'none')
            .attr('x',-size/2).attr('y',-size/2).attr('width',size).attr('height',size);
        }
        empty.hidden=point.focus==='moon' || places.length>0;
      },
      onProject:(projected,scale,zoom)=>{
        const byPlace=new Map(projected.map(point=>[point.place,point]));
        const dense=zoom>=8;
        const positions=dense?arrangeDenseMarkers(projected,scale,markerSize):
          new Map(projected.filter(point=>point.visible).map(point=>[point,{x:point.x,y:point.y}]));
        for (const point of projected) {
          point.place.showLogo=point.visible && (dense || (zoom>=2 && projected.every(other=>other===point || !other.visible ||
            Math.hypot(point.x-other.x,point.y-other.y)*scale>=markerSize)));
        }
        markers
          .attr('display',place=>byPlace.get(place)?.visible?null:'none')
          .attr('transform',place=>{
            const point=byPlace.get(place);
            const position=positions.get(point);
            return position?`translate(${position.x},${position.y})`:null;
          });
        leaderLines
          .attr('x1',place=>byPlace.get(place)?.x || 0)
          .attr('y1',place=>byPlace.get(place)?.y || 0)
          .attr('x2',place=>positions.get(byPlace.get(place))?.x || 0)
          .attr('y2',place=>positions.get(byPlace.get(place))?.y || 0)
          .attr('opacity',place=>{
            const point=byPlace.get(place);
            const position=positions.get(point);
            return dense && point?.visible && position && Math.hypot(position.x-point.x,position.y-point.y)>1?1:0;
          });
        markers.select('.map-marker-hit').attr('r',(dense?markerSize/2+4:20)/scale);
        markers.select('.map-marker-dot').attr('r',7/scale).attr('display',place=>place.showLogo?'none':null);
        markers.select('.map-marker-logo')
          .attr('display',place=>place.showLogo?null:'none')
          .attr('x',-markerSize/2/scale).attr('y',-markerSize/2/scale)
          .attr('width',markerSize/scale).attr('height',markerSize/scale);
      }
    });
    const moonCredit=document.createElement('span');
    const moonCreditLink=document.createElement('a');
    moonCreditLink.href='https://svs.gsfc.nasa.gov/4720/';
    moonCreditLink.textContent='NASA / LRO';
    moonCredit.append(' · ',moonCreditLink);
    mapWrap.parentElement.querySelector('.map-credit').append(moonCredit);
    activeGlobeController=controller;
    activeGlobeCleanup=()=>{
      if (activeGlobeController===controller) activeGlobeController=null;
      controller.dispose();
      moonCredit.remove();
    };
    redrawActiveMap=controller.redraw;
    mapResizeObserver=new ResizeObserver(controller.resize);
    mapResizeObserver.observe(svg);
  }
  function saveCoordinates(location, coordinates) {
    try { localStorage.setItem(cachePrefix + normalize(location),JSON.stringify(coordinates)); }
    catch (error) { console.warn('Map location could not be cached:',error); }
  }
  function makeLandMask(land,projection) {
    const canvas=document.createElement('canvas');
    canvas.width=1100;
    canvas.height=540;
    const context=canvas.getContext('2d',{willReadFrequently:true});
    const path=d3.geoPath(projection,context);
    context.beginPath();
    path(land);
    context.fillStyle='#fff';
    context.fill();
    return context.getImageData(0,0,canvas.width,canvas.height);
  }
  function drawDottedMap(canvas,svg,mask,view) {
    const bounds=svg.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const ratio=Math.min(window.devicePixelRatio || 1,2);
    canvas.width=Math.ceil(bounds.width*ratio);
    canvas.height=Math.ceil(bounds.height*ratio);
    const context=canvas.getContext('2d');
    context.setTransform(ratio,0,0,ratio,0,0);
    const light=document.documentElement.dataset.theme==='light';
    const landDots=new Path2D();
    const spacing=11;
    const radius=1.35;
    for (let y=spacing/2;y<bounds.height;y+=spacing) {
      const mapY=view.y+y/bounds.height*view.height;
      for (let x=spacing/2;x<bounds.width;x+=spacing) {
        const mapX=view.x+x/bounds.width*view.width;
        const inMask=mapX>=0 && mapX<mask.width && mapY>=0 && mapY<mask.height;
        const offset=(Math.floor(mapY)*mask.width+Math.floor(mapX))*4+3;
        if (!inMask || mask.data[offset]<=80) continue;
        landDots.moveTo(x+radius,y);
        landDots.arc(x,y,radius,0,Math.PI*2);
      }
    }
    context.fillStyle=light?'#151515':'#f2f2f2';
    context.fill(landDots);
  }
  async function geocode(location) {
    const cached = cachedCoordinates(location);
    if (cached) return cached;
    const normalized = normalize(location);
    const match = Object.entries(cityCoordinates).sort(([first],[second])=>second.length-first.length)
      .find(([city])=>normalized === city || normalized.includes(city));
    if (match) {
      const coordinates = match[1];
      saveCoordinates(location,coordinates);
      return coordinates;
    }
    const response = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(location)}&limit=1&lang=en`,{signal:AbortSignal.timeout(10000)});
    if (!response.ok) throw new Error(`Geocoding failed (${response.status}).`);
    const result = await response.json();
    const point = result.features?.[0]?.geometry?.coordinates;
    if (!point || !Number.isFinite(point[0]) || !Number.isFinite(point[1])) return null;
    const coordinates = [point[1],point[0]];
    saveCoordinates(location,coordinates);
    return coordinates;
  }
  async function loadLibraries() {
    if (!libraryRequest) {
      libraryRequest = (async()=>{
        for (const [filename,available] of [
          ['d3-array-3.2.4.min.js',()=>globalThis.d3?.sum],
          ['d3-geo-3.1.1.min.js',()=>globalThis.d3?.geoNaturalEarth1],
          ['d3-selection-3.0.0.min.js',()=>globalThis.d3?.select],
          ['topojson-client-3.1.0.min.js',()=>globalThis.topojson?.merge]
        ]) {
          if (available()) continue;
          await new Promise((resolve,reject)=>{
            const script = document.createElement('script');
            const finish = error=>{
              clearTimeout(timer);
              script.onload = script.onerror = null;
              if (error) { script.remove(); reject(error); }
              else resolve();
            };
            const timer = setTimeout(()=>finish(new Error('Map libraries did not load.')),15000);
            script.src = `vendor/${filename}`;
            script.onload = ()=>finish(available()?null:new Error('Map libraries did not load.'));
            script.onerror = ()=>finish(new Error('Map libraries did not load.'));
            document.head.append(script);
          });
        }
      })().catch(error=>{libraryRequest = null; throw error;});
    }
    return libraryRequest;
  }
  async function loadTopology() {
    await loadLibraries();
    if (!topologyRequest) {
      topologyRequest = fetch(topologyURL,{signal:AbortSignal.timeout(15000)}).then(response=>{
        if (!response.ok) throw new Error(`Map data failed to load (${response.status}).`);
        return response.json();
      }).catch(error=>{topologyRequest = null; throw error;});
    }
    return topologyRequest;
  }
  function validCoordinates(point) {
    return Array.isArray(point) && point.length===2 && Number.isFinite(point[0]) && Number.isFinite(point[1]) && Math.abs(point[0])<=90 && Math.abs(point[1])<=180;
  }
  function confirmedLocationValue(parts,country) {
    if (parts.join(', ').length<=80) return parts.join(', ');
    const details=parts.slice(1).filter(part=>part!==country);
    const suffix=country?', '+country:'';
    const limit=80-suffix.length;
    if (limit<4) return null;
    let place=parts[0];
    if (place.length>limit) {
      let shortened='';
      for (const character of place) {
        if (shortened.length+character.length>limit-3) break;
        shortened+=character;
      }
      place=shortened.trimEnd()+'...';
    }
    const selected=[place];
    for (const detail of details) {
      if ([...selected,detail].join(', ').length+suffix.length<=80) selected.push(detail);
    }
    return selected.join(', ')+suffix;
  }
  async function searchLocations(query,signal) {
    const response=await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=5&lang=en`,{signal});
    if (!response.ok) throw new Error('Location search unavailable');
    const result=await response.json();
    return (result.features || []).flatMap(feature=>{
      const point=feature.geometry?.coordinates;
      const coordinates=point && [point[1],point[0]];
      if (!validCoordinates(coordinates)) return [];
      const properties=feature.properties || {};
      const country=typeof properties.country==='string'?properties.country.trim():'';
      const countryCode=normalizeCountryCode(properties.countrycode);
      const parts=[...new Set([properties.name,properties.city,properties.state]
        .filter(value=>typeof value==='string' && value.trim()).map(value=>value.trim()))].filter(value=>value!==country);
      if (country) parts.push(country);
      if (!parts.length) return [];
      const value=confirmedLocationValue(parts,country);
      return value?[{name:parts[0].slice(0,80),label:parts.join(', '),value,coordinates,countryCode}]:[];
    });
  }
  async function locationPreview(svg,onSelect) {
    const topology=await loadTopology();
    if (!svg.isConnected) return ()=>{};
    const land=topojson.merge(topology,topology.objects.countries.geometries.filter(country=>country.id!=='010'));
    const projection=d3.geoNaturalEarth1().fitExtent([[10,10],[650,310]],land);
    const root=d3.select(svg);
    root.append('path').datum(land).attr('d',d3.geoPath(projection));
    const marker=root.append('circle').attr('r',5).attr('display','none');
    svg.addEventListener('click',event=>{
      const point=svg.createSVGPoint();
      point.x=event.clientX; point.y=event.clientY;
      const matrix=svg.getScreenCTM();
      if (!matrix) return;
      const local=point.matrixTransform(matrix.inverse());
      const inverted=projection.invert([local.x,local.y]);
      const coordinates=inverted && [inverted[1],inverted[0]];
      if (validCoordinates(coordinates)) onSelect(coordinates);
    });
    return coordinates=>{
      marker.attr('display',validCoordinates(coordinates)?null:'none');
      if (validCoordinates(coordinates)) {
        const point=projection([coordinates[1],coordinates[0]]);
        marker.attr('cx',point[0]).attr('cy',point[1]);
      }
    };
  }
  function groupNearbyPlaces(places,minimumDistance) {
    const remaining=new Set(places);
    const groups=[];
    while (remaining.size) {
      const group=[remaining.values().next().value];
      remaining.delete(group[0]);
      for (let index=0;index<group.length;index++) {
        for (const candidate of [...remaining]) {
          if (group.some(place=>Math.hypot(place.point[0]-candidate.point[0],place.point[1]-candidate.point[1])<minimumDistance)) {
            group.push(candidate);
            remaining.delete(candidate);
          }
        }
      }
      groups.push(group);
    }
    return groups;
  }
  function installControls(svg) {
    const controls = svg.parentElement.querySelector('.map-controls');
    const level = controls.querySelector('#map-zoom-level');
    const base = {x:0,y:0,width:1100,height:540};
    let view = {...base};
    let zoom = 1;
    let drag = null;
    let pendingMarkerMove = null;
    let pendingMarkerEnd = null;
    let suppressMarkerClick = false;
    let suppressClickTimer = null;
    let onView=()=>{};
    function clamp(next) {
      next.x = Math.min(Math.max(0,next.x),base.width-next.width);
      next.y = Math.min(Math.max(0,next.y),base.height-next.height);
      return next;
    }
    function applyView() {
      svg.setAttribute('viewBox',`${view.x} ${view.y} ${view.width} ${view.height}`);
      level.textContent = `${Math.round(zoom*100)}%`;
      onView(zoom,view);
    }
    function zoomTo(nextZoom,xRatio=.5,yRatio=.5) {
      zoom = Math.max(1,Math.min(8,nextZoom));
      const width = base.width/zoom;
      const height = base.height/zoom;
      const centerX = view.x + view.width*xRatio;
      const centerY = view.y + view.height*yRatio;
      view = clamp({x:centerX-width*xRatio,y:centerY-height*yRatio,width,height});
      applyView();
    }
    function zoomAt(factor,clientX,clientY) {
      const bounds = svg.getBoundingClientRect();
      zoomTo(zoom*factor,(clientX-bounds.left)/bounds.width,(clientY-bounds.top)/bounds.height);
    }
    controls.querySelectorAll('[data-map-zoom]').forEach(button=>button.addEventListener('click',()=>{
      if (button.dataset.mapZoom === 'reset') { zoom=1; view={...base}; applyView(); }
      else zoomTo(zoom*(button.dataset.mapZoom === 'in' ? 1.4 : 1/1.4));
    }));
    svg.addEventListener('wheel',event=>{
      event.preventDefault();
      zoomAt(event.deltaY<0 ? 1.18 : 1/1.18,event.clientX,event.clientY);
    },{passive:false});
    svg.addEventListener('pointerdown',event=>{
      if (event.button!==0 || !event.isPrimary || drag) return;
      const fromMarker=Boolean(event.target.closest?.('.map-marker'));
      drag={pointerId:event.pointerId,x:event.clientX,y:event.clientY,view:{...view},fromMarker,started:!fromMarker};
      const moveDrag=moveEvent=>{
        if (!drag?.started || moveEvent.pointerId!==drag.pointerId) return;
        const bounds=svg.getBoundingClientRect();
        const dx=moveEvent.clientX-drag.x;
        const dy=moveEvent.clientY-drag.y;
        view=clamp({
          ...drag.view,
          x:drag.view.x-dx*drag.view.width/bounds.width,
          y:drag.view.y-dy*drag.view.height/bounds.height
        });
        applyView();
      };
      drag.move=moveDrag;
      if (!fromMarker) {
        svg.setPointerCapture(event.pointerId);
        svg.classList.add('is-dragging');
        return;
      }
      const clearPending=()=>{
        if (pendingMarkerMove) window.removeEventListener('pointermove',pendingMarkerMove);
        if (pendingMarkerEnd) {
          window.removeEventListener('pointerup',pendingMarkerEnd);
          window.removeEventListener('pointercancel',pendingMarkerEnd);
        }
        pendingMarkerMove=null;
        pendingMarkerEnd=null;
      };
      pendingMarkerMove=moveEvent=>{
        if (!drag || moveEvent.pointerId!==drag.pointerId) return;
        if (Math.hypot(moveEvent.clientX-drag.x,moveEvent.clientY-drag.y)<6) return;
        clearPending();
        drag.started=true;
        svg.setPointerCapture(moveEvent.pointerId);
        svg.classList.add('is-dragging');
        moveEvent.preventDefault();
        moveDrag(moveEvent);
      };
      pendingMarkerEnd=endEvent=>{
        if (!drag || endEvent.pointerId!==drag.pointerId) return;
        clearPending();
        if (!drag.started) drag=null;
      };
      window.addEventListener('pointermove',pendingMarkerMove,{passive:false});
      window.addEventListener('pointerup',pendingMarkerEnd);
      window.addEventListener('pointercancel',pendingMarkerEnd);
    });
    svg.addEventListener('pointermove',event=>drag?.move(event));
    const endDrag=event=>{
      if (!drag || event.pointerId!==drag.pointerId) return;
      if (pendingMarkerMove) window.removeEventListener('pointermove',pendingMarkerMove);
      if (pendingMarkerEnd) {
        window.removeEventListener('pointerup',pendingMarkerEnd);
        window.removeEventListener('pointercancel',pendingMarkerEnd);
      }
      pendingMarkerMove=null;
      pendingMarkerEnd=null;
      if (!drag.started) { drag=null; return; }
      if (drag.fromMarker) {
        suppressMarkerClick=true;
        clearTimeout(suppressClickTimer);
        suppressClickTimer=setTimeout(()=>{suppressMarkerClick=false;},0);
      }
      svg.classList.remove('is-dragging');
      if (svg.hasPointerCapture(event.pointerId)) svg.releasePointerCapture(event.pointerId);
      drag=null;
    };
    svg.addEventListener('click',event=>{
      if (!suppressMarkerClick) return;
      suppressMarkerClick=false;
      clearTimeout(suppressClickTimer);
      event.preventDefault();
      event.stopImmediatePropagation();
    },true);
    svg.addEventListener('dragstart',event=>{
      if (event.target.closest?.('.map-marker')) event.preventDefault();
    },true);
    svg.addEventListener('pointerup',endDrag);
    svg.addEventListener('pointercancel',endDrag);
    return callback=>{onView=callback;onView(zoom,view);};
  }
  function dispose() {
    ++renderId;
    mapResizeObserver?.disconnect();
    activeGlobeCleanup();
    activeGlobeCleanup=()=>{};
    redrawActiveMap=()=>{};
    localizeActiveMap=()=>{};
  }
  async function render(svg,empty,photos,locationHref,onMoonPlace) {
    dispose();
    const currentRender = renderId;
    installMapModeToggle(svg);
    const locations = new Map();
    for (const photo of photos) {
      const location = photo.location?.trim();
      if (!location || photo.location_status==='pending') continue;
      const point=[photo.location_latitude,photo.location_longitude];
      if (photo.location_status==='confirmed' && !validCoordinates(point)) continue;
      const existing=locations.get(location) || {count:0,coordinates:null,countryCode:'',countryConflict:false};
      existing.count++;
      if (validCoordinates(point)) existing.coordinates=point;
      if (photo.location_country_code) {
        const code=normalizeCountryCode(photo.location_country_code);
        if (!code || (existing.countryCode && existing.countryCode!==code)) {
          if (!existing.countryConflict) console.warn('Invalid or conflicting country codes for map location:',location);
          existing.countryCode='';
          existing.countryConflict=true;
        } else if (!existing.countryConflict) existing.countryCode=code;
      }
      locations.set(location,existing);
    }
    empty.hidden = locations.size > 0;
    let topologyLoaded=false;
    try {
      const topology = await loadTopology();
      if (currentRender !== renderId || !svg.isConnected) return;
      topologyLoaded=true;
      if (isGlobeMode()) {
        const globeLand=topojson.merge(topology,topology.objects.countries.geometries);
        await renderGlobe(svg,empty,locations,locationHref,globeLand,currentRender,onMoonPlace);
        return;
      }
      const geometries = topology.objects.countries.geometries.filter(country=>country.id !== '010');
      const land = topojson.merge(topology,geometries);
      const globeCanvas=svg.parentElement.querySelector('#world-map-globe');
      if (globeCanvas) globeCanvas.hidden=true;
      const projection = d3.geoNaturalEarth1().fitExtent([[18,20],[1082,520]],land);
      const root = d3.select(svg);
      root.selectAll('*').remove();
      const viewport=root.append('g').attr('class','map-viewport');
      const canvas=svg.parentElement.querySelector('#world-map-dots');
      canvas.hidden=false;
      const mask=makeLandMask(land,projection);
      let markerUpdater=()=>{};
      let currentZoom=1;
      let currentView={x:0,y:0,width:1100,height:540};
      const updateMap=(zoom,view)=>{
        currentZoom=zoom;
        currentView=view;
        drawDottedMap(canvas,svg,mask,view);
        markerUpdater(zoom,view);
      };
      const setMapView=installControls(svg);
      setMapView(updateMap);
      redrawActiveMap=()=>updateMap(currentZoom,currentView);
      mapResizeObserver=new ResizeObserver(redrawActiveMap);
      mapResizeObserver.observe(svg);
      if (!locations.size) return;

      const entries = [...locations];
      const resolved = [];
      for (let index=0; index<entries.length; index+=3) {
        const batch = await Promise.all(entries.slice(index,index+3).map(async ([name,place])=>{
          try { return {name,...place,coordinates:place.coordinates || await geocode(name)}; }
          catch (error) { console.warn('Map location could not be resolved:',name,error); return null; }
        }));
        resolved.push(...batch.filter(Boolean));
        if (currentRender !== renderId || !svg.isConnected) return;
      }
      const places = resolved.filter(place=>place.coordinates);
      const placeList=svg.parentElement.parentElement.querySelector('#map-place-list');
      renderPlaceList(placeList,places,locationHref);
      empty.hidden = places.length > 0;
      if (!places.length) {
        localizeActiveMap=()=>localizeUnplacedMessage(empty);
        localizeActiveMap();
        return;
      }
      for (const place of places) place.point=projection([place.coordinates[1],place.coordinates[0]]);
      const leaders=viewport.append('g').attr('class','map-leaders');
      const leaderLines=leaders.selectAll('line').data(places).join('line');
      const leaderAnchors=leaders.selectAll('circle').data(places).join('circle').attr('class','map-leader-anchor');
      const markers = viewport.append('g').attr('class','map-markers').selectAll('a')
        .data(places).join('a')
        .attr('class','map-marker')
        .attr('data-map-place',place=>place.name)
        .attr('pointer-events','all')
        .attr('href',place=>locationHref({place:place.name}))
        .attr('aria-label',place=>siteI18n.locationLabel(place.name,place.count))
        .attr('transform',place=>`translate(${place.point[0]},${place.point[1]})`);
      markers.append('circle').attr('class','map-marker-hit').attr('fill','transparent').attr('pointer-events','all');
      markers.append('circle').attr('class','map-marker-dot');
      markers.append(()=>createShutter()).attr('display','none');
      markers.on('click.shutter',shutterClick);
      markerUpdater=(zoom,view)=>{
        const scale=svg.getBoundingClientRect().width/1100*zoom;
        for (const group of groupNearbyPlaces(places,50/scale)) {
          const center=group.reduce((sum,place)=>[sum[0]+place.point[0]/group.length,sum[1]+place.point[1]/group.length],[0,0]);
          const radius=Math.max(24,group.length*8)/scale;
          const ordered=[...group].sort((first,second)=>
            Math.atan2(first.point[1]-center[1],first.point[0]-center[0])-Math.atan2(second.point[1]-center[1],second.point[0]-center[0]) || first.name.localeCompare(second.name));
          const slots=ordered.map((place,index)=>{
            const angle=2*Math.PI*index/group.length-Math.PI/2;
            return [center[0]+Math.cos(angle)*radius,center[1]+Math.sin(angle)*radius];
          });
          let bestShift=0;
          let shortestLength=Infinity;
          for (let shift=0;shift<ordered.length;shift++) {
            const length=ordered.reduce((sum,place,index)=>{
              const slot=slots[(index+shift)%slots.length];
              return sum+Math.hypot(place.point[0]-slot[0],place.point[1]-slot[1]);
            },0);
            if (length<shortestLength) { shortestLength=length; bestShift=shift; }
          }
          ordered.forEach((place,index)=>{
            place.markerPoint=group.length===1?place.point:slots[(index+bestShift)%slots.length];
          });
        }
        for (const place of places) {
          place.showLogo=zoom>=2 && places.every(other=>other===place ||
            Math.hypot(place.markerPoint[0]-other.markerPoint[0],place.markerPoint[1]-other.markerPoint[1])*scale>=markerSize);
        }
        markers.attr('transform',place=>`translate(${place.markerPoint[0]},${place.markerPoint[1]})`);
        leaderLines
          .attr('x1',place=>place.point[0]).attr('y1',place=>place.point[1])
          .attr('x2',place=>place.markerPoint[0]).attr('y2',place=>place.markerPoint[1])
          .attr('opacity',place=>Math.hypot(place.markerPoint[0]-place.point[0],place.markerPoint[1]-place.point[1])>1?1:0);
        leaderAnchors
          .attr('cx',place=>place.point[0]).attr('cy',place=>place.point[1])
          .attr('r',2.5/scale)
          .attr('opacity',place=>Math.hypot(place.markerPoint[0]-place.point[0],place.markerPoint[1]-place.point[1])>1?1:0);
        markers.select('.map-marker-hit').attr('r',20/scale);
        markers.select('.map-marker-dot').attr('r',7/scale).attr('display',place=>place.showLogo?'none':null);
        markers.select('.map-marker-logo')
          .attr('display',place=>place.showLogo?null:'none')
          .attr('x',-markerSize/2/scale).attr('y',-markerSize/2/scale)
          .attr('width',markerSize/scale).attr('height',markerSize/scale);
      };
      setMapView(updateMap);
      markers.append('title').text(place=>`${place.name} · ${siteI18n.countPhotos(place.count)}`);
      linkPlaces(svg,placeList,markers);
      localizeActiveMap=()=>{
        localizePlaceList(placeList,places);
        markers.attr('aria-label',place=>siteI18n.locationLabel(place.name,place.count))
          .select('title').text(place=>`${place.name} · ${siteI18n.countPhotos(place.count)}`);
      };
    } catch (error) {
      if (currentRender !== renderId || !svg.isConnected) return;
      if (topologyLoaded && isGlobeMode()) {
        console.warn('3D globe could not load; switching to the flat map.',error);
        location.hash='/map?globe=0';
        return;
      }
      const globeCanvas=svg.parentElement.querySelector('#world-map-globe');
      if (globeCanvas) globeCanvas.hidden=true;
      const flatCanvas=svg.parentElement.querySelector('#world-map-dots');
      if (flatCanvas) flatCanvas.hidden=false;
      console.error('World map could not load:',error);
      svg.innerHTML = '<text class="map-error" x="550" y="270" text-anchor="middle"></text>';
      localizeActiveMap=()=>{
        svg.querySelector('.map-error').textContent=siteI18n.t('The world map could not be loaded. Please check your connection and try again.');
      };
      localizeActiveMap();
      empty.hidden = true;
    }
  }
  window.addEventListener('themechange',()=>redrawActiveMap());
  window.siteMap = {render,dispose,localize:()=>localizeActiveMap(),searchLocations,locationPreview,validCoordinates,normalizeCountryCode,countryOptions};
})();

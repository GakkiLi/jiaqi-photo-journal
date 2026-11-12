import * as THREE from '../../vendor/three.module.js';

const width = 1100;
const height = 540;
const baseFov = 40;
const cameraDistance = 3.15;
const initialRotation = {x:0.53,y:-2.094};
const moonDistance = 2.3;
const moonRadius = 0.22;

export function celestialDirections(date,moonDate=date) {
  const days=date.getTime()/86400000-10957.5;
  const moonDays=moonDate.getTime()/86400000-10957.5;
  const radians=THREE.MathUtils.degToRad;
  const sin=angle=>Math.sin(radians(angle));
  const sunLongitudeAt=day=>{
    const anomaly=357.5291+0.98560028*day;
    return anomaly+1.9148*sin(anomaly)+0.02*sin(2*anomaly)+
      0.0003*sin(3*anomaly)+102.9372+180;
  };
  const sunLongitude=sunLongitudeAt(days);
  const sunAnomaly=357.5291+0.98560028*moonDays;
  const moonMeanLongitude=218.316+13.176396*moonDays;
  const moonAnomaly=134.963+13.064993*moonDays;
  const moonLatitudeArgument=93.272+13.229350*moonDays;
  const elongation=moonMeanLongitude-sunLongitudeAt(moonDays);
  const moonLongitude=moonMeanLongitude+6.289*sin(moonAnomaly)+
    1.274*sin(2*elongation-moonAnomaly)+0.658*sin(2*elongation)+
    0.214*sin(2*moonAnomaly)-0.186*sin(sunAnomaly)-0.114*sin(2*moonLatitudeArgument);
  const moonLatitude=5.128*sin(moonLatitudeArgument)+0.280*sin(moonAnomaly+moonLatitudeArgument)+
    0.277*sin(moonAnomaly-moonLatitudeArgument)+0.173*sin(2*elongation-moonLatitudeArgument);
  const obliquity=radians(23.4393);
  const sidereal=radians(280.16+360.9856235*days);
  const earthFixed=(longitude,latitude)=>{
    const lon=radians(longitude),lat=radians(latitude);
    const x=Math.cos(lon)*Math.cos(lat);
    const y=Math.sin(lon)*Math.cos(lat)*Math.cos(obliquity)-Math.sin(lat)*Math.sin(obliquity);
    const z=Math.sin(lon)*Math.cos(lat)*Math.sin(obliquity)+Math.sin(lat)*Math.cos(obliquity);
    const earthLongitude=Math.atan2(y,x)-sidereal;
    return new THREE.Vector3(Math.cos(Math.asin(z))*Math.sin(earthLongitude),z,
      Math.cos(Math.asin(z))*Math.cos(earthLongitude));
  };
  const poleLongitude=radians(269.9949)-sidereal;
  const poleLatitude=radians(66.5392);
  const moonPole=new THREE.Vector3(Math.cos(poleLatitude)*Math.sin(poleLongitude),
    Math.sin(poleLatitude),Math.cos(poleLatitude)*Math.cos(poleLongitude));
  return {sun:earthFixed(sunLongitude,0),moon:earthFixed(moonLongitude,moonLatitude),moonPole};
}

export function moonSurfaceOrientation(moonDirection,moonPole) {
  const nearSide=moonDirection.clone().negate().normalize();
  const east=new THREE.Vector3().crossVectors(moonPole,nearSide).normalize();
  const north=new THREE.Vector3().crossVectors(nearSide,east).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(east,north,nearSide));
}

export async function loadMoonAlbedo() {
  const image=new Image();
  await new Promise((resolve,reject)=>{
    image.onload=resolve;
    image.onerror=()=>reject(new Error('Moon albedo image could not be loaded.'));
    image.src=new URL('../moon-albedo.png',import.meta.url).href;
  });
  const canvas=document.createElement('canvas');
  canvas.width=image.naturalWidth;
  canvas.height=image.naturalHeight;
  const context=canvas.getContext('2d',{willReadFrequently:true});
  context.drawImage(image,0,0);
  return {width:canvas.width,height:canvas.height,
    pixels:context.getImageData(0,0,canvas.width,canvas.height).data};
}

export function moonObscuresGlobe(center,camera) {
  if (center.z+moonRadius<=1/cameraDistance) return false;
  const depth=cameraDistance-center.z;
  const projected=center.clone().project(camera);
  const focal=height/(2*Math.tan(THREE.MathUtils.degToRad(camera.fov/2)));
  const earthScreenRadius=focal/Math.sqrt(cameraDistance*cameraDistance-1);
  const moonScreenRadius=focal*moonRadius/(depth-moonRadius)*
    (1+Math.hypot(center.x,center.y)/depth);
  const screenDistance=Math.hypot(projected.x*width/2,projected.y*height/2);
  return screenDistance<=earthScreenRadius+moonScreenRadius+2;
}

function surfacePoint(longitude,latitude,radius) {
  const longitudeRadians=THREE.MathUtils.degToRad(longitude);
  const latitudeRadians=THREE.MathUtils.degToRad(latitude);
  const latitudeRadius=Math.cos(latitudeRadians)*radius;
  return [
    latitudeRadius*Math.sin(longitudeRadians),
    Math.sin(latitudeRadians)*radius,
    latitudeRadius*Math.cos(longitudeRadians)
  ];
}

function createLandLookup(land,d3) {
  const maskWidth=1440;
  const maskHeight=720;
  const canvas=document.createElement('canvas');
  canvas.width=maskWidth;
  canvas.height=maskHeight;
  const context=canvas.getContext('2d',{willReadFrequently:true});
  const projection=d3.geoEquirectangular()
    .scale(maskWidth/(2*Math.PI))
    .translate([maskWidth/2,maskHeight/2]);
  context.beginPath();
  d3.geoPath(projection,context)(land);
  context.fillStyle='#fff';
  context.fill();
  const alpha=context.getImageData(0,0,maskWidth,maskHeight).data;
  return (longitude,latitude)=>{
    const x=Math.max(0,Math.min(maskWidth-1,Math.floor((longitude+180)/360*maskWidth)));
    const y=Math.max(0,Math.min(maskHeight-1,Math.floor((90-latitude)/180*maskHeight)));
    return alpha[(y*maskWidth+x)*4+3]>128;
  };
}

function sampleSurface(isLand,step,radius,landOnly,latitudeLimit=84) {
  const positions=[];
  let antarcticaPoints=0;
  for (let latitude=-latitudeLimit;latitude<=latitudeLimit;latitude+=step) {
    const cosine=Math.max(Math.cos(THREE.MathUtils.degToRad(latitude)),0.24);
    const longitudeStep=step/cosine;
    for (let longitude=-180;longitude<180;longitude+=longitudeStep) {
      if (isLand(longitude,latitude)!==landOnly) continue;
      positions.push(...surfacePoint(longitude,latitude,radius));
      if (landOnly && latitude<=-60) antarcticaPoints++;
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.userData.antarcticaPoints=antarcticaPoints;
  return geometry;
}

function cssColor(name,fallback) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

function createDotTexture() {
  const size=16;
  const canvas=document.createElement('canvas');
  canvas.width=size;
  canvas.height=size;
  const context=canvas.getContext('2d');
  context.fillStyle='#fff';
  context.beginPath();
  context.arc(size/2,size/2,size*.46,0,Math.PI*2);
  context.fill();
  const texture=new THREE.CanvasTexture(canvas);
  texture.generateMipmaps=true;
  texture.minFilter=THREE.LinearMipmapLinearFilter;
  texture.magFilter=THREE.LinearFilter;
  return texture;
}

export function mountGlobe({canvas,svg,places,land,d3,controls,zoomLevel,onProject,moonAlbedo}) {
  const renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,2));
  renderer.setClearColor(0x000000,0);

  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(baseFov,2,0.1,30);
  camera.position.set(0,0,cameraDistance);
  const globe=new THREE.Group();
  globe.rotation.set(initialRotation.x,initialRotation.y,0);
  scene.add(globe);
  const isLand=createLandLookup(land,d3);

  const surfaceMaterial=new THREE.MeshBasicMaterial({color:cssColor('--paper','#fafaf8')});
  const surface=new THREE.Mesh(new THREE.SphereGeometry(1,64,48),surfaceMaterial);
  globe.add(surface);
  const dotTexture=createDotTexture();

  const oceanGeometry=sampleSurface(isLand,6.5,1.004,false);
  const oceanMaterial=new THREE.PointsMaterial({
    color:cssColor('--muted','#888888'),
    size:1.5,
    sizeAttenuation:false,
    map:dotTexture,
    alphaTest:0.12,
    transparent:true,
    opacity:0.46,
    depthWrite:false
  });
  const oceanDots=new THREE.Points(oceanGeometry,oceanMaterial);
  globe.add(oceanDots);

  const landColor=cssColor('--ink','#151515');
  const landLayers=[0.64,0.32].map(step=>{
    const geometry=sampleSurface(isLand,step,1.008,true);
    const material=new THREE.PointsMaterial({
      color:landColor,
      size:2.8,
      sizeAttenuation:false,
      map:dotTexture,
      alphaTest:0.12,
      transparent:true,
      depthWrite:false
    });
    const points=new THREE.Points(geometry,material);
    globe.add(points);
    return {geometry,material,points};
  });

  const moon=new THREE.Group();
  globe.add(moon);
  const moonSurfaceMaterial=new THREE.MeshBasicMaterial({color:cssColor('--paper','#fafaf8')});
  const moonSurface=new THREE.Mesh(new THREE.SphereGeometry(moonRadius,32,24),moonSurfaceMaterial);
  moon.add(moonSurface);
  const isMoonMare=(longitude,latitude)=>{
    const x=Math.min(moonAlbedo.width-1,Math.floor((longitude+180)/360*moonAlbedo.width));
    const y=Math.min(moonAlbedo.height-1,Math.floor((90-latitude)/180*moonAlbedo.height));
    return moonAlbedo.pixels[(y*moonAlbedo.width+x)*4]<145;
  };
  const moonLayers=[
    {step:2,mare:true,size:2.8,color:landColor,opacity:1},
    {step:6.5,mare:false,size:1.5,color:cssColor('--muted','#888888'),opacity:0.46}
  ].map(({step,mare,size,color,opacity})=>{
    const geometry=sampleSurface(isMoonMare,step,moonRadius+0.004,mare,90);
    geometry.setAttribute('moonPointScale',new THREE.Float32BufferAttribute(
      new Float32Array(geometry.attributes.position.count),1));
    const material=new THREE.PointsMaterial({
      color,size,opacity,sizeAttenuation:false,map:dotTexture,alphaTest:0.12,
      transparent:true,depthWrite:false
    });
    material.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader
        .replace('#include <common>','#include <common>\nattribute float moonPointScale;')
        .replace('gl_PointSize = size;','gl_PointSize = size * moonPointScale;');
    };
    moon.add(new THREE.Points(geometry,material));
    return {geometry,material,mare};
  });
  const updateMoonDots=sunDirection=>{
    const normal=new THREE.Vector3();
    for (const {geometry} of moonLayers) {
      const positions=geometry.attributes.position;
      const scales=geometry.attributes.moonPointScale;
      for (let index=0;index<positions.count;index++) {
        normal.fromBufferAttribute(positions,index).normalize();
        const light=Math.max(0,normal.dot(sunDirection));
        scales.setX(index,0.35+0.65*Math.sqrt(light));
      }
      scales.needsUpdate=true;
    }
  };
  const updateCelestialPositions=(date,moonDate=date,updateLighting=true)=>{
    const directions=celestialDirections(date,moonDate);
    moon.position.copy(directions.moon).multiplyScalar(moonDistance);
    moon.quaternion.copy(moonSurfaceOrientation(directions.moon,directions.moonPole));
    if (updateLighting) updateMoonDots(directions.sun.clone().applyQuaternion(moon.quaternion.clone().invert()));
  };
  updateCelestialPositions(new Date());

  let zoom=1;
  let drag=null;
  let suppressClick=false;
  let suppressClickTimer=0;
  const applyZoom=()=>{
    camera.fov=2*Math.atan(Math.tan(THREE.MathUtils.degToRad(baseFov/2))/zoom)*180/Math.PI;
    camera.updateProjectionMatrix();
    const fineMix=THREE.MathUtils.clamp((zoom-3.5),0,1);
    const mediumOpacity=1-fineMix;
    landLayers[0].material.opacity=mediumOpacity;
    landLayers[1].material.opacity=fineMix;
    landLayers.forEach(layer=>{layer.points.visible=layer.material.opacity>0.001;});
    const detailIndex=fineMix>=1?1:0;
    canvas.dataset.landLevel=fineMix<=0?'medium':fineMix>=1?'fine':'transition';
    canvas.dataset.mediumOpacity=String(mediumOpacity);
    canvas.dataset.fineOpacity=String(fineMix);
    canvas.dataset.landPointCount=String(landLayers[detailIndex].geometry.attributes.position.count);
    canvas.dataset.oceanPointCount=String(oceanGeometry.attributes.position.count);
    canvas.dataset.antarcticaPointCount=String(landLayers[detailIndex].geometry.userData.antarcticaPoints);
    canvas.dataset.cameraDistance=String(cameraDistance);
    zoomLevel.textContent=`${Math.round(zoom*100)}%`;
  };
  const projectMarkers=()=>{
    const bounds=svg.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const scale=bounds.width/width;
    const projection=places.map(place=>{
      const point=new THREE.Vector3(...surfacePoint(place.coordinates[1],place.coordinates[0],1.018));
      point.applyQuaternion(globe.quaternion);
      const front=point.z/1.018>1/cameraDistance;
      point.project(camera);
      return {
        place,
        visible:front && point.z>=-1 && point.z<=1 && Math.abs(point.x)<=1.1 && Math.abs(point.y)<=1.1,
        x:(point.x+1)*width/2,
        y:(1-point.y)*height/2
      };
    });
    onProject(projection,scale,zoom);
  };
  const draw=()=>{
    globe.updateMatrixWorld(true);
    camera.updateMatrixWorld();
    const center=moon.getWorldPosition(new THREE.Vector3());
    moon.visible=!moonObscuresGlobe(center,camera);
    renderer.render(scene,camera);
    projectMarkers();
  };
  const resize=()=>{
    const bounds=svg.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    renderer.setSize(bounds.width,bounds.height,false);
    camera.aspect=bounds.width/bounds.height;
    camera.updateProjectionMatrix();
    draw();
  };
  const setZoom=next=>{
    zoom=Math.max(1,Math.min(8,next));
    applyZoom();
    draw();
  };
  const zoomBy=factor=>setZoom(zoom*factor);
  const handleWheel=event=>{
    event.preventDefault();
    zoomBy(event.deltaY<0?1.18:1/1.18);
  };
  const handlePointerDown=event=>{
    if (event.button!==0 || !event.isPrimary || drag) return;
    drag={pointerId:event.pointerId,x:event.clientX,y:event.clientY,moved:false};
  };
  const handlePointerMove=event=>{
    if (!drag || drag.pointerId!==event.pointerId) return;
    const deltaX=event.clientX-drag.x;
    const deltaY=event.clientY-drag.y;
    if (!drag.moved && Math.hypot(deltaX,deltaY)<4) return;
    if (!drag.moved) {
      drag.moved=true;
      try {svg.setPointerCapture(event.pointerId);} catch {}
      svg.classList.add('is-dragging');
    }
    globe.rotation.y+=deltaX*0.006;
    globe.rotation.x=THREE.MathUtils.clamp(globe.rotation.x+deltaY*0.006,-1.35,1.35);
    drag.x=event.clientX;
    drag.y=event.clientY;
    event.preventDefault();
    draw();
  };
  const handlePointerEnd=event=>{
    if (!drag || drag.pointerId!==event.pointerId) return;
    if (drag.moved) {
      suppressClick=true;
      clearTimeout(suppressClickTimer);
      suppressClickTimer=setTimeout(()=>{suppressClick=false;},0);
      svg.classList.remove('is-dragging');
      if (svg.hasPointerCapture(event.pointerId)) svg.releasePointerCapture(event.pointerId);
    }
    drag=null;
  };
  const handleClick=event=>{
    if (!suppressClick) return;
    suppressClick=false;
    clearTimeout(suppressClickTimer);
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  const handleDragStart=event=>{
    if (event.target.closest?.('.map-marker')) event.preventDefault();
  };
  const handleZoomButton=event=>{
    const button=event.currentTarget;
    if (button.dataset.mapZoom==='reset') {
      globe.rotation.set(initialRotation.x,initialRotation.y,0);
      setZoom(1);
    } else zoomBy(button.dataset.mapZoom==='in'?1.4:1/1.4);
  };
  const handleTheme=()=>{
    surfaceMaterial.color.set(cssColor('--paper','#fafaf8'));
    oceanMaterial.color.set(cssColor('--muted','#888888'));
    landLayers.forEach(layer=>layer.material.color.set(cssColor('--ink','#151515')));
    moonSurfaceMaterial.color.set(cssColor('--paper','#fafaf8'));
    moonLayers.forEach(layer=>layer.material.color.set(layer.mare?
      cssColor('--ink','#151515'):cssColor('--muted','#888888')));
    draw();
  };
  const clock=document.createElement('div');
  clock.className='globe-simulation-clock';
  clock.hidden=true;
  const clockLabel=document.createElement('span');
  const clockTime=document.createElement('time');
  clock.append(clockLabel,clockTime);
  svg.parentElement.append(clock);
  const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
  let idleTimer=0;
  let animationFrame=0;
  let simulationEpoch=0;
  let simulationElapsed=0;
  let animationElapsed=0;
  let animationStart=0;
  let rotationStart=0;
  let lastCelestialUpdate=0;
  let lastClockUpdate=0;
  let displayedTime=new Date();
  const updateClock=date=>{
    displayedTime=date;
    clockLabel.textContent=globalThis.siteI18n.t('Simulated time (Moon accelerated)');
    clockTime.dateTime=date.toISOString();
    clockTime.textContent=new Intl.DateTimeFormat(globalThis.siteI18n.language,{
      year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',timeZoneName:'short'
    }).format(date);
  };
  const animate=now=>{
    const runElapsed=now-animationStart;
    simulationElapsed=animationElapsed+runElapsed;
    const date=new Date(simulationEpoch+simulationElapsed*1800);
    globe.rotation.y=rotationStart+runElapsed*1800/86400000*2*Math.PI*1.00273790935;
    const moonDate=new Date(simulationEpoch+simulationElapsed*1800*10);
    const updateLighting=now-lastCelestialUpdate>=200;
    updateCelestialPositions(date,moonDate,updateLighting);
    if (updateLighting) {
      lastCelestialUpdate=now;
    }
    if (now-lastClockUpdate>=1000) {
      updateClock(date);
      lastClockUpdate=now;
    }
    draw();
    animationFrame=requestAnimationFrame(animate);
  };
  const stopSimulation=()=>{
    if (!animationFrame) return;
    cancelAnimationFrame(animationFrame);
    animationFrame=0;
    animationElapsed=simulationElapsed;
  };
  const scheduleSimulation=()=>{
    clearTimeout(idleTimer);
    if (document.hidden || reducedMotion.matches) return;
    idleTimer=setTimeout(()=>{
      if (drag || document.hidden || reducedMotion.matches) return;
      if (!simulationEpoch) simulationEpoch=Date.now();
      animationElapsed=simulationElapsed;
      animationStart=performance.now();
      rotationStart=globe.rotation.y;
      lastCelestialUpdate=0;
      lastClockUpdate=0;
      updateClock(new Date(simulationEpoch+simulationElapsed*1800));
      clock.hidden=false;
      animationFrame=requestAnimationFrame(animate);
    },3000);
  };
  const handleActivity=()=>{
    stopSimulation();
    scheduleSimulation();
  };
  const handleVisibility=()=>{
    stopSimulation();
    if (document.hidden) clock.hidden=true;
    scheduleSimulation();
  };
  const handleMotionPreference=()=>{
    stopSimulation();
    if (reducedMotion.matches) clock.hidden=true;
    scheduleSimulation();
  };
  const handleLanguage=()=>updateClock(displayedTime);
  const zoomButtons=[...controls.querySelectorAll('[data-map-zoom]')];
  zoomButtons.forEach(button=>button.addEventListener('click',handleZoomButton));
  svg.addEventListener('wheel',handleWheel,{passive:false});
  svg.addEventListener('pointerdown',handlePointerDown);
  svg.addEventListener('pointermove',handlePointerMove);
  svg.addEventListener('pointerup',handlePointerEnd);
  svg.addEventListener('pointercancel',handlePointerEnd);
  svg.addEventListener('click',handleClick,true);
  svg.addEventListener('dragstart',handleDragStart,true);
  window.addEventListener('themechange',handleTheme);
  window.addEventListener('resize',resize);
  window.addEventListener('languagechange',handleLanguage);
  document.addEventListener('pointerdown',handleActivity,true);
  document.addEventListener('pointermove',handleActivity,true);
  document.addEventListener('pointerup',handleActivity,true);
  document.addEventListener('pointercancel',handleActivity,true);
  document.addEventListener('wheel',handleActivity,{capture:true,passive:true});
  document.addEventListener('keydown',handleActivity,true);
  document.addEventListener('visibilitychange',handleVisibility);
  reducedMotion.addEventListener('change',handleMotionPreference);
  applyZoom();
  resize();
  scheduleSimulation();
  const celestialTimer=setInterval(()=>{
    if (animationFrame) return;
    updateCelestialPositions(new Date());
    draw();
  },60000);

  return {
    redraw:draw,
    resize,
    dispose() {
      clearTimeout(suppressClickTimer);
      clearTimeout(idleTimer);
      clearInterval(celestialTimer);
      if (animationFrame) cancelAnimationFrame(animationFrame);
      zoomButtons.forEach(button=>button.removeEventListener('click',handleZoomButton));
      svg.removeEventListener('wheel',handleWheel);
      svg.removeEventListener('pointerdown',handlePointerDown);
      svg.removeEventListener('pointermove',handlePointerMove);
      svg.removeEventListener('pointerup',handlePointerEnd);
      svg.removeEventListener('pointercancel',handlePointerEnd);
      svg.removeEventListener('click',handleClick,true);
      svg.removeEventListener('dragstart',handleDragStart,true);
      window.removeEventListener('themechange',handleTheme);
      window.removeEventListener('resize',resize);
      window.removeEventListener('languagechange',handleLanguage);
      document.removeEventListener('pointerdown',handleActivity,true);
      document.removeEventListener('pointermove',handleActivity,true);
      document.removeEventListener('pointerup',handleActivity,true);
      document.removeEventListener('pointercancel',handleActivity,true);
      document.removeEventListener('wheel',handleActivity,true);
      document.removeEventListener('keydown',handleActivity,true);
      document.removeEventListener('visibilitychange',handleVisibility);
      reducedMotion.removeEventListener('change',handleMotionPreference);
      clock.remove();
      surface.geometry.dispose();
      surfaceMaterial.dispose();
      dotTexture.dispose();
      oceanGeometry.dispose();
      oceanMaterial.dispose();
      moonSurface.geometry.dispose();
      moonSurfaceMaterial.dispose();
      moonLayers.forEach(layer=>{
        layer.geometry.dispose();
        layer.material.dispose();
      });
      landLayers.forEach(layer=>{
        layer.geometry.dispose();
        layer.material.dispose();
      });
      renderer.dispose();
    }
  };
}

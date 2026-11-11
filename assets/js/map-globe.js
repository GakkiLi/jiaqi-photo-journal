import * as THREE from '../../vendor/three.module.js';

const width = 1100;
const height = 540;
const baseFov = 40;
const cameraDistance = 3.15;
const initialRotation = {x:0.53,y:-2.094};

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

function sampleSurface(isLand,step,radius,landOnly) {
  const positions=[];
  let antarcticaPoints=0;
  for (let latitude=-84;latitude<=84;latitude+=step) {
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

export function mountGlobe({canvas,svg,places,land,d3,controls,zoomLevel,onProject}) {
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
    draw();
  };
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
  applyZoom();
  resize();

  return {
    redraw:draw,
    resize,
    dispose() {
      clearTimeout(suppressClickTimer);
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
      surface.geometry.dispose();
      surfaceMaterial.dispose();
      dotTexture.dispose();
      oceanGeometry.dispose();
      oceanMaterial.dispose();
      landLayers.forEach(layer=>{
        layer.geometry.dispose();
        layer.material.dispose();
      });
      renderer.dispose();
    }
  };
}

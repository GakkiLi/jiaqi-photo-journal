// Author: Jiaqi LI
import * as THREE from '../../vendor/three.module.min.js';
import {CELESTIAL_STARS} from './starfield.js?v=stars-1';

const width = 1100;
const height = 540;
const baseFov = 40;
const cameraDistance = 3.15;
const initialRotation = {x:0.53,y:-2.094};
const animationTimeScale = 1800;
const moonTimeScale = 10;
const dragRadiansPerPixel = 0.006;
const idleSpinRadiansPerMs = animationTimeScale/86400000*2*Math.PI*1.00273790935;
const moonDistance = 1.6;
const moonRadius = 0.12;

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

export function mountGlobe({canvas,svg,places,land,d3,controls,zoomLevel,onProject,onMoonProject,moonAlbedo}) {
  const renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,2));
  renderer.setClearColor(0x000000,0);

  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(baseFov,2,0.1,30);
  camera.position.set(0,0,cameraDistance);
  const globe=new THREE.Group();
  globe.rotation.set(initialRotation.x,initialRotation.y,0);
  scene.add(globe);
  const earth=new THREE.Group();
  globe.add(earth);
  const isLand=createLandLookup(land,d3);

  const surfaceMaterial=new THREE.MeshBasicMaterial({color:cssColor('--paper','#fafaf8')});
  const surface=new THREE.Mesh(new THREE.SphereGeometry(1,64,48),surfaceMaterial);
  earth.add(surface);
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
  earth.add(oceanDots);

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
    earth.add(points);
    return {geometry,material,points};
  });

  const moon=new THREE.Group();
  globe.add(moon);
  const orbitPosition=new THREE.Vector3();
  const orbitOrientation=new THREE.Quaternion();
  const moonSurfaceMaterial=new THREE.MeshBasicMaterial({color:cssColor('--paper','#fafaf8')});
  const moonSurface=new THREE.Mesh(new THREE.SphereGeometry(moonRadius,32,24),moonSurfaceMaterial);
  moon.add(moonSurface);
  const isMoonMare=(longitude,latitude)=>{
    const x=Math.min(moonAlbedo.width-1,Math.floor((longitude+180)/360*moonAlbedo.width));
    const y=Math.min(moonAlbedo.height-1,Math.floor((90-latitude)/180*moonAlbedo.height));
    return moonAlbedo.pixels[(y*moonAlbedo.width+x)*4]<145;
  };
  const createMoonLayer=(step,mare,detail=false)=>{
    const size=mare?2.8:1.5;
    const opacity=mare?1:0.46;
    const color=mare?cssColor('--ink','#151515'):cssColor('--muted','#888888');
    const geometry=sampleSurface(isMoonMare,step,moonRadius+(detail?0.0001:0.004),mare,90);
    geometry.setAttribute('moonPointScale',new THREE.Float32BufferAttribute(
      new Float32Array(geometry.attributes.position.count),1));
    const material=new THREE.PointsMaterial({
      color,size,opacity,sizeAttenuation:false,map:dotTexture,alphaTest:0.12,
      transparent:true,depthWrite:false
    });
    material.onBeforeCompile=shader=>{
      const pointSize=detail?`
        vec3 moonNormal = normalize(mat3(modelViewMatrix) * position);
        float moonFacing = dot(moonNormal, normalize(-mvPosition.xyz));
        moonRimFade = smoothstep(0.02, 0.55, moonFacing);
        gl_PointSize = size * moonPointScale * smoothstep(0.02, 0.25, moonFacing);
        if (moonFacing <= 0.02) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      `:'gl_PointSize = size * moonPointScale;';
      shader.vertexShader=shader.vertexShader
        .replace('#include <common>',`#include <common>
          attribute float moonPointScale;${detail?'\n          varying float moonRimFade;':''}`)
        .replace('gl_PointSize = size;',pointSize);
      if (detail) {
        shader.fragmentShader=shader.fragmentShader
          .replace('#include <common>','#include <common>\nvarying float moonRimFade;')
          .replace('#include <alphatest_fragment>','diffuseColor.a *= moonRimFade;\n#include <alphatest_fragment>');
      }
    };
    material.customProgramCacheKey=()=>detail?'moon-detail-rim-1':'moon-distant-1';
    const points=new THREE.Points(geometry,material);
    points.visible=!detail;
    moon.add(points);
    return {geometry,material,points,mare,detail,opacity};
  };
  const moonLayers=[createMoonLayer(2,true),createMoonLayer(6.5,false)];
  let detailedMoonLayers;
  const cometDotCount=20;
  const cometGeometry=new THREE.BufferGeometry();
  cometGeometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(cometDotCount*3),3));
  const cometPointScale=new Float32Array(cometDotCount);
  for (let index=0;index<cometDotCount;index++) {
    cometPointScale[index]=0.35+1.0*(1-index/(cometDotCount-1));
  }
  cometGeometry.setAttribute('cometPointScale',new THREE.BufferAttribute(cometPointScale,1));
  const cometMaterial=new THREE.PointsMaterial({
    color:landColor,size:2.8,sizeAttenuation:false,map:dotTexture,alphaTest:0.12,
    transparent:true,opacity:0.9,depthWrite:false
  });
  cometMaterial.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\nattribute float cometPointScale;')
      .replace('gl_PointSize = size;','gl_PointSize = size * cometPointScale;');
  };
  const cometTrail=new THREE.Points(cometGeometry,cometMaterial);
  cometTrail.name='comet-trail';
  cometTrail.visible=false;
  canvas.dataset.cometVisible='false';
  canvas.dataset.cometPointCount=String(cometDotCount);
  scene.add(cometTrail);

  // Real J2000 celestial starfield (pure star points, no constellation lines)
  const starRadius=14;
  const starPositions=new Float32Array(CELESTIAL_STARS.length*3);
  const starScales=new Float32Array(CELESTIAL_STARS.length);
  const starAlphas=new Float32Array(CELESTIAL_STARS.length);
  const centerRaHours=4.45;
  const centerDecRad=THREE.MathUtils.degToRad(3);
  for (let index=0;index<CELESTIAL_STARS.length;index++) {
    const [raHours,decDeg,mag]=CELESTIAL_STARS[index];
    const raRad=(raHours-centerRaHours)*(Math.PI/12);
    const decRad=THREE.MathUtils.degToRad(decDeg);
    // Project onto celestial sphere centered on (centerRaHours, centerDecRad) looking toward -Z
    const x0=-Math.cos(decRad)*Math.sin(raRad);
    const y0=Math.sin(decRad);
    const z0=-Math.cos(decRad)*Math.cos(raRad);
    const y=y0*Math.cos(centerDecRad)+z0*Math.sin(centerDecRad);
    const z=-y0*Math.sin(centerDecRad)+z0*Math.cos(centerDecRad);
    starPositions[index*3]=x0*starRadius;
    starPositions[index*3+1]=y*starRadius;
    starPositions[index*3+2]=z*starRadius;
    // Map visual magnitude (-1.5 .. 5.5) to crisp, legible dot size & opacity
    const brightness=THREE.MathUtils.clamp((4.8-mag)/6.3,0.18,1);
    starScales[index]=0.55+0.85*Math.pow(brightness,1.1);
    starAlphas[index]=0.48+0.52*Math.pow(brightness,1.0);
  }
  const starGeometry=new THREE.BufferGeometry();
  starGeometry.setAttribute('position',new THREE.BufferAttribute(starPositions,3));
  starGeometry.setAttribute('starPointScale',new THREE.BufferAttribute(starScales,1));
  starGeometry.setAttribute('starPointAlpha',new THREE.BufferAttribute(starAlphas,1));
  const isDarkTheme=()=>document.documentElement.dataset.theme==='dark';
  let viewfinderMode=false;
  const starAlphaGain={value:1};
  const starMaterial=new THREE.PointsMaterial({
    color:landColor,size:5.2,sizeAttenuation:false,map:dotTexture,alphaTest:0.06,
    transparent:true,opacity:isDarkTheme()?0.92:0.72,depthWrite:false
  });
  const applyStarStyle=()=>{
    starMaterial.size=viewfinderMode?6.6:5.2;
    starMaterial.opacity=viewfinderMode?1:isDarkTheme()?0.92:0.72;
    starAlphaGain.value=viewfinderMode?1.55:1;
  };
  starMaterial.onBeforeCompile=shader=>{
    shader.uniforms.uStarAlphaGain=starAlphaGain;
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\nattribute float starPointScale;\nattribute float starPointAlpha;\nvarying float vStarAlpha;')
      .replace('gl_PointSize = size;','gl_PointSize = size * starPointScale;\nvStarAlpha = starPointAlpha;');
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>','#include <common>\nuniform float uStarAlphaGain;\nvarying float vStarAlpha;')
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );','vec4 diffuseColor = vec4( diffuse, min(1.0, opacity * vStarAlpha * uStarAlphaGain) );');
  };
  const starfield=new THREE.Points(starGeometry,starMaterial);
  starfield.name='celestial-starfield';
  starfield.renderOrder=-1;
  scene.add(starfield);
  const updateMoonDots=(sunDirection,layers=moonLayers)=>{
    const normal=new THREE.Vector3();
    for (const {geometry,points} of layers) {
      if (layers===moonLayers && !points.visible) continue;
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
  const moonSunDirection=new THREE.Vector3();
  const updateCelestialPositions=(date,moonDate=date,updateLighting=true)=>{
    const directions=celestialDirections(date,moonDate);
    // Keep the orbital axis aligned with Earth's Y axis so globe spin and lunar orbit never cancel out or stall.
    const orbitDirection=directions.moon.clone();
    const mappedY=0.47+0.18*orbitDirection.y;
    const horizontal=Math.hypot(orbitDirection.x,orbitDirection.z);
    const targetHorizontal=Math.sqrt(1-mappedY*mappedY);
    if (horizontal>1e-6) {
      orbitDirection.x*=targetHorizontal/horizontal;
      orbitDirection.z*=targetHorizontal/horizontal;
    } else {
      orbitDirection.x=targetHorizontal;
      orbitDirection.z=0;
    }
    orbitDirection.y=mappedY;
    orbitPosition.copy(orbitDirection).multiplyScalar(moonDistance);
    orbitOrientation.copy(moonSurfaceOrientation(orbitDirection,directions.moonPole));
    if (updateLighting) {
      moonSunDirection.copy(directions.sun).applyQuaternion(orbitOrientation.clone().invert());
      updateMoonDots(moonSunDirection);
    }
  };
  updateCelestialPositions(new Date());

  let zoom=1;
  let drag=null;
  let suppressClick=false;
  let suppressClickTimer=0;
  const baseHalfFov=Math.tan(THREE.MathUtils.degToRad(baseFov/2));
  const applyZoom=()=>{
    const fineMix=THREE.MathUtils.clamp((focus==='earth'?zoom:1)-3.5,0,1);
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
  const moonWorldPosition=new THREE.Vector3();
  const moonProjection=new THREE.Vector3();
  const cameraToMoon=new THREE.Vector3();
  const moonSphere=new THREE.Sphere(new THREE.Vector3(),moonRadius);
  const markerRay=new THREE.Ray(camera.position.clone(),new THREE.Vector3());
  const moonIntersectionPoint=new THREE.Vector3();
  const earthWorldPosition=new THREE.Vector3();
  const earthProjection=new THREE.Vector3();
  const earthSphere=new THREE.Sphere();
  const earthIntersectionPoint=new THREE.Vector3();
  const companionEarth=new THREE.Vector3();
  const earthCenter=new THREE.Vector3();
  const lunarOrbitStart=new THREE.Vector3();
  const moonCloseUp=new THREE.Vector3(0,0,cameraDistance-0.46);
  const moonNorth=new THREE.Vector3();
  const moonFront=new THREE.Vector3(0,0,-1);
  const inverseGlobe=new THREE.Quaternion();
  const lunarSurfaceSpin=new THREE.Quaternion();
  const lunarDragAngles=new THREE.Euler();
  const lunarIdleAngles=new THREE.Euler();
  let lunarIdleElapsed=0;
  let focus='earth';
  let earthZoom=1;
  let transition=null;
  let transitionFrame=0;
  const orbitArc=(start,end,amount,target)=>{
    const dx=end.x-start.x,dy=end.y-start.y;
    const cx=(start.x+end.x-dy)/2,cy=(start.y+end.y+dx)/2;
    const x=start.x-cx,y=start.y-cy;
    const angle=amount*Math.PI/2;
    const cosine=Math.cos(angle),sine=Math.sin(angle);
    return target.set(cx+x*cosine-y*sine,cy+x*sine+y*cosine,
      THREE.MathUtils.lerp(start.z,end.z,amount));
  };
  const updatePresentation=()=>{
    let mix=focus==='moon'?1:0;
    let displayZoom=zoom;
    if (transition) {
      const progress=reducedMotion.matches?1:Math.min((performance.now()-transition.start)/1250,1);
      const eased=progress*progress*(3-2*progress);
      mix=focus==='moon'?eased:1-eased;
      displayZoom=THREE.MathUtils.lerp(transition.zoom,zoom,eased);
      if (progress===1) transition=null;
    }
    for (const layer of moonLayers) {
      layer.material.opacity=layer.opacity*(layer.detail?mix:1-mix);
      layer.points.visible=layer.material.opacity>0.001;
    }
    const activeMoonLayers=mix>=0.5 && detailedMoonLayers?detailedMoonLayers:moonLayers;
    canvas.dataset.moonMarePointCount=String(activeMoonLayers[0].geometry.attributes.position.count);
    canvas.dataset.moonHighlandPointCount=String(activeMoonLayers[1].geometry.attributes.position.count);
    const halfFov=baseHalfFov/displayZoom;
    camera.fov=THREE.MathUtils.radToDeg(2*Math.atan(halfFov));
    camera.updateProjectionMatrix();

    inverseGlobe.copy(globe.quaternion).invert();
    // Keep Earth in the same part of the frame at every lunar zoom level.
    companionEarth.set(-0.82*camera.aspect,-0.46,0).multiplyScalar(cameraDistance*halfFov);
    orbitArc(earthCenter,companionEarth,mix,earth.position).applyQuaternion(inverseGlobe);
    earth.scale.setScalar(THREE.MathUtils.lerp(1,0.12/displayZoom,mix));
    moon.position.copy(orbitPosition);
    moon.quaternion.copy(orbitOrientation);
    if (mix>0) {
      lunarOrbitStart.copy(orbitPosition).applyQuaternion(globe.quaternion);
      orbitArc(lunarOrbitStart,moonCloseUp,mix,moon.position).applyQuaternion(inverseGlobe);
      lunarIdleAngles.copy(lunarDragAngles);
      lunarIdleAngles.y+=lunarIdleElapsed*idleSpinRadiansPerMs;
      lunarSurfaceSpin.setFromEuler(lunarIdleAngles);
      const closeUpOrientation=moonSurfaceOrientation(moonFront,moonNorth)
        .premultiply(lunarSurfaceSpin).premultiply(inverseGlobe);
      moon.quaternion.slerp(closeUpOrientation,mix);
    }
  };
  const projectMarkers=()=>{
    const bounds=svg.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const scale=bounds.width/width;
    const projection=places.map(place=>{
      const point=new THREE.Vector3(...surfacePoint(place.coordinates[1],place.coordinates[0],1.018));
      point.applyQuaternion(globe.quaternion);
      markerRay.direction.copy(point).sub(camera.position).normalize();
      const pointDepth=point.distanceToSquared(camera.position);
      const moonIntersection=markerRay.intersectSphere(moonSphere,moonIntersectionPoint);
      const occludedByMoon=moonIntersection!==null &&
        moonIntersectionPoint.distanceToSquared(camera.position)<pointDepth;
      const front=point.z/1.018>1/cameraDistance;
      point.project(camera);
      return {
        place,
        visible:focus==='earth' && !transition && front && !occludedByMoon && point.z>=-1 && point.z<=1 &&
          Math.abs(point.x)<=1.1 && Math.abs(point.y)<=1.1,
        x:(point.x+1)*width/2,
        y:(1-point.y)*height/2
      };
    });
    onProject(projection,scale,zoom);
  };
  const draw=()=>{
    updatePresentation();
    globe.updateMatrixWorld(true);
    camera.updateMatrixWorld();
    moon.getWorldPosition(moonWorldPosition);
    moonSphere.center.copy(moonWorldPosition);
    moonProjection.copy(moonWorldPosition).project(camera);
    earth.getWorldPosition(earthWorldPosition);
    earthSphere.center.copy(earthWorldPosition);
    earthSphere.radius=earth.scale.x;
    cameraToMoon.copy(moonWorldPosition).sub(camera.position);
    const moonDepth=cameraToMoon.length();
    cameraToMoon.divideScalar(moonDepth);
    markerRay.direction.copy(cameraToMoon);
    const earthIntersection=markerRay.intersectSphere(earthSphere,earthIntersectionPoint);
    canvas.dataset.moonScreenX=String((moonProjection.x+1)*width/2);
    canvas.dataset.moonScreenY=String((1-moonProjection.y)*height/2);
    canvas.dataset.moonScreenZ=String(moonProjection.z);
    canvas.dataset.moonOccludedByEarth=String(earthIntersection!==null &&
      earthIntersection.distanceTo(camera.position)<moonDepth-moonRadius);
    canvas.dataset.focus=focus;
    const bounds=svg.getBoundingClientRect();
    const scale=bounds.width/width;
    if (!scale) return;
    const edge=moonWorldPosition.clone().add(new THREE.Vector3(moonRadius,0,0).applyQuaternion(camera.quaternion)).project(camera);
    earthProjection.copy(earthWorldPosition).project(camera);
    canvas.dataset.earthScreenX=String((earthProjection.x+1)*width/2);
    canvas.dataset.earthScreenY=String((1-earthProjection.y)*height/2);
    const earthEdge=earthWorldPosition.clone()
      .add(new THREE.Vector3(earthSphere.radius,0,0).applyQuaternion(camera.quaternion)).project(camera);
    const marker=moon.localToWorld(new THREE.Vector3(...surfacePoint(23.47314,0.67416,moonRadius+0.006)));
    const markerNormal=marker.clone().sub(moonWorldPosition).normalize();
    const markerVisible=markerNormal.dot(camera.position.clone().sub(moonWorldPosition))>moonRadius;
    marker.project(camera);
    onMoonProject({
      focus,
      targetVisible:focus==='earth' && !transition && canvas.dataset.moonOccludedByEarth==='false' &&
        moonProjection.z>=-1 && moonProjection.z<=1 && Math.abs(moonProjection.x)<1.05 && Math.abs(moonProjection.y)<1.05,
      x:(moonProjection.x+1)*width/2,
      y:(1-moonProjection.y)*height/2,
      radius:Math.max(Math.abs(edge.x-moonProjection.x)*width/2,20/scale),
      earthVisible:focus==='moon' && !transition,
      earthX:(earthProjection.x+1)*width/2,
      earthY:(1-earthProjection.y)*height/2,
      earthRadius:Math.max(Math.abs(earthEdge.x-earthProjection.x)*width/2,20/scale),
      markerVisible:focus==='moon' && !transition && markerVisible && marker.z>=-1 && marker.z<=1 &&
        Math.abs(marker.x)<1.05 && Math.abs(marker.y)<1.05,
      markerX:(marker.x+1)*width/2,
      markerY:(1-marker.y)*height/2,
      scale,
      zoom
    });
    renderer.render(scene,camera);
    projectMarkers();
  };
  const transitionStep=()=>{
    draw();
    if (transition) transitionFrame=requestAnimationFrame(transitionStep);
    else transitionFrame=0;
  };
  const setFocus=next=>{
    if (next===focus) return;
    if (next!=='earth' && next!=='moon') throw new Error('Unknown focus target');
    stopSimulation();
    if (focus==='earth') earthZoom=zoom;
    const previousZoom=zoom;
    focus=next;
    if (next==='moon') {
      if (!detailedMoonLayers) {
        detailedMoonLayers=[createMoonLayer(0.8,true,true),createMoonLayer(2,false,true)];
        moonLayers.push(...detailedMoonLayers);
      }
      updateMoonDots(moonSunDirection,detailedMoonLayers);
      lunarDragAngles.set(0,0,0);
      lunarIdleElapsed=0;
      moonNorth.set(0,1,0).applyQuaternion(orbitOrientation).applyQuaternion(globe.quaternion);
    } else updateMoonDots(moonSunDirection,moonLayers.slice(0,2));
    transition={start:performance.now(),zoom:previousZoom};
    zoom=next==='moon'?1:earthZoom;
    applyZoom();
    if (transitionFrame) cancelAnimationFrame(transitionFrame);
    draw();
    if (transition) transitionFrame=requestAnimationFrame(transitionStep);
    scheduleSimulation();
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
    zoom=Math.max(1,Math.min(focus==='moon'?2:8,next));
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
    const rotation=focus==='moon'?lunarDragAngles:globe.rotation;
    rotation.y+=deltaX*dragRadiansPerPixel;
    rotation.x=THREE.MathUtils.clamp(rotation.x+deltaY*dragRadiansPerPixel,-1.35,1.35);
    if (focus==='earth') {
      starfield.rotation.y+=deltaX*dragRadiansPerPixel;
      starfield.rotation.x=THREE.MathUtils.clamp(starfield.rotation.x+deltaY*dragRadiansPerPixel,-1.35,1.35);
    }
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
    if (event.target.closest?.('.map-marker,.moon-marker,.planet-target')) event.preventDefault();
  };
  const handleZoomButton=event=>{
    const button=event.currentTarget;
    if (button.dataset.mapZoom==='reset') {
      if (focus==='moon') {
        stopSimulation();
        lunarDragAngles.set(0,0,0);
        lunarIdleElapsed=0;
        scheduleSimulation();
      } else {
        globe.rotation.set(initialRotation.x,initialRotation.y,0);
        starfield.rotation.set(0,0,0);
      }
      setZoom(1);
    } else zoomBy(button.dataset.mapZoom==='in'?1.4:1/1.4);
  };
  const handleTheme=()=>{
    surfaceMaterial.color.set(cssColor('--paper','#fafaf8'));
    oceanMaterial.color.set(cssColor('--muted','#888888'));
    landLayers.forEach(layer=>layer.material.color.set(cssColor('--ink','#151515')));
    moonSurfaceMaterial.color.set(cssColor('--paper','#fafaf8'));
    cometMaterial.color.set(cssColor('--ink','#151515'));
    starMaterial.color.set(cssColor('--ink','#151515'));
    applyStarStyle();
    moonLayers.forEach(layer=>layer.material.color.set(layer.mare?
      cssColor('--ink','#151515'):cssColor('--muted','#888888')));
    draw();
  };
  const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
  let idleTimer=0;
  let animationFrame=0;
  let simulationEpoch=0;
  let simulationElapsed=0;
  let animationElapsed=0;
  let animationStart=0;
  let rotationStart=0;
  let starRotationStart=0;
  let lunarIdleStart=0;
  let lastCelestialUpdate=0;
  let nextCometAt=0;
  let cometStartedAt=0;
  let cometDirection=1;
  let cometOffset=0;
  let cometSlope=0;
  const nextCometDelay=()=>45000+Math.random()*30000;
  const updateComet=elapsed=>{
    if (!cometStartedAt && elapsed>=nextCometAt) {
      cometStartedAt=nextCometAt;
      cometDirection=Math.random()<0.5?1:-1;
      cometOffset=(Math.random()-0.5)*0.7;
      cometSlope=(Math.random()-0.5)*0.3;
    }
    if (!cometStartedAt) return;
    const progress=(elapsed-cometStartedAt)/4500;
    if (progress>=1) {
      cometTrail.visible=false;
      canvas.dataset.cometVisible='false';
      canvas.dataset.cometProgress='';
      cometStartedAt=0;
      nextCometAt=elapsed+nextCometDelay();
      return;
    }
    cometTrail.visible=true;
    canvas.dataset.cometVisible='true';
    canvas.dataset.cometProgress=String(progress);
    const headX=cometDirection===1?-2.15+progress*4.3:2.15-progress*4.3;
    const positions=cometGeometry.attributes.position;
    for (let index=0;index<cometDotCount;index++) {
      const x=headX-cometDirection*index*0.028;
      const along=Math.max(0,Math.min(1,(x+2.15)/4.3));
      positions.setXYZ(index,x,cometOffset+(along-0.5)*cometSlope,
        1.02+0.09*Math.sin(along*Math.PI));
    }
    positions.needsUpdate=true;
  };
  const previewSpeed=()=>{
    const raw=new URLSearchParams(window.location.search).get('speed') ??
      (window.location.hash.includes('?') ? new URLSearchParams(window.location.hash.split('?')[1]).get('speed') : null);
    const parsed=Number(raw);
    return Number.isFinite(parsed) && parsed>1 ? Math.min(parsed,40) : 1;
  };
  const speedMultiplier=previewSpeed();
  const animate=now=>{
    const runElapsed=(now-animationStart)*speedMultiplier;
    simulationElapsed=animationElapsed+runElapsed;
    const date=new Date(simulationEpoch+simulationElapsed*animationTimeScale);
    globe.rotation.y=rotationStart+runElapsed*idleSpinRadiansPerMs;
    starfield.rotation.y=starRotationStart+runElapsed*idleSpinRadiansPerMs*0.35;
    if (focus==='moon') lunarIdleElapsed=lunarIdleStart+runElapsed;
    const moonDate=new Date(simulationEpoch+simulationElapsed*animationTimeScale*moonTimeScale);
    const updateLighting=now-lastCelestialUpdate>=200;
    updateCelestialPositions(date,moonDate,updateLighting);
    if (updateLighting) {
      lastCelestialUpdate=now;
    }
    updateComet(simulationElapsed);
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
      starRotationStart=starfield.rotation.y;
      lunarIdleStart=lunarIdleElapsed;
      lastCelestialUpdate=0;
      if (!nextCometAt) nextCometAt=simulationElapsed+nextCometDelay();
      animationFrame=requestAnimationFrame(animate);
    },speedMultiplier>1?300:3000);
  };
  const handleActivity=()=>{
    stopSimulation();
    scheduleSimulation();
  };
  const handleVisibility=()=>{
    stopSimulation();
    scheduleSimulation();
  };
  const handleMotionPreference=()=>{
    stopSimulation();
    scheduleSimulation();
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
  const activityTargets=[svg,controls];
  for (const target of activityTargets) {
    target.addEventListener('pointerdown',handleActivity,true);
    target.addEventListener('pointerup',handleActivity,true);
    target.addEventListener('pointercancel',handleActivity,true);
    target.addEventListener('wheel',handleActivity,{passive:true});
  }
  svg.addEventListener('pointermove',handleActivity,true);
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
    setFocus,
    setViewfinderMode(active) {
      viewfinderMode=Boolean(active);
      applyStarStyle();
      draw();
    },
    renderFrame(deltaMs=0) {
      if (deltaMs>0) {
        if (!simulationEpoch) simulationEpoch=Date.now();
        simulationElapsed+=deltaMs;
        const date=new Date(simulationEpoch+simulationElapsed*animationTimeScale);
        globe.rotation.y+=deltaMs*idleSpinRadiansPerMs;
        starfield.rotation.y+=deltaMs*idleSpinRadiansPerMs*0.35;
        if (focus==='moon') lunarIdleElapsed+=deltaMs;
        const moonDate=new Date(simulationEpoch+simulationElapsed*animationTimeScale*moonTimeScale);
        updateCelestialPositions(date,moonDate,true);
        updateComet(simulationElapsed);
      }
      draw();
      return canvas;
    },
    dispose() {
      clearTimeout(suppressClickTimer);
      clearTimeout(idleTimer);
      clearInterval(celestialTimer);
      if (animationFrame) cancelAnimationFrame(animationFrame);
      if (transitionFrame) cancelAnimationFrame(transitionFrame);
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
      for (const target of activityTargets) {
        target.removeEventListener('pointerdown',handleActivity,true);
        target.removeEventListener('pointerup',handleActivity,true);
        target.removeEventListener('pointercancel',handleActivity,true);
        target.removeEventListener('wheel',handleActivity);
      }
      svg.removeEventListener('pointermove',handleActivity,true);
      document.removeEventListener('keydown',handleActivity,true);
      document.removeEventListener('visibilitychange',handleVisibility);
      reducedMotion.removeEventListener('change',handleMotionPreference);
      surface.geometry.dispose();
      surfaceMaterial.dispose();
      dotTexture.dispose();
      oceanGeometry.dispose();
      oceanMaterial.dispose();
      starGeometry.dispose();
      starMaterial.dispose();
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

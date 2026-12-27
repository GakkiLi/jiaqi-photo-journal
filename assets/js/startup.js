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
function loadDetailStyle() {
  const template=document.querySelector('#detail-style');
  if (!template) return;
  const link=template.content.querySelector('link');
  const dialog=document.querySelector('#photo-dialog');
  dialog.dataset.loadingStyle='true';
  link.onload=()=>{delete dialog.dataset.loadingStyle;};
  link.onerror=()=>{
    console.error('Photograph viewer stylesheet could not load.');
    delete dialog.dataset.loadingStyle;
    link.replaceWith(template);
    template.content.append(link);
  };
  template.replaceWith(template.content);
}
const homeStartup = (() => {
  const projectURL='https://ejvwbttrqakzgzjshlqq.supabase.co';
  const bucket='portfolio-images';
  const imageSessionKey='jiaqi-public-previews-v1';
  const imageReuseMs=240000;
  const onHome=()=>(location.hash.split('?')[0] || '#/')==='#/';
  let image;
  function warm(photo,url) {
    if (!onHome() || image?.src===url) return;
    const candidate=new Image();
    image=candidate;
    candidate.alt=photo.title;
    candidate.dataset.photoId=photo.id;
    candidate.fetchPriority='high';
    candidate.decoding='async';
    function present() {
      const stage=document.querySelector('#startup-photo');
      if (!stage || image!==candidate || !onHome()) return;
      const button=stage.querySelector('.slide-open');
      const viewer=document.querySelector('#startup-viewer');
      button.replaceChildren(candidate);
      button.onclick=()=>{
        if (!onHome() || viewer.open) return;
        viewer.setAttribute('aria-label',candidate.alt || button.getAttribute('aria-label'));
        viewer.append(candidate.cloneNode());
        viewer.showModal();
        loadDetailStyle();
      };
      viewer.onclick=()=>viewer.close();
      viewer.onclose=()=>{if (!viewer.open) viewer.querySelector('img')?.remove();};
      stage.hidden=false;
      window.addEventListener('hashchange',()=>{
        stage.hidden=true;
        if (viewer.open) viewer.close();
      },{once:true});
    }
    candidate.addEventListener('load',()=>{
      if (document.readyState==='loading') document.addEventListener('readystatechange',present,{once:true});
      else present();
    },{once:true});
    candidate.src=url;
  }
  function takeFirstImage(url) {
    const candidate=image;
    image=null;
    return candidate?.src===url ? candidate : null;
  }
  const start=Date.now();
  async function read() {
    const response=await fetch('/api/home-photos',{cache:'no-store',priority:'high',signal:AbortSignal.timeout(4500)});
    if (!response.ok) throw new Error(`Home request returned ${response.status}`);
    const {records,preview}=await response.json();
    if (!Array.isArray(records) || records.some(row=>row?.published!==true)) throw new Error('Invalid public gallery');
    if (!preview) return {records};
    // The endpoint already orders ties by sort_order and id.
    const first=slideshowPhotos(records.map(row=>({...row,date:row.taken_on})))[0];
    const source=first?.edited_storage_path || first?.storage_path;
    const variants=first?.edited_storage_path ? first.edited_image_variants : first?.image_variants;
    const {path,signedURL,ageMs}=preview;
    if (!variants || !source?.endsWith('.jpg') || path!==source.replace(/\.jpg$/,'-display.jpg') ||
        !Number.isFinite(ageMs) || ageMs<0 || ageMs>=180000 ||
        typeof signedURL!=='string' || !signedURL.startsWith(`/object/sign/${bucket}/${path}?token=`)) {
      console.warn('Ignoring a mismatched home preview.');
      return {records};
    }
    const url=projectURL+'/storage/v1'+signedURL;
    // Once claimed, only the winner of the cloud/direct race may display a photo.
    if (pending) warm(first,url);
    return {records,preview:{path,url,expiresAt:start+imageReuseMs-ageMs}};
  }
  let pending;
  if (location.protocol==='https:' && onHome()) {
    try {
      if (!sessionStorage.getItem(imageSessionKey)) pending=read().catch(error=>({error}));
    } catch (error) {
      console.warn('Cannot check saved previews:',error);
    }
  }
  function claim() {
    const result=pending;
    pending=null;
    return result;
  }
  return {projectURL,bucket,imageSessionKey,imageReuseMs,start,claim,warm,takeFirstImage};
})();

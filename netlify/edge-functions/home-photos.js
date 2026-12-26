// Author: Jiaqi LI
const project = 'https://ejvwbttrqakzgzjshlqq.supabase.co';
const apikey = 'sb_publishable_issq46V57uqVqUTAxMbiKw_D3keQ7so';
const columns = 'id,title,category,tags,location,taken_on,bundled_filename,storage_path,edited_storage_path,edited_image_variants,published,sort_order,created_at,image_variants,location_status,location_latitude,location_longitude,location_country_code';
const headers = {'Cache-Control':'private, no-store'};
let lastPreview;

async function read(path,signal,body) {
  const response = await fetch(project+path,{
    method:body?'POST':'GET',headers:{apikey,'Content-Type':'application/json'},
    body:body && JSON.stringify(body),signal
  });
  if (!response.ok) throw new Error(`Photo service returned ${response.status}`);
  return response.json();
}

async function previewFor(photo,signal) {
  const source = photo?.edited_storage_path || photo?.storage_path;
  const variants = photo?.edited_storage_path ? photo.edited_image_variants : photo?.image_variants;
  if (!variants || !/^[\w-]+\.jpg$/.test(source)) return null;
  const path = source.replace(/\.jpg$/,'-display.jpg');
  const now = Date.now();
  // Only an anonymous derivative is reusable, and only after a fresh published read.
  if (lastPreview?.path===path && now>=lastPreview.created && now-lastPreview.created<180000) {
    return {path,signedURL:lastPreview.signedURL,ageMs:now-lastPreview.created};
  }
  const [item] = await read('/storage/v1/object/sign/portfolio-images',signal,{paths:[path],expiresIn:300});
  if (item?.error || item?.path!==path || !item.signedURL?.startsWith(`/object/sign/portfolio-images/${path}?token=`)) {
    throw new Error('Display copy unavailable');
  }
  lastPreview = {path,signedURL:item.signedURL,created:now};
  return {path,signedURL:item.signedURL,ageMs:0};
}

export default async function homePhotos(request) {
  if (request.method!=='GET') return new Response(null,{status:405,headers:{...headers,Allow:'GET'}});
  const signal = AbortSignal.timeout(3500);
  const records = [];
  try {
    for (;;) {
      const page = await read(`/rest/v1/portfolio_photos?select=${columns}&published=eq.true&order=sort_order.asc,id.asc&limit=100&offset=${records.length}`,signal);
      if (!Array.isArray(page) || page.some(row=>row?.published!==true)) throw new Error('Invalid public records');
      records.push(...page);
      if (page.length<100) break;
    }
  } catch (error) {
    console.warn('Home metadata unavailable:',error.name);
    return new Response(null,{status:502,headers});
  }
  // taken_on is a SQL date. Preserve sort_order,id for ties and undated photos.
  const first = records.reduce((best,row)=>!best || (row.taken_on || '')>(best.taken_on || '') ? row : best,null);
  let preview = null;
  try {
    preview = await previewFor(first,signal);
  } catch (error) {
    console.warn('Home display signing unavailable:',error.name);
  }
  return Response.json({records,preview},{headers});
}

export const config = {path:'/api/home-photos'};

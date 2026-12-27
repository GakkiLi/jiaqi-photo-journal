// Author: Jiaqi LI
const project = 'https://ejvwbttrqakzgzjshlqq.supabase.co';
const apikey = 'sb_publishable_issq46V57uqVqUTAxMbiKw_D3keQ7so';
export const headers = {'Cache-Control':'private, no-store'};
const previews = new Map();

export async function read(path,signal,body) {
  const response = await fetch(project+path,{
    method:body?'POST':'GET',headers:{apikey,'Content-Type':'application/json'},
    body:body && JSON.stringify(body),signal
  });
  if (!response.ok) throw new Error(`Photo service returned ${response.status}`);
  return response.json();
}

export function displayPath(photo) {
  const source = photo?.edited_storage_path || photo?.storage_path;
  const variants = photo?.edited_storage_path ? photo.edited_image_variants : photo?.image_variants;
  if (photo?.published!==true || variants!==true || !/^[\w-]+\.jpg$/.test(source)) return null;
  return source.replace(/\.jpg$/,'-display.jpg');
}

// Call only with derivatives from a fresh anonymous published read.
export async function signDisplays(paths,signal) {
  const now=Date.now();
  const result=new Map();
  const missing=[];
  for (const path of new Set(paths)) {
    const cached=previews.get(path);
    const ageMs=now-cached?.created;
    if (ageMs>=0 && ageMs<180000) {
      result.set(path,{path,signedURL:cached.signedURL,ageMs});
    } else {
      missing.push(path);
    }
  }
  if (missing.length) {
    const items=await read('/storage/v1/object/sign/portfolio-images',signal,{paths:missing,expiresIn:300});
    for (const path of missing) {
      const item=items.find(entry=>entry?.path===path);
      if (!item || item.error || !item.signedURL?.startsWith(`/object/sign/portfolio-images/${path}?token=`)) {
        throw new Error('Display copy unavailable');
      }
      const signedURL=item.signedURL;
      previews.delete(path);
      previews.set(path,{signedURL,created:now});
      if (previews.size>100) previews.delete(previews.keys().next().value);
      result.set(path,{path,signedURL,ageMs:0});
    }
  }
  return result;
}

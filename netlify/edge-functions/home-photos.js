// Author: Jiaqi LI
import {displayPath,headers,read,signDisplays} from '../lib/public-displays.js';
const columns = 'id,title,category,tags,location,taken_on,bundled_filename,storage_path,edited_storage_path,edited_image_variants,published,sort_order,created_at,image_variants,location_status,location_latitude,location_longitude,location_country_code';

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
    const path=displayPath(first);
    if (path) preview=(await signDisplays([path],signal)).get(path);
  } catch (error) {
    console.warn('Home display signing unavailable:',error.name);
  }
  return Response.json({records,preview},{headers});
}

export const config = {path:'/api/home-photos'};

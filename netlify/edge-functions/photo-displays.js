// Author: Jiaqi LI
import {displayPath,headers,read,signDisplays} from '../lib/public-displays.js';

const columns='id,published,storage_path,image_variants,edited_storage_path,edited_image_variants';
const uuid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;

export default async function photoDisplays(request) {
  if (request.method!=='GET') return new Response(null,{status:405,headers:{...headers,Allow:'GET'}});
  const ids=new URL(request.url).searchParams.getAll('id');
  if (!ids.length || ids.length>2 || ids.some(id=>!uuid.test(id))) return new Response(null,{status:400,headers});
  const signal=AbortSignal.timeout(3500);
  try {
    const records=await read(`/rest/v1/portfolio_photos?select=${columns}&published=eq.true&id=in.(${ids.join(',')})`,signal);
    const paths=ids.map(id=>displayPath(records.find(row=>row?.id===id)));
    const signed=await signDisplays(paths.filter(Boolean),signal);
    return Response.json(paths.map(path=>signed.get(path) || null),{headers});
  } catch (error) {
    console.warn('Display service unavailable:',error.name);
    return new Response(null,{status:502,headers});
  }
}

export const config={path:'/api/photo-displays'};

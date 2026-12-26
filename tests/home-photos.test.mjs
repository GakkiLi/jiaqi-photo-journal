// Author: Jiaqi LI
import test from 'node:test';
import assert from 'node:assert/strict';
import homePhotos from '../netlify/edge-functions/home-photos.js';

const request = new Request('https://example.org/api/home-photos');
const photo = {published:true,taken_on:'2026-01-01',image_variants:true,storage_path:'a.jpg'};

test('each reuse checks fresh pages, edited paths and the three-minute limit',async t=>{
  let now=1000000;
  t.mock.method(Date,'now',()=>now);
  const signed=[];
  const offsets=[];
  let latest={...photo,taken_on:'2026-12-01',edited_storage_path:'b.jpg',edited_image_variants:true};
  t.mock.method(globalThis,'fetch',async (url,init)=>{
    if (init.method==='GET') {
      const offset=Number(new URL(url).searchParams.get('offset'));
      offsets.push(offset);
      return Response.json(offset===0?Array(100).fill(photo):[latest]);
    }
    const {paths,expiresIn}=JSON.parse(init.body);
    signed.push({paths,expiresIn});
    return Response.json(paths.map(path=>({path,signedURL:`/object/sign/portfolio-images/${path}?token=${signed.length}`})));
  });
  async function load() {
    const result=await homePhotos(request);
    assert.equal(result.headers.get('Cache-Control'),'private, no-store');
    return result.json();
  }
  const first=await load();
  assert.deepEqual(signed,[{paths:['b-display.jpg'],expiresIn:300}]);
  now+=179999;
  const next=await load();
  assert.equal(next.preview.signedURL,first.preview.signedURL);
  assert.equal(next.preview.ageMs,179999);
  assert.deepEqual(offsets,[0,100,0,100]);
  now++;
  assert.notEqual((await load()).preview.signedURL,first.preview.signedURL);
  latest.edited_storage_path='c.jpg';
  assert.equal((await load()).preview.path,'c-display.jpg');
  latest.edited_image_variants=false;
  assert.equal((await load()).preview,null);
  latest.published=false;
  assert.equal((await homePhotos(request)).status,502);
  assert.equal(signed.length,3);
});

test('signing failure preserves metadata, and metadata failure never serves stale records',async t=>{
  let offline=false;
  t.mock.method(globalThis,'fetch',async (_,init)=>offline || init.method==='POST'
    ? new Response(null,{status:503}) : Response.json([photo]));
  assert.deepEqual(await (await homePhotos(request)).json(),{records:[photo],preview:null});
  offline=true;
  assert.equal((await homePhotos(request)).status,502);
});

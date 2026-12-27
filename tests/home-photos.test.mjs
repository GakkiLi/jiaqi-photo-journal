// Author: Jiaqi LI
import test from 'node:test';
import assert from 'node:assert/strict';
import homePhotos from '../netlify/edge-functions/home-photos.js';
import photoDisplays from '../netlify/edge-functions/photo-displays.js';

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

test('display batches recheck publication and edits even on a warm instance',async t=>{
  const a='00000000-0000-0000-0000-000000000001';
  const b='00000000-0000-0000-0000-000000000002';
  const pair=new Request(`https://example.org/api/photo-displays?id=${a}&id=${b}`);
  const first={...photo,id:a,storage_path:'first.jpg'};
  const second={...photo,id:b,storage_path:'second.jpg'};
  let now=2000000,reads=0,offline=false;
  const batches=[];
  t.mock.method(Date,'now',()=>now);
  t.mock.method(globalThis,'fetch',async (url,init)=>{
    if (init.method==='GET') {
      const params=new URL(url).searchParams;
      assert.equal(params.get('published'),'eq.true');
      assert.equal(params.get('id'),`in.(${a},${b})`);
      reads++;
      return offline ? new Response(null,{status:503}) : Response.json([second,first]);
    }
    const {paths,expiresIn}=JSON.parse(init.body);
    assert.equal(expiresIn,300);
    batches.push(paths);
    return Response.json(paths.map(path=>({path,signedURL:`/object/sign/portfolio-images/${path}?token=${batches.length}`})));
  });
  async function load() {
    const response=await photoDisplays(pair);
    assert.equal(response.headers.get('Cache-Control'),'private, no-store');
    return response.json();
  }
  const initial=await load();
  now+=179999;
  second.edited_storage_path='changed.jpg';
  second.edited_image_variants=true;
  const edited=await load();
  assert.equal(edited[0].signedURL,initial[0].signedURL);
  assert.equal(edited[0].ageMs,179999);
  assert.equal(edited[1].path,'changed-display.jpg');
  now++;
  second.edited_image_variants=false;
  const fresh=await load();
  assert.notEqual(fresh[0].signedURL,initial[0].signedURL);
  assert.equal(fresh[1],null);
  first.published=false;
  second.edited_image_variants=true;
  second.edited_storage_path='../bad.jpg';
  assert.deepEqual(await load(),[null,null]);
  offline=true;
  assert.equal((await photoDisplays(pair)).status,502);
  assert.equal(reads,5);
  assert.deepEqual(batches,[['first-display.jpg','second-display.jpg'],['changed-display.jpg'],['first-display.jpg']]);
});

test('display requests accept only one or two photo IDs',async t=>{
  const fetch=t.mock.method(globalThis,'fetch',()=>assert.fail('unexpected upstream read'));
  const id='00000000-0000-0000-0000-000000000001';
  for (const query of ['','?id=original.jpg',`?id=${id}&id=${id}&id=${id}`]) {
    assert.equal((await photoDisplays(new Request(`https://example.org/api/photo-displays${query}`))).status,400);
  }
  assert.equal((await photoDisplays(new Request(request,{method:'POST'}))).status,405);
  assert.equal(fetch.mock.callCount(),0);
});

// Author: Jiaqi LI
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source=readFileSync(new URL('../assets/js/startup.js',import.meta.url),'utf8');
const first={id:'1',published:true,taken_on:'2026-01-01',storage_path:'a.jpg',image_variants:true};
const newer={...first,id:'2',taken_on:'2026-06-01',edited_storage_path:'b.jpg',edited_image_variants:true};
const preview={path:'b-display.jpg',ageMs:120000,signedURL:'/object/sign/portfolio-images/b-display.jpg?token=fixture'};

function setup({hash='#/',saved=null}={}) {
  const calls=[];
  const images=[];
  const response=Promise.withResolvers();
  const startup=runInNewContext(source+'\nhomeStartup',{
    location:{protocol:'https:',hash},sessionStorage:{getItem:()=>saved},
    fetch:url=>{calls.push(url);return response.promise;},
    AbortSignal,console,
    Image:class {
      dataset={};
      constructor(){ images.push(this); }
      addEventListener(){}
    }
  });
  return {startup,images,calls,resolve:(records=[first,newer])=>response.resolve(Response.json({records,preview}))};
}

test('a delayed cloud script takes over one early edited display copy and its original expiry',async()=>{
  const {startup,images,calls,resolve}=setup();
  resolve();
  await new Promise(done=>setImmediate(done));
  assert.equal(images.length,1);
  const result=await startup.claim();
  assert.equal(result.preview.expiresAt,startup.start+120000);
  startup.warm(newer,result.preview.url);
  assert.equal(images.length,1);
  assert.equal(startup.takeFirstImage(result.preview.url),images[0]);
  assert.equal(images[0].dataset.photoId,'2');
  assert.deepEqual(calls,['/api/home-photos']);
});

test('a late edge response cannot paint after the cloud script claims the read',async()=>{
  const {startup,images,resolve}=setup();
  const result=startup.claim();
  resolve();
  assert.ok((await result).preview);
  assert.equal(images.length,0);
});

test('other routes, saved previews and mismatched paths never start a speculative image',async()=>{
  assert.equal(setup({hash:'#/works'}).calls.length,0);
  assert.equal(setup({saved:'[]'}).calls.length,0);
  const {startup,images,resolve}=setup();
  resolve([first]);
  await new Promise(done=>setImmediate(done));
  assert.equal((await startup.claim()).preview,undefined);
  assert.equal(images.length,0);
});

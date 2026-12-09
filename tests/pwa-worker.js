// Author: Jiaqi LI
const handlers=new Map();
const state={offline:false,stall:false,requests:[],cacheAccess:0,skip:0,claim:0,aborts:0,timeoutMs:0};
const nativeListener=self.addEventListener.bind(self);
const nativeSetTimeout=self.setTimeout.bind(self);
self.setTimeout=(callback,delay,...args)=>{
  state.timeoutMs=delay;
  return nativeSetTimeout(callback,Math.min(delay,5),...args);
};
self.addEventListener=(type,handler,options)=>{
  if (['install','activate','fetch'].includes(type)) handlers.set(type,handler);
  else nativeListener(type,handler,options);
};
self.skipWaiting=async()=>{state.skip++;};
self.clients={claim:async()=>{state.claim++;}};
Object.defineProperty(self,'caches',{get:()=>{state.cacheAccess++;throw new Error('Cache access is forbidden in online-only tests.');}});
self.fetch=async(request,options)=>{
  state.requests.push({url:request.url,method:request.method,cache:options?.cache});
  if (state.offline) throw new TypeError('Fixture network unavailable');
  const waitForAbort=reject=>options.signal.addEventListener('abort',()=>{
    state.aborts++;
    reject(new DOMException('Fixture navigation aborted','AbortError'));
  },{once:true});
  if (state.stall==='headers') return new Promise((_resolve,reject)=>waitForAbort(reject));
  const body=state.stall==='body' ? new ReadableStream({start:controller=>waitForAbort(error=>controller.error(error))}) : 'network response';
  return new Response(body,{status:state.httpStatus,headers:{'Content-Type':'text/html'}});
};
importScripts('../sw.js');
self.onmessage=async event=>{
  const {id,type,request,offline,stall,httpStatus}=event.data;
  try {
    if (type==='lifecycle') {
      for (const name of ['install','activate']) {
        let pending;
        handlers.get(name)({waitUntil:promise=>{pending=promise;}});
        await pending;
      }
      self.postMessage({id,skip:state.skip,claim:state.claim,cacheAccess:state.cacheAccess});
      return;
    }
    state.offline=Boolean(offline);
    state.stall=stall;
    state.httpStatus=httpStatus ?? 200;
    state.requests=[];
    let response;
    handlers.get('fetch')({request,respondWith:promise=>{response=promise;}});
    if (!response) {
      self.postMessage({id,handled:false,requests:state.requests,cacheAccess:state.cacheAccess});
      return;
    }
    const result=await response;
    self.postMessage({id,handled:true,status:result.status,body:await result.text(),
      headers:Object.fromEntries(result.headers),requests:state.requests,cacheAccess:state.cacheAccess,
      aborts:state.aborts,timeoutMs:state.timeoutMs});
  } catch(error) {self.postMessage({id,error:error.message});}
};
self.postMessage({ready:true});
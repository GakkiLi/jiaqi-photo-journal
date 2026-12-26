// Author: Jiaqi LI
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));

const NAVIGATION_TIMEOUT_MS=12000;

function offlineResponse() {
  const language=self.navigator.language || 'en';
  const locale=language.startsWith('zh')?'zh':language.startsWith('fr')?'fr':language.startsWith('ja')?'ja':'en';
  const text={
    en:{title:'Connection problem',message:'The website could not be reached. Check your connection or try again later.',retry:'Retry'},
    zh:{title:'暂时无法访问',message:'网站暂时无法访问。请检查网络连接或稍后重试。',retry:'重试'},
    fr:{title:'Connexion indisponible',message:'Le site est injoignable. Vérifiez votre connexion ou réessayez plus tard.',retry:'Réessayer'},
    ja:{title:'接続できません',message:'ウェブサイトに接続できませんでした。ネットワーク接続を確認して、しばらくしてからもう一度お試しください。',retry:'再試行'}
  }[locale];
  const home=new URL('./#/',self.location.href);
  home.searchParams.set('pwa-retry',Date.now()+'-'+Math.random().toString(36).slice(2));
  const html=`<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${text.title} · Jiaqi LI</title><style>html{color-scheme:only light}body{margin:0;padding:24px;background:#fafaf8;color:#191919;font:16px/1.7 'Manrope',sans-serif}main{max-width:520px;margin:60px auto}h1{font-size:28px;font-weight:400;margin:0 0 28px}h2{font-size:20px;font-weight:400}p{color:#626262}a{display:inline-block;color:inherit;padding:10px 0;text-underline-offset:5px}</style></head><body><main><h1>Jiaqi LI</h1><h2>${text.title}</h2><p>${text.message}</p><a href="${home.href}">${text.retry}</a></main></body></html>`;
  return new Response(html,{status:503,headers:{
    'Content-Type':'text/html; charset=utf-8',
    'Cache-Control':'no-store',
    'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'"
  }});
}

function navigateWithTimeout(request) {
  const url=new URL(request.url);
  const entry=(url.pathname==='/' || url.pathname==='/index.html') && !url.search;
  const cache=entry ? request.cache || 'default' : 'no-store';
  const controller=new AbortController();
  const abortOnCancel=()=>controller.abort();
  request.signal?.addEventListener('abort',abortOnCancel,{once:true});
  let timeout;
  const timedOut=new Promise((resolve,reject)=>{
    timeout=setTimeout(()=>{
      controller.abort();
      reject(new Error('Navigation timed out.'));
    },NAVIGATION_TIMEOUT_MS);
  });
  return Promise.race([
    fetch(request,{cache,signal:controller.signal}).then(async response=>{
      if (response.status>=500) return offlineResponse();
      if (response.headers.get('Content-Type')?.includes('text/html')) {
        // Keep the deadline active until the complete HTML arrives, not just its headers.
        await response.clone().blob();
      }
      return response;
    }),
    timedOut
  ]).catch(()=>offlineResponse()).finally(()=>{
    clearTimeout(timeout);
    request.signal?.removeEventListener('abort',abortOnCancel);
  });
}

self.addEventListener('fetch',event=>{
  const request=event.request;
  if (request.method!=='GET' || request.mode!=='navigate' || new URL(request.url).origin!==self.location.origin) return;
  event.respondWith(navigateWithTimeout(request));
});
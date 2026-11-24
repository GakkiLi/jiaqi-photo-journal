// Author: Jiaqi LI
(() => {
  const standalone=matchMedia('(display-mode: standalone)');
  const isInstalled=()=>standalone.matches || navigator.standalone===true;
  function networkStatus() {
    const status=document.querySelector('#pwa-network-status');
    if (!status) return;
    status.hidden=navigator.onLine!==false;
    status.textContent='You are offline. Reconnect before saving changes.';
    globalThis.siteI18n?.apply(status);
  }
  function mount(root=document) {
    networkStatus();
    const contact=root.querySelector('#contact');
    if (!contact) return;
    const existing=contact.querySelector('.pwa-admin-link');
    if (!isInstalled()) {existing?.remove();return;}
    if (existing) return;
    const link=document.createElement('a');
    link.href='#/admin';
    link.className='pwa-admin-link text-link';
    const icon=document.createElement('i');
    icon.dataset.lucide='lock-keyhole';
    icon.setAttribute('aria-hidden','true');
    const label=document.createElement('span');
    label.textContent='Administration';
    link.append(icon,label);
    contact.append(link);
  }
  const refresh=()=>{
    mount();
    globalThis.siteI18n?.apply(document);
    globalThis.lucide?.createIcons();
  };
  standalone.addEventListener?.('change',refresh);
  window.addEventListener('appinstalled',refresh);
  window.addEventListener('online',networkStatus);
  window.addEventListener('offline',networkStatus);
  window.addEventListener('languagechange',networkStatus);
  networkStatus();
  window.sitePWA={mount,isInstalled};
  if (window.top!==window || location.protocol==='file:' || !isSecureContext || !('serviceWorker' in navigator)) return;
  const register=()=>navigator.serviceWorker.register(new URL('sw.js',document.baseURI),{
    scope:new URL('./',document.baseURI).pathname,
    updateViaCache:'none'
  }).catch(error=>console.warn('Application installation support is unavailable:',error));
  if (document.readyState==='complete') register();
  else window.addEventListener('load',register,{once:true});
})();
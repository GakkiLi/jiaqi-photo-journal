// Author: Jiaqi LI
globalThis.siteGuestbook = (() => {
  const pageSize=10;
  const backupPageSize=100;
  const backupLimit=32*1024*1024;
  const backupFormat='jiaqi-photo-journal-guestbook';
  const backupVersion=1;
  const uuidPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const timestampPattern=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/i;
  const knownSubmissionErrors=new Set([
    'Name must contain 1 to 40 characters and no control characters.',
    'Message must contain 1 to 500 characters.',
    'Guestbook submission is unavailable. Please try again later.',
    'Too many guestbook submissions. Please try again in 10 minutes.',
    'The guestbook review queue is full. Please try again later.'
  ]);
  const publicState={
    entries:[],cursor:null,more:false,started:false,loading:false,refreshing:false,loaded:false,error:'',
    refreshFailed:false,generation:0,
    name:'',message:'',submitting:false,submissionStatus:''
  };
  let externalBusy=false;
  let adminState=newAdminState();

  function newAdminState() {
    return {entries:[],cursor:null,more:false,mode:'pending',started:false,busy:false,
      loading:false,status:'',preview:null,previewName:''};
  }
  const translate=message=>siteI18n.t(message);
  const root=()=>document.querySelector('#guestbook');
  const adminRoot=()=>document.querySelector('#guestbook-admin');
  const cursorFor=entry=>({created_at:entry.created_at,id:entry.id});
  const adminBusy=()=>externalBusy || adminState.busy;
  function formatStatus(message,values={}) {
    let result=translate(message);
    for (const [name,value] of Object.entries(values)) result=result.replace(`{${name}}`,value);
    return result;
  }

  function makeEntry(entry,admin=false) {
    const item=document.createElement('li');
    item.className='guestbook-entry';
    const header=document.createElement('div');
    header.className='guestbook-entry-header';
    const name=document.createElement('strong');
    name.textContent=entry.display_name==='Anonymous'?translate('Anonymous'):entry.display_name;
    const time=document.createElement('time');
    time.dateTime=entry.created_at;
    time.textContent=new Intl.DateTimeFormat(siteI18n.language==='zh'?'zh-CN':siteI18n.language,{
      dateStyle:'medium',timeStyle:'short'
    }).format(new Date(entry.created_at));
    const message=document.createElement('p');
    message.textContent=entry.message;
    header.append(name,time);
    item.append(header,message);
    if (admin) {
      const actions=document.createElement('div');
      actions.className='admin-actions';
      if (!entry.published) {
        const approve=document.createElement('button');
        approve.type='button';
        approve.className='button button-dark';
        approve.dataset.guestbookAction='approve';
        approve.dataset.guestbookId=entry.id;
        approve.textContent=translate('Approve');
        approve.disabled=adminBusy();
        actions.append(approve);
      }
      const remove=document.createElement('button');
      remove.type='button';
      remove.className='button button-outline';
      remove.dataset.guestbookAction='delete';
      remove.dataset.guestbookId=entry.id;
      remove.textContent=translate('Delete message');
      remove.disabled=adminBusy();
      actions.append(remove);
      item.append(actions);
    }
    return item;
  }

  function renderPublic() {
    const section=root();
    if (!section) return;
    const list=section.querySelector('[data-guestbook-list]');
    list.replaceChildren(...publicState.entries.map(entry=>makeEntry(entry)));
    const listStatus=section.querySelector('[data-guestbook-list-status]');
    listStatus.textContent=translate(publicState.loading?'Loading messages…':publicState.error ||
      (publicState.loaded && !publicState.entries.length?'No messages yet.':''));
    const more=section.querySelector('[data-guestbook-more]');
    more.hidden=!publicState.more || Boolean(publicState.error);
    more.disabled=publicState.loading || publicState.refreshing;
    const retry=section.querySelector('[data-guestbook-retry]');
    retry.hidden=!publicState.error;
    retry.disabled=publicState.loading || publicState.refreshing;
    const form=section.querySelector('#guestbook-form');
    form.querySelector('button').disabled=publicState.submitting || !publicState.loaded;
    form.querySelectorAll('input,textarea').forEach(input=>{input.disabled=publicState.submitting;});
    section.querySelector('[data-guestbook-submit-status]').textContent=translate(publicState.submissionStatus);
  }

  async function loadPublic(reset=false) {
    if (publicState.loading || publicState.refreshing) return;
    if (reset) {
      publicState.entries=[];
      publicState.cursor=null;
      publicState.more=false;
      publicState.loaded=false;
    }
    publicState.started=true;
    publicState.loading=true;
    publicState.error='';
    publicState.refreshFailed=false;
    const generation=publicState.generation;
    renderPublic();
    try {
      const page=await cloud.guestbook.publicPage(publicState.cursor);
      if (generation!==publicState.generation) return;
      const visible=page.slice(0,pageSize);
      publicState.entries.push(...visible);
      publicState.more=page.length>pageSize;
      if (visible.length) publicState.cursor=cursorFor(visible[visible.length-1]);
      publicState.loaded=true;
    } catch (error) {
      if (generation!==publicState.generation) return;
      console.error('Guestbook messages could not load:',error);
      publicState.error='Guestbook messages could not load. Please retry.';
    } finally {
      if (generation===publicState.generation) {
        publicState.loading=false;
        renderPublic();
      }
    }
  }

  async function refreshPublic() {
    if (!publicState.loaded || publicState.loading || publicState.refreshing) return;
    publicState.refreshing=true;
    const generation=++publicState.generation;
    renderPublic();
    try {
      const page=await cloud.guestbook.publicPage();
      if (generation!==publicState.generation) return;
      const older=publicState.entries.slice(pageSize);
      const merged=new Map(older.map(entry=>[entry.id,entry]));
      page.slice(0,pageSize).forEach(entry=>merged.set(entry.id,entry));
      publicState.entries=[...merged.values()].sort((first,second)=>
        second.created_at.localeCompare(first.created_at) || second.id.localeCompare(first.id));
      publicState.cursor=publicState.entries.length?cursorFor(publicState.entries[publicState.entries.length-1]):null;
      publicState.more=page.length>pageSize || older.length>0;
      publicState.error='';
      publicState.refreshFailed=false;
    } catch (error) {
      if (generation!==publicState.generation) return;
      console.error('Guestbook messages could not refresh:',error);
      publicState.error='Guestbook messages could not load. Please retry.';
      publicState.refreshFailed=true;
    } finally {
      if (generation===publicState.generation) {
        publicState.refreshing=false;
        renderPublic();
      }
    }
  }

  let sentTimer = 0;
  let scrollCleanup = ()=>{};

  function mountAutoScroll(list) {
    scrollCleanup();
    scrollCleanup=()=>{};
    if (!list) return;
    const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame=0;
    let lastTime=0;
    let position=list.scrollTop;
    let lastAppliedTop=Math.round(list.scrollTop);
    let hovering=false;
    let focused=false;
    let pauseUntil=performance.now()+1800;
    const controller=new AbortController();
    const {signal}=controller;
    const pause=(ms=3500)=>{
      pauseUntil=Math.max(pauseUntil,performance.now()+ms);
      position=list.scrollTop;
      lastAppliedTop=Math.round(list.scrollTop);
    };
    list.addEventListener('pointerenter',()=>{hovering=true;},{signal});
    list.addEventListener('pointerleave',()=>{hovering=false;pause(1400);},{signal});
    list.addEventListener('focusin',()=>{focused=true;},{signal});
    list.addEventListener('focusout',()=>{focused=false;pause(1400);},{signal});
    list.addEventListener('wheel',()=>pause(3500),{passive:true,signal});
    list.addEventListener('touchstart',()=>pause(4000),{passive:true,signal});
    list.addEventListener('pointerdown',()=>pause(4000),{passive:true,signal});
    list.addEventListener('scroll',()=>{
      if (Math.abs(list.scrollTop-lastAppliedTop)>2) pause(3500);
    },{passive:true,signal});
    const step=now=>{
      frame=0;
      if (!list.isConnected) {
        controller.abort();
        return;
      }
      const delta=lastTime?Math.min(64,now-lastTime):0;
      lastTime=now;
      const maxScroll=list.scrollHeight-list.clientHeight;
      if (!document.hidden && !reducedMotion.matches && !hovering && !focused && maxScroll>8 && now>=pauseUntil) {
        position+=delta*0.022;
        if (position>=maxScroll) {
          lastAppliedTop=Math.round(maxScroll);
          list.scrollTop=maxScroll;
          position=0;
          pauseUntil=now+2200;
          setTimeout(()=>{
            if (!list.isConnected || hovering || focused || performance.now()<pauseUntil-100) return;
            lastAppliedTop=0;
            list.scrollTo({top:0,behavior:'smooth'});
            position=0;
            pauseUntil=performance.now()+1800;
          },2000);
        } else {
          const nextTop=Math.floor(position);
          if (nextTop!==Math.round(list.scrollTop)) {
            lastAppliedTop=nextTop;
            list.scrollTop=nextTop;
          }
        }
      } else {
        position=list.scrollTop;
        lastAppliedTop=Math.round(list.scrollTop);
      }
      frame=requestAnimationFrame(step);
    };
    frame=requestAnimationFrame(step);
    scrollCleanup=()=>{
      if (frame) cancelAnimationFrame(frame);
      controller.abort();
    };
  }

  function clearFieldError() {
    const form = root()?.querySelector('#guestbook-form');
    if (!form) return;
    form.querySelectorAll('.guestbook-field-error').forEach(node => node.remove());
    form.querySelectorAll('[aria-invalid]').forEach(el => el.removeAttribute('aria-invalid'));
  }

  function showFieldError(field) {
    clearFieldError();
    if (!field) return;
    field.setAttribute('aria-invalid', 'true');
    const tip = document.createElement('div');
    tip.className = 'guestbook-field-error';
    tip.setAttribute('role', 'alert');
    const badge = document.createElement('span');
    badge.className = 'guestbook-field-error-icon';
    badge.setAttribute('aria-hidden', 'true');
    badge.textContent = '!';
    const text = document.createElement('span');
    text.textContent = translate('Please fill out this field.');
    tip.append(badge, text);
    field.closest('label')?.append(tip);
    field.focus();
  }

  function triggerSendAnimation() {
    const button = root()?.querySelector('.guestbook-send');
    const plane = button?.querySelector('.guestbook-send-plane');
    if (!button || !plane) return;
    clearTimeout(sentTimer);
    button.dataset.done = '';
    const motion = !window.matchMedia('(prefers-reduced-motion: reduce)').matches && typeof plane.animate === 'function';
    if (motion) {
      plane.animate([
        { transform: 'none', opacity: 1 },
        { transform: 'translate(-4px, 3px) rotate(8deg)', opacity: 1, offset: 0.2 },
        { transform: 'translate(70px, -46px) rotate(-14deg) scale(.5)', opacity: 0 }
      ], { duration: 560, easing: 'cubic-bezier(.5,0,.75,0)', fill: 'forwards' });
    }
    sentTimer = setTimeout(() => {
      if (!button.isConnected) return;
      delete button.dataset.done;
      if (motion) {
        plane.animate([
          { transform: 'translate(-60px, 18px) rotate(10deg) scale(.6)', opacity: 0 },
          { transform: 'none', opacity: 1 }
        ], { duration: 480, easing: 'cubic-bezier(.2,.8,.3,1.15)', fill: 'forwards' });
      }
    }, 1800);
  }

  async function submitPublic() {
    if (publicState.submitting || !publicState.loaded) return;
    const name=publicState.name.trim() || 'Anonymous';
    const message=publicState.message.trim();
    if (!message) {
      publicState.submissionStatus='Enter a message.';
      renderPublic();
      const form=root()?.querySelector('#guestbook-form');
      if (form) showFieldError(form.elements.message);
      return;
    }
    clearFieldError();
    publicState.submitting=true;
    publicState.submissionStatus='Sending message…';
    renderPublic();
    try {
      await cloud.guestbook.submit(name,message);
      publicState.name='';
      publicState.message='';
      const form=root()?.querySelector('#guestbook-form');
      if (form) form.reset();
      publicState.submissionStatus='Thank you. Your message was received and is awaiting review.';
      triggerSendAnimation();
    } catch (error) {
      console.error('Guestbook submission could not be confirmed:',error);
      publicState.submissionStatus=knownSubmissionErrors.has(error.message)?error.message:
        'Could not confirm your submission. It may have been received; please wait before retrying.';
    } finally {
      publicState.submitting=false;
      renderPublic();
    }
  }

  function mountPublic(section,refreshOnMount=false) {
    const formMarkup=`<form id="guestbook-form" novalidate>
          <label>Name (optional)<input name="name" maxlength="40" autocomplete="nickname"></label>
          <label>Message<textarea name="message" maxlength="500" required></textarea></label>
          <p class="guestbook-hint">Messages are public after review. A salted network-address hash is used for spam limits.</p>
          <button class="button button-dark guestbook-send" type="submit"><span class="guestbook-send-plane" aria-hidden="true"><svg viewBox="0 0 20 20"><path d="M17.5 2.5 9 11M17.5 2.5l-5 15-3.5-6.5L2.5 7.5l15-5Z"/></svg></span><span class="guestbook-send-swap"><span>Send message</span><span aria-hidden="true">Sent</span></span></button>
          <p class="guestbook-status" data-guestbook-submit-status role="status"></p>
        </form>`;
    const listMarkup=`<span class="eyebrow">GUESTBOOK MESSAGES</span>
          <p class="guestbook-status" data-guestbook-list-status role="status"></p>
          <ol class="guestbook-list" data-guestbook-list></ol>
          <button class="button button-outline" type="button" data-guestbook-more hidden>Load more messages</button>
          <button class="button button-outline" type="button" data-guestbook-retry hidden>Retry</button>`;
    const formHost=section.querySelector('[data-guestbook-form-host]');
    const listHost=section.querySelector('[data-guestbook-list-host]');
    if (formHost && listHost) {
      formHost.innerHTML=formMarkup;
      listHost.innerHTML=listMarkup;
    } else {
      section.innerHTML=`
        <span class="eyebrow">A NOTE FROM YOU</span>
        <h2 id="guestbook-title">Guestbook</h2>
        <p class="guestbook-intro">A quiet space to share a thought, a memory, or simply say hello.</p>
        <div class="guestbook-layout">
          ${formMarkup}
          <div>${listMarkup}</div>
        </div>`;
    }
    const form=section.querySelector('#guestbook-form');
    form.elements.name.value=publicState.name;
    form.elements.message.value=publicState.message;
    form.addEventListener('input',()=>{
      publicState.name=form.elements.name.value;
      publicState.message=form.elements.message.value;
      clearFieldError();
    });
    form.addEventListener('submit',event=>{event.preventDefault();submitPublic();});
    section.querySelector('[data-guestbook-more]').addEventListener('click',()=>loadPublic());
    section.querySelector('[data-guestbook-retry]').addEventListener('click',()=>{
      if (publicState.refreshFailed) refreshPublic();
      else loadPublic(!publicState.loaded);
    });
    mountAutoScroll(section.querySelector('[data-guestbook-list]'));
    siteI18n.apply(section);
    renderPublic();
    if (!publicState.started || !publicState.loaded) {
      if (!publicState.loading) loadPublic(publicState.started);
    } else if (refreshOnMount) refreshPublic();
  }

  function invalidatePublic() {
    publicState.generation++;
    publicState.entries=[];
    publicState.cursor=null;
    publicState.more=false;
    publicState.loaded=false;
    publicState.started=false;
    publicState.loading=false;
    publicState.refreshing=false;
    publicState.error='';
    publicState.refreshFailed=false;
  }

  function renderAdmin() {
    const section=adminRoot();
    if (!section) return;
    const list=section.querySelector('[data-guestbook-admin-list]');
    list.replaceChildren(...adminState.entries.map(entry=>makeEntry(entry,true)));
    const status=section.querySelector('[data-guestbook-admin-status]');
    status.textContent=formatStatus(adminState.loading?'Loading messages…':adminState.status ||
      (adminState.started && !adminState.entries.length?'No messages in this list.':''),adminState.statusValues);
    section.querySelectorAll('[data-guestbook-filter]').forEach(button=>{
      button.setAttribute('aria-pressed',String(button.dataset.guestbookFilter===adminState.mode));
      button.disabled=adminBusy();
    });
    section.querySelector('[data-guestbook-admin-refresh]').disabled=adminBusy();
    const more=section.querySelector('[data-guestbook-admin-more]');
    more.hidden=!adminState.more;
    more.disabled=adminBusy();
    section.querySelector('[data-guestbook-export]').disabled=adminBusy();
    section.querySelector('[data-guestbook-backup-file]').disabled=adminBusy();
    const restore=section.querySelector('[data-guestbook-restore]');
    restore.hidden=!adminState.preview?.length;
    restore.disabled=adminBusy();
    const preview=section.querySelector('[data-guestbook-backup-preview]');
    preview.textContent=adminState.preview ? `${adminState.previewName}: ${formatStatus(
      'Backup ready: {count} messages. Existing messages stay unchanged; restored messages await review.',
      {count:adminState.preview.length})}` : '';
  }

  async function loadAdmin(reset=false) {
    if (adminBusy()) return;
    const state=adminState;
    if (reset) {
      state.entries=[];
      state.cursor=null;
      state.more=false;
    }
    state.started=true;
    state.busy=true;
    state.loading=true;
    state.status='';
    renderAdmin();
    try {
      const page=await cloud.guestbook.adminPage(state.mode==='approved',state.cursor);
      if (state!==adminState) return;
      const visible=page.slice(0,pageSize);
      state.entries.push(...visible);
      state.more=page.length>pageSize;
      if (visible.length) state.cursor=cursorFor(visible[visible.length-1]);
    } catch (error) {
      console.error('Administrator guestbook messages could not load:',error);
      state.status=error.message==='Database update required: run the guestbook migration before using this feature.'?
        error.message:'Guestbook messages could not load. Please retry.';
    } finally {
      state.loading=false;
      state.busy=false;
      if (state===adminState) renderAdmin();
    }
  }

  async function moderate(id,operation) {
    if (adminBusy()) return;
    if (operation==='delete' && !confirm(translate('Permanently delete this guestbook message?'))) return;
    const state=adminState;
    state.busy=true;
    state.status='Working…';
    cloud.guestbook.setBusy(true);
    renderAdmin();
    try {
      await cloud.guestbook.moderate(id,operation);
      if (state!==adminState) return;
      state.entries=state.entries.filter(entry=>entry.id!==id);
      state.status=operation==='approve'?'Message approved.':'Message deleted.';
      invalidatePublic();
    } catch (error) {
      console.error('Guestbook moderation could not be confirmed:',error);
      state.status='Could not confirm the action. Refresh the guestbook before retrying.';
    } finally {
      state.busy=false;
      cloud.guestbook.setBusy(false);
      if (state===adminState) renderAdmin();
    }
  }

  function validateBackup(documentValue) {
    if (!documentValue || documentValue.format!==backupFormat || documentValue.version!==backupVersion ||
      documentValue.project_url!==cloud.guestbook.projectURL || !Array.isArray(documentValue.messages)) {
      throw new Error('This is not a guestbook backup from this project.');
    }
    const seen=new Set();
    for (const entry of documentValue.messages) {
      if (!entry || typeof entry.id!=='string' || !uuidPattern.test(entry.id) ||
        typeof entry.display_name!=='string' || !entry.display_name.trim() ||
        [...entry.display_name].length>40 || /[\u0000-\u001f\u007f]/.test(entry.display_name) ||
        typeof entry.message!=='string' || !entry.message.trim() || [...entry.message].length>500 ||
        /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(entry.message) ||
        typeof entry.created_at!=='string' || !timestampPattern.test(entry.created_at) ||
        !Number.isFinite(Date.parse(entry.created_at)) || typeof entry.published!=='boolean' ||
        (entry.published ? typeof entry.approved_at!=='string' || !timestampPattern.test(entry.approved_at) ||
          !Number.isFinite(Date.parse(entry.approved_at)) : entry.approved_at!==null) ||
        seen.has(entry.id.toLowerCase())) {
        throw new Error('The guestbook backup contains an invalid or duplicate message.');
      }
      seen.add(entry.id.toLowerCase());
    }
    return documentValue.messages;
  }

  async function exportBackup() {
    if (adminBusy()) return;
    const state=adminState;
    state.busy=true;
    state.status='Preparing guestbook backup…';
    cloud.guestbook.setBusy(true);
    renderAdmin();
    try {
      const revision=await cloud.guestbook.revision();
      const entries=[];
      let cursor=null;
      for (;;) {
        const page=await cloud.guestbook.adminPage(null,cursor,backupPageSize+1);
        const visible=page.slice(0,backupPageSize);
        entries.push(...visible);
        if (page.length<=backupPageSize) break;
        cursor=cursorFor(visible[visible.length-1]);
      }
      if (await cloud.guestbook.revision()!==revision) {
        throw new Error('Guestbook changed during backup. Please retry.');
      }
      const exportedAt=new Date().toISOString();
      const backup={format:backupFormat,version:backupVersion,project_url:cloud.guestbook.projectURL,
        exported_at:exportedAt,messages:entries};
      validateBackup(backup);
      const blob=new Blob([JSON.stringify(backup,null,2)],{type:'application/json'});
      if (blob.size>backupLimit) throw new Error('Guestbook backup exceeds the 32 MiB browser limit.');
      if (state!==adminState) return;
      const url=URL.createObjectURL(blob);
      const link=document.createElement('a');
      link.href=url;
      link.download=`jiaqi-guestbook-${exportedAt.replace(/[:.]/g,'-')}.json`;
      try { document.body.append(link);link.click(); }
      finally {
        link.remove();
        setTimeout(()=>URL.revokeObjectURL(url),10000);
      }
      state.status='Guestbook backup download requested. Check your downloads and keep it private.';
    } catch (error) {
      console.error('Guestbook backup failed:',error);
      state.status=error.message==='Guestbook changed during backup. Please retry.' ||
        error.message==='Guestbook backup exceeds the 32 MiB browser limit.' ? error.message :
        'Guestbook backup failed. No backup was downloaded.';
    } finally {
      state.busy=false;
      cloud.guestbook.setBusy(false);
      if (state===adminState) renderAdmin();
    }
  }

  async function previewBackup(file) {
    if (adminBusy()) return;
    const state=adminState;
    state.preview=null;
    state.previewName='';
    if (!file) {renderAdmin();return;}
    state.busy=true;
    state.status='Checking guestbook backup…';
    renderAdmin();
    try {
      if (file.size>backupLimit) throw new Error('Guestbook backup exceeds the 32 MiB browser limit.');
      const parsed=JSON.parse(await file.text());
      const entries=validateBackup(parsed);
      if (state!==adminState) return;
      state.preview=entries;
      state.previewName=file.name;
      state.status='Guestbook backup checked. No messages have been changed.';
    } catch (error) {
      console.error('Guestbook backup could not be checked:',error);
      state.status=['Guestbook backup exceeds the 32 MiB browser limit.',
        'This is not a guestbook backup from this project.',
        'The guestbook backup contains an invalid or duplicate message.'].includes(error.message)?error.message:
        'Guestbook backup could not be read. No messages have been changed.';
    } finally {
      state.busy=false;
      if (state===adminState) renderAdmin();
    }
  }

  async function restoreBackup() {
    if (adminBusy() || !adminState.preview?.length) return;
    if (!confirm(translate('Restore missing guestbook messages as pending? Existing messages will not be changed.'))) return;
    const state=adminState;
    state.busy=true;
    state.status='Restoring guestbook messages…';
    cloud.guestbook.setBusy(true);
    renderAdmin();
    let restored=0,skipped=0;
    try {
      for (let offset=0;offset<state.preview.length;offset+=200) {
        const result=await cloud.guestbook.restore(state.preview.slice(offset,offset+200));
        restored+=result.restored;
        skipped+=result.skipped;
        if (state!==adminState) return;
      }
      state.entries=[];
      state.cursor=null;
      state.more=false;
      state.started=false;
      state.status='Restored {restored} messages; skipped {skipped} existing messages. Restored messages await review.';
      state.statusValues={restored,skipped};
      invalidatePublic();
    } catch (error) {
      console.error('Guestbook restore could not be confirmed:',error);
      state.entries=[];
      state.cursor=null;
      state.more=false;
      state.started=false;
      state.status='Restore stopped after {restored} confirmed messages. Some changes may have succeeded; retry the same backup to skip existing messages.';
      state.statusValues={restored};
      invalidatePublic();
    } finally {
      state.busy=false;
      cloud.guestbook.setBusy(false);
      if (state===adminState) renderAdmin();
    }
  }

  function mountAdmin(section) {
    section.innerHTML=`
      <h2 id="guestbook-admin-title">Guestbook</h2>
      <p>Review messages before publication. Guestbook backups are separate from photo backups and include private pending messages.</p>
      <div class="admin-actions">
        <button class="button button-outline" type="button" data-guestbook-filter="pending">Pending</button>
        <button class="button button-outline" type="button" data-guestbook-filter="approved">Published</button>
        <button class="button button-outline" type="button" data-guestbook-admin-refresh>Refresh messages</button>
      </div>
      <p data-guestbook-admin-status role="status"></p>
      <ol class="guestbook-list" data-guestbook-admin-list></ol>
      <button class="button button-outline" type="button" data-guestbook-admin-more hidden>Load more messages</button>
      <h3>Guestbook backup</h3>
      <button class="button button-outline" type="button" data-guestbook-export>Download guestbook backup</button>
      <label>Guestbook backup file<input type="file" accept=".json,application/json" data-guestbook-backup-file></label>
      <p data-guestbook-backup-preview></p>
      <button class="button button-dark" type="button" data-guestbook-restore hidden>Restore missing messages</button>`;
    section.addEventListener('click',event=>{
      const button=event.target.closest('button');
      if (!button || adminBusy()) return;
      if (button.dataset.guestbookFilter) {
        if (adminState.mode===button.dataset.guestbookFilter) return;
        adminState.mode=button.dataset.guestbookFilter;
        loadAdmin(true);
      } else if (button.hasAttribute('data-guestbook-admin-refresh')) loadAdmin(true);
      else if (button.hasAttribute('data-guestbook-admin-more')) loadAdmin();
      else if (button.dataset.guestbookAction) moderate(button.dataset.guestbookId,button.dataset.guestbookAction);
      else if (button.hasAttribute('data-guestbook-export')) exportBackup();
      else if (button.hasAttribute('data-guestbook-restore')) restoreBackup();
    });
    section.querySelector('[data-guestbook-backup-file]').addEventListener('change',event=>{
      const file=event.target.files[0];
      event.target.value='';
      previewBackup(file);
    });
    siteI18n.apply(section);
    renderAdmin();
    if (!adminState.started) loadAdmin();
  }

  function resetAdmin() {
    adminState=newAdminState();
    adminRoot()?.remove();
  }
  function setAdminBusy(value) {
    externalBusy=value;
    renderAdmin();
    if (!value && adminRoot() && !adminState.started && !adminState.status) loadAdmin();
  }
  window.addEventListener('languagechange',()=>{
    renderPublic();
    renderAdmin();
  });
  window.addEventListener('beforeunload',event=>{
    if (!publicState.submitting && !publicState.name.trim() && !publicState.message.trim()) return;
    event.preventDefault();
    event.returnValue='';
  });
  return {mountPublic,mountAdmin,resetAdmin,setAdminBusy};
})();

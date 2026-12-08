// Author: Jiaqi LI
globalThis.siteContact = (() => {
  const pageSize = 10;
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const knownSubmissionErrors = new Set([
    'Name must contain 1 to 60 characters and no control characters.',
    'Please enter a valid email address.',
    'Subject must be 100 characters or fewer.',
    'Message must contain 1 to 1500 characters.',
    'Contact form is temporarily unavailable. Please try again later.',
    'Too many messages sent. Please try again in 10 minutes.',
    'Inbox is temporarily full. Please try again later.'
  ]);
  const publicState = {
    name: '',
    email: '',
    subject: '',
    message: '',
    submitting: false,
    status: ''
  };
  let externalBusy = false;
  let adminState = newAdminState();

  function newAdminState() {
    return {
      entries: [],
      cursor: null,
      more: false,
      mode: 'unread',
      started: false,
      busy: false,
      loading: false,
      status: ''
    };
  }

  const translate = message => siteI18n.t(message);
  const root = () => document.querySelector('#contact');
  const adminRoot = () => document.querySelector('#contact-admin');
  const cursorFor = entry => ({created_at: entry.created_at, id: entry.id});
  const adminBusy = () => externalBusy || adminState.busy;

  function formatTime(value) {
    return new Intl.DateTimeFormat(siteI18n.language === 'zh' ? 'zh-CN' : siteI18n.language, {
      dateStyle: 'medium',
      timeStyle: 'short'
    }).format(new Date(value));
  }

  function renderPublic() {
    const section = root();
    if (!section) return;
    const form = section.querySelector('#contact-form');
    if (!form) return;
    form.querySelector('button[type="submit"]').disabled = publicState.submitting;
    form.querySelectorAll('input,textarea').forEach(field => {
      field.disabled = publicState.submitting;
    });
    const status = section.querySelector('[data-contact-status]');
    if (status) status.textContent = translate(publicState.status);
  }

  let sentTimer = 0;

  function clearFieldError() {
    const form = root()?.querySelector('#contact-form');
    if (!form) return;
    form.querySelectorAll('.guestbook-field-error').forEach(node => node.remove());
    form.querySelectorAll('[aria-invalid]').forEach(el => el.removeAttribute('aria-invalid'));
  }

  function showFieldError(field, message) {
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
    text.textContent = translate(message);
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
        plane.getAnimations().forEach(animation => animation.cancel());
      }
    }, 1800);
  }

  function mountPublic(section) {
    if (!section) return;
    section.innerHTML = `<form id="contact-form" class="contact-form" novalidate>
        <div class="contact-form-row">
          <label>Name<input name="name" maxlength="60" autocomplete="name" required></label>
          <label>Email<input name="email" type="email" maxlength="120" autocomplete="email" required></label>
        </div>
        <label>Subject (optional)<input name="subject" maxlength="100" placeholder="Print inquiry, collaboration, licensing…"></label>
        <label>Message<textarea name="message" rows="4" maxlength="1500" required></textarea></label>
        <p class="contact-privacy">Sent privately to the photographer. A salted network-address hash is used for spam limits.</p>
        <div class="contact-form-actions">
          <button type="submit" class="button button-dark guestbook-send"><span class="guestbook-send-plane" aria-hidden="true"><svg viewBox="0 0 20 20"><path d="M17.5 2.5 9 11M17.5 2.5l-5 15-3.5-6.5L2.5 7.5l15-5Z"/></svg></span><span class="guestbook-send-swap"><span>Send inquiry</span><span aria-hidden="true">Sent</span></span></button>
          <p class="contact-form-status" data-contact-status role="status" aria-live="polite"></p>
        </div>
      </form>`;
    const form = section.querySelector('#contact-form');
    form.elements.name.value = publicState.name;
    form.elements.email.value = publicState.email;
    form.elements.subject.value = publicState.subject;
    form.elements.message.value = publicState.message;
    form.addEventListener('input', event => {
      if (event.target.name === 'name') publicState.name = event.target.value;
      if (event.target.name === 'email') publicState.email = event.target.value;
      if (event.target.name === 'subject') publicState.subject = event.target.value;
      if (event.target.name === 'message') publicState.message = event.target.value;
      clearFieldError();
    });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (publicState.submitting) return;
      const name = form.elements.name.value.trim();
      const email = form.elements.email.value.trim();
      const subject = form.elements.subject.value.trim();
      const message = form.elements.message.value.trim();
      if (!name || name.length > 60 || /[\x00-\x1f\x7f]/.test(name)) {
        publicState.status = 'Name must contain 1 to 60 characters and no control characters.';
        renderPublic();
        showFieldError(form.elements.name, !name ? 'Please fill out this field.' : publicState.status);
        return;
      }
      if (!email || email.length > 120 || !emailPattern.test(email)) {
        publicState.status = 'Please enter a valid email address.';
        renderPublic();
        showFieldError(form.elements.email, !email ? 'Please fill out this field.' : publicState.status);
        return;
      }
      if (subject.length > 100 || /[\x00-\x1f\x7f]/.test(subject)) {
        publicState.status = 'Subject must be 100 characters or fewer.';
        renderPublic();
        showFieldError(form.elements.subject, publicState.status);
        return;
      }
      if (!message || message.length > 1500) {
        publicState.status = 'Message must contain 1 to 1500 characters.';
        renderPublic();
        showFieldError(form.elements.message, !message ? 'Please fill out this field.' : publicState.status);
        return;
      }
      clearFieldError();
      publicState.submitting = true;
      publicState.status = 'Sending inquiry…';
      renderPublic();
      try {
        await cloud.contact.submit(name, email, subject, message);
        publicState.name = '';
        publicState.email = '';
        publicState.subject = '';
        publicState.message = '';
        if (form.isConnected) form.reset();
        publicState.status = 'Message received. Thank you — I will reply to your email soon.';
        triggerSendAnimation();
      } catch (error) {
        console.error('Contact inquiry could not be submitted:', error);
        const text = String(error?.message || '');
        publicState.status = text.includes('Database update required')
          ? text
          : knownSubmissionErrors.has(text)
            ? text
            : 'Unable to send your message right now. Please try again later.';
      } finally {
        publicState.submitting = false;
        renderPublic();
      }
    });
    icons();
    siteI18n.apply(section);
    renderPublic();
  }

  function makeAdminEntry(entry) {
    const item = document.createElement('li');
    item.className = 'guestbook-entry contact-admin-entry';
    if (!entry.read_at) item.dataset.unread = 'true';

    const header = document.createElement('div');
    header.className = 'guestbook-entry-header';
    const sender = document.createElement('strong');
    sender.textContent = entry.sender_name;
    const time = document.createElement('time');
    time.dateTime = entry.created_at;
    time.textContent = formatTime(entry.created_at);
    header.append(sender, time);

    const meta = document.createElement('div');
    meta.className = 'contact-admin-meta';
    const emailLink = document.createElement('a');
    const replySubject = entry.subject ? `Re: ${entry.subject}` : 'Re: Your message on Jiaqi LI Photo Journal';
    emailLink.href = `mailto:${encodeURIComponent(entry.sender_email)}?subject=${encodeURIComponent(replySubject)}`;
    emailLink.textContent = entry.sender_email;
    meta.append(emailLink);
    if (entry.subject) {
      const subjectSpan = document.createElement('span');
      subjectSpan.className = 'contact-admin-subject';
      subjectSpan.textContent = entry.subject;
      meta.append(subjectSpan);
    }

    const body = document.createElement('p');
    body.textContent = entry.message;

    const actions = document.createElement('div');
    actions.className = 'admin-actions';
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = entry.read_at ? 'button button-outline' : 'button button-dark';
    toggle.dataset.contactAdminAction = entry.read_at ? 'mark-unread' : 'mark-read';
    toggle.dataset.contactId = entry.id;
    toggle.textContent = translate(entry.read_at ? 'Mark unread' : 'Mark read');
    toggle.disabled = adminBusy();

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'button button-outline';
    remove.dataset.contactAdminAction = 'delete';
    remove.dataset.contactId = entry.id;
    remove.textContent = translate('Delete inquiry');
    remove.disabled = adminBusy();

    actions.append(toggle, remove);
    item.append(header, meta, body, actions);
    return item;
  }

  function renderAdmin() {
    const section = adminRoot();
    if (!section) return;
    section.querySelectorAll('[data-contact-mode]').forEach(button => {
      const active = button.dataset.contactMode === adminState.mode;
      button.classList.toggle('button-dark', active);
      button.classList.toggle('button-outline', !active);
      button.setAttribute('aria-pressed', String(active));
      button.disabled = adminBusy() || adminState.loading;
    });
    const list = section.querySelector('[data-contact-admin-list]');
    list.replaceChildren(...adminState.entries.map(makeAdminEntry));
    const status = section.querySelector('[data-contact-admin-status]');
    status.textContent = translate(adminState.loading ? 'Loading inquiries…' : adminState.status ||
      (adminState.started && !adminState.entries.length
        ? (adminState.mode === 'unread' ? 'No unread inquiries.' : 'No inquiries yet.')
        : ''));
    const refresh = section.querySelector('[data-contact-admin-refresh]');
    if (refresh) refresh.disabled = adminBusy() || adminState.loading;
    const more = section.querySelector('[data-contact-admin-more]');
    if (more) {
      more.hidden = !adminState.more;
      more.disabled = adminBusy() || adminState.loading;
    }
  }

  async function loadAdmin(reset = false) {
    if (adminState.loading) return;
    if (reset) {
      adminState.entries = [];
      adminState.cursor = null;
      adminState.more = false;
    }
    adminState.started = true;
    adminState.loading = true;
    adminState.status = '';
    renderAdmin();
    try {
      const unreadOnly = adminState.mode === 'unread' ? true : null;
      const page = await cloud.contact.adminPage(unreadOnly, adminState.cursor, pageSize + 1);
      const visible = page.slice(0, pageSize);
      adminState.entries.push(...visible);
      adminState.more = page.length > pageSize;
      adminState.cursor = visible.length ? cursorFor(visible[visible.length - 1]) : adminState.cursor;
    } catch (error) {
      console.error('Contact inquiries could not load:', error);
      adminState.status = error.message;
    } finally {
      adminState.loading = false;
      renderAdmin();
    }
  }

  async function runAdminAction(id, action) {
    if (adminBusy() || adminState.loading) return;
    if (action === 'delete' && !confirm(translate('Permanently delete this inquiry?'))) return;
    adminState.busy = true;
    adminState.status = '';
    renderAdmin();
    try {
      await cloud.contact.manage(id, action);
      if (action === 'delete' || (action === 'mark-read' && adminState.mode === 'unread')) {
        adminState.entries = adminState.entries.filter(item => item.id !== id);
      } else {
        const target = adminState.entries.find(item => item.id === id);
        if (target) target.read_at = action === 'mark-read' ? new Date().toISOString() : null;
      }
      adminState.status = action === 'delete'
        ? 'Inquiry deleted.'
        : action === 'mark-read'
          ? 'Marked as read.'
          : 'Marked as unread.';
    } catch (error) {
      console.error('Contact inquiry action failed:', error);
      adminState.status = error.message;
    } finally {
      adminState.busy = false;
      renderAdmin();
    }
  }

  function mountAdmin(section) {
    if (!section) return;
    section.innerHTML = `<h2 id="contact-admin-title">Private inquiries</h2>
      <p>Messages sent through the About contact form are private and visible only to the administrator.</p>
      <div class="admin-actions">
        <button type="button" class="button button-dark" data-contact-mode="unread" aria-pressed="true">Unread</button>
        <button type="button" class="button button-outline" data-contact-mode="all" aria-pressed="false">All inquiries</button>
        <button type="button" class="button button-outline" data-contact-admin-refresh>Refresh inquiries</button>
      </div>
      <p class="contact-admin-status" data-contact-admin-status role="status" aria-live="polite"></p>
      <ul class="guestbook-list" data-contact-admin-list></ul>
      <button type="button" class="button button-outline" data-contact-admin-more hidden>Load older inquiries</button>`;
    section.addEventListener('click', event => {
      const modeButton = event.target.closest('[data-contact-mode]');
      if (modeButton && modeButton.dataset.contactMode !== adminState.mode) {
        adminState.mode = modeButton.dataset.contactMode;
        loadAdmin(true);
        return;
      }
      if (event.target.closest('[data-contact-admin-refresh]')) {
        loadAdmin(true);
        return;
      }
      if (event.target.closest('[data-contact-admin-more]')) {
        loadAdmin(false);
        return;
      }
      const actionButton = event.target.closest('[data-contact-admin-action]');
      if (actionButton) {
        runAdminAction(actionButton.dataset.contactId, actionButton.dataset.contactAdminAction);
      }
    });
    siteI18n.apply(section);
    renderAdmin();
    if (!adminState.started) loadAdmin(true);
  }

  function setAdminBusy(value) {
    externalBusy = Boolean(value);
    renderAdmin();
  }

  function resetAdmin() {
    adminState = newAdminState();
    renderAdmin();
  }

  return {mountPublic, mountAdmin, setAdminBusy, resetAdmin};
})();

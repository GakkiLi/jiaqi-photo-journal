// Author: Jiaqi LI
globalThis.siteAnalytics = (() => {
  const projectURL = 'https://ejvwbttrqakzgzjshlqq.supabase.co';
  const publicKey = 'sb_publishable_issq46V57uqVqUTAxMbiKw_D3keQ7so';
  const SESSION_KEY = 'jiaqi-photo-viewed-v1';
  const REQUEST_TIMEOUT_MS = 5000;

  let recorded = false;
  let adminBusy = false;
  let adminLoading = false;
  let adminData = null;
  let adminError = '';
  let adminHost = null;
  let adminClientGetter = null;

  const t = text => (globalThis.siteI18n ? siteI18n.t(text) : text);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  function isAdminHash() {
    return (window.location.hash || '').startsWith('#/admin');
  }

  function hasSessionRecorded() {
    try {
      return sessionStorage.getItem(SESSION_KEY) === '1';
    } catch {
      return false;
    }
  }

  function markSessionRecorded() {
    try {
      sessionStorage.setItem(SESSION_KEY, '1');
    } catch {}
  }

  function formatNumber(value) {
    const num = Number(value) || 0;
    const locale = globalThis.siteI18n?.locale?.() || 'en';
    return new Intl.NumberFormat(locale).format(num);
  }

  function formatSince(iso) {
    if (!iso) return '';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    const locale = globalThis.siteI18n?.locale?.() || 'en';
    return new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'short', day: 'numeric' }).format(date);
  }

  async function recordVisit() {
    if (recorded || isAdminHash() || window.location.protocol === 'file:' || hasSessionRecorded()) return;
    recorded = true;
    const cloudRef = typeof cloud !== 'undefined' ? cloud : globalThis.cloud;
    if (cloudRef?.authReady) {
      await Promise.race([
        cloudRef.authReady,
        new Promise(resolve => setTimeout(resolve, 2000))
      ]);
    }
    if (isAdminHash() || cloudRef?.isAdmin?.() || hasSessionRecorded()) return;
    markSessionRecorded();
    try {
      await fetch(`${projectURL}/rest/v1/rpc/portfolio_record_page_view`, {
        method: 'POST',
        headers: {
          apikey: publicKey,
          'Content-Type': 'application/json'
        },
        body: '{}',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
      });
    } catch {
      // Fail silently so analytics never affect page loading or browsing.
    }
  }

  function renderAdminSection() {
    if (!adminHost || !adminHost.isConnected) return;
    const stats = adminData || {};
    const sinceText = stats.since
      ? `${t('Counting since')} ${formatSince(stats.since)}.`
      : t('Counts begin after the analytics SQL migration is installed.');

    adminHost.innerHTML = `
      <div class="analytics-admin-head">
        <h2 id="analytics-admin-title">${esc(t('Site views'))}</h2>
        <button class="button button-outline" type="button" data-analytics-refresh ${adminBusy || adminLoading ? 'disabled' : ''}>${esc(t(adminLoading ? 'Loading...' : 'Refresh'))}</button>
      </div>
      ${adminError ? `<p class="analytics-admin-error" role="status">${esc(adminError)}</p>` : `
      <div class="analytics-stats-grid" aria-live="polite">
        <div class="analytics-stat-card">
          <span class="analytics-stat-label">${esc(t('Total views'))}</span>
          <strong class="analytics-stat-value">${adminData ? formatNumber(stats.total) : '—'}</strong>
        </div>
        <div class="analytics-stat-card">
          <span class="analytics-stat-label">${esc(t('Last 30 days'))}</span>
          <strong class="analytics-stat-value">${adminData ? formatNumber(stats.last_30_days) : '—'}</strong>
        </div>
        <div class="analytics-stat-card">
          <span class="analytics-stat-label">${esc(t('Last 7 days'))}</span>
          <strong class="analytics-stat-value">${adminData ? formatNumber(stats.last_7_days) : '—'}</strong>
        </div>
        <div class="analytics-stat-card">
          <span class="analytics-stat-label">${esc(t('Last 24 hours'))}</span>
          <strong class="analytics-stat-value">${adminData ? formatNumber(stats.last_24_hours) : '—'}</strong>
        </div>
      </div>
      <p class="analytics-admin-note">${esc(sinceText)} ${esc(t('Admin sessions are excluded.'))}</p>`}
    `;

    const refreshBtn = adminHost.querySelector('[data-analytics-refresh]');
    if (refreshBtn) refreshBtn.addEventListener('click', () => loadAdminStats());
  }

  async function loadAdminStats() {
    if (adminLoading || !adminClientGetter) return;
    const client = adminClientGetter();
    if (!client) return;
    adminLoading = true;
    adminError = '';
    renderAdminSection();
    try {
      const { data, error } = await client.rpc('portfolio_get_page_views');
      if (error) {
        const missing = error.code === 'PGRST202' || error.code === '42883' ||
          /portfolio_get_page_views/i.test(error.message || '');
        adminError = missing
          ? t('Run database/migrations/supabase-analytics.sql in Supabase SQL Editor to enable view counts.')
          : (error.message || t('Could not load site views.'));
      } else {
        adminData = data || { total: 0, last_30_days: 0, last_7_days: 0, last_24_hours: 0, since: null };
      }
    } catch {
      adminError = t('Could not load site views.');
    } finally {
      adminLoading = false;
      renderAdminSection();
    }
  }

  function mountAdmin(container, getClient) {
    adminHost = container;
    adminClientGetter = getClient;
    renderAdminSection();
    loadAdminStats();
  }

  function setAdminBusy(value) {
    adminBusy = Boolean(value);
    const btn = adminHost?.querySelector('[data-analytics-refresh]');
    if (btn) btn.disabled = adminBusy || adminLoading;
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (!isAdminHash()) {
      setTimeout(recordVisit, 900);
    }
  });
  window.addEventListener('languagechange', renderAdminSection);

  return { mountAdmin, setAdminBusy, refresh: loadAdminStats };
})();

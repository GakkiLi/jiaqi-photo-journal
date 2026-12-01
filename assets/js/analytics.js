// Author: Jiaqi LI
globalThis.siteAnalytics = (() => {
  const projectURL = 'https://ejvwbttrqakzgzjshlqq.supabase.co';
  const publicKey = 'sb_publishable_issq46V57uqVqUTAxMbiKw_D3keQ7so';
  const SESSION_KEY = 'jiaqi-photo-viewed-v1';
  const REQUEST_TIMEOUT_MS = 5000;
  const GRANULARITIES = [
    { id: 'hour', label: 'Hour' },
    { id: 'day', label: 'Day' },
    { id: 'month', label: 'Month' },
    { id: 'year', label: 'Year' }
  ];

  let recorded = false;
  let adminBusy = false;
  let adminLoading = false;
  let adminData = null;
  let adminError = '';
  let adminHost = null;
  let adminClientGetter = null;
  let activeGranularity = 'day';
  let seriesLoading = false;
  let seriesData = null;
  let seriesError = '';
  let seriesRequestId = 0;
  let activePointIndex = -1;

  const t = text => (globalThis.siteI18n ? siteI18n.t(text) : text);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  function localTimeZone() {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    } catch {
      return 'UTC';
    }
  }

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

  function formatBucketAxis(iso, granularity, tz) {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    const locale = globalThis.siteI18n?.locale?.() || 'en';
    const base = { timeZone: tz || 'UTC' };
    if (granularity === 'hour') {
      return new Intl.DateTimeFormat(locale, { ...base, hour: '2-digit', minute: '2-digit', hour12: false }).format(date);
    }
    if (granularity === 'day') {
      return new Intl.DateTimeFormat(locale, { ...base, month: 'numeric', day: 'numeric' }).format(date);
    }
    if (granularity === 'month') {
      return new Intl.DateTimeFormat(locale, { ...base, year: '2-digit', month: 'short' }).format(date);
    }
    return new Intl.DateTimeFormat(locale, { ...base, year: 'numeric' }).format(date);
  }

  function formatBucketFull(iso, granularity, tz) {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    const locale = globalThis.siteI18n?.locale?.() || 'en';
    const base = { timeZone: tz || 'UTC' };
    if (granularity === 'hour') {
      return new Intl.DateTimeFormat(locale, { ...base, month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(date);
    }
    if (granularity === 'day') {
      return new Intl.DateTimeFormat(locale, { ...base, year: 'numeric', month: 'short', day: 'numeric' }).format(date);
    }
    if (granularity === 'month') {
      return new Intl.DateTimeFormat(locale, { ...base, year: 'numeric', month: 'short' }).format(date);
    }
    return new Intl.DateTimeFormat(locale, { ...base, year: 'numeric' }).format(date);
  }

  function niceCeiling(maxVal) {
    if (maxVal <= 4) return 4;
    const magnitude = Math.pow(10, Math.floor(Math.log10(maxVal)));
    const normalized = maxVal / magnitude;
    if (normalized <= 1.2) return Math.ceil(1.2 * magnitude);
    if (normalized <= 2) return 2 * magnitude;
    if (normalized <= 4) return 4 * magnitude;
    if (normalized <= 6) return 6 * magnitude;
    if (normalized <= 8) return 8 * magnitude;
    return 10 * magnitude;
  }

  function buildChartSummaryHTML(points) {
    const total = points.reduce((sum, p) => sum + (Number(p.views) || 0), 0);
    const peak = points.reduce((max, p) => Math.max(max, Number(p.views) || 0), 0);
    return `${esc(t('Period total'))}: <strong>${esc(formatNumber(total))}</strong> · ${esc(t('Peak'))}: <strong>${esc(formatNumber(peak))}</strong>`;
  }

  function buildPointReadoutHTML(point, granularity, tz) {
    return `${esc(formatBucketFull(point.bucket, granularity, tz))} · <strong>${esc(formatNumber(point.views))}</strong> ${esc(t('views'))}`;
  }

  function renderChartBody() {
    if (seriesError) {
      return `<p class="analytics-chart-status" role="status">${esc(seriesError)}</p>`;
    }
    if (seriesLoading && !seriesData) {
      return `<p class="analytics-chart-status" role="status">${esc(t('Loading...'))}</p>`;
    }
    const points = Array.isArray(seriesData?.points) ? seriesData.points : [];
    if (!points.length) {
      return `<p class="analytics-chart-status" role="status">${esc(t('Loading...'))}</p>`;
    }

    const tz = seriesData.timezone || localTimeZone();
    const granularity = seriesData.granularity || activeGranularity;
    const width = 640;
    const height = 196;
    const pad = { top: 14, right: 16, bottom: 28, left: 40 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;

    const maxViews = points.reduce((max, p) => Math.max(max, Number(p.views) || 0), 0);
    const yMax = niceCeiling(maxViews);
    const yTicks = [0, Math.round(yMax / 2), yMax];

    const coords = points.map((point, index) => {
      const ratioX = points.length === 1 ? 0.5 : index / (points.length - 1);
      const x = pad.left + ratioX * plotW;
      const y = pad.top + plotH - ((Number(point.views) || 0) / yMax) * plotH;
      return { x, y, point, index };
    });

    const linePath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
    const areaPath = `${linePath} L${coords[coords.length - 1].x.toFixed(1)},${(pad.top + plotH).toFixed(1)} L${coords[0].x.toFixed(1)},${(pad.top + plotH).toFixed(1)} Z`;

    const maxLabels = granularity === 'year' ? Math.min(points.length, 8) : 6;
    const labelStep = Math.max(1, Math.ceil((points.length - 1) / Math.max(1, maxLabels - 1)));
    const xLabelIndexes = new Set();
    for (let i = 0; i < points.length; i += labelStep) xLabelIndexes.add(i);
    xLabelIndexes.add(points.length - 1);

    const gridMarkup = yTicks.map(tick => {
      const y = pad.top + plotH - (tick / yMax) * plotH;
      return `<line class="analytics-chart-grid" x1="${pad.left}" y1="${y.toFixed(1)}" x2="${width - pad.right}" y2="${y.toFixed(1)}" />` +
        `<text class="analytics-chart-axis" x="${pad.left - 8}" y="${(y + 3.5).toFixed(1)}" text-anchor="end">${esc(formatNumber(tick))}</text>`;
    }).join('');

    const xLabelsMarkup = coords.filter(c => xLabelIndexes.has(c.index)).map(c => {
      const anchor = c.index === 0 ? 'start' : c.index === points.length - 1 ? 'end' : 'middle';
      return `<text class="analytics-chart-axis" x="${c.x.toFixed(1)}" y="${height - 6}" text-anchor="${anchor}">${esc(formatBucketAxis(c.point.bucket, granularity, tz))}</text>`;
    }).join('');

    const colW = points.length > 1 ? plotW / (points.length - 1) : plotW;
    const dotsMarkup = coords.map(c => {
      const isActive = c.index === activePointIndex;
      const r = isActive ? 4 : (points.length <= 14 ? 2.6 : 2);
      const label = `${formatBucketFull(c.point.bucket, granularity, tz)}: ${formatNumber(c.point.views)} ${t('views')}`;
      const hitX = Math.max(pad.left, c.x - colW / 2);
      const hitW = Math.min(width - pad.right - hitX, colW);
      return `<line class="analytics-chart-guide${isActive ? ' is-active' : ''}" data-guide-index="${c.index}" x1="${c.x.toFixed(1)}" y1="${pad.top}" x2="${c.x.toFixed(1)}" y2="${pad.top + plotH}" />` +
        `<circle class="analytics-chart-dot${isActive ? ' is-active' : ''}" data-dot-index="${c.index}" cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="${r}" />` +
        `<rect class="analytics-chart-hit" data-point-index="${c.index}" x="${hitX.toFixed(1)}" y="${pad.top}" width="${Math.max(hitW, 8).toFixed(1)}" height="${plotH}" tabindex="0" role="button" aria-label="${esc(label)}" />`;
    }).join('');

    return `<svg class="analytics-chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(t('Views trend'))}">
      ${gridMarkup}
      <path class="analytics-chart-area" d="${areaPath}" />
      <path class="analytics-chart-line" d="${linePath}" />
      ${xLabelsMarkup}
      ${dotsMarkup}
    </svg>`;
  }

  function updateActivePoint(index) {
    activePointIndex = index;
    if (!adminHost) return;
    const points = Array.isArray(seriesData?.points) ? seriesData.points : [];
    const tz = seriesData?.timezone || localTimeZone();
    const granularity = seriesData?.granularity || activeGranularity;
    const baseR = points.length <= 14 ? 2.6 : 2;
    adminHost.querySelectorAll('[data-dot-index]').forEach(dot => {
      const active = Number(dot.dataset.dotIndex) === index;
      dot.classList.toggle('is-active', active);
      dot.setAttribute('r', String(active ? 4 : baseR));
    });
    adminHost.querySelectorAll('[data-guide-index]').forEach(line => {
      line.classList.toggle('is-active', Number(line.dataset.guideIndex) === index);
    });
    const readout = adminHost.querySelector('[data-analytics-readout]');
    if (readout && points.length) {
      readout.innerHTML = index >= 0 && points[index]
        ? buildPointReadoutHTML(points[index], granularity, tz)
        : buildChartSummaryHTML(points);
    }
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
    const points = Array.isArray(seriesData?.points) ? seriesData.points : [];
    const readoutHTML = points.length
      ? (activePointIndex >= 0 && points[activePointIndex]
        ? buildPointReadoutHTML(points[activePointIndex], seriesData.granularity || activeGranularity, seriesData.timezone || localTimeZone())
        : buildChartSummaryHTML(points))
      : '';
    const granularityButtons = GRANULARITIES.map(item =>
      `<button type="button" data-analytics-granularity="${item.id}" aria-pressed="${item.id === activeGranularity ? 'true' : 'false'}" ${adminBusy ? 'disabled' : ''}>${esc(t(item.label))}</button>`
    ).join('');

    adminHost.innerHTML = `
      <div class="analytics-admin-head">
        <h2 id="analytics-admin-title">${esc(t('Site views'))}</h2>
        <button class="button button-outline" type="button" data-analytics-refresh ${adminBusy || adminLoading || seriesLoading ? 'disabled' : ''}>${esc(t(adminLoading || seriesLoading ? 'Loading...' : 'Refresh'))}</button>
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
      <div class="analytics-chart-panel">
        <div class="analytics-chart-bar">
          <div class="analytics-granularity" role="group" aria-label="${esc(t('Chart granularity'))}">${granularityButtons}</div>
          <div class="analytics-chart-readout" data-analytics-readout aria-live="polite">${readoutHTML}</div>
        </div>
        <div class="analytics-chart-wrap">${renderChartBody()}</div>
      </div>
      <p class="analytics-admin-note">${esc(sinceText)} ${esc(t('Admin sessions are excluded.'))}</p>`}
    `;

    const refreshBtn = adminHost.querySelector('[data-analytics-refresh]');
    if (refreshBtn) refreshBtn.addEventListener('click', () => loadAdminAll());

    adminHost.querySelectorAll('[data-analytics-granularity]').forEach(btn => {
      btn.addEventListener('click', () => {
        const next = btn.dataset.analyticsGranularity;
        if (!next || next === activeGranularity) return;
        activeGranularity = next;
        activePointIndex = -1;
        loadAdminSeries(next);
      });
    });

    const chartWrap = adminHost.querySelector('.analytics-chart-wrap');
    if (chartWrap) {
      chartWrap.addEventListener('pointerleave', () => updateActivePoint(-1));
      chartWrap.querySelectorAll('[data-point-index]').forEach(hit => {
        const index = Number(hit.dataset.pointIndex);
        hit.addEventListener('pointerenter', () => updateActivePoint(index));
        hit.addEventListener('focus', () => updateActivePoint(index));
        hit.addEventListener('blur', () => {
          if (activePointIndex === index) updateActivePoint(-1);
        });
      });
    }
  }

  async function loadAdminSeries(granularity = activeGranularity) {
    if (!adminClientGetter) return;
    const client = adminClientGetter();
    if (!client) return;
    const reqId = ++seriesRequestId;
    seriesLoading = true;
    seriesError = '';
    renderAdminSection();
    try {
      const { data, error } = await client.rpc('portfolio_get_page_view_series', {
        p_granularity: granularity,
        p_tz: localTimeZone()
      });
      if (reqId !== seriesRequestId) return;
      if (error) {
        const missing = error.code === 'PGRST202' || error.code === '42883' ||
          /portfolio_get_page_view_series/i.test(error.message || '');
        seriesData = null;
        seriesError = missing
          ? t('Run the updated database/migrations/supabase-analytics.sql in Supabase SQL Editor to enable the views chart.')
          : (error.message || t('Could not load chart data.'));
      } else {
        seriesData = data && Array.isArray(data.points)
          ? data
          : { granularity, timezone: localTimeZone(), points: [] };
        activePointIndex = -1;
      }
    } catch {
      if (reqId !== seriesRequestId) return;
      seriesData = null;
      seriesError = t('Could not load chart data.');
    } finally {
      if (reqId === seriesRequestId) {
        seriesLoading = false;
        renderAdminSection();
      }
    }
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

  function loadAdminAll() {
    loadAdminStats();
    loadAdminSeries(activeGranularity);
  }

  function mountAdmin(container, getClient) {
    adminHost = container;
    adminClientGetter = getClient;
    renderAdminSection();
    loadAdminAll();
  }

  function setAdminBusy(value) {
    adminBusy = Boolean(value);
    const btn = adminHost?.querySelector('[data-analytics-refresh]');
    if (btn) btn.disabled = adminBusy || adminLoading || seriesLoading;
    adminHost?.querySelectorAll('[data-analytics-granularity]').forEach(el => {
      el.disabled = adminBusy;
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (!isAdminHash()) {
      setTimeout(recordVisit, 900);
    }
  });
  window.addEventListener('languagechange', renderAdminSection);

  return { mountAdmin, setAdminBusy, refresh: loadAdminAll };
})();

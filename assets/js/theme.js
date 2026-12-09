// Author: Jiaqi LI
(() => {
  const root = document.documentElement;
  const isLightHour = hour => hour >= 8 && hour < 20;
  let theme = isLightHour(new Date().getHours()) ? 'light' : 'dark';
  let manuallySelected = false;
  function apply() {
    root.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]').content = theme === 'light' ? '#fafaf8' : '#0b0b0b';
    const button = document.querySelector('#theme-toggle');
    if (!button) return;
    const sourceLabel = theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme';
    button.dataset.i18nAriaLabel = 'Dark theme';
    button.dataset.i18nTitle = sourceLabel;
    const label = window.siteI18n ? siteI18n.t('Dark theme') : 'Dark theme';
    button.setAttribute('aria-label', label);
    button.setAttribute('title', window.siteI18n ? siteI18n.t(sourceLabel) : sourceLabel);
    button.setAttribute('aria-pressed', String(theme === 'dark'));
    window.dispatchEvent(new Event('themechange'));
  }
  apply();
  async function applyVisitorTimeZone() {
    try {
      const response = await fetch('/api/theme-timezone', {cache:'no-store',signal:AbortSignal.timeout(4000)});
      if (!response.ok) throw new Error(`Timezone request failed (${response.status})`);
      const {timezone} = await response.json();
      if (!timezone) {
        console.warn('Visitor timezone unavailable; using device time.');
        return;
      }
      const hour = Number(new Intl.DateTimeFormat('en-GB', {
        timeZone:timezone,hour:'2-digit',hourCycle:'h23'
      }).format(new Date()));
      if (!Number.isInteger(hour) || hour < 0 || hour > 23) throw new Error('Invalid visitor time.');
      if (!manuallySelected) {
        theme = isLightHour(hour) ? 'light' : 'dark';
        apply();
      }
    } catch (error) {
      console.warn('Visitor timezone unavailable; using device time.',error);
    }
  }
  applyVisitorTimeZone();
  window.addEventListener('load', () => {
    const font = document.querySelector('#site-font');
    if (font) font.media = 'all';
  }, {once:true});
  document.addEventListener('DOMContentLoaded', () => {
    apply();
    document.querySelector('#theme-toggle').addEventListener('click', () => {
      manuallySelected = true;
      theme = theme === 'light' ? 'dark' : 'light';
      apply();
    });
  });
})();

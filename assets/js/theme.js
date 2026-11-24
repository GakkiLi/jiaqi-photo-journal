// Author: Jiaqi LI
(() => {
  const root = document.documentElement;
  let theme = 'light';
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
  document.addEventListener('DOMContentLoaded', () => {
    apply();
    document.querySelector('#theme-toggle').addEventListener('click', () => {
      theme = theme === 'light' ? 'dark' : 'light';
      apply();
    });
  });
})();

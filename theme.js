(() => {
  const key = 'jiaqi-photo-theme';
  const root = document.documentElement;
  let theme = 'dark';
  try {
    if (localStorage.getItem(key) === 'light') theme = 'light';
  } catch (error) {
    console.warn('Theme preference could not be read:', error);
  }
  function apply() {
    root.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]').content = theme === 'light' ? '#fafaf8' : '#0b0b0b';
    const button = document.querySelector('#theme-toggle');
    if (!button) return;
    const label = theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme';
    button.setAttribute('aria-label', label);
    button.setAttribute('title', label);
    button.setAttribute('aria-pressed', String(theme === 'light'));
  }
  apply();
  document.addEventListener('DOMContentLoaded', () => {
    apply();
    document.querySelector('#theme-toggle').addEventListener('click', () => {
      theme = theme === 'light' ? 'dark' : 'light';
      apply();
      try {
        localStorage.setItem(key, theme);
      } catch (error) {
        console.warn('Theme preference could not be saved:', error);
        const toast = document.querySelector('#toast');
        toast.textContent = 'Theme changed, but this browser could not save your preference.';
        toast.classList.add('visible');
        setTimeout(() => toast.classList.remove('visible'), 5000);
      }
    });
  });
})();

/**
 * themes.js — shared theme switcher
 * Reads/writes 'gameHubTheme' in localStorage.
 * Works on any page that includes this script and theme buttons with data-theme.
 */
(function () {
  const STORAGE_KEY = 'gameHubTheme';
  const DEFAULT     = 'dark-nucor';

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(STORAGE_KEY, theme);
    // Sync button states
    document.querySelectorAll('.theme-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.theme === theme);
    });
  }

  function init() {
    const saved = localStorage.getItem(STORAGE_KEY) || DEFAULT;
    applyTheme(saved);

    document.querySelectorAll('.theme-btn').forEach(btn => {
      btn.addEventListener('click', () => applyTheme(btn.dataset.theme));
    });
  }

  // Run after DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

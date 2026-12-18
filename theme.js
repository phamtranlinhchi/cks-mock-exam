(() => {
  const storageKey = 'cks-mock-v2-theme';
  const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
  const root = document.documentElement;
  let selectedTheme;

  try {
    const savedTheme = localStorage.getItem(storageKey);
    if (savedTheme === 'light' || savedTheme === 'dark') {
      selectedTheme = savedTheme;
    }
  } catch {
    // Some browsers block storage when opening local files.
  }

  const applyTheme = () => {
    root.dataset.theme =
      selectedTheme ?? (systemTheme.matches ? 'dark' : 'light');
  };

  applyTheme();

  document.addEventListener('DOMContentLoaded', () => {
    const toggle = document.getElementById('themeToggle');
    const syncToggle = () => {
      toggle.setAttribute('aria-checked', String(root.dataset.theme === 'dark'));
    };

    toggle.addEventListener('click', () => {
      selectedTheme = root.dataset.theme === 'dark' ? 'light' : 'dark';
      applyTheme();
      syncToggle();

      try {
        localStorage.setItem(storageKey, selectedTheme);
      } catch {
        // The choice still applies to the open page.
      }
    });

    systemTheme.addEventListener('change', () => {
      applyTheme();
      syncToggle();
    });

    syncToggle();
    toggle.hidden = false;
  }, { once: true });
})();

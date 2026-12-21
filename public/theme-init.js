(function () {
  try {
    var params = new URLSearchParams(window.location.search);
    var previewTheme = params.get('cms_preview') === '1' ? params.get('cms_theme') : null;
    var saved = previewTheme === 'dark' || previewTheme === 'light' ? previewTheme : localStorage.getItem('souq-theme');
    var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    if (saved === 'dark' || ((!saved || saved === 'system') && prefersDark)) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  } catch (e) {}
})();

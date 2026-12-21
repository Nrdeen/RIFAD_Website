export interface CmsPreviewParams {
  preview: boolean;
  lang: 'ar' | 'en' | null;
  theme: 'light' | 'dark' | null;
  at: string | null;
}

/**
 * Read once at bundle load: the router canonicalises the URL on first render, which would
 * otherwise drop the admin preview parameters before the CMS provider mounts.
 */
function capture(): CmsPreviewParams {
  if (typeof window === 'undefined') return { preview: false, lang: null, theme: null, at: null };
  const params = new URLSearchParams(window.location.search);
  const preview = params.get('cms_preview') === '1';
  const lang = params.get('cms_lang');
  const theme = params.get('cms_theme');
  return {
    preview,
    lang: preview && (lang === 'ar' || lang === 'en') ? lang : null,
    theme: preview && (theme === 'light' || theme === 'dark') ? theme : null,
    at: preview ? params.get('cms_at') : null,
  };
}

const captured = capture();

export function cmsPreviewParams(): CmsPreviewParams {
  return captured;
}

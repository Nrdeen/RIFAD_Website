import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createDefaultCommissionSettings } from '../commission';
import { useI18n } from '../i18n';
import { cmsApi } from './client';
import { shiftHex } from './color';
import { createDefaultCmsDocs } from './defaults';
import { resolveLink } from './links';
import { cmsPreviewParams } from './preview-params';
import {
  applyPlaceholders,
  ensureCompleteCmsDocs,
  pickText,
  placeholderContextFrom,
  resolveImageRef,
  type PlaceholderContext,
  type ResolvedImage,
} from './runtime';
import { setTranslationOverrides } from './translation-overrides';
import type { Bilingual, BrandingDoc, CmsDocs, CmsMediaPublic, CmsPublicConfig, ImageRef, ResponsiveDoc } from './types';

export function buildDefaultPublicConfig(): CmsPublicConfig {
  const s = createDefaultCommissionSettings();
  return {
    version: 'defaults',
    generatedAt: new Date(0).toISOString(),
    nextRefreshAt: null,
    preview: false,
    docs: createDefaultCmsDocs(),
    media: {},
    authoritative: {
      commissionRatePercent: s.commissionRatePercent,
      promoEnabled: s.promoEnabled,
      promoFreeDays: s.promoFreeDays,
      promoFreeListingsCount: s.promoFreeListingsCount,
      featuredWeeklyPriceSar: s.featuredWeeklyPriceSar,
    },
  };
}

interface CmsContextValue {
  config: CmsPublicConfig;
  docs: CmsDocs;
  media: Record<string, CmsMediaPublic>;
  isPreview: boolean;
  nowMs: number;
  placeholders: PlaceholderContext;
  /** Bilingual text in the current language with authoritative placeholders applied. */
  text: (value: Bilingual | undefined | null, fallback?: string) => string;
  image: (ref: ImageRef | undefined | null) => ResolvedImage | null;
  refresh: () => void;
}

const FALLBACK = buildDefaultPublicConfig();

const CmsContext = createContext<CmsContextValue>({
  config: FALLBACK,
  docs: FALLBACK.docs,
  media: {},
  isPreview: false,
  nowMs: Date.now(),
  placeholders: placeholderContextFrom(FALLBACK, 'ar'),
  text: (value) => (value ? value.ar || value.en : ''),
  image: () => null,
  refresh: () => {},
});

export function isCmsPreviewRequested(): boolean {
  return cmsPreviewParams().preview;
}

const DEFAULT_COLORS_EMPTY = (b: BrandingDoc) => Object.values(b.colors).every((v) => !v);

function brandingCss(branding: BrandingDoc, responsive: ResponsiveDoc): string {
  const c = branding.colors;
  const light: string[] = [];
  const dark: string[] = [];
  if (c.primary) light.push(`--color-green:${c.primary}`, `--color-green-hover:${shiftHex(c.primary, -0.18)}`);
  if (c.primaryDark) dark.push(`--color-green:${c.primaryDark}`, `--color-green-hover:${shiftHex(c.primaryDark, 0.12)}`);
  if (c.secondary) light.push(`--color-green-ink:${c.secondary}`, `--color-gold-hover:${c.secondary}`);
  if (c.gold) {
    light.push(`--color-gold:${c.gold}`);
    dark.push(`--color-gold:${c.gold}`);
  }
  if (c.canvas) light.push(`--color-canvas:${c.canvas}`);
  if (c.canvasDark) dark.push(`--color-canvas:${c.canvasDark}`);
  if (c.surface) light.push(`--color-surface:${c.surface}`);
  if (c.surfaceDark) dark.push(`--color-surface:${c.surfaceDark}`);
  if (c.footer) light.push(`--color-footer:${c.footer}`);
  if (c.iconLight) light.push(`--rifad-cms-icon:${c.iconLight}`);
  if (c.iconDark) dark.push(`--rifad-cms-icon:${c.iconDark}`);
  let css = '';
  if (light.length) css += `html:root{${light.join(';')}}`;
  if (dark.length) css += `html.dark{${dark.join(';')}}`;
  if (c.cardHoverBorder) {
    css +=
      `@media (hover:hover) and (pointer:fine){html .rifad-card-hover:hover,html.dark .rifad-card-hover:hover{border-color:${c.cardHoverBorder} !important}}` +
      `@media (hover:none),(pointer:coarse){html .rifad-card-hover:active,html.dark .rifad-card-hover:active{border-color:${c.cardHoverBorder} !important}}`;
  }
  const fonts: Record<string, string> = {
    'ibm-plex': '"IBM Plex Sans Arabic", "Tajawal", "Segoe UI", Tahoma, sans-serif',
    cairo: '"Cairo", "Tajawal", "Segoe UI", Tahoma, sans-serif',
  };
  if (fonts[branding.typography]) {
    css += `html[data-rifad-public] body,html[data-rifad-public] :where(h1,h2,h3,h4,h5,h6,p,a,button,input,select,textarea,label,li,span,div,.font-display):not(.font-mono):not(code):not(pre){font-family:${fonts[branding.typography]} !important}`;
  }
  if (branding.radius === 'sharp') {
    css += `html[data-rifad-public] :is(main,header,footer) :is(.rounded-lg,.rounded-xl,.rounded-2xl,.rounded-3xl){border-radius:6px !important}`;
  } else if (branding.radius === 'pill') {
    css += `html[data-rifad-public] :is(main,header,footer) :is(button,a):is(.rounded-lg,.rounded-xl){border-radius:9999px !important}`;
  }
  if (responsive.mobileTypography === 'comfortable') {
    css += `@media (max-width:767px){html[data-rifad-public] main :is(p,li){line-height:1.85 !important;letter-spacing:0.005em}}`;
  }
  return css;
}

function setLinkHref(rel: string, href: string, original: Map<Element, string>) {
  document.head.querySelectorAll(`link[rel="${rel}"]`).forEach((el) => {
    if (!original.has(el)) original.set(el, el.getAttribute('href') || '');
    el.setAttribute('href', href);
  });
}

export function CmsProvider({
  initialConfig,
  canPreview,
  publicSurface,
  children,
}: {
  initialConfig?: CmsPublicConfig | null;
  canPreview: boolean;
  /** False on the admin dashboard, where public typography/radius presets must not apply. */
  publicSurface: boolean;
  children: ReactNode;
}) {
  const { lang } = useI18n();
  const [published, setPublished] = useState<CmsPublicConfig>(() => initialConfig || FALLBACK);
  const [preview, setPreview] = useState<CmsPublicConfig | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const etagRef = useRef<string | null>(initialConfig ? `"cms-${initialConfig.version}"` : null);
  const lastCheckRef = useRef(Date.now());
  const originalLinks = useRef(new Map<Element, string>());

  useEffect(() => {
    if (initialConfig && initialConfig.version !== published.version) {
      setPublished(initialConfig);
      etagRef.current = `"cms-${initialConfig.version}"`;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialConfig]);

  const refresh = useCallback(() => {
    lastCheckRef.current = Date.now();
    void cmsApi
      .publicConfig(etagRef.current || undefined)
      .then(({ config, etag }) => {
        if (config) {
          setPublished(config);
          etagRef.current = etag;
        }
        setNowMs(Date.now());
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!canPreview || !isCmsPreviewRequested()) return;
    const at = cmsPreviewParams().at || undefined;
    void cmsApi
      .preview(at)
      .then(({ config }) => setPreview(config))
      .catch(() => setPreview(null));
  }, [canPreview]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastCheckRef.current > 60_000) refresh();
    };
    const onRefresh = () => refresh();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('rifad:cms-refresh', onRefresh);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('rifad:cms-refresh', onRefresh);
    };
  }, [refresh]);

  const active = preview || published;
  const completeDocs = useMemo(() => ensureCompleteCmsDocs(active.docs), [active.docs]);

  useEffect(() => {
    const boundary = active.nextRefreshAt ? Date.parse(active.nextRefreshAt) : Number.NaN;
    const delay = Number.isFinite(boundary) ? Math.max(1000, boundary - Date.now() + 500) : 10 * 60_000;
    const timer = window.setTimeout(() => {
      setNowMs(Date.now());
      if (!preview) refresh();
    }, Math.min(delay, 10 * 60_000));
    return () => window.clearTimeout(timer);
  }, [active.nextRefreshAt, nowMs, preview, refresh]);

  useEffect(() => {
    setTranslationOverrides(active.docs.translations.overrides);
  }, [active.docs.translations]);

  useEffect(() => {
    const root = document.documentElement;
    if (publicSurface) root.setAttribute('data-rifad-public', '');
    else root.removeAttribute('data-rifad-public');
    const branding = active.docs.branding;
    const responsive = active.docs.responsive;
    const css =
      DEFAULT_COLORS_EMPTY(branding) &&
      branding.typography === 'tajawal' &&
      branding.radius === 'rounded' &&
      responsive.mobileTypography === 'standard'
        ? ''
        : brandingCss(branding, responsive);
    let style = document.getElementById('rifad-cms-brand') as HTMLStyleElement | null;
    if (css) {
      if (!style) {
        style = document.createElement('style');
        style.id = 'rifad-cms-brand';
        document.head.appendChild(style);
      }
      if (style.textContent !== css) style.textContent = css;
    } else {
      style?.remove();
    }
    const media = active.media;
    const favicon = resolveImageRef(branding.favicon, media);
    const apple = resolveImageRef(branding.appleTouchIcon, media);
    if (favicon?.mediaId) setLinkHref('icon', favicon.src, originalLinks.current);
    if (apple?.mediaId) setLinkHref('apple-touch-icon', apple.src, originalLinks.current);
    if (!favicon?.mediaId || !apple?.mediaId) {
      for (const [el, href] of originalLinks.current) {
        const rel = el.getAttribute('rel');
        if ((rel === 'icon' && !favicon?.mediaId) || (rel === 'apple-touch-icon' && !apple?.mediaId)) el.setAttribute('href', href);
      }
    }
    const themeMetas = document.head.querySelectorAll('meta[name="theme-color"]');
    themeMetas.forEach((meta) => {
      const isDark = (meta.getAttribute('media') || '').includes('dark');
      meta.setAttribute('content', isDark ? branding.themeColorDark : branding.themeColorLight);
    });
  }, [active.docs.branding, active.docs.responsive, active.media, publicSurface]);

  const placeholders = useMemo(() => placeholderContextFrom(active, lang), [active, lang]);
  const text = useCallback(
    (value: Bilingual | undefined | null, fallback = '') => {
      const picked = pickText(value, lang);
      return applyPlaceholders(picked || fallback, placeholders);
    },
    [lang, placeholders]
  );
  const image = useCallback((ref: ImageRef | undefined | null) => resolveImageRef(ref, active.media), [active.media]);

  const value = useMemo<CmsContextValue>(
    () => ({
      config: { ...active, docs: completeDocs },
      docs: completeDocs,
      media: active.media,
      isPreview: Boolean(preview),
      nowMs,
      placeholders,
      text,
      image,
      refresh,
    }),
    [active, preview, completeDocs, nowMs, placeholders, text, image, refresh]
  );

  return (
    <CmsContext.Provider value={value}>
      {children}
      {preview && <CmsPreviewBadge />}
    </CmsContext.Provider>
  );
}

function CmsPreviewBadge() {
  const { isEn } = useI18n();
  const exit = () => {
    const url = new URL(window.location.href);
    for (const key of ['cms_preview', 'cms_lang', 'cms_theme', 'cms_at']) url.searchParams.delete(key);
    window.location.href = url.toString();
  };
  return (
    <div
      role="status"
      data-testid="cms-preview-badge"
      className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] start-3 z-[60] flex items-center gap-2 rounded-full border border-[#C79A54]/50 bg-[#291E14]/92 px-3 py-1.5 text-[11px] font-bold text-[#F5EFE4] shadow-lg backdrop-blur-sm md:bottom-4"
    >
      <span className="h-2 w-2 rounded-full bg-[#E4B862]" aria-hidden="true" />
      <span>{isEn ? 'Draft preview — not published' : 'معاينة المسودة — غير منشورة'}</span>
      <button type="button" onClick={exit} className="cursor-pointer rounded-full border border-white/25 px-2 py-0.5 text-[10.5px] hover:bg-white/10">
        {isEn ? 'Exit' : 'خروج'}
      </button>
    </div>
  );
}

export function useCms() {
  return useContext(CmsContext);
}

/** Navigates a validated CMS link target; internal routes stay inside the SPA router. */
export function useCmsNavigate() {
  return useCallback((target: string | undefined | null) => {
    const resolved = resolveLink(target);
    if (resolved.kind === 'internal') {
      window.dispatchEvent(new CustomEvent('rifad:navigate', { detail: { href: resolved.href } }));
    } else if (resolved.kind === 'external') {
      window.open(resolved.href, '_blank', 'noopener,noreferrer');
    } else if (resolved.kind === 'action') {
      window.dispatchEvent(new CustomEvent('rifad:cms-action', { detail: { action: resolved.action } }));
    }
  }, []);
}

import { BRAND, brandPageTitle } from './brand';
import type { AppRoute } from './router';
import { routeToUrl } from './router';
import type { Language } from './i18n';
import { PAGE_TO_SEO_KEY, resolveCmsSeo } from './cms/seo';
import type { SeoDoc } from './cms/types';

export interface SeoHeadState {
  title: string;
  description: string;
  canonicalPath: string;
  robots?: string;
  ogType?: string;
  ogTitle?: string;
  ogDescription?: string;
  ogImage?: string;
  jsonLd?: Record<string, unknown> | null;
}

/** Published owner SEO settings; absent → the built-in head output. */
export interface CmsSeoInput {
  seo: SeoDoc;
  resolveImage: (ref: string) => string | undefined;
}

const META_DESC_MAX = 160;

function truncate(s: string, max: number): string {
  const t = s.trim();
  if (t.length <= max) return t;
  return `${t.slice(0, max - 1)}…`;
}

function upsertMeta(name: string, content: string, attr: 'name' | 'property' = 'name') {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector(`meta[${attr}="${name}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, name);
    document.head.appendChild(el);
  }
  el.content = content;
}

function upsertLink(rel: string, href: string) {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector(`link[rel="${rel}"]`) as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement('link');
    el.rel = rel;
    document.head.appendChild(el);
  }
  el.href = href;
}

function upsertJsonLd(data: Record<string, unknown> | null) {
  if (typeof document === 'undefined') return;
  const id = 'rifad-jsonld-primary';
  const existing = document.getElementById(id);
  if (!data) {
    existing?.remove();
    return;
  }
  const script = (existing || document.createElement('script')) as HTMLScriptElement;
  script.id = id;
  script.type = 'application/ld+json';
  script.textContent = JSON.stringify(data).replace(/</g, '\\u003c');
  if (!existing) document.head.appendChild(script);
}

export function applySeoHead(state: SeoHeadState, lang: Language) {
  if (typeof document === 'undefined') return;
  const origin = window.location.origin;
  const canonical = `${origin}${state.canonicalPath.startsWith('/') ? state.canonicalPath : `/${state.canonicalPath}`}`;
  document.title = state.title;
  upsertMeta('description', state.description);
  upsertLink('canonical', canonical);
  upsertMeta('og:title', state.ogTitle || state.title, 'property');
  upsertMeta('og:description', state.ogDescription || state.description, 'property');
  if (state.ogImage) {
    const ogImage = state.ogImage.startsWith('/') ? `${origin}${state.ogImage}` : state.ogImage;
    upsertMeta('og:image', ogImage, 'property');
    upsertMeta('twitter:image', ogImage);
  }
  upsertMeta('og:type', state.ogType || 'website', 'property');
  upsertMeta('og:url', canonical, 'property');
  upsertMeta('og:locale', lang === 'en' ? 'en_SA' : 'ar_SA', 'property');
  if (state.robots) upsertMeta('robots', state.robots);
  else {
    const robots = document.head.querySelector('meta[name="robots"]');
    robots?.remove();
  }
  upsertJsonLd(state.jsonLd ?? null);
}

const PAGE_COPY: Record<string, { ar: { title: string; desc: string }; en: { title: string; desc: string } }> = {
  home: {
    ar: { title: brandPageTitle('ar'), desc: `${BRAND.nameAr} — ${BRAND.taglineAr} في المملكة: إعلانات مواشي، مربون موثقون، وأدوات السوق.` },
    en: { title: brandPageTitle('en'), desc: `${BRAND.nameEn} — ${BRAND.taglineEn} in Saudi Arabia: livestock listings, verified breeders, and marketplace tools.` },
  },
  listings: {
    ar: { title: `إعلانات المواشي | ${BRAND.nameAr}`, desc: 'تصفح إعلانات الحلال المنشورة مع فلاتر السلالة والمنطقة والسعر.' },
    en: { title: `Livestock listings | ${BRAND.nameEn}`, desc: 'Browse published livestock listings with breed, region, and price filters.' },
  },
  dashboard: {
    ar: { title: `لوحة التحكم | ${BRAND.nameAr}`, desc: 'منطقة خاصة للعضو.' },
    en: { title: `Dashboard | ${BRAND.nameEn}`, desc: 'Private member area.' },
  },
  admin: {
    ar: { title: `الإدارة | ${BRAND.nameAr}`, desc: 'منطقة إدارية خاصة.' },
    en: { title: `Admin | ${BRAND.nameEn}`, desc: 'Private admin area.' },
  },
};

function privateRobots(): string {
  return 'noindex, nofollow';
}

export function buildSeoHeadFromRoute(
  route: AppRoute,
  lang: Language,
  listing?: { id: string; title: string; description?: string; city?: string; breedName?: string; priceAmount?: number } | null,
  cms?: CmsSeoInput | null
): SeoHeadState {
  const path = routeToUrl(route);
  const loc = lang === 'en' ? 'en' : 'ar';

  if (route.page === 'detail' && listing) {
    const title = `${listing.title} | ${lang === 'en' ? BRAND.nameEn : BRAND.nameAr}`;
    const desc = truncate(
      [listing.title, listing.breedName, listing.city, listing.priceAmount != null ? `${listing.priceAmount} SAR` : '']
        .filter(Boolean)
        .join(' · '),
      META_DESC_MAX
    );
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const productUrl = origin ? `${origin}${path}` : path;
    return {
      title,
      description: desc,
      canonicalPath: path,
      ogType: 'product',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: listing.title,
        description: desc,
        url: productUrl,
        ...(listing.priceAmount != null
          ? {
              offers: {
                '@type': 'Offer',
                priceCurrency: 'SAR',
                price: String(listing.priceAmount),
                availability: 'https://schema.org/InStock',
              },
            }
          : {}),
      },
    };
  }

  if (route.page === 'admin' || route.page === 'dashboard' || route.page === 'messages' || route.page === 'login') {
    const copy = PAGE_COPY[route.page] || PAGE_COPY.home;
    return {
      title: copy[loc].title,
      description: copy[loc].desc,
      canonicalPath: path,
      robots: privateRobots(),
      jsonLd: null,
    };
  }

  const websiteJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: lang === 'en' ? BRAND.nameEn : BRAND.nameAr,
    url: typeof window !== 'undefined' ? `${window.location.origin}/` : '/',
  };

  const seoKey = PAGE_TO_SEO_KEY[route.page];
  if (cms && seoKey) {
    const resolved = resolveCmsSeo(seoKey, loc, cms.seo);
    const customCanonical = cms.seo.pages?.[seoKey]?.canonicalPath;
    return {
      title: resolved.title,
      description: truncate(resolved.description, META_DESC_MAX),
      canonicalPath: customCanonical || path,
      robots: resolved.index ? undefined : 'noindex, follow',
      ogTitle: resolved.ogTitle,
      ogDescription: resolved.ogDescription,
      ogImage: resolved.ogImageRef ? cms.resolveImage(resolved.ogImageRef) : undefined,
      jsonLd: websiteJsonLd,
    };
  }

  const key = PAGE_COPY[route.page] ? route.page : 'home';
  const copy = PAGE_COPY[key] || PAGE_COPY.home;
  return {
    title: copy[loc].title,
    description: copy[loc].desc,
    canonicalPath: path,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: lang === 'en' ? BRAND.nameEn : BRAND.nameAr,
      url: typeof window !== 'undefined' ? `${window.location.origin}/` : '/',
    },
  };
}
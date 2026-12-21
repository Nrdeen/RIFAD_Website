import { BRAND, brandPageTitle } from '../brand';
import { SEO_PAGE_PATHS } from './defaults';
import { pickStrict } from './runtime';
import type { SeoDoc, SeoPageKey } from './types';

type Lang = 'ar' | 'en';

/** Route page → SEO settings key (private/admin pages are intentionally absent and always noindex). */
export const PAGE_TO_SEO_KEY: Partial<Record<string, SeoPageKey>> = {
  home: 'home',
  listings: 'listings',
  breeders: 'breeders',
  breeds: 'breeds',
  services: 'services',
  pricing: 'pricing',
  commission: 'commission',
  occasions: 'occasions',
  how: 'how',
  help: 'help',
  about: 'about',
  rules: 'rules',
  privacy: 'privacy',
  terms: 'terms',
  contact: 'contact',
  weights: 'weights',
  gestation: 'gestation',
  feast: 'feast',
  transport: 'transport',
  feed: 'feed',
};

const BUILTIN: Partial<Record<SeoPageKey, Record<Lang, { title: string; desc: string }>>> = {
  home: {
    ar: {
      title: brandPageTitle('ar'),
      desc: `${BRAND.nameAr} — ${BRAND.taglineAr} في المملكة: إعلانات مواشي، مربون موثقون، وأدوات السوق.`,
    },
    en: {
      title: brandPageTitle('en'),
      desc: `${BRAND.nameEn} — ${BRAND.taglineEn} in Saudi Arabia: livestock listings, verified breeders, and marketplace tools.`,
    },
  },
  listings: {
    ar: { title: `إعلانات المواشي | ${BRAND.nameAr}`, desc: 'تصفح إعلانات الحلال المنشورة مع فلاتر السلالة والمنطقة والسعر.' },
    en: { title: `Livestock listings | ${BRAND.nameEn}`, desc: 'Browse published livestock listings with breed, region, and price filters.' },
  },
};

export function builtinSeoCopy(key: SeoPageKey, lang: Lang) {
  return (BUILTIN[key] || BUILTIN.home)![lang];
}

export interface ResolvedSeo {
  title: string;
  description: string;
  ogTitle: string;
  ogDescription: string;
  ogImageRef: string;
  canonicalPath: string;
  index: boolean;
}

/** Owner SEO settings with built-in fallbacks (identical to the approved head output when unset). */
export function resolveCmsSeo(key: SeoPageKey, lang: Lang, seo?: SeoDoc | null): ResolvedSeo {
  const builtin = builtinSeoCopy(key, lang);
  const page = seo?.pages?.[key];
  const hasBuiltin = Boolean(BUILTIN[key]);
  const title = pickStrict(page?.title, lang) || builtin.title;
  const description =
    pickStrict(page?.description, lang) ||
    (hasBuiltin ? builtin.desc : pickStrict(seo?.global?.defaultDescription, lang) || builtin.desc);
  return {
    title,
    description,
    ogTitle: pickStrict(page?.ogTitle, lang) || title,
    ogDescription: pickStrict(page?.ogDescription, lang) || description,
    ogImageRef: page?.ogImage || seo?.global?.ogImage || '',
    canonicalPath: page?.canonicalPath || SEO_PAGE_PATHS[key],
    index: page?.index !== false,
  };
}

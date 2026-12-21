import { BUILTIN_ASSETS, mediaIdFromRef } from './assets';
import { createDefaultDoc } from './defaults';
import { isHelpItemLive } from './help-center';
import type { HelpCenterDoc } from './types';
import { CMS_DOC_KEYS } from './types';
import type {
  AnnouncementsDoc,
  Bilingual,
  BilingualList,
  CmsAnnouncement,
  CmsDocs,
  CmsHeroSlide,
  CmsHomeSection,
  CmsMediaPublic,
  CmsPublicConfig,
  DeviceKey,
  ImageRef,
  PageNoticeCms,
  ResponsiveImageSet,
} from './types';

export type Lang = 'ar' | 'en';

/** Current-language text; empty English falls back to Arabic (approved behaviour for Arabic-only copy). */
export function pickText(value: Bilingual | undefined | null, lang: Lang): string {
  if (!value) return '';
  if (lang === 'en') return value.en || value.ar || '';
  return value.ar || value.en || '';
}

/** Current-language text without cross-language fallback (for fields shown only when translated). */
export function pickStrict(value: Bilingual | undefined | null, lang: Lang): string {
  return value ? value[lang] || '' : '';
}

export function pickList(value: BilingualList | undefined | null, lang: Lang): string[] {
  if (!value) return [];
  if (lang === 'en') return value.en.length ? value.en : value.ar;
  return value.ar.length ? value.ar : value.en;
}

export interface PlaceholderContext {
  commissionRatePercent: number;
  promoFreeDays: number;
  promoFreeListingsCount: number;
  featuredWeeklyPriceSar: number;
  phone: string;
  whatsapp: string;
  email: string;
  siteName: string;
}

function formatNumber(n: number): string {
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100);
}

/** Substitutes authoritative values so marketing copy can never drift from real financial settings. */
export function applyPlaceholders(text: string, ctx: PlaceholderContext | null | undefined): string {
  if (!text || !ctx || !text.includes('{{')) return text;
  return text.replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (match, name: string) => {
    switch (name) {
      case 'commission_rate':
        return formatNumber(ctx.commissionRatePercent);
      case 'promo_days':
        return formatNumber(ctx.promoFreeDays);
      case 'promo_sales':
        return formatNumber(ctx.promoFreeListingsCount);
      case 'boost_week_price':
        return formatNumber(ctx.featuredWeeklyPriceSar);
      case 'phone':
        return ctx.phone;
      case 'whatsapp':
        return ctx.whatsapp;
      case 'email':
        return ctx.email;
      case 'site_name':
        return ctx.siteName;
      default:
        return match;
    }
  });
}

export function placeholderContextFrom(config: Pick<CmsPublicConfig, 'docs' | 'authoritative'>, lang: Lang): PlaceholderContext {
  const contact = config.docs.contact;
  return {
    commissionRatePercent: config.authoritative.commissionRatePercent,
    promoFreeDays: config.authoritative.promoFreeDays,
    promoFreeListingsCount: config.authoritative.promoFreeListingsCount,
    featuredWeeklyPriceSar: config.authoritative.featuredWeeklyPriceSar,
    phone: contact.phoneDisplay || contact.phone,
    whatsapp: contact.whatsapp,
    email: contact.email,
    siteName: pickText(config.docs.branding.name, lang),
  };
}

export function isWithinWindow(item: { startAt: string | null; endAt: string | null }, nowMs: number): boolean {
  if (item.startAt && Date.parse(item.startAt) > nowMs) return false;
  if (item.endAt && Date.parse(item.endAt) <= nowMs) return false;
  return true;
}

function nextBoundary(items: Array<{ startAt: string | null; endAt: string | null }>, nowMs: number): number | null {
  let next: number | null = null;
  for (const it of items) {
    for (const v of [it.startAt, it.endAt]) {
      if (!v) continue;
      const t = Date.parse(v);
      if (t > nowMs && (next === null || t < next)) next = t;
    }
  }
  return next;
}

export function isAnnouncementLive(a: CmsAnnouncement, nowMs: number): boolean {
  return a.status === 'active' && a.enabled && isWithinWindow(a, nowMs);
}

export function isSlideLive(s: CmsHeroSlide, nowMs: number): boolean {
  return s.status === 'active' && s.visible && isWithinWindow(s, nowMs);
}

export function isSectionLive(s: CmsHomeSection, nowMs: number): boolean {
  return s.visible && isWithinWindow(s, nowMs);
}

export function isNoticeLive(n: PageNoticeCms, nowMs: number): boolean {
  return n.status === 'active' && n.enabled && isWithinWindow(n, nowMs);
}

/** Announcements for a page, highest priority first (array order breaks ties). */
export function announcementsForPage(doc: AnnouncementsDoc, page: string, nowMs: number): CmsAnnouncement[] {
  return doc.items
    .map((a, idx) => ({ a, idx }))
    .filter(({ a }) => isAnnouncementLive(a, nowMs) && (a.pages === 'all' || a.pages.includes(page)))
    .sort((x, y) => y.a.priority - x.a.priority || x.idx - y.idx)
    .map(({ a }) => a);
}

/** Per device, the single top announcement; returns the union with the devices each one is shown on. */
export function announcementsByDevice(
  doc: AnnouncementsDoc,
  page: string,
  nowMs: number
): Array<{ announcement: CmsAnnouncement; devices: DeviceKey[] }> {
  const ordered = announcementsForPage(doc, page, nowMs);
  const result = new Map<string, { announcement: CmsAnnouncement; devices: DeviceKey[] }>();
  for (const device of ['mobile', 'tablet', 'desktop'] as DeviceKey[]) {
    const top = ordered.find((a) => a.devices[device]);
    if (!top) continue;
    const entry = result.get(top.id) || { announcement: top, devices: [] };
    entry.devices.push(device);
    result.set(top.id, entry);
  }
  return Array.from(result.values());
}

/**
 * Prepares the public payload: drops archived, disabled and out-of-window items so scheduled or
 * expired campaign content never reaches anonymous visitors, and reports the next time the
 * payload changes on its own.
 */
function filterHelpCenterForPublic(doc: HelpCenterDoc, nowMs: number): HelpCenterDoc {
  return {
    ...doc,
    articles: doc.articles.filter((a) => isHelpItemLive(a.status, a.scheduledAt, nowMs)),
    faqs: doc.faqs.filter((f) => isHelpItemLive(f.status, f.scheduledAt, nowMs)),
  };
}

export function filterPublishedForPublic(docs: CmsDocs, nowMs: number): { docs: CmsDocs; nextRefreshAt: string | null } {
  const timed: Array<{ startAt: string | null; endAt: string | null }> = [
    ...docs.announcements.items.filter((a) => a.status === 'active' && a.enabled),
    ...docs.homeHero.slides.filter((s) => s.status === 'active' && s.visible),
    ...docs.homeSections.sections.filter((s) => s.visible),
    ...docs.pages.notices.filter((n) => n.status === 'active' && n.enabled),
  ];
  const next = nextBoundary(timed, nowMs);
  const out: CmsDocs = {
    ...docs,
    announcements: { items: docs.announcements.items.filter((a) => isAnnouncementLive(a, nowMs)) },
    homeHero: { ...docs.homeHero, slides: docs.homeHero.slides.filter((s) => isSlideLive(s, nowMs)) },
    homeSections: {
      sections: docs.homeSections.sections.map((s) => (isSectionLive(s, nowMs) ? s : { ...s, visible: false })),
    },
    pages: { ...docs.pages, notices: docs.pages.notices.filter((n) => isNoticeLive(n, nowMs)) },
    helpCenter: filterHelpCenterForPublic(docs.helpCenter, nowMs),
  };
  return { docs: out, nextRefreshAt: next === null ? null : new Date(next).toISOString() };
}

export interface ResolvedImage {
  src: string;
  srcSet?: string;
  fallbackSrc?: string;
  width: number;
  height: number;
  builtinKey?: string;
  mediaId?: string;
}

export function resolveImageRef(ref: ImageRef | undefined | null, media: Record<string, CmsMediaPublic> | undefined): ResolvedImage | null {
  if (!ref) return null;
  if (ref.startsWith('asset:')) {
    const asset = BUILTIN_ASSETS[ref.slice(6)];
    if (!asset) return null;
    return {
      src: asset.src,
      srcSet: asset.srcSet,
      fallbackSrc: asset.fallbackSrc,
      width: asset.width,
      height: asset.height,
      builtinKey: asset.key,
    };
  }
  const id = mediaIdFromRef(ref);
  if (!id) return null;
  const m = media?.[id];
  if (!m) return null;
  const variants = m.variants.filter((v) => v.width < m.width).sort((a, b) => a.width - b.width);
  return {
    src: m.url,
    srcSet: variants.length ? [...variants.map((v) => `${v.url} ${v.width}w`), `${m.url} ${m.width}w`].join(', ') : undefined,
    width: m.width,
    height: m.height,
    mediaId: id,
  };
}

/** Most specific image for a device/theme: e.g. mobileDark → mobile → desktopDark → desktop. */
export function pickResponsiveRef(set: ResponsiveImageSet, device: DeviceKey, dark: boolean): ImageRef {
  const chain: Array<keyof ResponsiveImageSet> = [];
  if (device === 'mobile') {
    if (dark) chain.push('mobileDark');
    chain.push('mobile');
    if (dark) chain.push('tabletDark');
    chain.push('tablet');
  } else if (device === 'tablet') {
    if (dark) chain.push('tabletDark');
    chain.push('tablet');
  }
  if (dark) chain.push('desktopDark');
  chain.push('desktop');
  for (const key of chain) if (set[key]) return set[key];
  return '';
}

export function focalToPosition(f: { x: number; y: number } | undefined): string {
  if (!f) return '50% 50%';
  return `${Math.max(0, Math.min(100, f.x))}% ${Math.max(0, Math.min(100, f.y))}%`;
}

export function deviceVisibilityClass(devices: { mobile: boolean; tablet: boolean; desktop: boolean }): string {
  const classes: string[] = [];
  if (!devices.mobile) classes.push('max-md:hidden');
  if (!devices.tablet) classes.push('md:max-lg:hidden');
  if (!devices.desktop) classes.push('lg:hidden');
  return classes.join(' ');
}

/** Fills missing CMS document keys after API/bootstrap upgrades (e.g. new `showcases` doc on older caches). */
export function ensureCompleteCmsDocs(partial: CmsDocs | Partial<CmsDocs>): CmsDocs {
  const out = { ...partial } as CmsDocs;
  for (const key of CMS_DOC_KEYS) {
    if ((out as Record<string, unknown>)[key] == null) {
      (out as Record<string, unknown>)[key] = createDefaultDoc(key);
    }
  }
  return out;
}

import {
  createDefaultSiteCustomization,
  mergeSiteCustomization,
  type EditablePageBannerKey,
  type SiteCustomizationConfig,
} from '../site-customization';
import { createDefaultDoc, INNER_BANNER_EFFECTIVE_COPY } from './defaults';
import type { CmsDocKey, CmsDocMap, CmsDocs, HomeBuiltinSection, InnerBannerPageKey } from './types';

/**
 * Bridges the legacy single-file design studio (`data/site-customization.json`) and the CMS.
 * Only owner-customized legacy values (those differing from legacy defaults) are imported, and only
 * when the CMS has no published document of its own — so nothing visible changes and nothing is overwritten.
 */

const LEGACY_TARGET_PATHS: Record<string, string> = {
  listings: '/listings',
  pricing: '/pricing',
  add: '/add',
  occasions: '/occasions',
  contact: '/contact',
  breeds: '/breeds',
};

const BANNER_KEY_MAP: Partial<Record<EditablePageBannerKey, InnerBannerPageKey>> = {
  listings: undefined,
  breeds: 'breeds',
  occasions: 'occasions',
  pricing: 'pricing',
  commission: 'commission',
  services: 'services',
  breeders: undefined,
  'how-it-works': 'how-it-works',
  help: 'help',
  contact: 'contact',
};

const VISIBILITY_MAP: Array<[keyof SiteCustomizationConfig['visibility'], HomeBuiltinSection]> = [
  ['showCategoriesSection', 'categories'],
  ['showLatestListingsSection', 'latestListings'],
  ['showActivityTicker', 'activityTicker'],
  ['showHowItWorksSection', 'howItWorks'],
  ['showPriceIndexSection', 'priceIndex'],
  ['showBoostSpotlight', 'boostSpotlight'],
  ['showDualAction', 'dualAction'],
  ['showPackagesSection', 'packages'],
  ['showFaqSection', 'faq'],
];

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Returns CMS documents carrying the owner's legacy customizations (empty object when none). */
export function legacyToCmsDocs(raw: unknown): Partial<CmsDocs> {
  if (!raw || typeof raw !== 'object') return {};
  const legacy = mergeSiteCustomization(raw as Partial<SiteCustomizationConfig>);
  const def = createDefaultSiteCustomization();
  const out: Partial<CmsDocs> = {};

  if (!same(legacy.announcementBar, def.announcementBar)) {
    const doc = createDefaultDoc('announcements');
    const bar = legacy.announcementBar;
    const item = doc.items[0];
    item.enabled = bar.enabled;
    item.headline = { ar: bar.headlineAr || bar.textAr || item.headline.ar, en: bar.headlineEn || item.headline.en };
    item.description = { ar: bar.descriptionAr || item.description.ar, en: bar.descriptionEn || item.description.en };
    item.ctaLabel = { ar: bar.ctaLabelAr, en: bar.ctaLabelEn };
    item.ctaTarget = bar.ctaTarget === 'commission' ? 'action:promo-offer' : LEGACY_TARGET_PATHS[bar.ctaTarget] || item.ctaTarget;
    item.tone = bar.tone;
    out.announcements = doc;
  }

  const sectionsChanged = !same(legacy.sections, def.sections);
  const visibilityChanged = !same(legacy.visibility, def.visibility);
  if (sectionsChanged || visibilityChanged) {
    const doc = createDefaultDoc('homeSections');
    const find = (b: HomeBuiltinSection) => doc.sections.find((s) => s.builtin === b)!;
    const setAr = (b: HomeBuiltinSection, field: 'eyebrow' | 'title' | 'subtitle', value: string, defValue: string) => {
      if (value && value !== defValue) find(b)[field] = { ar: value, en: '' };
    };
    const ls = legacy.sections;
    const ds = def.sections;
    setAr('categories', 'eyebrow', ls.categories.eyebrowAr, ds.categories.eyebrowAr);
    setAr('categories', 'title', ls.categories.titleAr, ds.categories.titleAr);
    setAr('categories', 'subtitle', ls.categories.subtitleAr, ds.categories.subtitleAr);
    setAr('latestListings', 'eyebrow', ls.latestListings.eyebrowAr, ds.latestListings.eyebrowAr);
    setAr('latestListings', 'title', ls.latestListings.titleAr, ds.latestListings.titleAr);
    setAr('latestListings', 'subtitle', ls.latestListings.subtitleAr, ds.latestListings.subtitleAr);
    setAr('boostSpotlight', 'eyebrow', ls.boostSpotlight.eyebrowAr, ds.boostSpotlight.eyebrowAr);
    setAr('boostSpotlight', 'title', ls.boostSpotlight.titleAr, ds.boostSpotlight.titleAr);
    setAr('boostSpotlight', 'subtitle', ls.boostSpotlight.descriptionAr, ds.boostSpotlight.descriptionAr);
    setAr('faq', 'eyebrow', ls.faq.eyebrowAr, ds.faq.eyebrowAr);
    setAr('faq', 'title', ls.faq.titleAr, ds.faq.titleAr);
    setAr('faq', 'subtitle', ls.faq.subtitleAr, ds.faq.subtitleAr);
    if (ls.boostSpotlight.ctaLabelAr !== ds.boostSpotlight.ctaLabelAr) {
      find('boostSpotlight').texts.ctaLabel = { ar: ls.boostSpotlight.ctaLabelAr, en: '' };
    }
    const dual = find('dualAction');
    const dualMap: Array<[keyof SiteCustomizationConfig['sections']['dualAction'], string]> = [
      ['buyerTitleAr', 'buyerTitle'],
      ['buyerDescAr', 'buyerDesc'],
      ['buyerCtaAr', 'buyerCta'],
      ['sellerTitleAr', 'sellerTitle'],
      ['sellerDescAr', 'sellerDesc'],
      ['sellerCtaAr', 'sellerCta'],
    ];
    for (const [legacyKey, slot] of dualMap) {
      if (ls.dualAction[legacyKey] !== ds.dualAction[legacyKey]) dual.texts[slot] = { ar: ls.dualAction[legacyKey], en: '' };
    }
    for (const [legacyKey, builtin] of VISIBILITY_MAP) find(builtin).visible = legacy.visibility[legacyKey];
    out.homeSections = doc;
  }

  const bannersChanged = !same(legacy.pageBanners, def.pageBanners);
  const aboutBannerChanged =
    legacy.brand.aboutHeaderTitleAr !== def.brand.aboutHeaderTitleAr ||
    legacy.brand.aboutHeaderSubtitleAr !== def.brand.aboutHeaderSubtitleAr;
  if (bannersChanged || aboutBannerChanged) {
    const doc = createDefaultDoc('innerBanners');
    for (const [legacyKey, cmsKey] of Object.entries(BANNER_KEY_MAP) as Array<[EditablePageBannerKey, InnerBannerPageKey | undefined]>) {
      if (!cmsKey) continue;
      const l = legacy.pageBanners[legacyKey];
      const d = def.pageBanners[legacyKey];
      if (same(l, d)) continue;
      const page = doc.pages[cmsKey];
      const eff = INNER_BANNER_EFFECTIVE_COPY[cmsKey];
      page.textMode = 'custom';
      page.eyebrow = { ar: l.eyebrowAr, en: eff.eyebrow.en };
      page.title = { ar: `${l.titleAr} ${l.titleAccentAr}`.trim(), en: eff.title.en };
      page.description = { ar: l.subHeadlineAr, en: eff.description.en };
    }
    if (aboutBannerChanged) {
      const page = doc.pages.about;
      page.textMode = 'custom';
      page.title = { ar: legacy.brand.aboutHeaderTitleAr, en: page.title.en };
      page.description = { ar: legacy.brand.aboutHeaderSubtitleAr, en: page.description.en };
    }
    out.innerBanners = doc;
  }

  const b = legacy.brand;
  const db = def.brand;
  if (b.contactPhone !== db.contactPhone || b.contactWhatsapp !== db.contactWhatsapp || b.contactEmail !== db.contactEmail || b.supportHoursAr !== db.supportHoursAr) {
    const doc = createDefaultDoc('contact');
    doc.phone = b.contactPhone;
    doc.phoneDisplay = b.contactPhone;
    doc.whatsapp = b.contactWhatsapp.replace(/[^\d]/g, '');
    doc.email = b.contactEmail;
    doc.supportHours = { ar: b.supportHoursAr, en: '' };
    out.contact = doc;
  }
  if (b.footerDescriptionAr !== db.footerDescriptionAr || b.footerCopyrightAr !== db.footerCopyrightAr) {
    const doc = createDefaultDoc('footer');
    doc.description = { ...doc.description, ar: b.footerDescriptionAr };
    doc.copyright = { ...doc.copyright, ar: b.footerCopyrightAr };
    out.footer = doc;
  }
  if (b.nameAr !== db.nameAr || b.taglineAr !== db.taglineAr) {
    const doc = createDefaultDoc('branding');
    doc.name = { ...doc.name, ar: b.nameAr };
    doc.tagline = { ...doc.tagline, ar: b.taglineAr };
    out.branding = doc;
  }
  const quickChanged = !same(legacy.sections.quickContact, def.sections.quickContact) || !legacy.visibility.showQuickContactSection;
  if (b.aboutMeetTitleAr !== db.aboutMeetTitleAr || b.aboutCtaTitleAr !== db.aboutCtaTitleAr || quickChanged) {
    const doc = createDefaultDoc('pages');
    doc.about.meetTitle = { ...doc.about.meetTitle, ar: b.aboutMeetTitleAr };
    doc.about.ctaTitle = { ...doc.about.ctaTitle, ar: b.aboutCtaTitleAr };
    const q = legacy.sections.quickContact;
    const dq = def.sections.quickContact;
    doc.contactQuick.visible = legacy.visibility.showQuickContactSection;
    if (q.eyebrowAr !== dq.eyebrowAr) doc.contactQuick.eyebrow = { ar: q.eyebrowAr, en: '' };
    if (q.titleAr !== dq.titleAr) doc.contactQuick.title = { ar: q.titleAr, en: '' };
    if (q.descriptionAr !== dq.descriptionAr) doc.contactQuick.description = { ar: q.descriptionAr, en: '' };
    if (q.primaryBtnAr !== dq.primaryBtnAr) doc.contactQuick.primaryCta = { ar: q.primaryBtnAr, en: '' };
    if (q.secondaryBtnAr !== dq.secondaryBtnAr) doc.contactQuick.secondaryCta = { ar: q.secondaryBtnAr, en: '' };
    out.pages = doc;
  }
  return out;
}

/** Legacy-shaped config for components that still consume `useSiteCustomization()`. */
export function cmsToLegacySiteCustomization(docs: CmsDocs): SiteCustomizationConfig {
  const legacy = createDefaultSiteCustomization();
  const ann = docs.announcements.items.find((a) => a.status === 'active') || null;
  if (ann) {
    legacy.announcementBar = {
      ...legacy.announcementBar,
      enabled: ann.enabled,
      textAr: ann.headline.ar,
      headlineAr: ann.headline.ar,
      headlineEn: ann.headline.en,
      descriptionAr: ann.description.ar,
      descriptionEn: ann.description.en,
      ctaLabelAr: ann.ctaLabel.ar,
      ctaLabelEn: ann.ctaLabel.en,
      tone: ann.tone === 'custom' ? 'dark-gold' : ann.tone,
    };
  } else {
    legacy.announcementBar = { ...legacy.announcementBar, enabled: false };
  }
  const section = (b: HomeBuiltinSection) => docs.homeSections.sections.find((s) => s.builtin === b);
  const arOr = (value: string | undefined, fallback: string) => (value ? value : fallback);
  const cat = section('categories');
  const latest = section('latestListings');
  const boost = section('boostSpotlight');
  const dual = section('dualAction');
  const faq = section('faq');
  const s = legacy.sections;
  s.categories = {
    eyebrowAr: arOr(cat?.eyebrow.ar, s.categories.eyebrowAr),
    titleAr: arOr(cat?.title.ar, s.categories.titleAr),
    subtitleAr: arOr(cat?.subtitle.ar, s.categories.subtitleAr),
  };
  s.latestListings = {
    eyebrowAr: arOr(latest?.eyebrow.ar, s.latestListings.eyebrowAr),
    titleAr: arOr(latest?.title.ar, s.latestListings.titleAr),
    subtitleAr: arOr(latest?.subtitle.ar, s.latestListings.subtitleAr),
  };
  s.boostSpotlight = {
    eyebrowAr: arOr(boost?.eyebrow.ar, s.boostSpotlight.eyebrowAr),
    titleAr: arOr(boost?.title.ar, s.boostSpotlight.titleAr),
    descriptionAr: arOr(boost?.subtitle.ar, s.boostSpotlight.descriptionAr),
    ctaLabelAr: arOr(boost?.texts.ctaLabel?.ar, s.boostSpotlight.ctaLabelAr),
  };
  s.dualAction = {
    buyerTitleAr: arOr(dual?.texts.buyerTitle?.ar, s.dualAction.buyerTitleAr),
    buyerDescAr: arOr(dual?.texts.buyerDesc?.ar, s.dualAction.buyerDescAr),
    buyerCtaAr: arOr(dual?.texts.buyerCta?.ar, s.dualAction.buyerCtaAr),
    sellerTitleAr: arOr(dual?.texts.sellerTitle?.ar, s.dualAction.sellerTitleAr),
    sellerDescAr: arOr(dual?.texts.sellerDesc?.ar, s.dualAction.sellerDescAr),
    sellerCtaAr: arOr(dual?.texts.sellerCta?.ar, s.dualAction.sellerCtaAr),
  };
  s.faq = {
    eyebrowAr: arOr(faq?.eyebrow.ar, s.faq.eyebrowAr),
    titleAr: arOr(faq?.title.ar, s.faq.titleAr),
    subtitleAr: arOr(faq?.subtitle.ar, s.faq.subtitleAr),
  };
  const q = docs.pages.contactQuick;
  s.quickContact = {
    eyebrowAr: arOr(q.eyebrow.ar, s.quickContact.eyebrowAr),
    titleAr: arOr(q.title.ar, s.quickContact.titleAr),
    descriptionAr: arOr(q.description.ar, s.quickContact.descriptionAr),
    primaryBtnAr: arOr(q.primaryCta.ar, s.quickContact.primaryBtnAr),
    secondaryBtnAr: arOr(q.secondaryCta.ar, s.quickContact.secondaryBtnAr),
  };
  for (const [legacyKey, builtin] of VISIBILITY_MAP) legacy.visibility[legacyKey] = section(builtin)?.visible ?? true;
  legacy.visibility.showQuickContactSection = q.visible;
  const contact = docs.contact;
  const about = docs.innerBanners.pages.about;
  legacy.brand = {
    ...legacy.brand,
    nameAr: docs.branding.name.ar || legacy.brand.nameAr,
    taglineAr: docs.branding.tagline.ar || legacy.brand.taglineAr,
    contactPhone: contact.phoneDisplay || contact.phone,
    contactWhatsapp: contact.whatsapp,
    contactEmail: contact.email,
    supportHoursAr: contact.supportHours.ar,
    aboutHeaderTitleAr: about.textMode === 'custom' && about.title.ar ? about.title.ar : legacy.brand.aboutHeaderTitleAr,
    aboutHeaderSubtitleAr:
      about.textMode === 'custom' && about.description.ar ? about.description.ar : legacy.brand.aboutHeaderSubtitleAr,
    aboutMeetTitleAr: docs.pages.about.meetTitle.ar || legacy.brand.aboutMeetTitleAr,
    aboutCtaTitleAr: docs.pages.about.ctaTitle.ar || legacy.brand.aboutCtaTitleAr,
    footerDescriptionAr: docs.footer.description.ar || legacy.brand.footerDescriptionAr,
    footerCopyrightAr: docs.footer.copyright.ar || legacy.brand.footerCopyrightAr,
  };
  return legacy;
}

export function legacyDocFor<K extends CmsDocKey>(legacyDocs: Partial<CmsDocs>, key: K): CmsDocMap[K] | null {
  return (legacyDocs[key] as CmsDocMap[K] | undefined) ?? null;
}

import fs from 'node:fs';
import path from 'node:path';
import {
  createDefaultSiteCustomization,
  mergeSiteCustomization,
  type AnnouncementTargetPage,
  type AnnouncementTone,
  type EditablePageBannerKey,
  type SiteButtonRadius,
  type SiteCustomizationConfig,
  type SiteThemePresetId,
} from '../src/lib/site-customization';

const FILE_NAME = 'site-customization.json';
const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;
const CONTROL_CHARS_RE = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;

const ALLOWED_PRESETS = new Set<SiteThemePresetId>([
  'heritage',
  'desert-royal',
  'oasis-emerald',
  'najdi-slate',
  'custom',
]);
const ALLOWED_RADII = new Set<SiteButtonRadius>(['sharp', 'rounded', 'pill']);
const ALLOWED_TARGETS = new Set<AnnouncementTargetPage>([
  'listings',
  'pricing',
  'add',
  'occasions',
  'contact',
  'commission',
  'breeds',
]);
const ALLOWED_TONES = new Set<AnnouncementTone>(['dark-gold', 'primary', 'warm-cream']);

function cleanText(raw: unknown, fallback: string, maxLen = 280, allowEmpty = false): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.replace(CONTROL_CHARS_RE, '').trim();
  if (!cleaned && !allowEmpty) return fallback;
  return cleaned.slice(0, maxLen);
}

function cleanHex(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  return HEX_COLOR_RE.test(trimmed) ? trimmed.toUpperCase() : fallback;
}

export function sanitizeSiteCustomizationInput(
  raw: unknown,
  current?: SiteCustomizationConfig
): SiteCustomizationConfig {
  const base = current ? mergeSiteCustomization(current) : createDefaultSiteCustomization();
  if (!raw || typeof raw !== 'object') return base;
  const input = raw as Record<string, any>;

  const rawTheme = input.theme && typeof input.theme === 'object' ? input.theme : {};
  const preset: SiteThemePresetId = ALLOWED_PRESETS.has(rawTheme.preset)
    ? rawTheme.preset
    : base.theme.preset;
  const buttonRadius: SiteButtonRadius = ALLOWED_RADII.has(rawTheme.buttonRadius)
    ? rawTheme.buttonRadius
    : base.theme.buttonRadius;

  const rawAnn =
    input.announcementBar && typeof input.announcementBar === 'object' ? input.announcementBar : {};

  const rawHero = input.hero && typeof input.hero === 'object' ? input.hero : {};
  const rawOverlay = Number(rawHero.overlayOpacity);
  const overlayOpacity = Number.isFinite(rawOverlay)
    ? Math.max(0, Math.min(60, Math.round(rawOverlay)))
    : base.hero.overlayOpacity;

  const slides = base.hero.slides.map((defSlide, idx) => {
    const incoming = Array.isArray(rawHero.slides) ? rawHero.slides[idx] : null;
    if (!incoming || typeof incoming !== 'object') return defSlide;
    return {
      id: defSlide.id,
      badgeAr: cleanText(incoming.badgeAr, defSlide.badgeAr, 140),
      titleAr: cleanText(incoming.titleAr, defSlide.titleAr, 100),
      accentAr: cleanText(incoming.accentAr, defSlide.accentAr, 100, true),
      descriptionAr: cleanText(incoming.descriptionAr, defSlide.descriptionAr, 340),
    };
  });

  const rawSec = input.sections && typeof input.sections === 'object' ? input.sections : {};
  const rawBanners =
    input.pageBanners && typeof input.pageBanners === 'object' ? input.pageBanners : {};
  const pageBanners = { ...base.pageBanners };
  (Object.keys(base.pageBanners) as EditablePageBannerKey[]).forEach((key) => {
    const inc = rawBanners[key];
    if (inc && typeof inc === 'object') {
      pageBanners[key] = {
        eyebrowAr: cleanText(inc.eyebrowAr, base.pageBanners[key].eyebrowAr, 120),
        titleAr: cleanText(inc.titleAr, base.pageBanners[key].titleAr, 100),
        titleAccentAr: cleanText(inc.titleAccentAr, base.pageBanners[key].titleAccentAr, 100, true),
        subHeadlineAr: cleanText(inc.subHeadlineAr, base.pageBanners[key].subHeadlineAr, 340),
      };
    }
  });

  const rawBrand = input.brand && typeof input.brand === 'object' ? input.brand : {};
  const rawVis = input.visibility && typeof input.visibility === 'object' ? input.visibility : {};

  return {
    updatedAt: new Date().toISOString(),
    theme: {
      preset,
      primaryColor: cleanHex(rawTheme.primaryColor, base.theme.primaryColor),
      accentColor: cleanHex(rawTheme.accentColor, base.theme.accentColor),
      canvasColor: cleanHex(rawTheme.canvasColor, base.theme.canvasColor),
      surfaceColor: cleanHex(rawTheme.surfaceColor, base.theme.surfaceColor),
      buttonRadius,
    },
    announcementBar: {
      enabled:
        rawAnn.enabled !== undefined ? Boolean(rawAnn.enabled) : base.announcementBar.enabled,
      textAr: cleanText(rawAnn.textAr, base.announcementBar.textAr, 200),
      headlineAr: cleanText(rawAnn.headlineAr, base.announcementBar.headlineAr, 120),
      descriptionAr: cleanText(rawAnn.descriptionAr, base.announcementBar.descriptionAr, 220),
      headlineEn: cleanText(rawAnn.headlineEn, base.announcementBar.headlineEn, 140),
      descriptionEn: cleanText(rawAnn.descriptionEn, base.announcementBar.descriptionEn, 260),
      ctaLabelAr: cleanText(rawAnn.ctaLabelAr, base.announcementBar.ctaLabelAr, 50, true),
      ctaLabelEn: cleanText(rawAnn.ctaLabelEn, base.announcementBar.ctaLabelEn, 50, true),
      ctaTarget: ALLOWED_TARGETS.has(rawAnn.ctaTarget)
        ? rawAnn.ctaTarget
        : base.announcementBar.ctaTarget,
      tone: ALLOWED_TONES.has(rawAnn.tone) ? rawAnn.tone : base.announcementBar.tone,
    },
    hero: {
      slides,
      primaryCtaAr: cleanText(rawHero.primaryCtaAr, base.hero.primaryCtaAr, 40),
      secondaryCtaAr: cleanText(rawHero.secondaryCtaAr, base.hero.secondaryCtaAr, 40),
      showSideVisuals:
        rawHero.showSideVisuals !== undefined
          ? Boolean(rawHero.showSideVisuals)
          : base.hero.showSideVisuals,
      overlayOpacity,
    },
    sections: {
      categories: {
        eyebrowAr: cleanText(rawSec.categories?.eyebrowAr, base.sections.categories.eyebrowAr, 100),
        titleAr: cleanText(rawSec.categories?.titleAr, base.sections.categories.titleAr, 120),
        subtitleAr: cleanText(rawSec.categories?.subtitleAr, base.sections.categories.subtitleAr, 240, true),
      },
      latestListings: {
        eyebrowAr: cleanText(
          rawSec.latestListings?.eyebrowAr,
          base.sections.latestListings.eyebrowAr,
          100
        ),
        titleAr: cleanText(rawSec.latestListings?.titleAr, base.sections.latestListings.titleAr, 120),
        subtitleAr: cleanText(
          rawSec.latestListings?.subtitleAr,
          base.sections.latestListings.subtitleAr,
          240
        ),
      },
      boostSpotlight: {
        eyebrowAr: cleanText(
          rawSec.boostSpotlight?.eyebrowAr,
          base.sections.boostSpotlight.eyebrowAr,
          100
        ),
        titleAr: cleanText(rawSec.boostSpotlight?.titleAr, base.sections.boostSpotlight.titleAr, 120),
        descriptionAr: cleanText(
          rawSec.boostSpotlight?.descriptionAr,
          base.sections.boostSpotlight.descriptionAr,
          300
        ),
        ctaLabelAr: cleanText(
          rawSec.boostSpotlight?.ctaLabelAr,
          base.sections.boostSpotlight.ctaLabelAr,
          60
        ),
      },
      dualAction: {
        buyerTitleAr: cleanText(
          rawSec.dualAction?.buyerTitleAr,
          base.sections.dualAction.buyerTitleAr,
          120
        ),
        buyerDescAr: cleanText(
          rawSec.dualAction?.buyerDescAr,
          base.sections.dualAction.buyerDescAr,
          240
        ),
        buyerCtaAr: cleanText(
          rawSec.dualAction?.buyerCtaAr,
          base.sections.dualAction.buyerCtaAr,
          50
        ),
        sellerTitleAr: cleanText(
          rawSec.dualAction?.sellerTitleAr,
          base.sections.dualAction.sellerTitleAr,
          120
        ),
        sellerDescAr: cleanText(
          rawSec.dualAction?.sellerDescAr,
          base.sections.dualAction.sellerDescAr,
          240
        ),
        sellerCtaAr: cleanText(
          rawSec.dualAction?.sellerCtaAr,
          base.sections.dualAction.sellerCtaAr,
          50
        ),
      },
      packages: {
        eyebrowAr: cleanText(rawSec.packages?.eyebrowAr, base.sections.packages.eyebrowAr, 100),
        titleAr: cleanText(rawSec.packages?.titleAr, base.sections.packages.titleAr, 120),
        subtitleAr: cleanText(rawSec.packages?.subtitleAr, base.sections.packages.subtitleAr, 240),
      },
      faq: {
        eyebrowAr: cleanText(rawSec.faq?.eyebrowAr, base.sections.faq.eyebrowAr, 100),
        titleAr: cleanText(rawSec.faq?.titleAr, base.sections.faq.titleAr, 120),
        subtitleAr: cleanText(rawSec.faq?.subtitleAr, base.sections.faq.subtitleAr, 240),
      },
      quickContact: {
        eyebrowAr: cleanText(
          rawSec.quickContact?.eyebrowAr,
          base.sections.quickContact.eyebrowAr,
          100
        ),
        titleAr: cleanText(rawSec.quickContact?.titleAr, base.sections.quickContact.titleAr, 120),
        descriptionAr: cleanText(
          rawSec.quickContact?.descriptionAr,
          base.sections.quickContact.descriptionAr,
          300
        ),
        primaryBtnAr: cleanText(
          rawSec.quickContact?.primaryBtnAr,
          base.sections.quickContact.primaryBtnAr,
          50
        ),
        secondaryBtnAr: cleanText(
          rawSec.quickContact?.secondaryBtnAr,
          base.sections.quickContact.secondaryBtnAr,
          50
        ),
      },
    },
    pageBanners,
    brand: {
      nameAr: cleanText(rawBrand.nameAr, base.brand.nameAr, 50),
      taglineAr: cleanText(rawBrand.taglineAr, base.brand.taglineAr, 100),
      contactPhone: cleanText(rawBrand.contactPhone, base.brand.contactPhone, 35),
      contactWhatsapp: cleanText(rawBrand.contactWhatsapp, base.brand.contactWhatsapp, 35),
      contactEmail: cleanText(rawBrand.contactEmail, base.brand.contactEmail, 120),
      supportHoursAr: cleanText(rawBrand.supportHoursAr, base.brand.supportHoursAr, 100),
      aboutHeaderTitleAr: cleanText(
        rawBrand.aboutHeaderTitleAr,
        base.brand.aboutHeaderTitleAr,
        80
      ),
      aboutHeaderSubtitleAr: cleanText(
        rawBrand.aboutHeaderSubtitleAr,
        base.brand.aboutHeaderSubtitleAr,
        340
      ),
      aboutMeetTitleAr: cleanText(rawBrand.aboutMeetTitleAr, base.brand.aboutMeetTitleAr, 100),
      aboutCtaTitleAr: cleanText(rawBrand.aboutCtaTitleAr, base.brand.aboutCtaTitleAr, 120),
      footerDescriptionAr: cleanText(
        rawBrand.footerDescriptionAr,
        base.brand.footerDescriptionAr,
        300
      ),
      footerCopyrightAr: cleanText(
        rawBrand.footerCopyrightAr,
        base.brand.footerCopyrightAr,
        160
      ),
    },
    visibility: {
      showCategoriesSection:
        rawVis.showCategoriesSection !== undefined
          ? Boolean(rawVis.showCategoriesSection)
          : base.visibility.showCategoriesSection,
      showLatestListingsSection:
        rawVis.showLatestListingsSection !== undefined
          ? Boolean(rawVis.showLatestListingsSection)
          : base.visibility.showLatestListingsSection,
      showActivityTicker:
        rawVis.showActivityTicker !== undefined
          ? Boolean(rawVis.showActivityTicker)
          : base.visibility.showActivityTicker,
      showHowItWorksSection:
        rawVis.showHowItWorksSection !== undefined
          ? Boolean(rawVis.showHowItWorksSection)
          : base.visibility.showHowItWorksSection,
      showPriceIndexSection:
        rawVis.showPriceIndexSection !== undefined
          ? Boolean(rawVis.showPriceIndexSection)
          : base.visibility.showPriceIndexSection,
      showBoostSpotlight:
        rawVis.showBoostSpotlight !== undefined
          ? Boolean(rawVis.showBoostSpotlight)
          : base.visibility.showBoostSpotlight,
      showDualAction:
        rawVis.showDualAction !== undefined
          ? Boolean(rawVis.showDualAction)
          : base.visibility.showDualAction,
      showPackagesSection:
        rawVis.showPackagesSection !== undefined
          ? Boolean(rawVis.showPackagesSection)
          : base.visibility.showPackagesSection,
      showFaqSection:
        rawVis.showFaqSection !== undefined
          ? Boolean(rawVis.showFaqSection)
          : base.visibility.showFaqSection,
      showQuickContactSection:
        rawVis.showQuickContactSection !== undefined
          ? Boolean(rawVis.showQuickContactSection)
          : base.visibility.showQuickContactSection,
    },
  };
}

export function readSiteCustomization(dataDir: string): SiteCustomizationConfig {
  const filePath = path.join(dataDir, FILE_NAME);
  if (!fs.existsSync(filePath)) {
    return createDefaultSiteCustomization();
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return sanitizeSiteCustomizationInput(parsed);
  } catch {
    return createDefaultSiteCustomization();
  }
}

export function writeSiteCustomization(
  dataDir: string,
  config: SiteCustomizationConfig
): SiteCustomizationConfig {
  const clean = sanitizeSiteCustomizationInput(config);
  fs.mkdirSync(dataDir, { recursive: true });
  const filePath = path.join(dataDir, FILE_NAME);
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(clean, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpPath, filePath);
  return clean;
}

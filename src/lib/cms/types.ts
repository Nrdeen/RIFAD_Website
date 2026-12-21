/**
 * RIFAD Dynamic CMS — typed document schemas shared by the server (validation, persistence)
 * and the client (admin editors, public rendering).
 */

export const CMS_DOC_KEYS = [
  'announcements',
  'homeHero',
  'innerBanners',
  'homeSections',
  'navigation',
  'branding',
  'pages',
  'catalog',
  'offerings',
  'showcases',
  'helpCenter',
  'footer',
  'contact',
  'translations',
  'seo',
  'responsive',
] as const;

export type CmsDocKey = (typeof CMS_DOC_KEYS)[number];

export function isCmsDocKey(value: unknown): value is CmsDocKey {
  return typeof value === 'string' && (CMS_DOC_KEYS as readonly string[]).includes(value);
}

export interface Bilingual {
  ar: string;
  en: string;
}

export interface BilingualList {
  ar: string[];
  en: string[];
}

/** '' = approved default, 'asset:<key>' = built-in approved asset, 'media:<id>' = CMS media library item. */
export type ImageRef = string;

/** '' = none, '/path?query' = validated internal route, 'https://…' = external, 'action:<key>' = safe UI action. */
export type LinkTarget = string;

export type DeviceKey = 'mobile' | 'tablet' | 'desktop';

export interface DeviceVisibility {
  mobile: boolean;
  tablet: boolean;
  desktop: boolean;
}

export interface FocalPoint {
  x: number;
  y: number;
}

export interface ResponsiveImageSet {
  desktop: ImageRef;
  tablet: ImageRef;
  mobile: ImageRef;
  desktopDark: ImageRef;
  tabletDark: ImageRef;
  mobileDark: ImageRef;
}

export interface CmsCta {
  label: Bilingual;
  target: LinkTarget;
}

export type ItemStatus = 'active' | 'archived';

/* ---------------------------------------------------------------- Rich text */

export interface RichInline {
  t: string;
  b?: boolean;
  i?: boolean;
  href?: string;
}

export type RichBlock =
  | { type: 'heading'; level: 2 | 3; text: RichInline[] }
  | { type: 'paragraph'; text: RichInline[] }
  | { type: 'list'; ordered: boolean; items: RichInline[][] }
  | { type: 'image'; image: ImageRef; alt: string; caption: string }
  | { type: 'notice'; tone: 'info' | 'warning' | 'success'; text: RichInline[] };

export interface BilingualBlocks {
  ar: RichBlock[];
  en: RichBlock[];
}

/* ---------------------------------------------------------- §5 Announcements */

export type AnnouncementTone = 'dark-gold' | 'primary' | 'warm-cream' | 'custom';
export type AnnouncementIcon = '' | 'megaphone' | 'tag' | 'gift' | 'star' | 'info' | 'bell' | 'truck' | 'percent';

export interface CmsAnnouncement {
  id: string;
  status: ItemStatus;
  enabled: boolean;
  priority: number;
  internalName: string;
  headline: Bilingual;
  /** Shown in the offer details dialog when the CTA target is `action:promo-offer`. */
  description: Bilingual;
  ctaLabel: Bilingual;
  ctaTarget: LinkTarget;
  icon: AnnouncementIcon;
  iconImage: ImageRef;
  tone: AnnouncementTone;
  backgroundColor: string;
  textColor: string;
  dismissible: boolean;
  devices: DeviceVisibility;
  pages: 'all' | string[];
  startAt: string | null;
  endAt: string | null;
}

export interface AnnouncementsDoc {
  items: CmsAnnouncement[];
}

/* ------------------------------------------------------------ §6 Home hero */

export type HeroAnimation = 'crossfade' | 'gentle-zoom' | 'none';
export type TextAlign = 'start' | 'center' | 'end';

export interface CmsHeroSlide {
  id: string;
  status: ItemStatus;
  visible: boolean;
  internalName: string;
  eyebrow: Bilingual;
  title: Bilingual;
  description: Bilingual;
  images: ResponsiveImageSet;
  /** Keeps tall foreground subjects framed on wide screens (approved balanced frame). */
  balancedFrame: boolean;
  focal: { desktop: FocalPoint; tablet: FocalPoint; mobile: FocalPoint };
  overlayColor: string;
  overlayOpacity: number;
  textAlign: TextAlign;
  textColor: string;
  showSearch: boolean;
  primaryCta: CmsCta;
  secondaryCta: CmsCta;
  alt: Bilingual;
  startAt: string | null;
  endAt: string | null;
}

export interface CarouselSettings {
  autoplay: boolean;
  intervalMs: number;
  transitionMs: number;
  animation: HeroAnimation;
  arrows: boolean;
  dots: boolean;
  pauseOnHover: boolean;
  swipe: boolean;
}

export interface HomeHeroDoc {
  slides: CmsHeroSlide[];
  carousel: CarouselSettings;
}

/* -------------------------------------------------------- §7 Inner banners */

export const INNER_BANNER_PAGE_KEYS = [
  'pricing',
  'services',
  'how-it-works',
  'breeds',
  'commission',
  'weights',
  'gestation',
  'feast',
  'transport',
  'feed',
  'occasions',
  'help',
  'about',
  'rules',
  'privacy',
  'terms',
  'contact',
] as const;

export type InnerBannerPageKey = (typeof INNER_BANNER_PAGE_KEYS)[number];

export type BannerHeight = 'compact' | 'standard' | 'tall';
export type BannerTitleStyle = 'display' | 'classic';
export type BannerSubtitleStyle = 'muted' | 'ink';

export interface InnerBannerShared {
  images: ResponsiveImageSet;
  focal: FocalPoint;
  height: { mobile: BannerHeight; tablet: BannerHeight; desktop: BannerHeight };
  textAlign: 'start' | 'center';
  titleStyle: BannerTitleStyle;
  subtitleStyle: BannerSubtitleStyle;
  overlayColor: string;
  overlayOpacity: number;
  showTitleRule: boolean;
  showDarkCurve: boolean;
  mirrorInEnglish: boolean;
}

export interface InnerBannerPage {
  textMode: 'inherit' | 'custom';
  eyebrow: Bilingual;
  title: Bilingual;
  description: Bilingual;
  imageMode: 'shared' | 'custom';
  images: ResponsiveImageSet;
  focal: FocalPoint;
  heightOverride: '' | BannerHeight;
  textAlignOverride: '' | 'start' | 'center';
}

export interface InnerBannersDoc {
  shared: InnerBannerShared;
  pages: Record<InnerBannerPageKey, InnerBannerPage>;
}

/* ------------------------------------------------------- §8 Home sections */

export const HOME_BUILTIN_SECTIONS = [
  'categories',
  'latestListings',
  'activityTicker',
  'howItWorks',
  'priceIndex',
  'boostSpotlight',
  'dualAction',
  'packages',
  'faq',
  'newsletter',
  'featuredBreeds',
  'featuredBreeders',
  'servicesTools',
] as const;

export type HomeBuiltinSection = (typeof HOME_BUILTIN_SECTIONS)[number];
export type HomeTemplateKind = 'promo-banner' | 'info-cards' | 'cta-band';
export type InfoCardIcon = 'shield' | 'truck' | 'star' | 'chat' | 'scale' | 'calendar' | 'badge' | 'map';

export interface HomeTemplateContent {
  image: ImageRef;
  body: Bilingual;
  cta: CmsCta;
  tone: 'cream' | 'dark' | 'gold';
  cards: Array<{ id: string; icon: InfoCardIcon; title: Bilingual; text: Bilingual }>;
}

export interface CmsHomeSection {
  id: string;
  kind: 'builtin' | 'template';
  builtin: HomeBuiltinSection | '';
  template: HomeTemplateKind | '';
  internalName: string;
  visible: boolean;
  devices: DeviceVisibility;
  eyebrow: Bilingual;
  title: Bilingual;
  subtitle: Bilingual;
  /** Section-specific copy slots (e.g. buyer/seller card text); empty = built-in copy. */
  texts: Record<string, Bilingual>;
  limit: number;
  layout: string;
  featuredCategoryIds: string[];
  featuredBreedIds: string[];
  featuredListingIds: string[];
  featuredBreederIds: string[];
  content: HomeTemplateContent;
  startAt: string | null;
  endAt: string | null;
}

export interface HomeSectionsDoc {
  sections: CmsHomeSection[];
}

/* ------------------------------------------------------------ §10 Navigation */

export const HEADER_NAV_KEYS = ['home', 'listings', 'breeders', 'services', 'pricing', 'about', 'contact'] as const;
export type HeaderNavKey = (typeof HEADER_NAV_KEYS)[number];
export const MEGA_MENU_KEYS = ['listings', 'breeders', 'services', 'about'] as const;
export type MegaMenuKey = (typeof MEGA_MENU_KEYS)[number];
export const BOTTOM_NAV_KEYS = ['home', 'listings', 'add', 'messages', 'account'] as const;
export type BottomNavKey = (typeof BOTTOM_NAV_KEYS)[number];

export interface NavHeaderItem {
  key: HeaderNavKey;
  label: Bilingual;
  visible: boolean;
}

export interface MegaMenuItemCms {
  id: string;
  label: Bilingual;
  target: LinkTarget;
  visible: boolean;
}

export interface MegaMenuTabCms {
  id: string;
  name: Bilingual;
  caption: Bilingual;
  visible: boolean;
  image: ImageRef;
  imagePosition: string;
  target: LinkTarget;
  items: MegaMenuItemCms[];
}

export interface MegaMenuFeatureCms {
  visible: boolean;
  eyebrow: Bilingual;
  title: Bilingual;
  text: Bilingual;
  cta: Bilingual;
  target: LinkTarget;
  image: ImageRef;
  imagePosition: string;
}

export interface MegaMenuCms {
  feature: MegaMenuFeatureCms;
  tabs: MegaMenuTabCms[];
  showCategoryTabs: boolean;
}

export interface NavBottomItem {
  key: BottomNavKey;
  label: Bilingual;
  visible: boolean;
}

export interface NavigationDoc {
  header: NavHeaderItem[];
  megaMenus: Record<MegaMenuKey, MegaMenuCms>;
  bottomNav: NavBottomItem[];
}

/* ------------------------------------------------------------- §9 Branding */

export type TypographyPreset = 'tajawal' | 'ibm-plex' | 'cairo';
export type RadiusPreset = 'sharp' | 'rounded' | 'pill';
export type ButtonStylePreset = 'solid' | 'soft' | 'outline';

export interface BrandColors {
  primary: string;
  primaryDark: string;
  secondary: string;
  gold: string;
  canvas: string;
  canvasDark: string;
  surface: string;
  surfaceDark: string;
  footer: string;
  cardHoverBorder: string;
  iconLight: string;
  iconDark: string;
}

export interface BrandingDoc {
  name: Bilingual;
  tagline: Bilingual;
  description: Bilingual;
  logos: {
    primary: ImageRef;
    lightBackground: ImageRef;
    darkBackground: ImageRef;
    footer: ImageRef;
    symbol: ImageRef;
  };
  favicon: ImageRef;
  appleTouchIcon: ImageRef;
  pwaIcon192: ImageRef;
  pwaIcon512: ImageRef;
  colors: BrandColors;
  themeColorLight: string;
  themeColorDark: string;
  typography: TypographyPreset;
  radius: RadiusPreset;
  buttonStyle: ButtonStylePreset;
}

/* --------------------------------------------------------------- §11 Pages */

export type PageIconKey = 'shield' | 'check' | 'file' | 'lock' | 'search' | 'heart' | 'dashboard' | 'info';

export interface PolicySection {
  id: string;
  icon: PageIconKey;
  title: Bilingual;
  points: BilingualList;
}

export interface LegalArchiveEntry {
  version: string;
  effectiveDate: string;
  archivedAt: string;
  eyebrow: Bilingual;
  sections: PolicySection[];
  body: BilingualBlocks;
}

export interface LegalMeta {
  version: string;
  effectiveDate: string;
  showVersion: boolean;
  archive: LegalArchiveEntry[];
}

export const LEGAL_PAGE_KEYS = ['rules', 'privacy', 'terms', 'agreement'] as const;
export type LegalPageKey = (typeof LEGAL_PAGE_KEYS)[number];

export interface PolicyPageCms {
  eyebrow: Bilingual;
  summary: Bilingual;
  sections: PolicySection[];
  body: BilingualBlocks;
  legal: LegalMeta;
}

export interface NumberedItem {
  id: string;
  title: Bilingual;
  body: Bilingual;
}

export interface IconItem {
  id: string;
  icon: PageIconKey;
  title: Bilingual;
  body: Bilingual;
}

export interface QaItem {
  id: string;
  q: Bilingual;
  a: Bilingual;
}

/** About page body; its banner copy is managed with the other inner banners. */
export interface AboutPageCms {
  meetTitle: Bilingual;
  meetLead: Bilingual;
  meetBody: Bilingual;
  meetCta: Bilingual;
  steps: NumberedItem[];
  showcaseEyebrow: Bilingual;
  showcaseTitle: Bilingual;
  showcaseText: Bilingual;
  showcasePhoneCaption: Bilingual;
  showcasePhoneCta: Bilingual;
  showcasePrimaryCta: Bilingual;
  showcaseSecondaryCta: Bilingual;
  highlights: IconItem[];
  faqEyebrow: Bilingual;
  faqTitle: Bilingual;
  faqIntro: Bilingual;
  faqNotFound: Bilingual;
  faqContactCta: Bilingual;
  faqs: QaItem[];
  ctaEyebrow: Bilingual;
  ctaTitle: Bilingual;
  ctaPrimary: Bilingual;
  ctaSecondary: Bilingual;
  body: BilingualBlocks;
}

export interface HowStepCms {
  id: string;
  title: Bilingual;
  body: Bilingual;
  actionLabel: Bilingual;
  target: LinkTarget;
}

export interface HowPageCms {
  buyerSteps: HowStepCms[];
  sellerSteps: HowStepCms[];
  breederSteps: HowStepCms[];
  safetyTitle: Bilingual;
  safetyRules: BilingualList;
  body: BilingualBlocks;
}

export const HELP_PUBLISH_STATUSES = ['draft', 'published', 'scheduled', 'archived'] as const;
export type HelpPublishStatus = (typeof HELP_PUBLISH_STATUSES)[number];

export const HELP_ONBOARDING_TOUR_IDS = [
  'first-listing',
  'account-center',
  'breeder-profile',
  'search-filters',
] as const;

export interface HelpCategory {
  id: string;
  slug: string;
  title: Bilingual;
  description: Bilingual;
  icon: PageIconKey;
  order: number;
  visible: boolean;
}

export interface HelpArticleSection {
  id: string;
  heading: Bilingual;
  paragraphs: BilingualBlocks;
}

export interface HelpArticleStep {
  id: string;
  title: Bilingual;
  body: Bilingual;
}

export interface HelpFeatureCta {
  label: Bilingual;
  target: LinkTarget;
}

export interface HelpArticle {
  id: string;
  slug: string;
  categoryId: string;
  status: HelpPublishStatus;
  scheduledAt: string | null;
  title: Bilingual;
  description: Bilingual;
  sections: HelpArticleSection[];
  steps: HelpArticleStep[];
  videoUrl: string;
  relatedArticleIds: string[];
  featureCta: HelpFeatureCta | null;
  updatedAt: string;
}

export interface HelpFaqItem {
  id: string;
  categoryId: string;
  status: HelpPublishStatus;
  scheduledAt: string | null;
  question: Bilingual;
  answer: Bilingual;
  order: number;
}

export type HelpOnboardingTourId = (typeof HELP_ONBOARDING_TOUR_IDS)[number];

export interface HelpOnboardingStep {
  id: string;
  enabled: boolean;
  tourId: HelpOnboardingTourId;
  title: Bilingual;
  body: Bilingual;
  targetPath: string;
}

export interface HelpCenterDoc {
  homeTitle: Bilingual;
  homeHeading: Bilingual;
  popularArticleIds: string[];
  categories: HelpCategory[];
  articles: HelpArticle[];
  faqs: HelpFaqItem[];
  onboarding: {
    enabled: boolean;
    steps: HelpOnboardingStep[];
  };
}

export interface HelpPageCms {
  searchPlaceholder: Bilingual;
  primaryCta: Bilingual;
  secondaryCta: Bilingual;
  stillNeedTitle: Bilingual;
  stillNeedText: Bilingual;
  stillNeedCta: Bilingual;
  body: BilingualBlocks;
}

export interface PromoOfferCms {
  title: Bilingual;
  subtitle: Bilingual;
  description: Bilingual;
  bullets: BilingualList;
  pageCta: Bilingual;
  closeLabel: Bilingual;
}

export interface PageNoticeCms {
  id: string;
  status: ItemStatus;
  enabled: boolean;
  pages: string[];
  tone: 'info' | 'warning' | 'success';
  text: Bilingual;
  link: CmsCta;
  startAt: string | null;
  endAt: string | null;
}

export interface EmptyStatesCms {
  homeListingsTitle: Bilingual;
  homeListingsText: Bilingual;
  homeListingsBreedTitle: Bilingual;
}

export interface ContactQuickCms {
  visible: boolean;
  eyebrow: Bilingual;
  title: Bilingual;
  description: Bilingual;
  primaryCta: Bilingual;
  secondaryCta: Bilingual;
}

export interface PagesDoc {
  about: AboutPageCms;
  rules: PolicyPageCms;
  privacy: PolicyPageCms;
  terms: PolicyPageCms;
  agreement: PolicyPageCms;
  how: HowPageCms;
  help: HelpPageCms;
  promoOffer: PromoOfferCms;
  /** Dark quick-contact band on the contact page; empty text = built-in copy. */
  contactQuick: ContactQuickCms;
  commissionNotice: { enabled: boolean; text: Bilingual };
  notices: PageNoticeCms[];
  emptyStates: EmptyStatesCms;
  /** Overrides for registered secondary page copy (`src/lib/cms/page-copy.ts`); absent = built-in text. */
  copy: Record<string, Bilingual>;
}

/* -------------------------------------------------------- §12 Catalog overlay */

export interface CatalogItemPresentation {
  name: Bilingual;
  description: Bilingual;
  image: ImageRef;
  icon: ImageRef;
  order: number;
  visible: boolean;
  featured: boolean;
  archived: boolean;
  seoTitle: Bilingual;
  seoDescription: Bilingual;
}

export interface CatalogDoc {
  categories: Record<string, CatalogItemPresentation>;
  breeds: Record<string, CatalogItemPresentation>;
}

/* ---------------------------------------------- §13 Subscriptions & services */

export const PLAN_KEYS = ['start', 'pro', 'max'] as const;
export type PlanKey = (typeof PLAN_KEYS)[number];

export interface PlanPresentation {
  name: Bilingual;
  description: Bilingual;
  highlightLabel: Bilingual;
  recommended: boolean;
  visible: boolean;
  order: number;
  coreFeatures: BilingualList;
  extraFeatures: BilingualList;
  ctaLabel: Bilingual;
  ctaLabelGuest: Bilingual;
}

export type ServiceIconKey =
  | 'scale'
  | 'calendar'
  | 'calculator'
  | 'wheat'
  | 'truck'
  | 'book'
  | 'badge'
  | 'plus';

export interface ServicePresentation {
  id: string;
  kicker: Bilingual;
  title: Bilingual;
  description: Bilingual;
  points: BilingualList;
  ctaLabel: Bilingual;
  target: LinkTarget;
  icon: ServiceIconKey;
  audiences: Array<'buy' | 'sell' | 'breed'>;
  visible: boolean;
}

export interface OfferingsDoc {
  plans: Record<PlanKey, PlanPresentation>;
  services: ServicePresentation[];
}

/* --------------------------------------------------------- §13b Showcases */

export const SHOWCASE_SLOTS = [
  'breeders.illustrativeProfile',
  'breeders.illustrativeDeal',
  'breeders.illustrativeStory',
  'marketplace.illustrativeListing',
  'camel.illustrativeSample',
  'livestock.illustrativeSample',
] as const;

/** Platform-owned demo seller/listing — hidden from breeder directory; showcases use CMS copy instead. */
export const PLATFORM_SHOWCASE_SELLER_ID = 'usr_4ddd425b';
export const PLATFORM_SHOWCASE_LISTING_ID = 'lst_rifad_platform_demo';

export type ShowcaseSlot = (typeof SHOWCASE_SLOTS)[number];

export type ShowcaseKind = 'camels' | 'livestock' | 'general';

export interface ShowcaseItem {
  id: string;
  slot: ShowcaseSlot;
  kind: ShowcaseKind;
  visible: boolean;
  archived: boolean;
  disclosure: Bilingual;
  title: Bilingual;
  summary: Bilingual;
  body: Bilingual;
  breedLabel: Bilingual;
  city: Bilingual;
  headCount: Bilingual;
  saleMode: Bilingual;
  inspectionNote: Bilingual;
  illustrativePriceSar: number | null;
  image: ImageRef;
  /** Optional link to a live listing row (presentation only; not a completed sale). */
  listingId: string;
  sellerUserId: string;
  storyAttribution: Bilingual;
  storyRole: Bilingual;
  specs: BilingualList;
}

export interface ShowcasesDoc {
  items: ShowcaseItem[];
}

/* ------------------------------------------------------------ §14 Footer */

export interface FooterLink {
  id: string;
  label: Bilingual;
  target: LinkTarget;
  visible: boolean;
}

export interface FooterGroup {
  id: string;
  kind: 'links' | 'breeds' | 'account';
  title: Bilingual;
  /** Account group only: heading shown to signed-in members. */
  altTitle: Bilingual;
  visible: boolean;
  links: FooterLink[];
}

export interface FooterDoc {
  description: Bilingual;
  copyright: Bilingual;
  logoVariant: 'auto' | 'footer' | 'darkBackground';
  showContactIcons: boolean;
  showSocialLinks: boolean;
  showAddress: boolean;
  groups: FooterGroup[];
  legalLinks: FooterLink[];
  showPatternBackground: boolean;
}

/* ------------------------------------------------------------ §14 Contact */

export type SocialPlatform = 'x' | 'instagram' | 'snapchat' | 'tiktok' | 'youtube' | 'facebook' | 'linkedin';

export interface ContactDoc {
  phone: string;
  phoneDisplay: string;
  whatsapp: string;
  email: string;
  secondaryEmail: string;
  supportHours: Bilingual;
  address: Bilingual;
  social: Array<{ id: string; platform: SocialPlatform; url: string; visible: boolean }>;
}

/* -------------------------------------------------------- §15 Translations */

export interface TranslationsDoc {
  overrides: Record<string, { ar: string; en: string }>;
}

/* ------------------------------------------------------------------ §16 SEO */

export const SEO_PAGE_KEYS = [
  'home',
  'listings',
  'breeders',
  'breeds',
  'services',
  'pricing',
  'commission',
  'occasions',
  'how',
  'help',
  'about',
  'rules',
  'privacy',
  'terms',
  'contact',
  'weights',
  'gestation',
  'feast',
  'transport',
  'feed',
] as const;

export type SeoPageKey = (typeof SEO_PAGE_KEYS)[number];

export interface SeoPageSettings {
  title: Bilingual;
  description: Bilingual;
  ogTitle: Bilingual;
  ogDescription: Bilingual;
  ogImage: ImageRef;
  canonicalPath: string;
  index: boolean;
}

export interface SeoDoc {
  global: {
    siteName: Bilingual;
    titleSuffix: Bilingual;
    defaultDescription: Bilingual;
    ogImage: ImageRef;
    twitterCard: 'summary_large_image' | 'summary';
  };
  pages: Record<SeoPageKey, SeoPageSettings>;
}

/* ------------------------------------------------------- §18 Responsive */

export interface ResponsiveDoc {
  heroImageHeight: { mobile: BannerHeight; tablet: BannerHeight };
  listingGridMobile: 'single' | 'double';
  listingGridTablet: 'two' | 'three';
  mobileTypography: 'standard' | 'comfortable';
  bottomNavLabels: 'show' | 'hide';
  compactMobileAnnouncement: boolean;
}

/* --------------------------------------------------------------- Registry */

export interface CmsDocMap {
  announcements: AnnouncementsDoc;
  homeHero: HomeHeroDoc;
  innerBanners: InnerBannersDoc;
  homeSections: HomeSectionsDoc;
  navigation: NavigationDoc;
  branding: BrandingDoc;
  pages: PagesDoc;
  catalog: CatalogDoc;
  offerings: OfferingsDoc;
  showcases: ShowcasesDoc;
  helpCenter: HelpCenterDoc;
  footer: FooterDoc;
  contact: ContactDoc;
  translations: TranslationsDoc;
  seo: SeoDoc;
  responsive: ResponsiveDoc;
}

export type CmsDocs = { [K in CmsDocKey]: CmsDocMap[K] };

export interface CmsMediaPublic {
  id: string;
  url: string;
  width: number;
  height: number;
  mime: string;
  alt: Bilingual;
  variants: Array<{ width: number; url: string }>;
}

/** Payload returned by the public read-only endpoint (published content only). */
export interface CmsPublicConfig {
  version: string;
  generatedAt: string;
  nextRefreshAt: string | null;
  preview: boolean;
  docs: CmsDocs;
  media: Record<string, CmsMediaPublic>;
  authoritative: {
    commissionRatePercent: number;
    promoEnabled: boolean;
    promoFreeDays: number;
    promoFreeListingsCount: number;
    featuredWeeklyPriceSar: number;
  };
}

export interface CmsActor {
  id: string;
  name: string;
}

export interface CmsDocumentMeta {
  key: CmsDocKey;
  draftRevision: number;
  hasDraft: boolean;
  draftUpdatedAt: string | null;
  draftUpdatedBy: CmsActor | null;
  publishedVersion: number;
  publishedAt: string | null;
  publishedBy: CmsActor | null;
  source: 'published' | 'legacy' | 'default';
  pendingSchedules: number;
}

export type CmsRevisionAction =
  | 'publish'
  | 'scheduled_publish'
  | 'restore'
  | 'unpublish'
  | 'reset_default';

export interface CmsRevisionSummary {
  id: string;
  docKey: CmsDocKey;
  version: number;
  action: CmsRevisionAction;
  note: string;
  createdAt: string;
  createdBy: CmsActor | null;
}

export type CmsScheduleStatus = 'pending' | 'running' | 'published' | 'cancelled' | 'failed';

export interface CmsScheduleSummary {
  id: string;
  docKey: CmsDocKey;
  runAt: string;
  status: CmsScheduleStatus;
  note: string;
  createdAt: string;
  createdBy: CmsActor | null;
  resultVersion: number | null;
  lastError: string | null;
  attempts: number;
}

export interface CmsValidationIssue {
  path: string;
  message: string;
  severity: 'error' | 'warning';
}

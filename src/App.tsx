import { StyledSelect } from './components/StyledSelect';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { SeoRouteHead } from './components/SeoRouteHead';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  Bell,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Gift,
  Info,
  Loader2,
  MapPin,
  Megaphone,
  Percent,
  Phone,
  Plus,
  Search,
  SlidersHorizontal,
  Star,
  Tag,
  Truck,
  X,
} from 'lucide-react';
import { api, setCsrfToken } from './lib/api';
import { normalizeSaudiMobileClient } from './lib/auth-validation';
import { useI18n } from './lib/i18n';
import { SiteCustomizationProvider } from './lib/site-customization-context';
import { CmsProvider, useCms, useCmsNavigate } from './lib/cms/context';
import { cmsToLegacySiteCustomization } from './lib/cms/legacy';
import { cmsPreviewParams } from './lib/cms/preview-params';
import { announcementsByDevice, deviceVisibilityClass, pickList } from './lib/cms/runtime';
import type { AnnouncementIcon, CmsAnnouncement, CmsHomeSection, HomeBuiltinSection } from './lib/cms/types';
import { buildHomeShowcaseGridClass } from './lib/home-showcase-grid';
import { CmsHomeSections, CmsImage, CmsPageNotices, useCmsOverride } from './components/cms/CmsPublic';

/** Public pages without an inner banner; their owner notices render from the app shell. */
const SHELL_NOTICE_PAGES = new Set<string>(['listings', 'detail', 'add', 'breeders', 'seller', 'dashboard', 'messages', 'login']);
import { trBreedName, trRegionName } from './lib/bilingual';
import type { AdminSection, AppNotification, BootstrapPayload, Listing } from './types/marketplace';
import type { GoogleAuthSuccessPayload } from './components/AuthView';
import { Header } from './components/Header';
import { Modal } from './components/Modal';
import { HeroSearch, type QuickFilterValues } from './components/HeroSearch';
import { ContactSection } from './components/ContactSection';
import {
  HomeBreedersSection,
  HomeBreedsSection,
  HomeCategoriesSection,
  HomeNewsletterSection,
  HomeServicesSection,
} from './components/HomeSections';
import { HomeCelebimSection, type HomeCelebimSectionKey } from './components/HomeCelebimLowerSections';
import { DynamicHeroBanner } from './components/DynamicHeroBanner';
import { ListingCard } from './components/ListingCard';
import {
  DEFAULT_DIRECTORY_FILTERS,
  type DirectoryFilters,
} from './lib/listing-search';
import { DEFAULT_OCCASION_SLUG, type OccasionSlug } from './lib/occasions';
import { BrandLogo } from './components/BrandLogo';
import { Footer } from './components/Footer';
import { MobileBottomNav } from './components/MobileBottomNav';
import {
  partitionSellersByVerification,
  resolveRequestedListing,
  resolveRequestedSeller,
} from './lib/marketplace-helpers';
import {
  buildNotificationTargetRoute,
  createRoute,
  parseUrlToRoute,
  routesEqual,
  routeToUrl,
  type AppRoute,
  type AuthMode,
  type DashboardTab,
  type PageView,
} from './lib/router';

// Secondary pages are loaded on demand (code splitting). The components keep their named exports,
// so each lazy() maps the named export to the default shape React.lazy expects.
const ListingDetailView = lazy(() =>
  import('./components/ListingDetailView').then((m) => ({ default: m.ListingDetailView })),
);
const AddListingView = lazy(() =>
  import('./components/AddListingView').then((m) => ({ default: m.AddListingView })),
);
const BreedsAndPricesView = lazy(() =>
  import('./components/BreedsAndPricesView').then((m) => ({ default: m.BreedsAndPricesView })),
);
const BreedersAndGuidesView = lazy(() =>
  import('./components/BreedersAndGuidesView').then((m) => ({ default: m.BreedersAndGuidesView })),
);
const ServicesView = lazy(() =>
  import('./components/ServicesView').then((m) => ({ default: m.ServicesView })),
);
const NewsletterTokenView = lazy(() =>
  import('./components/NewsletterTokenView').then((m) => ({ default: m.NewsletterTokenView })),
);
const WeightsCalculatorView = lazy(() =>
  import('./components/WeightsCalculatorView').then((m) => ({ default: m.WeightsCalculatorView })),
);
const GestationCalculatorView = lazy(() =>
  import('./components/GestationCalculatorView').then((m) => ({ default: m.GestationCalculatorView })),
);
const FeastCalculatorView = lazy(() =>
  import('./components/FeastCalculatorView').then((m) => ({ default: m.FeastCalculatorView })),
);
const OccasionsView = lazy(() =>
  import('./components/OccasionsView').then((m) => ({ default: m.OccasionsView })),
);
const HowItWorksView = lazy(() =>
  import('./components/HowItWorksView').then((m) => ({ default: m.HowItWorksView })),
);
const PricingView = lazy(() =>
  import('./components/PricingView').then((m) => ({ default: m.PricingView })),
);
const CommissionView = lazy(() =>
  import('./components/CommissionView').then((m) => ({ default: m.CommissionView })),
);
const AccountCenterView = lazy(() =>
  import('./components/AccountCenterView').then((m) => ({ default: m.AccountCenterView })),
);
const MessagesView = lazy(() =>
  import('./components/MessagesView').then((m) => ({ default: m.MessagesView })),
);
const SellerProfileView = lazy(() =>
  import('./components/SellerProfileView').then((m) => ({ default: m.SellerProfileView })),
);
const AuthView = lazy(() => import('./components/AuthView').then((m) => ({ default: m.AuthView })));
const ListingsDirectory = lazy(() =>
  import('./components/ListingsDirectory').then((m) => ({ default: m.ListingsDirectory }))
);
const AiAssistantWidget = lazy(() =>
  import('./components/AiAssistantWidget').then((m) => ({ default: m.AiAssistantWidget }))
);
const TransportCalculatorView = lazy(() =>
  import('./components/TransportCalculatorView').then((m) => ({
    default: m.TransportCalculatorView,
  }))
);
const FeedCalculatorView = lazy(() =>
  import('./components/FeedCalculatorView').then((m) => ({ default: m.FeedCalculatorView }))
);
const HelpCenterView = lazy(() =>
  import('./components/KnowledgePolicyViews').then((m) => ({ default: m.HelpCenterView }))
);
const HelpOnboardingCoach = lazy(() =>
  import('./components/help/HelpOnboardingCoach').then((m) => ({ default: m.HelpOnboardingCoach }))
);
const PolicyInfoView = lazy(() =>
  import('./components/KnowledgePolicyViews').then((m) => ({ default: m.PolicyInfoView }))
);
const AdminDashboardPanel = lazy(() =>
  import('./components/AdminDashboardPanel').then((m) => ({ default: m.AdminDashboardPanel }))
);
const AdminLoginPortal = lazy(() =>
  import('./components/admin/AdminLoginPortal').then((m) => ({ default: m.AdminLoginPortal }))
);

function PageFallback() {
  return (
    <div
      className="min-h-[52vh] flex flex-col items-center justify-center gap-3 text-center"
      role="status"
      aria-live="polite"
    >
      <span className="inline-flex h-10 w-10 opacity-80 animate-pulse" aria-hidden="true">
        <BrandLogo variant="loader" loading="eager" className="h-full w-full object-contain" />
      </span>
      <h1 className="text-sm font-semibold text-[var(--color-muted)]">جاري التحميل...</h1>
    </div>
  );
}

const DEFAULT_FILTERS: DirectoryFilters = DEFAULT_DIRECTORY_FILTERS;

type ThemeMode = 'light' | 'dark' | 'system';

/** Theme forced by an admin CMS preview frame (never persisted to the admin's own preference). */
function previewThemeMode(): ThemeMode | null {
  return cmsPreviewParams().theme;
}

function resolveInitialThemeMode(): ThemeMode {
  const preview = previewThemeMode();
  if (preview) return preview;
  try {
    const saved = localStorage.getItem('souq-theme');
    if (saved === 'dark' || saved === 'light' || saved === 'system') return saved;
  } catch {
    // ignore storage access issues
  }
  return 'system';
}

function getSystemTheme(): 'light' | 'dark' {
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
}

const ANNOUNCEMENT_ICONS: Record<Exclude<AnnouncementIcon, ''>, typeof Megaphone> = {
  megaphone: Megaphone,
  tag: Tag,
  gift: Gift,
  star: Star,
  info: Info,
  bell: Bell,
  truck: Truck,
  percent: Percent,
};

function SiteAnnouncementBanner({ currentPage }: { currentPage: PageView }) {
  const { docs, nowMs, text } = useCms();
  const { dir, isEn, lang } = useI18n();
  const cmsNavigate = useCmsNavigate();
  const [dismissed, setDismissed] = useState<ReadonlySet<string>>(() => new Set());
  const [details, setDetails] = useState<CmsAnnouncement | null>(null);

  const entries = announcementsByDevice(docs.announcements, currentPage, nowMs).filter(
    (entry) => !dismissed.has(entry.announcement.id)
  );
  const compactMobile = docs.responsive.compactMobileAnnouncement;
  const promo = docs.pages.promoOffer;
  const CtaArrow = isEn ? ArrowRight : ArrowLeft;

  return (
    <>
      {entries.map(({ announcement: bar, devices }) => {
        const headline = text(bar.headline).trim();
        if (!headline) return null;
        const ctaLabel = text(bar.ctaLabel).trim();
        const deviceClass = deviceVisibilityClass({
          mobile: devices.includes('mobile'),
          tablet: devices.includes('tablet'),
          desktop: devices.includes('desktop'),
        });
        const isCustom = bar.tone === 'custom';
        const isPrimary = bar.tone === 'primary';
        const isWarmCream = bar.tone === 'warm-cream';

        const toneClass = isCustom
          ? 'border-b border-black/10'
          : isPrimary
          ? 'bg-[var(--color-green)] text-white border-b border-white/15'
          : isWarmCream
          ? 'bg-[var(--color-surface)] text-[var(--color-ink)] border-b border-[var(--color-border)]'
          : 'bg-[#4E3B29] text-white border-b border-[#C79A54]/20 dark:border-white/10';

        const linkClass = isCustom
          ? 'text-inherit opacity-95 hover:opacity-100'
          : isPrimary
          ? 'text-white/95 hover:text-white'
          : isWarmCream
          ? 'text-[var(--color-green)] hover:text-[var(--color-green-hover)]'
          : 'text-[#DCBA7C] hover:text-[#E8D4A8]';

        const closeClass = isCustom
          ? 'text-inherit opacity-60 hover:opacity-100'
          : isWarmCream
          ? 'text-[var(--color-ink)]/55 hover:text-[var(--color-ink)]'
          : 'text-white/55 hover:text-white';

        const Icon = bar.icon ? ANNOUNCEMENT_ICONS[bar.icon] : null;

        const handleCtaClick = () => {
          if (bar.ctaTarget === 'action:promo-offer') {
            setDetails(bar);
            return;
          }
          cmsNavigate(bar.ctaTarget);
        };

        return (
          <div
            key={bar.id}
            dir={dir}
            role="region"
            aria-label={isEn ? 'Promotional announcement' : 'إعلان ترويجي'}
            data-announcement-id={bar.id}
            className={`relative w-full overflow-x-clip ${toneClass} transition-colors${deviceClass ? ` ${deviceClass}` : ''}`}
            style={isCustom ? { backgroundColor: bar.backgroundColor, color: bar.textColor } : undefined}
          >
            <div className="mx-auto flex h-9 min-h-9 max-w-[1440px] items-center justify-center ps-3 pe-8 sm:h-[34px] sm:min-h-[34px] sm:px-12 sm:py-0">
              <div className="flex min-w-0 max-w-full flex-nowrap items-center justify-center gap-x-1.5 text-center sm:gap-x-3">
                {bar.iconImage ? (
                  <CmsImage value={bar.iconImage} alt="" className="h-3.5 w-3.5 shrink-0 object-contain sm:h-4 sm:w-4" />
                ) : Icon ? (
                  <Icon size={12} strokeWidth={1.9} aria-hidden="true" className="shrink-0 opacity-90 sm:h-[13px] sm:w-[13px]" />
                ) : null}
                <p
                  className={`truncate text-[11px] font-bold leading-tight tracking-[0.005em] text-inherit sm:max-w-none sm:whitespace-nowrap sm:text-[12px] sm:font-medium ${
                    ctaLabel ? 'max-w-[58vw]' : 'max-w-[84vw]'
                  }`}
                >
                  {headline}
                </p>
                {ctaLabel && (
                  <button
                    type="button"
                    onClick={handleCtaClick}
                    className={`inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap text-[10px] font-semibold leading-tight underline-offset-4 transition-colors hover:underline focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C79A54] rounded-sm cursor-pointer sm:gap-1 sm:text-[12px] ${linkClass}`}
                  >
                    <span>{ctaLabel}</span>
                    <CtaArrow size={10} strokeWidth={1.9} aria-hidden="true" className="shrink-0" />
                  </button>
                )}
              </div>
            </div>
            {bar.dismissible && (
              <button
                type="button"
                onClick={() => setDismissed((prev) => new Set(prev).add(bar.id))}
                aria-label={isEn ? 'Dismiss announcement' : 'إغلاق الشريط الإعلاني'}
                className={`absolute end-1 top-1/2 -translate-y-1/2 inline-flex h-7 w-7 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C79A54] cursor-pointer sm:end-4 sm:h-6 sm:w-6 lg:end-6 ${closeClass}`}
              >
                <X size={12} strokeWidth={1.75} aria-hidden="true" />
              </button>
            )}
          </div>
        );
      })}

      <Modal
        open={Boolean(details)}
        onClose={() => setDetails(null)}
        title={text(promo.title)}
        subtitle={text(promo.subtitle)}
        size="md"
      >
        <div dir={dir} className="space-y-4">
          <p className="text-[14.5px] leading-[1.75] text-[var(--color-ink)]">
            {details ? text(details.description).trim() : ''}
          </p>

          <ul className="space-y-2.5 border-y border-[var(--color-border)] py-4 text-[13.5px] leading-relaxed text-[var(--color-ink)]">
            {pickList(promo.bullets, lang).map((bullet) => (
              <li key={bullet} className="flex items-start gap-2.5">
                <Check size={15} className="mt-1 shrink-0 text-[#C79A54]" aria-hidden="true" />
                <span>{text({ ar: bullet, en: bullet })}</span>
              </li>
            ))}
          </ul>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                setDetails(null);
                cmsNavigate('/commission');
              }}
              className="rounded-lg border border-[var(--color-border)] px-4 py-2 text-[13px] font-semibold text-[var(--color-ink)] transition-colors hover:bg-[var(--color-canvas)] cursor-pointer"
            >
              {text(promo.pageCta)}
            </button>
            <button
              type="button"
              onClick={() => setDetails(null)}
              className="rounded-lg bg-[#4E3B29] px-5 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-[#3F2F21] cursor-pointer"
            >
              {text(promo.closeLabel)}
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}

function CmsLegacySiteCustomization({ children }: { children: ReactNode }) {
  const { docs } = useCms();
  const legacy = useMemo(() => cmsToLegacySiteCustomization(docs), [docs]);
  return <SiteCustomizationProvider initialConfig={legacy}>{children}</SiteCustomizationProvider>;
}

function LatestListingsShowcaseHeader({
  count,
  onBrowseAll,
}: {
  count: number;
  onBrowseAll: () => void;
}) {
  const { isEn } = useI18n();
  const override = useCmsOverride();
  const section = useCms().docs.homeSections.sections.find((s) => s.builtin === 'latestListings');
  const DirArrow = isEn ? ArrowRight : ArrowLeft;

  return (
    <div className="mb-2 flex flex-row items-center justify-between gap-2 border-b border-[#E8DEC8]/70 pb-1.5 dark:border-white/10 sm:mb-5 sm:items-end sm:border-[var(--color-border)] sm:gap-4 sm:pb-3.5">
      <div className="text-start min-w-0 flex-1 flex items-center gap-1.5 sm:block">
        <span
          className="sm:hidden w-[3px] h-3.5 rounded-full bg-gradient-to-b from-[#D5A95A] to-[#8C5E22] shrink-0"
          aria-hidden="true"
        />
        <div
          className={`hidden sm:block text-[11px] font-extrabold text-[var(--color-gold-hover)] dark:text-[var(--color-gold)] ${
            isEn ? 'uppercase tracking-[0.16em]' : ''
          }`}
        >
          {override(section?.eyebrow, isEn ? 'Listing Showcase' : 'أحدث العروض المعتمدة')}
        </div>
        <div className="flex items-baseline gap-1.5 min-w-0 sm:block">
          <h2
            id="home-latest-listings-heading"
            className="font-display text-[15px] font-extrabold leading-tight tracking-tight text-[#2B1B10] dark:text-[#F6EFE2] truncate sm:mt-1 sm:text-[30px] sm:font-black sm:leading-[1.18] sm:text-[var(--color-ink)]"
          >
            {override(section?.title, isEn ? 'Latest Livestock Listings' : 'حلال معروض الآن')}
          </h2>
          <span
            className="sm:hidden inline-flex items-center rounded-full bg-[#F3E9D8] dark:bg-white/10 px-1.5 py-[1px] text-[9.5px] font-bold text-[#7A5628] dark:text-[#E6C891] tabular-nums shrink-0"
            aria-live="polite"
          >
            {count.toLocaleString('en-US')}
          </span>
        </div>
        <p className="mt-1 hidden text-[13.5px] text-[var(--color-muted)] sm:block">
          {override(
            section?.subtitle,
            isEn
              ? 'Filter, compare, and open the listing that fits you.'
              : 'إعلانات تمت مراجعتها من قِبل فريق رِفاد لضمان وضوح المواصفات والأسعار.'
          )}
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        <p
          className="hidden sm:block text-[13px] font-semibold text-[var(--color-muted)] tabular-nums"
          aria-live="polite"
        >
          <strong className="text-[var(--color-ink)]">{count.toLocaleString('en-US')}</strong>{' '}
          {isEn ? 'listings' : 'إعلان'}
        </p>
        <span aria-hidden="true" className="hidden sm:block h-4 w-px bg-[var(--color-border)]" />
          <button
          type="button"
          onClick={onBrowseAll}
          className="inline-flex items-center gap-0.5 sm:gap-1.5 text-[10.5px] sm:text-[13px] font-bold sm:font-extrabold text-[#8A612E] dark:text-[#E2B96D] sm:text-[var(--color-green-ink)] hover:underline cursor-pointer whitespace-nowrap"
        >
          <span className="hidden sm:inline">{isEn ? 'Explore Marketplace' : 'عرض جميع الإعلانات'}</span>
          <span className="sm:hidden">{isEn ? 'See all' : 'عرض المزيد'}</span>
          <DirArrow className="h-3 w-3 sm:h-4 sm:w-4 shrink-0" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

/** Home showcase pagination/grid driven by the owner's section limit, layout and density presets. */
function useShowcaseGrid(section: CmsHomeSection | undefined, listingCount: number) {
  const { docs } = useCms();
  return {
    pageSize: section?.limit || 8,
    gridClass: buildHomeShowcaseGridClass(section, docs.responsive, listingCount),
  };
}

function ShowcaseGrid({
  section,
  listingCount,
  children,
}: {
  section: CmsHomeSection;
  listingCount: number;
  children: ReactNode;
}) {
  const { gridClass } = useShowcaseGrid(section, listingCount);
  return <div className={gridClass}>{children}</div>;
}

function ShowcaseEmptyTitle({ breedName, hasBreed }: { breedName: string; hasBreed: boolean }) {
  const { docs, text } = useCms();
  const empty = docs.pages.emptyStates;
  if (hasBreed) return <>{text(empty.homeListingsBreedTitle).replace('{breed}', breedName)}</>;
  return <>{text(empty.homeListingsTitle)}</>;
}

function ShowcaseEmptyText() {
  const { docs, text } = useCms();
  return <>{text(docs.pages.emptyStates.homeListingsText)}</>;
}

export default function App() {
  const [themeMode, setThemeMode] = useState<ThemeMode>(resolveInitialThemeMode);
  const [systemTheme, setSystemTheme] = useState<'light' | 'dark'>(getSystemTheme);
  const theme: 'light' | 'dark' = themeMode === 'system' ? systemTheme : themeMode;
  const [bootstrap, setBootstrap] = useState<BootstrapPayload | null>(null);
  const [publishedListings, setPublishedListings] = useState<Listing[]>([]);
  const [publishedListingsTotal, setPublishedListingsTotal] = useState<number>(0);
  const [listingsRefreshNonce, setListingsRefreshNonce] = useState<number>(0);
  const [allListings, setAllListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const initialRoute = useMemo<AppRoute>(() => {
    if (typeof window === 'undefined') return createRoute({ page: 'home' });
    try {
      return parseUrlToRoute(window.location.pathname, window.location.search);
    } catch {
      return createRoute({ page: 'home' });
    }
  }, []);

  const [page, setPage] = useState<PageView>(initialRoute.page);
  const [selectedListingId, setSelectedListingId] = useState<string | null>(initialRoute.listingId);
  const [editingListingId, setEditingListingId] = useState<string | null>(
    initialRoute.editingListingId
  );
  const [selectedSellerId, setSelectedSellerId] = useState<string | null>(initialRoute.sellerId);
  const [authMode, setAuthMode] = useState<AuthMode>(initialRoute.authMode);
  const [occasionSlug, setOccasionSlug] = useState<OccasionSlug>(
    initialRoute.occasionSlug || DEFAULT_OCCASION_SLUG
  );
  const [targetCommentId, setTargetCommentId] = useState<string | null>(initialRoute.commentId);
  const [helpArticleSlug, setHelpArticleSlug] = useState<string | null>(initialRoute.helpArticleSlug);
  const [helpCategorySlug, setHelpCategorySlug] = useState<string | null>(initialRoute.helpCategorySlug);
  const [activeDashboardTab, setActiveDashboardTab] = useState<DashboardTab | null>(
    initialRoute.dashboardTab
  );
  const [adminSection, setAdminSection] = useState<AdminSection | null>(
    initialRoute.adminSection
  );
  const { lang, isEn } = useI18n();
  const [homeBreedFilter, setHomeBreedFilter] = useState<string>('all');
  const [homeRegionFilter, setHomeRegionFilter] = useState<string>('all');
  const [homeSortBy, setHomeSortBy] = useState<'recommended' | 'newest' | 'price-asc' | 'price-desc' | 'most-viewed'>('recommended');
  const [homePage, setHomePage] = useState<number>(1);
  const [filters, setFilters] = useState<DirectoryFilters>(() =>
    initialRoute.page === 'listings' ? initialRoute.listingFilters : DEFAULT_FILTERS
  );
  const [toast, setToast] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [commentRefreshMap, setCommentRefreshMap] = useState<Record<string, number>>({});
  const [offerRefreshMap, setOfferRefreshMap] = useState<Record<string, number>>({});
  const [dashboardRequestedTab, setDashboardRequestedTab] = useState<DashboardTab | null>(
    initialRoute.dashboardTab
  );
  const [dashboardRequestedConvId, setDashboardRequestedConvId] = useState<string | null>(
    initialRoute.conversationId
  );
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(
    initialRoute.page === 'messages' ? initialRoute.conversationId : null
  );
  const [addFormDirty, setAddFormDirty] = useState(false);
  const [pendingAddLeaveRoute, setPendingAddLeaveRoute] = useState<AppRoute | null>(null);
  const [showProfileCompletionModal, setShowProfileCompletionModal] = useState(false);
  const [profileCompletionPhone, setProfileCompletionPhone] = useState('');
  const [profileCompletionName, setProfileCompletionName] = useState('');
  const [profileCompletionBusy, setProfileCompletionBusy] = useState(false);
  const [profileCompletionError, setProfileCompletionError] = useState('');
  const postAuthRouteRef = useRef<AppRoute | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (event: MediaQueryListEvent) => {
      setSystemTheme(event.matches ? 'dark' : 'light');
    };
    setSystemTheme(mq.matches ? 'dark' : 'light');
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', handleChange);
      return () => mq.removeEventListener('change', handleChange);
    }
    mq.addListener(handleChange);
    return () => mq.removeListener(handleChange);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  useEffect(() => {
    if (previewThemeMode()) return;
    try {
      localStorage.setItem('souq-theme', themeMode);
    } catch {
      // ignore storage errors
    }
  }, [themeMode]);

  const selectThemeMode = useCallback((mode: ThemeMode) => {
    setThemeMode(mode);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeMode((prev) => {
      const resolved = prev === 'system' ? getSystemTheme() : prev;
      return resolved === 'dark' ? 'light' : 'dark';
    });
  }, []);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 4500);
  }, []);

  const refreshActivityData = useCallback(async () => {
    try {
      const activity = await api.getActivitySnapshot();
      setBootstrap((prev) =>
        prev
          ? {
              ...prev,
              favoriteIds: activity.favoriteIds,
              likedListingIds: activity.likedListingIds,
              conversations: activity.conversations,
              priceOffers: activity.priceOffers,
              reports: activity.reports,
              auditLogs: activity.auditLogs,
              commissionSettings: activity.commissionSettings ?? prev.commissionSettings,
              commissionEligibility: activity.commissionEligibility ?? prev.commissionEligibility,
              myCommissionRecords: activity.myCommissionRecords ?? prev.myCommissionRecords,
            }
          : prev
      );
      setNotifications(activity.notifications || []);
    } catch {
      // Transient background refresh failure does not disrupt active UI state
    }
  }, []);

  const fetchAllData = useCallback(async () => {
    try {
      const boot = await api.bootstrap();
      setCsrfToken(boot.csrfToken);
      setBootstrap(boot);
      setNotifications(boot.notifications || []);

      const pubRes = await api.getListings({ status: 'Published' });
      setPublishedListings(pubRes.listings);
      setPublishedListingsTotal(
        typeof pubRes.totalCount === 'number' ? pubRes.totalCount : pubRes.listings.length
      );
      setListingsRefreshNonce((n) => n + 1);

      // Load user/admin accessible listings across all pages & statuses without 50-item truncation
      if (!boot.currentUser) {
        // Visitor: public listings only.
        setAllListings(pubRes.listings);
      } else if (boot.currentUser.role === 'admin') {
        const adminRes = await api.getAllListingsPaginated({ includeAllStatuses: true });
        const merged = [...adminRes.listings];
        pubRes.listings.forEach((p) => {
          if (!merged.some((m) => m.id === p.id)) merged.push(p);
        });
        setAllListings(merged);
      } else {
        const mineRes = await api.getAllListingsPaginated({ sellerId: boot.currentUser.id });
        const merged = [...mineRes.listings];
        pubRes.listings.forEach((p) => {
          if (!merged.some((m) => m.id === p.id)) merged.push(p);
        });
        setAllListings(merged);
      }
      setError('');
      return boot;
    } catch (err: any) {
      setError(err?.message || 'تعذر تحميل بيانات المنصة');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const loadAllData = useCallback(async (): Promise<void> => {
    await fetchAllData();
  }, [fetchAllData]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  const currentUserId = bootstrap?.currentUser?.id;

  useEffect(() => {
    if (!currentUserId) return;

    let socket: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let disposed = false;
    let failedAttempts = 0;

    const connect = () => {
      if (disposed) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      // The server identifies the connection from the session cookie; nothing about identity is sent here.
      const wsUrl = `${protocol}//${window.location.host}/ws`;
      socket = new WebSocket(wsUrl);

      socket.addEventListener('open', () => {
        failedAttempts = 0;
      });

      socket.addEventListener('message', (event) => {
        try {
          const payload = JSON.parse(String(event.data));
          if (payload.type === 'notifications:init' || payload.type === 'notifications:updated') {
            if (Array.isArray(payload.notifications)) {
              setNotifications(payload.notifications);
            }
          } else if (payload.type === 'notification:new' && payload.notification) {
            const incoming = payload.notification as AppNotification;
            setNotifications((prev) => {
              if (prev.some((item) => item.id === incoming.id)) return prev;
              return [incoming, ...prev];
            });
            notify(incoming.title);
            if (
              incoming.listingId &&
              (incoming.type === 'new_comment' || incoming.type === 'comment_reply')
            ) {
              const targetListingId = incoming.listingId;
              setCommentRefreshMap((prev) => ({
                ...prev,
                [targetListingId]: (prev[targetListingId] || 0) + 1,
              }));
              refreshActivityData();
            } else if (
              incoming.type === 'listing_approved' ||
              incoming.type === 'listing_rejected' ||
              incoming.type === 'seller_verified' ||
              incoming.type === 'seller_verification_rejected' ||
              incoming.type === 'commission_due' ||
              incoming.type === 'commission_submitted' ||
              incoming.type === 'commission_approved' ||
              incoming.type === 'commission_rejected' ||
              incoming.type === 'featured_approved'
            ) {
              loadAllData();
            } else if (incoming.type !== 'listing_liked') {
              refreshActivityData();
            }
          } else if (payload.type === 'listing:comments-updated' && payload.listingId) {
            const targetListingId = String(payload.listingId);
            setCommentRefreshMap((prev) => ({
              ...prev,
              [targetListingId]: (prev[targetListingId] || 0) + 1,
            }));
          } else if (
            payload.type === 'listing:likes-updated' &&
            payload.listingId &&
            typeof payload.likesCount === 'number'
          ) {
            const targetListingId = String(payload.listingId);
            const nextCount = payload.likesCount;
            setPublishedListings((prev) =>
              prev.map((item) =>
                item.id === targetListingId ? { ...item, likesCount: nextCount } : item
              )
            );
            setAllListings((prev) =>
              prev.map((item) =>
                item.id === targetListingId ? { ...item, likesCount: nextCount } : item
              )
            );
          } else if (
            payload.type === 'listing:views-updated' &&
            payload.listingId &&
            typeof payload.viewsCount === 'number'
          ) {
            const targetListingId = String(payload.listingId);
            const nextViews = payload.viewsCount;
            setPublishedListings((prev) =>
              prev.map((item) =>
                item.id === targetListingId ? { ...item, viewsCount: nextViews } : item
              )
            );
            setAllListings((prev) =>
              prev.map((item) =>
                item.id === targetListingId ? { ...item, viewsCount: nextViews } : item
              )
            );
          } else if (
            payload.type === 'listing:offers-updated' &&
            payload.listingId
          ) {
            const targetListingId = String(payload.listingId);
            const nextHighest =
              typeof payload.highestBid === 'number' ? payload.highestBid : null;
            const nextCount =
              typeof payload.bidsCount === 'number' ? payload.bidsCount : 0;
            const nextAccepted =
              typeof payload.acceptedBidId === 'string' ? payload.acceptedBidId : null;
            const patchOfferSummary = (items: Listing[]) =>
              items.map((item) =>
                item.id === targetListingId
                  ? {
                      ...item,
                      highestBid: nextHighest,
                      bidsCount: nextCount,
                      acceptedBidId: nextAccepted,
                    }
                  : item
              );
            setPublishedListings(patchOfferSummary);
            setAllListings(patchOfferSummary);
            setOfferRefreshMap((prev) => ({
              ...prev,
              [targetListingId]: (prev[targetListingId] || 0) + 1,
            }));
          } else if (payload.type === 'offer:updated') {
            refreshActivityData();
            if (payload.offer?.listingId) {
              const targetListingId = String(payload.offer.listingId);
              setOfferRefreshMap((prev) => ({
                ...prev,
                [targetListingId]: (prev[targetListingId] || 0) + 1,
              }));
            }
          } else if (payload.type === 'conversation:updated') {
            if (payload.conversation?.id) {
              const updatedConv = payload.conversation;
              setBootstrap((prev) => {
                if (!prev) return prev;
                const exists = prev.conversations.some((c) => c.id === updatedConv.id);
                const nextConversations = exists
                  ? prev.conversations.map((c) => (c.id === updatedConv.id ? updatedConv : c))
                  : [updatedConv, ...prev.conversations];
                return { ...prev, conversations: nextConversations };
              });
            }
            refreshActivityData();
          }
        } catch {
          // Ignore malformed WS payloads
        }
      });

      socket.addEventListener('close', (event) => {
        if (disposed) return;
        // 4401: the server ended our session. Repeated failures: the handshake is being refused (signed out).
        failedAttempts += 1;
        if (event.code === 4401) {
          loadAllData();
          return;
        }
        if (failedAttempts === 6) loadAllData(); // refresh auth state once; retries continue with backoff
        reconnectTimer = window.setTimeout(connect, Math.min(30_000, 2500 * failedAttempts));
      });
    };

    connect();

    return () => {
      disposed = true;
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
      }
      if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
        socket.close();
      }
    };
  }, [currentUserId, loadAllData, refreshActivityData, notify]);

  const applyRouteState = useCallback(
    (route: AppRoute, options: { skipDashboardHint?: boolean } = {}) => {
      setPage(route.page);
      setSelectedListingId(route.page === 'detail' ? route.listingId : null);
      setSelectedSellerId(route.page === 'seller' ? route.sellerId : null);
      setEditingListingId(route.page === 'add' ? route.editingListingId : null);
      setTargetCommentId(route.page === 'detail' ? route.commentId : null);
      setAuthMode(route.page === 'login' ? route.authMode : 'login');
      if (route.page === 'occasions') {
        setOccasionSlug(route.occasionSlug || DEFAULT_OCCASION_SLUG);
      }
      if (route.page === 'listings') {
        setFilters(route.listingFilters);
      }
      if (route.page === 'dashboard') {
        if (!options.skipDashboardHint) {
          setDashboardRequestedTab(route.dashboardTab);
          setDashboardRequestedConvId(route.conversationId);
        }
        setActiveDashboardTab(route.dashboardTab);
      } else {
        setDashboardRequestedTab(null);
        setDashboardRequestedConvId(null);
        setActiveDashboardTab(null);
      }
      setSelectedConversationId(route.page === 'messages' ? route.conversationId : null);
      setAdminSection(route.page === 'admin' ? route.adminSection : null);
      setHelpArticleSlug(route.page === 'help' ? route.helpArticleSlug : null);
      setHelpCategorySlug(route.page === 'help' ? route.helpCategorySlug : null);
    },
    []
  );

  const applyRoute = useCallback(
    (
      nextRoute: AppRoute,
      options: {
        replace?: boolean;
        preserveScroll?: boolean;
        bypassUnsavedGuard?: boolean;
        skipDashboardHint?: boolean;
      } = {}
    ) => {
      if (
        !options.bypassUnsavedGuard &&
        page === 'add' &&
        addFormDirty &&
        (nextRoute.page !== 'add' || nextRoute.editingListingId !== editingListingId)
      ) {
        setPendingAddLeaveRoute(nextRoute);
        return;
      }
      applyRouteState(nextRoute, { skipDashboardHint: options.skipDashboardHint });
      if (typeof window !== 'undefined') {
        try {
          const nextUrl = routeToUrl(nextRoute);
          const currentUrl = `${window.location.pathname}${window.location.search}`;
          if (options.replace) {
            window.history.replaceState({ souqRoute: nextRoute }, '', nextUrl);
          } else if (nextUrl !== currentUrl) {
            window.history.pushState({ souqRoute: nextRoute }, '', nextUrl);
          }
        } catch {
          // Ignore history API restrictions
        }
        if (!options.preserveScroll && !nextRoute.commentId) {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }
    },
    [addFormDirty, applyRouteState, editingListingId, page]
  );

  // Sync initial history state and handle browser Back/Forward navigation
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const canonical = routeToUrl(initialRoute);
      const current = `${window.location.pathname}${window.location.search}`;
      window.history.replaceState(
        { souqRoute: initialRoute },
        '',
        `${canonical !== current ? canonical : current}${window.location.hash}`
      );
    } catch {
      // Ignore history API restrictions
    }

    const onPopState = (event: PopStateEvent) => {
      const fromState = event.state?.souqRoute as AppRoute | undefined;
      const next =
        fromState || parseUrlToRoute(window.location.pathname, window.location.search);
      setAddFormDirty(false);
      setPendingAddLeaveRoute(null);
      applyRouteState(next);
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [applyRouteState, initialRoute]);

  const navigate = useCallback(
    (
      nextPage: PageView,
      options: {
        authMode?: AuthMode;
        dashboardTab?: DashboardTab;
        adminSection?: AdminSection | null;
        conversationId?: string | null;
        listingId?: string | null;
        sellerId?: string | null;
        editingListingId?: string | null;
        commentId?: string | null;
        listingFilters?: Partial<DirectoryFilters>;
        occasionSlug?: OccasionSlug | null;
        replace?: boolean;
        preserveScroll?: boolean;
        bypassUnsavedGuard?: boolean;
        skipDashboardHint?: boolean;
        hash?: string;
        helpArticleSlug?: string | null;
        helpCategorySlug?: string | null;
      } = {}
    ) => {
      const nextRoute = createRoute({
        page: nextPage,
        authMode: options.authMode ?? 'login',
        dashboardTab: options.dashboardTab ?? null,
        adminSection: options.adminSection ?? null,
        conversationId: options.conversationId ?? null,
        listingId: options.listingId ?? null,
        sellerId: options.sellerId ?? null,
        editingListingId: options.editingListingId ?? null,
        commentId: options.commentId ?? null,
        occasionSlug:
          nextPage === 'occasions' ? (options.occasionSlug ?? null) : null,
        helpArticleSlug: nextPage === 'help' ? (options.helpArticleSlug ?? null) : null,
        helpCategorySlug: nextPage === 'help' ? (options.helpCategorySlug ?? null) : null,
        listingFilters:
          nextPage === 'listings' ? (options.listingFilters ?? DEFAULT_FILTERS) : undefined,
      });
      if (nextPage === 'occasions') {
        setOccasionSlug(nextRoute.occasionSlug || DEFAULT_OCCASION_SLUG);
      }
      if (nextPage === 'listings') {
        setFilters(nextRoute.listingFilters);
      }
      applyRoute(nextRoute, {
        replace: options.replace,
        preserveScroll: options.preserveScroll || Boolean(options.hash),
        bypassUnsavedGuard: options.bypassUnsavedGuard,
        skipDashboardHint: options.skipDashboardHint,
      });

      if (options.hash && typeof document !== 'undefined') {
        const targetId = options.hash;
        let attempts = 0;
        const tryScrollToAnchor = () => {
          const el = document.getElementById(targetId);
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
            return;
          }
          if (attempts < 20) {
            attempts += 1;
            window.setTimeout(tryScrollToAnchor, 50);
          }
        };
        window.requestAnimationFrame(tryScrollToAnchor);
      }
    },
    [applyRoute]
  );

  // Owner-managed CMS links arrive pre-validated against the public route registry.
  useEffect(() => {
    const onCmsNavigate = (event: Event) => {
      const href = (event as CustomEvent<{ href?: string }>).detail?.href;
      if (!href || !href.startsWith('/') || href.startsWith('//')) return;
      const url = new URL(href, window.location.origin);
      const route = parseUrlToRoute(url.pathname, url.search);
      navigate(route.page, {
        authMode: route.authMode,
        dashboardTab: route.dashboardTab ?? undefined,
        listingId: route.listingId,
        sellerId: route.sellerId,
        listingFilters: route.page === 'listings' ? route.listingFilters : undefined,
        occasionSlug: route.occasionSlug,
        helpArticleSlug: route.helpArticleSlug,
        helpCategorySlug: route.helpCategorySlug,
        hash: url.hash ? decodeURIComponent(url.hash.slice(1)) : undefined,
      });
    };
    window.addEventListener('rifad:navigate', onCmsNavigate);
    return () => window.removeEventListener('rifad:navigate', onCmsNavigate);
  }, [navigate]);

  const currentRouteSnapshot = useCallback((): AppRoute => {
    return createRoute({
      page,
      listingId: selectedListingId,
      sellerId: selectedSellerId,
      editingListingId,
      dashboardTab: activeDashboardTab,
      adminSection,
      conversationId: page === 'messages' ? selectedConversationId : dashboardRequestedConvId,
      commentId: targetCommentId,
      authMode,
      listingFilters: page === 'listings' ? filters : undefined,
      helpArticleSlug: page === 'help' ? helpArticleSlug : null,
      helpCategorySlug: page === 'help' ? helpCategorySlug : null,
    });
  }, [
    page,
    selectedListingId,
    selectedSellerId,
    editingListingId,
    activeDashboardTab,
    adminSection,
    selectedConversationId,
    dashboardRequestedConvId,
    targetCommentId,
    authMode,
    filters,
    helpArticleSlug,
    helpCategorySlug,
  ]);

  const requireAuth = useCallback(
    (mode: AuthMode = 'login') => {
      const current = currentRouteSnapshot();
      if (current.page !== 'login') {
        postAuthRouteRef.current = current;
      }
      navigate('login', { authMode: mode });
    },
    [currentRouteSnapshot, navigate]
  );

  const clearDashboardHint = useCallback(() => {
    setDashboardRequestedTab(null);
    setDashboardRequestedConvId(null);
  }, []);

  const handleMarkAllNotificationsRead = useCallback(async () => {
    setNotifications((prev) => prev.map((item) => ({ ...item, read: true })));
    try {
      await api.markAllNotificationsRead();
    } catch {
      // Optimistic local read state already applied
    }
  }, []);

  const handleOpenNotification = useCallback(
    async (item: AppNotification) => {
      if (!item.read) {
        setNotifications((prev) =>
          prev.map((n) => (n.id === item.id ? { ...n, read: true } : n))
        );
        try {
          await api.markNotificationRead(item.id);
        } catch {
          // Keep optimistic read state
        }
      }

      const targetRoute = buildNotificationTargetRoute(item);
      applyRoute(targetRoute, { preserveScroll: Boolean(targetRoute.commentId) });
    },
    [applyRoute]
  );

  const handleHeroSearch = (quick: QuickFilterValues) => {
    navigate('listings', {
      listingFilters: {
        ...DEFAULT_FILTERS,
        q: quick.q,
        categoryId: quick.categoryId,
        breedId: quick.breedId,
        regionId: quick.regionId,
        maxPrice: quick.maxPrice,
      },
    });
  };

  const applyListingViewCount = useCallback((targetListingId: string, nextViewsCount: number) => {
    setPublishedListings((prev) =>
      prev.map((item) =>
        item.id === targetListingId ? { ...item, viewsCount: nextViewsCount } : item
      )
    );
    setAllListings((prev) =>
      prev.map((item) =>
        item.id === targetListingId ? { ...item, viewsCount: nextViewsCount } : item
      )
    );
  }, []);

  const handleSelectListing = useCallback(
    (listing: Listing) => {
      const current =
        publishedListings.find((item) => item.id === listing.id) ||
        allListings.find((item) => item.id === listing.id) ||
        listing;
      const optimisticViews = Math.max(0, current.viewsCount ?? 0) + 1;
      applyListingViewCount(listing.id, optimisticViews);
      navigate('detail', { listingId: listing.id });
      void api
        .recordListingView(listing.id)
        .then((res) => {
          if (typeof res?.viewsCount === 'number') {
            applyListingViewCount(listing.id, res.viewsCount);
          }
        })
        .catch(() => {
          // Non-blocking telemetry: keep navigation smooth if transient request fails
        });
    },
    [allListings, applyListingViewCount, navigate, publishedListings]
  );

  const handleSelectSeller = useCallback(
    (sellerId: string) => {
      navigate('seller', { sellerId });
    },
    [navigate]
  );

  /** Sends visitors to the login page; throws so callers do not report success. */
  const ensureSignedIn = () => {
    if (!bootstrap?.currentUser) {
      requireAuth('login');
      throw new Error('سجّل الدخول للمتابعة');
    }
  };

  const handleToggleFavorite = async (listingId: string) => {
    if (!bootstrap) return;
    try {
      ensureSignedIn();
      const res = await api.toggleFavorite(listingId);
      setBootstrap({ ...bootstrap, favoriteIds: res.favoriteIds });
      notify(res.isFavorite ? 'تمت إضافة الإعلان إلى المفضلة' : 'تمت إزالة الإعلان من المفضلة');
    } catch (err: any) {
      notify(err?.message || 'تعذر تحديث المفضلة');
    }
  };

  const pendingLikesRef = useRef<Set<string>>(new Set());

  const handleToggleLike = async (listingId: string) => {
    if (!bootstrap) return;
    if (!bootstrap.currentUser) {
      requireAuth('login');
      notify('سجّل الدخول للإعجاب بالإعلانات');
      return;
    }
    if (pendingLikesRef.current.has(listingId)) return;

    const prevLikedIds = bootstrap.likedListingIds || [];
    const wasLiked = prevLikedIds.includes(listingId);
    const targetAction = wasLiked ? 'unlike' : 'like';
    const delta = wasLiked ? -1 : 1;

    const existingListing =
      publishedListings.find((item) => item.id === listingId) ||
      allListings.find((item) => item.id === listingId);
    const prevLikesCount = existingListing?.likesCount ?? 0;

    const nextOptimisticLikedIds = wasLiked
      ? prevLikedIds.filter((id) => id !== listingId)
      : [...prevLikedIds, listingId];

    const patchLikesCount = (items: Listing[]) =>
      items.map((item) =>
        item.id === listingId
          ? { ...item, likesCount: Math.max(0, (item.likesCount ?? 0) + delta) }
          : item
      );

    // Apply optimistic update immediately
    setBootstrap((prev) => (prev ? { ...prev, likedListingIds: nextOptimisticLikedIds } : prev));
    setPublishedListings(patchLikesCount);
    setAllListings(patchLikesCount);
    pendingLikesRef.current.add(listingId);

    try {
      const res = await api.setListingLike(listingId, targetAction);
      setBootstrap((prev) => (prev ? { ...prev, likedListingIds: res.likedListingIds } : prev));
      setPublishedListings((prev) =>
        prev.map((item) => (item.id === listingId ? { ...item, likesCount: res.likesCount } : item))
      );
      setAllListings((prev) =>
        prev.map((item) => (item.id === listingId ? { ...item, likesCount: res.likesCount } : item))
      );
    } catch (err: any) {
      // Roll back optimistic state cleanly on failure
      setBootstrap((prev) => (prev ? { ...prev, likedListingIds: prevLikedIds } : prev));
      setPublishedListings((prev) =>
        prev.map((item) =>
          item.id === listingId ? { ...item, likesCount: prevLikesCount } : item
        )
      );
      setAllListings((prev) =>
        prev.map((item) =>
          item.id === listingId ? { ...item, likesCount: prevLikesCount } : item
        )
      );
      notify(err?.message || 'تعذر تحديث الإعجاب، تم التراجع عن التغيير');
    } finally {
      pendingLikesRef.current.delete(listingId);
    }
  };

  const handleCreateListing = async (payload: Record<string, unknown>) => {
    const res = await api.createListing(payload);
    setAddFormDirty(false);
    setPendingAddLeaveRoute(null);
    await loadAllData();
    if (res.listing.status === 'Draft') {
      notify('تم حفظ الإعلان كمسودة في لوحة حسابي');
      navigate('dashboard', { dashboardTab: 'my-listings', bypassUnsavedGuard: true });
    } else if (res.listing.status === 'Pending') {
      notify('تم إرسال الإعلان للمراجعة الإدارية، ويمكنك متابعته من لوحة حسابي');
      navigate('dashboard', { dashboardTab: 'my-listings', bypassUnsavedGuard: true });
    } else {
      notify('تم نشر الإعلان بنجاح');
      navigate('detail', { listingId: res.listing.id, bypassUnsavedGuard: true });
    }
  };

  const handleStartEditListing = (listing: Listing) => {
    navigate('add', { editingListingId: listing.id });
  };

  const handleUpdateListing = async (listingId: string, payload: Record<string, unknown>) => {
    const res = await api.updateListing(listingId, payload);
    setAddFormDirty(false);
    setPendingAddLeaveRoute(null);
    await loadAllData();
    if (res.listing.status === 'Pending') {
      notify('تم حفظ التعديلات وإرسال الإعلان للمراجعة الإدارية قبل النشر');
    } else if (res.listing.status === 'Draft') {
      notify('تم حفظ الإعلان كمسودة بنجاح');
    } else {
      notify('تم حفظ تعديلات الإعلان بنجاح');
    }
    navigate('detail', { listingId: res.listing.id, bypassUnsavedGuard: true });
  };

  /**
   * Conversation actions: a failure is always shown to the user (toast) and then re-thrown, so the calling
   * form can show its own inline error and keep the typed text. Success is only reported after the server
   * accepted the message; a failed refresh afterwards does not turn a delivered message into an "error".
   */
  const handleStartConversation = async (listingId: string, initialMessage: string) => {
    let createdConvId = '';
    try {
      ensureSignedIn();
      const res = await api.startConversation(listingId, initialMessage);
      createdConvId = res.conversation.id;
    } catch (err: any) {
      notify(err?.message || 'تعذر إرسال رسالتك إلى البائع، حاول مرة أخرى');
      throw err;
    }
    if (createdConvId && initialMessage.trim()) {
      setNotifications((prev) =>
        prev.map((n) =>
          n.type === 'new_message' && n.conversationId === createdConvId && !n.read
            ? { ...n, read: true }
            : n
        )
      );
    }
    await refreshActivityData();
    notify('تم إرسال رسالتك إلى البائع');
  };

  const handleSendMessage = async (conversationId: string, body: string) => {
    let sentConv: BootstrapPayload['conversations'][number] | null = null;
    try {
      const res = await api.sendMessage(conversationId, body);
      sentConv = res.conversation;
    } catch (err: any) {
      notify(err?.message || 'تعذر إرسال الرسالة، حاول مرة أخرى');
      throw err;
    }
    if (sentConv) {
      setBootstrap((prev) =>
        prev
          ? {
              ...prev,
              conversations: prev.conversations.map((c) =>
                c.id === conversationId ? sentConv! : c
              ),
            }
          : prev
      );
    }
    setNotifications((prev) =>
      prev.map((n) =>
        n.type === 'new_message' && n.conversationId === conversationId && !n.read
          ? { ...n, read: true }
          : n
      )
    );
    await refreshActivityData();
  };

  const handleMarkConversationRead = useCallback(async (conversationId: string) => {
    try {
      const res = await api.markConversationRead(conversationId);
      setBootstrap((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          conversations: prev.conversations.map((conv) =>
            conv.id === conversationId ? res.conversation : conv
          ),
        };
      });
      setNotifications((prev) =>
        prev.map((n) =>
          n.type === 'new_message' && n.conversationId === conversationId && !n.read
            ? { ...n, read: true }
            : n
        )
      );
    } catch {
      // Retry automatically on next render/focus if transient error occurs
    }
  }, []);

  const handleReportListing = async (listingId: string, reason: string, details: string) => {
    ensureSignedIn();
    await api.createReport(listingId, reason, details);
    await refreshActivityData();
  };

  const finishPostAuthNavigation = () => {
    const pendingRoute = postAuthRouteRef.current;
    postAuthRouteRef.current = null;
    if (page === 'login') {
      if (
        pendingRoute &&
        !routesEqual(pendingRoute, createRoute({ page: 'login' })) &&
        pendingRoute.page !== 'home'
      ) {
        applyRoute(pendingRoute, { replace: true });
      } else {
        navigate('dashboard', { dashboardTab: 'profile', replace: true });
      }
    }
  };

  const handleLogin = async (payload: {
    username?: string;
    phone?: string;
    email?: string;
    password: string;
    turnstileToken?: string;
  }) => {
    const res = await api.login(payload);
    setCsrfToken(res.csrfToken);
    await loadAllData();
    notify(`مرحباً ${res.user.name}`);
    finishPostAuthNavigation();
  };

  const handleAdminPortalLogin = async (payload: {
    username: string;
    password: string;
    turnstileToken?: string;
  }) => {
    const res = await api.login({ ...payload, loginContext: 'admin_portal' });
    setCsrfToken(res.csrfToken);
    await loadAllData();
    notify(`مرحباً ${res.user.name}`);
    finishPostAuthNavigation();
  };

  const handleRegister = async (
    name: string,
    phone: string,
    password: string,
    role: 'buyer' | 'seller',
    email?: string,
    turnstileToken?: string
  ) => {
    const res = await api.register({
      name,
      phone,
      ...(email ? { email } : {}),
      password,
      role,
      ...(turnstileToken ? { turnstileToken } : {}),
    });
    if (res.outcome === 'acknowledged') {
      notify(res.message);
      return;
    }
    setCsrfToken(res.csrfToken);
    await loadAllData();
    notify(`مرحباً ${res.user.name}، تم تفعيل حسابك بنجاح`);
    finishPostAuthNavigation();
  };

  const handleGoogleAuthSuccess = async (res: GoogleAuthSuccessPayload) => {
    if (res.csrfToken) {
      setCsrfToken(res.csrfToken);
    }
    const boot = await fetchAllData();
    const resolvedUser = res.user ?? boot?.currentUser ?? undefined;
    const providerLabel = res.provider === 'facebook' ? 'Facebook' : 'Google';
    if (res.isNewUser) {
      notify(
        resolvedUser?.name
          ? `مرحباً ${resolvedUser.name}، تم إنشاء حسابك عبر ${providerLabel} بنجاح`
          : `تم إنشاء حسابك عبر ${providerLabel} بنجاح`
      );
    } else {
      notify(
        resolvedUser?.name
          ? `مرحباً ${resolvedUser.name}`
          : `تم تسجيل الدخول عبر ${providerLabel} بنجاح`
      );
    }
    finishPostAuthNavigation();
    if (res.needsProfileCompletion) {
      setProfileCompletionName(resolvedUser?.name || '');
      setProfileCompletionPhone('');
      setProfileCompletionError('');
      setShowProfileCompletionModal(true);
    }
  };

  useEffect(() => {
    if (showProfileCompletionModal && bootstrap?.currentUser) {
      setProfileCompletionName((prev) => prev || bootstrap.currentUser?.name || '');
    }
  }, [showProfileCompletionModal, bootstrap?.currentUser]);

  const handleSubmitProfileCompletionModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (profileCompletionBusy) return;
    setProfileCompletionError('');

    const normalized = normalizeSaudiMobileClient(profileCompletionPhone);
    if (!normalized) {
      setProfileCompletionError('أدخل رقم جوال سعودي صحيح بصيغة 05XXXXXXXX');
      return;
    }
    const trimmedName = profileCompletionName.trim();
    if (trimmedName && (trimmedName.length < 2 || trimmedName.length > 80)) {
      setProfileCompletionError('الاسم الكامل يجب أن يكون بين حرفين و 80 حرفاً');
      return;
    }

    setProfileCompletionBusy(true);
    try {
      await api.completeProfile({
        phone: normalized,
        ...(trimmedName ? { name: trimmedName } : {}),
        ...(bootstrap?.currentUser?.role !== 'admin' ? { role: 'seller' } : {}),
      });
      setShowProfileCompletionModal(false);
      setProfileCompletionPhone('');
      await loadAllData();
      notify('تم إكمال بيانات الحساب وحفظ رقم الجوال بنجاح');
    } catch (err: any) {
      setProfileCompletionError(err?.message || 'تعذر حفظ بيانات الحساب');
    } finally {
      setProfileCompletionBusy(false);
    }
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // Even if the request fails the local view is reset; the server session expires on its own.
    }
    setCsrfToken(null);
    setShowProfileCompletionModal(false);
    setNotifications([]);
    clearDashboardHint();
    await loadAllData();
    if (page !== 'admin') {
      navigate('home');
    }
    notify('تم تسجيل الخروج');
  };

  // The server ended our session (expiry/revocation): fall back to the signed-out view.
  useEffect(() => {
    const onUnauthenticated = () => {
      setCsrfToken(null);
      loadAllData();
    };
    window.addEventListener('souq:unauthenticated', onUnauthenticated);
    return () => window.removeEventListener('souq:unauthenticated', onUnauthenticated);
  }, [loadAllData]);

  const handleApproveListing = async (listingId: string) => {
    await api.approveListing(listingId);
    await loadAllData();
    notify('تم اعتماد الإعلان ونشره في السوق');
  };

  const handleRejectListing = async (listingId: string, reason: string) => {
    await api.rejectListing(listingId, reason);
    await loadAllData();
    notify('تم رفض الإعلان وتوثيق السبب');
  };

  const handleMarkSold = async (listingId: string) => {
    await api.updateListing(listingId, { status: 'Sold' });
    await loadAllData();
    notify('تم تحديث حالة الإعلان إلى مباع');
  };

  const handleSubmitSellerReview = async (
    sellerId: string,
    payload: { rating: number; comment: string }
  ) => {
    ensureSignedIn();
    const res = await api.submitSellerReview(sellerId, payload);
    setBootstrap((prev) =>
      prev
        ? {
            ...prev,
            sellers: prev.sellers.map((s) => (s.userId === sellerId ? res.seller : s)),
          }
        : prev
    );
    notify('تم حفظ تقييمك للمربي بنجاح');
  };

  const handleCreateBreed = async (payload: {
    name: string;
    categoryId: string;
    origin: string;
    summary: string;
    avgWeightKg: string;
    priceRangeSar: string;
  }) => {
    await api.createBreed(payload);
    await loadAllData();
    notify('تمت إضافة السلالة الجديدة إلى قاعدة البيانات');
  };

  const handleCreateSubCategory = async (payload: {
    name: string;
    parentId: string;
    description: string;
    keywords: string;
  }) => {
    await api.createSubCategory(payload);
    await loadAllData();
    notify(`تم إنشاء الفئة الفرعية «${payload.name}» بنجاح`);
  };

  const handleUpdateSubCategory = async (
    id: string,
    payload: {
      name: string;
      parentId: string;
      description: string;
      keywords: string;
    }
  ) => {
    await api.updateSubCategory(id, payload);
    await loadAllData();
    notify(`تم تحديث الفئة الفرعية «${payload.name}»`);
  };

  const handleDeleteSubCategory = async (id: string) => {
    await api.deleteSubCategory(id);
    await loadAllData();
    notify('تم حذف الفئة الفرعية وإعادة توزيع الإعلانات');
  };

  const handleAutoCategorizeListings = async (
    payload: { listingId?: string; subCategoryId?: string } = {}
  ) => {
    const res = await api.autoCategorizeListings(payload);
    await loadAllData();
    notify(
      payload.listingId
        ? 'تم تحديث الفئة الفرعية للإعلان'
        : `تم تصنيف ${res.updatedCount} إعلان تلقائياً`
    );
  };

  const homeFilteredListings = useMemo(() => {
    const filtered = publishedListings.filter((l) => {
      if (homeBreedFilter !== 'all' && l.breedId !== homeBreedFilter) return false;
      if (homeRegionFilter !== 'all' && l.regionId !== homeRegionFilter) return false;
      return true;
    });

    const sorted = [...filtered];
    sorted.sort((a, b) => {
      if (homeSortBy === 'price-asc') {
        return a.priceAmount - b.priceAmount;
      }
      if (homeSortBy === 'price-desc') {
        return b.priceAmount - a.priceAmount;
      }
      if (homeSortBy === 'most-viewed') {
        return (b.viewsCount ?? 0) - (a.viewsCount ?? 0);
      }
      if (homeSortBy === 'newest') {
        return (
          new Date(b.publishedAt || b.createdAt).getTime() -
          new Date(a.publishedAt || a.createdAt).getTime()
        );
      }
      // 'recommended': featured first, then newest
      if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
      return (
        new Date(b.publishedAt || b.createdAt).getTime() -
        new Date(a.publishedAt || a.createdAt).getTime()
      );
    });
    return sorted;
  }, [publishedListings, homeBreedFilter, homeRegionFilter, homeSortBy]);

  const selectedListing = useMemo(
    () =>
      resolveRequestedListing({
        listingId: selectedListingId,
        allListings,
        publishedListings,
      }),
    [allListings, publishedListings, selectedListingId]
  );

  const editingListing = useMemo(
    () => (editingListingId ? allListings.find((l) => l.id === editingListingId) || null : null),
    [allListings, editingListingId]
  );

  const selectedSeller = useMemo(
    () =>
      resolveRequestedSeller({
        sellerId: selectedSellerId,
        sellers: bootstrap?.sellers || [],
      }),
    [bootstrap, selectedSellerId]
  );

  const { verifiedSellers: verifiedHomeSellers } = useMemo(
    () => partitionSellersByVerification(bootstrap?.sellers || []),
    [bootstrap]
  );

  const activeRegionsCount = useMemo(() => {
    const activeIds = new Set(publishedListings.map((l) => l.regionId).filter(Boolean));
    return activeIds.size > 0 ? activeIds.size : bootstrap?.regions.length || 0;
  }, [publishedListings, bootstrap?.regions]);

  const totalUnreadMessages = useMemo(
    () => (bootstrap?.conversations || []).reduce((acc, c) => acc + (c.unreadCount || 0), 0),
    [bootstrap]
  );

  const unreadNotificationsCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const showDetailBottomBar = Boolean(
    page === 'detail' &&
      selectedListing &&
      selectedListing.status === 'Published' &&
      bootstrap?.currentUser?.id !== selectedListing.sellerId
  );

  if (loading) {
    return (
      <main
        id="main-content"
        className="min-h-screen bg-[var(--color-canvas)] flex items-center justify-center"
      >
        <div className="text-center space-y-3" role="status" aria-live="polite">
          <span className="inline-flex h-14 w-14 opacity-90" aria-hidden="true">
            <BrandLogo variant="loader" loading="eager" className="h-full w-full object-contain" />
          </span>
          <h1 className="font-display text-2xl font-extrabold text-[var(--color-green-ink)]">
            رِفاد
          </h1>
          <p className="text-sm text-[var(--color-muted)]">جاري تحميل المنصة...</p>
        </div>
      </main>
    );
  }

  if (error || !bootstrap) {
    return (
      <main
        id="main-content"
        className="min-h-screen bg-[var(--color-canvas)] flex items-center justify-center p-4"
      >
        <div className="max-w-md w-full bg-[var(--color-cream)] border border-[var(--color-border)] rounded-xl p-6 text-center">
          <h1 className="font-display text-lg font-bold text-[var(--color-ink)]">
            تعذر تحميل البيانات
          </h1>
          <p className="mt-2 text-sm text-[var(--color-muted)]">{error}</p>
          <button
            type="button"
            onClick={loadAllData}
            className="mt-4 px-5 py-2 rounded-lg bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] text-white text-sm font-semibold cursor-pointer"
          >
            إعادة المحاولة
          </button>
        </div>
      </main>
    );
  }

const renderHomeSection = (key: HomeBuiltinSection, section: CmsHomeSection): ReactNode => {
    switch (key) {
      case 'categories':
        return (
          <HomeCategoriesSection
                  categories={bootstrap.categories}
                  breeds={bootstrap.breeds}
                  publishedListings={publishedListings}
                  onFilterListings={(patch) => {
                    navigate('listings', { listingFilters: { ...DEFAULT_FILTERS, ...patch } });
                  }}
                  onBrowseAll={() => {
                    navigate('listings', { listingFilters: DEFAULT_FILTERS });
                  }}
                />
        );
      case 'latestListings': {
        const pageSize = section.limit || 8;
        const pinned = section.featuredListingIds;
        const ordered = pinned.length
          ? [...homeFilteredListings].sort(
              (a, b) => Number(pinned.includes(b.id)) - Number(pinned.includes(a.id))
            )
          : homeFilteredListings;
        const showcaseTotalPages = Math.max(1, Math.ceil(ordered.length / pageSize));
        const showcaseSafePage = Math.min(homePage, showcaseTotalPages);
        const showcaseListings = ordered.slice((showcaseSafePage - 1) * pageSize, showcaseSafePage * pageSize);
        return (
                <section
                  id="ilan-vitrini"
                  aria-labelledby="home-latest-listings-heading"
                  className="bg-[var(--color-canvas)] scroll-mt-20 transition-colors"
                >
                  <div className="mx-auto max-w-[1280px] px-3 py-3.5 sm:px-6 sm:py-14 lg:px-8">
                    {/* Showcase Header */}
                    <LatestListingsShowcaseHeader
                      count={homeFilteredListings.length}
                      onBrowseAll={() =>
                        navigate('listings', {
                          listingFilters: {
                            ...DEFAULT_FILTERS,
                            breedId: homeBreedFilter,
                            regionId: homeRegionFilter,
                          },
                        })
                      }
                    />

                {/* Quick Breed Tabs — sleek single-line horizontal rail on mobile, wrap on desktop */}
                <div
                  className="mb-1.5 sm:mb-3.5 flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden -mx-3 px-3 sm:mx-0 sm:px-0 sm:flex-wrap sm:overflow-visible sm:gap-2 w-[calc(100%+1.5rem)] sm:w-full"
                  aria-label={isEn ? 'Quick filter by breed' : 'تصفية سريعة حسب السلالة'}
                >
                  <button
                    type="button"
                    aria-pressed={homeBreedFilter === 'all'}
                    onClick={() => {
                      setHomeBreedFilter('all');
                      setHomePage(1);
                    }}
                    className={`shrink-0 h-[26px] sm:h-auto sm:min-h-[38px] px-2.5 sm:px-4 sm:py-1.5 rounded-full border text-[10.5px] sm:text-[13px] font-bold leading-none whitespace-nowrap transition-all duration-150 cursor-pointer ${
                      homeBreedFilter === 'all'
                        ? 'border-[#3D2310] bg-[#3D2310] text-[#FAF5EC] shadow-[0_2px_8px_-3px_rgba(61,35,16,0.45)] dark:border-[#C79A54] dark:bg-[#C79A54] dark:text-[#1A140D]'
                        : 'border-[#E6DAC6] dark:border-[var(--color-border)] bg-[var(--color-surface)] text-[#594431] dark:text-[#F4EBDD] hover:border-[#C79A54]/70'
                    }`}
                  >
                    {isEn ? 'All' : 'الكل'}
                  </button>
                  {bootstrap.breeds.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      aria-pressed={homeBreedFilter === b.id}
                      onClick={() => {
                        setHomeBreedFilter(b.id);
                        setHomePage(1);
                      }}
                      className={`shrink-0 h-[26px] sm:h-auto sm:min-h-[38px] px-2.5 sm:px-4 sm:py-1.5 rounded-full border text-[10.5px] sm:text-[13px] font-bold leading-none whitespace-nowrap transition-all duration-150 cursor-pointer ${
                        homeBreedFilter === b.id
                          ? 'border-[#3D2310] bg-[#3D2310] text-[#FAF5EC] shadow-[0_2px_8px_-3px_rgba(61,35,16,0.45)] dark:border-[#C79A54] dark:bg-[#C79A54] dark:text-[#1A140D]'
                          : 'border-[#E6DAC6] dark:border-[var(--color-border)] bg-[var(--color-surface)] text-[#594431] dark:text-[#F4EBDD] hover:border-[#C79A54]/70'
                      }`}
                    >
                      {trBreedName(b.name, lang)}
                    </button>
                  ))}
                </div>

                {/* Compact Luxury Filter & Sort Utility Row */}
                <div className="mb-2.5 sm:mb-5 flex items-center justify-between gap-2 sm:gap-4">
                  {/* Desktop filter summary line (hidden on mobile unless a filter is active) */}
                  <div className="hidden sm:flex min-h-9 min-w-0 flex-wrap items-center gap-2 text-[12px] text-[var(--color-muted)]">
                    <SlidersHorizontal className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {homeBreedFilter !== 'all' || homeRegionFilter !== 'all' ? (
                      <>
                        {homeBreedFilter !== 'all' && (
                          <span className="font-bold text-[var(--color-ink)]">
                            {trBreedName(
                              bootstrap.breeds.find((b) => b.id === homeBreedFilter)?.name,
                              lang
                            )}
                          </span>
                        )}
                        {homeBreedFilter !== 'all' && homeRegionFilter !== 'all' && (
                          <span aria-hidden="true">·</span>
                        )}
                        {homeRegionFilter !== 'all' && (
                          <span className="font-bold text-[var(--color-ink)]">
                            {trRegionName(
                              bootstrap.regions.find((r) => r.id === homeRegionFilter)?.name,
                              lang
                            )}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setHomeBreedFilter('all');
                            setHomeRegionFilter('all');
                            setHomePage(1);
                          }}
                          className="inline-flex items-center gap-1 font-bold text-[var(--color-gold-hover)] dark:text-[var(--color-gold)] hover:underline cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{isEn ? 'Clear filters' : 'مسح الفلاتر'}</span>
                        </button>
                      </>
                    ) : (
                      <span>
                        {isEn
                          ? 'Listings across all regions of Saudi Arabia'
                          : 'إعلانات من جميع مناطق المملكة'}
                      </span>
                    )}
                  </div>

                  {/* Sleek inline Region + Sort controls (and mobile clear chip when filtered) */}
                  <div className="flex w-full sm:w-auto items-center justify-between sm:justify-end gap-1.5 sm:gap-2.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {bootstrap.regions.length > 0 && (
                        <div className="relative min-w-0 max-w-[148px] sm:max-w-none shrink-0 h-[26px] sm:h-10 rounded-full border border-[#E6DAC6] dark:border-[var(--color-border)] bg-[var(--color-surface)] sm:bg-[var(--color-canvas)] focus-within:border-[#4A2A15] flex items-center transition-colors">
                          <MapPin
                            className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-2 sm:start-3.5 h-2.5 w-2.5 sm:h-3.5 sm:w-3.5 text-[#C79A54]"
                            aria-hidden="true"
                          />
                          <span
                            aria-hidden="true"
                            className="sm:hidden pointer-events-none block truncate ps-5.5 pe-4.5 text-[10px] font-semibold text-[#3B2918] dark:text-[#F4EBDD]"
                          >
                            {homeRegionFilter === 'all'
                              ? isEn
                                ? 'All Regions'
                                : 'كل المناطق'
                              : trRegionName(
                                  bootstrap.regions.find((r) => r.id === homeRegionFilter)?.name,
                                  lang
                                )}
                          </span>
                          <StyledSelect
                            aria-label={isEn ? 'Filter by region' : 'تصفية حسب المنطقة'}
                            value={homeRegionFilter}
                            onChange={(e) => {
                              setHomeRegionFilter(e.target.value);
                              setHomePage(1);
                            }}
                            className="absolute inset-0 h-full w-full opacity-0 text-[16px] sm:static sm:opacity-100 sm:h-10 sm:w-auto sm:appearance-none sm:rounded-full sm:border-0 sm:bg-transparent sm:ps-9 sm:pe-8 sm:text-[13px] font-semibold text-[#2A1B10] dark:text-[#F4EBDD] outline-none cursor-pointer"
                          >
                            <option value="all">{isEn ? 'All Regions' : 'كل المناطق'}</option>
                            {bootstrap.regions
                              .filter((reg) =>
                                publishedListings.some((listing) => listing.regionId === reg.id)
                              )
                              .map((reg) => (
                                <option key={reg.id} value={reg.id}>
                                  {trRegionName(reg.name, lang)}
                                </option>
                              ))}
                          </StyledSelect>
                          <ChevronDown
                            className="pointer-events-none absolute top-1/2 -translate-y-1/2 end-1.5 sm:end-3 h-2.5 w-2.5 sm:w-[14px] sm:h-[14px] text-[#8B7560] dark:text-[#C8B9A6]"
                            aria-hidden="true"
                          />
                        </div>
                      )}

                      <div className="relative min-w-0 max-w-[148px] sm:max-w-none shrink-0 h-[26px] sm:h-10 rounded-full border border-[#E6DAC6] dark:border-[var(--color-border)] bg-[var(--color-surface)] sm:bg-[var(--color-canvas)] focus-within:border-[#4A2A15] flex items-center transition-colors">
                        <ArrowUpDown
                          className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-2 sm:start-3.5 h-2.5 w-2.5 sm:h-3.5 sm:w-3.5 text-[#C79A54]"
                          aria-hidden="true"
                        />
                        <span
                          aria-hidden="true"
                          className="sm:hidden pointer-events-none block truncate ps-5.5 pe-4.5 text-[10px] font-semibold text-[#3B2918] dark:text-[#F4EBDD]"
                        >
                          {homeSortBy === 'recommended'
                            ? isEn ? 'Recommended' : 'المقترحة'
                            : homeSortBy === 'newest'
                            ? isEn ? 'Newest' : 'الأحدث'
                            : homeSortBy === 'price-asc'
                            ? isEn ? 'Lowest Price' : 'الأقل سعراً'
                            : homeSortBy === 'price-desc'
                            ? isEn ? 'Highest Price' : 'الأعلى سعراً'
                            : isEn ? 'Most Viewed' : 'الأكثر مشاهدة'}
                        </span>
                        <StyledSelect
                          aria-label={isEn ? 'Sort listings' : 'ترتيب الإعلانات'}
                          value={homeSortBy}
                          onChange={(e) => {
                            setHomeSortBy(
                              e.target.value as
                                | 'recommended'
                                | 'newest'
                                | 'price-asc'
                                | 'price-desc'
                                | 'most-viewed'
                            );
                            setHomePage(1);
                          }}
                          className="absolute inset-0 h-full w-full opacity-0 text-[16px] sm:static sm:opacity-100 sm:h-10 sm:w-auto sm:appearance-none sm:rounded-full sm:border-0 sm:bg-transparent sm:ps-9 sm:pe-8 sm:text-[13px] font-semibold text-[#2A1B10] dark:text-[#F4EBDD] outline-none cursor-pointer"
                        >
                          <option value="recommended">{isEn ? 'Recommended' : 'المقترحة'}</option>
                          <option value="newest">{isEn ? 'Newest First' : 'الأحدث نشراً'}</option>
                          <option value="price-asc">{isEn ? 'Lowest Price' : 'الأقل سعراً'}</option>
                          <option value="price-desc">{isEn ? 'Highest Price' : 'الأعلى سعراً'}</option>
                          <option value="most-viewed">{isEn ? 'Most Viewed' : 'الأكثر مشاهدة'}</option>
                        </StyledSelect>
                        <ChevronDown
                          className="pointer-events-none absolute top-1/2 -translate-y-1/2 end-1.5 sm:end-3 h-2.5 w-2.5 sm:w-[14px] sm:h-[14px] text-[#8B7560] dark:text-[#C8B9A6]"
                          aria-hidden="true"
                        />
                      </div>
                    </div>

                    {(homeBreedFilter !== 'all' || homeRegionFilter !== 'all') && (
                      <button
                        type="button"
                        onClick={() => {
                          setHomeBreedFilter('all');
                          setHomeRegionFilter('all');
                          setHomePage(1);
                        }}
                        className="sm:hidden inline-flex h-[24px] shrink-0 items-center gap-0.5 rounded-full border border-[#DFC79C] bg-[#FDF7EC] dark:border-[#C79A54]/45 dark:bg-[#2E2317] px-2 text-[9.5px] font-bold text-[#8A5E22] dark:text-[#E6C891] whitespace-nowrap cursor-pointer"
                      >
                        <X className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                        <span>{isEn ? 'Clear' : 'مسح'}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Listings Grid or Empty State */}
                {showcaseListings.length === 0 ? (
                  <div className="rounded-xl sm:rounded-2xl border border-dashed border-[var(--color-border)] bg-[var(--color-cream)]/45 px-4 py-8 sm:px-6 sm:py-14 text-center">
                    <Search
                      className="mx-auto h-6 w-6 sm:h-7 sm:w-7 text-[var(--color-gold)]"
                      aria-hidden="true"
                    />
                    <h3 className="mt-2.5 sm:mt-4 text-[15px] sm:text-[18px] font-extrabold text-[var(--color-ink)]">
                      <ShowcaseEmptyTitle
                        hasBreed={homeBreedFilter !== 'all'}
                        breedName={
                          (isEn
                            ? trBreedName(bootstrap.breeds.find((b) => b.id === homeBreedFilter)?.name, lang)
                            : bootstrap.breeds.find((b) => b.id === homeBreedFilter)?.name) ||
                          (isEn ? 'selected breed' : 'المحددة')
                        }
                      />
                    </h3>
                    <p className="mt-1.5 sm:mt-2 text-[12px] sm:text-[14px] text-[var(--color-muted)] max-w-xl mx-auto">
                      <ShowcaseEmptyText />
                    </p>
                    <div className="mt-3.5 sm:mt-5 flex flex-wrap items-center justify-center gap-2 sm:gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setHomeBreedFilter('all');
                          setHomeRegionFilter('all');
                          setHomePage(1);
                        }}
                        className="rounded-lg border border-[var(--color-green)] bg-[var(--color-green)] px-3.5 py-2 sm:px-5 sm:py-2.5 text-[11.5px] sm:text-[13px] font-bold text-white hover:bg-[var(--color-green-hover)] cursor-pointer"
                      >
                        {isEn ? 'Show All Breeds' : 'عرض جميع السلالات'}
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('breeds')}
                        className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 sm:px-5 sm:py-2.5 text-[11.5px] sm:text-[13px] font-bold text-[var(--color-ink)] hover:border-[var(--color-border)] cursor-pointer"
                      >
                        {isEn ? 'Seasonal Price Index' : 'مؤشر الأسعار الموسمي'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <ShowcaseGrid section={section} listingCount={showcaseListings.length}>
                    {showcaseListings.map((listing) => (
                      <ListingCard
                        key={listing.id}
                        variant="showcase"
                        currentUserId={bootstrap.currentUser?.id || null}
                        listing={listing}
                        category={bootstrap.categories.find((c) => c.id === listing.categoryId)}
                        breed={bootstrap.breeds.find((b) => b.id === listing.breedId)}
                        subCategory={bootstrap.categories.find((c) => c.id === listing.subCategoryId)}
                        region={bootstrap.regions.find((r) => r.id === listing.regionId)}
                        seller={bootstrap.sellers.find((s) => s.userId === listing.sellerId)}
                        isFavorite={bootstrap.favoriteIds.includes(listing.id)}
                        isLiked={(bootstrap.likedListingIds || []).includes(listing.id)}
                        onSelect={handleSelectListing}
                        onSelectSeller={handleSelectSeller}
                        onToggleFavorite={handleToggleFavorite}
                        onToggleLike={handleToggleLike}
                      />
                    ))}
                  </ShowcaseGrid>
                )}

                {/* Showcase Pagination */}
                {showcaseTotalPages > 1 && (
                  <nav
                    aria-label={isEn ? 'Listings pagination' : 'صفحات الإعلانات'}
                    className="mt-4 sm:mt-6 flex items-center justify-center gap-3 sm:gap-4"
                  >
                    <button
                      type="button"
                      onClick={() => setHomePage((p) => Math.max(1, p - 1))}
                      disabled={showcaseSafePage <= 1}
                      className="inline-flex h-8 sm:h-10 items-center gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 sm:px-4 text-[11.5px] sm:text-[13px] font-bold text-[var(--color-ink)] hover:border-[var(--color-border)] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                    >
                      {isEn ? (
                        <ChevronLeft className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
                      )}
                      <span>{isEn ? 'Previous' : 'السابق'}</span>
                    </button>
                    <span className="text-[11.5px] sm:text-[13px] font-semibold text-[var(--color-muted)] tabular-nums">
                      {showcaseSafePage} / {showcaseTotalPages}
                    </span>
                    <button
                      type="button"
                      onClick={() => setHomePage((p) => Math.min(showcaseTotalPages, p + 1))}
                      disabled={showcaseSafePage >= showcaseTotalPages}
                      className="inline-flex h-8 sm:h-10 items-center gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 sm:px-4 text-[11.5px] sm:text-[13px] font-bold text-[var(--color-ink)] hover:border-[var(--color-border)] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                    >
                      <span>{isEn ? 'Next' : 'التالي'}</span>
                      {isEn ? (
                        <ChevronRight className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </nav>
                )}

                {/* Bottom Action Buttons */}
                <div className="mt-3.5 sm:mt-7 flex flex-nowrap items-center justify-center gap-1.5 sm:gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      navigate('listings', {
                        listingFilters: {
                          ...DEFAULT_FILTERS,
                          breedId: homeBreedFilter,
                          regionId: homeRegionFilter,
                        },
                      });
                    }}
                    className="min-h-[28px] sm:min-h-[44px] flex-1 sm:flex-initial inline-flex items-center justify-center gap-1 sm:gap-2 px-2.5 sm:px-6 py-1 sm:py-2.5 rounded-md sm:rounded-xl bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] text-white text-[10px] sm:text-sm font-bold whitespace-nowrap transition-colors cursor-pointer shadow-xs"
                  >
                    <span>
                      {isEn
                        ? `View All Listings (${publishedListingsTotal || publishedListings.length})`
                        : `عرض جميع الإعلانات (${publishedListingsTotal || publishedListings.length})`}
                    </span>
                    {isEn ? (
                      <ArrowRight className="w-3 h-3 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
                    ) : (
                      <ArrowLeft className="w-3 h-3 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => navigate('add')}
                    className="min-h-[28px] sm:min-h-[44px] flex-1 sm:flex-initial inline-flex items-center justify-center gap-1 sm:gap-2 px-2.5 sm:px-5 py-1 sm:py-2.5 rounded-md sm:rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-border)] hover:bg-[var(--color-surface-warm)] text-[var(--color-ink)] text-[10px] sm:text-sm font-bold whitespace-nowrap transition-colors cursor-pointer"
                  >
                    <Plus className="w-3 h-3 text-[var(--color-green-ink)] sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
                    <span>{isEn ? 'Post Listing' : 'أضف إعلانك'}</span>
                  </button>
                </div>
              </div>
            </section>
        );
      }
      case 'newsletter':
        return <HomeNewsletterSection onNotify={notify} />;
      case 'featuredBreeds': {
        const ids = section.featuredBreedIds;
        const picked = ids.length
          ? ids.map((id) => bootstrap.breeds.find((b) => b.id === id)).filter((b): b is NonNullable<typeof b> => Boolean(b))
          : bootstrap.breeds;
        return (
          <HomeBreedsSection
            breeds={picked.slice(0, section.limit || 5)}
            onFilterByBreed={(breedId) => navigate('listings', { listingFilters: { ...DEFAULT_FILTERS, breedId } })}
            onOpenBreedsDirectory={() => navigate('breeds')}
          />
        );
      }
      case 'featuredBreeders': {
        const ids = section.featuredBreederIds;
        const picked = ids.length
          ? ids.map((id) => verifiedHomeSellers.find((s) => s.userId === id)).filter((s): s is NonNullable<typeof s> => Boolean(s))
          : verifiedHomeSellers;
        return (
          <HomeBreedersSection
            verifiedSellers={picked.slice(0, section.limit || 6)}
            otherSellers={[]}
            showOtherSellers={false}
            onSelectSeller={handleSelectSeller}
            onOpenBreedersDirectory={() => navigate('breeders')}
            onOpenPricing={() => navigate('pricing')}
            onOpenBreedsGuide={() => navigate('breeds')}
          />
        );
      }
      case 'servicesTools':
        return <HomeServicesSection onNavigate={(nextPage) => navigate(nextPage)} />;
      default:
        return (
          <HomeCelebimSection
            section={key as HomeCelebimSectionKey}
            publishedListings={publishedListings}
            regions={bootstrap.regions}
            commissionSettings={bootstrap.commissionSettings}
            onOpenListing={(listingId) => navigate('detail', { listingId })}
            onNavigate={(nextPage) => navigate(nextPage)}
          />
        );
    }
  };


  const dashboardShell = page === 'admin';
  const isMessagesPage = page === 'messages';
  const lockedShell = page === 'admin' || isMessagesPage;

  return (
    <CmsProvider
      initialConfig={bootstrap.cms}
      canPreview={bootstrap.currentUser?.role === 'admin'}
      publicSurface={page !== 'admin'}
    >
    <CmsLegacySiteCustomization>
      <div
        className={`${
          lockedShell ? 'h-dvh overflow-hidden' : 'min-h-screen'
        } flex flex-col ${
          !bootstrap.currentUser && (page === 'login' || page === 'add' || page === 'dashboard')
            ? 'bg-[#F6F1E8] dark:bg-[var(--color-canvas)]'
            : 'bg-[var(--color-canvas)]'
        } text-[var(--color-ink)] transition-colors ${
          dashboardShell || isMessagesPage || page === 'login' || page === 'add'
            ? ''
            : showDetailBottomBar
            ? 'pb-[calc(8.75rem+env(safe-area-inset-bottom))] lg:pb-0'
            : ''
        }`}
      >
        {!dashboardShell && <SiteAnnouncementBanner currentPage={page} />}
        {!dashboardShell && <Header
          currentPage={page}
          activeDashboardTab={activeDashboardTab}
          activeListingFilters={page === 'listings' ? filters : undefined}
          onNavigate={navigate}
          currentUser={bootstrap.currentUser}
          onLogout={handleLogout}
          theme={theme}
          themeMode={themeMode}
          onSelectThemeMode={selectThemeMode}
          onToggleTheme={toggleTheme}
          notifications={notifications}
          onOpenNotification={handleOpenNotification}
          onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
          unreadMessagesCount={totalUnreadMessages}
        />}

        <main
          id="main-content"
          tabIndex={-1}
          className={
            lockedShell ? 'flex min-h-0 flex-1 flex-col overflow-hidden' : 'flex-1'
          }
        >
          <SeoRouteHead
            route={currentRouteSnapshot()}
            publishedListings={publishedListings}
            allListings={allListings}
          />
          {SHELL_NOTICE_PAGES.has(page) && <CmsPageNotices page={page} />}
          <Suspense fallback={<PageFallback />}>
          {/* HOME PAGE */}
          {page === 'home' && (
            <>
              <HeroSearch
                categories={bootstrap.categories}
                breeds={bootstrap.breeds}
                regions={bootstrap.regions}
                theme={theme}
                onSearch={handleHeroSearch}
                onBrowseAll={() => {
                  navigate('listings', { listingFilters: DEFAULT_FILTERS });
                }}
                onAddListing={() => navigate('add')}
                onExploreBreeds={() => navigate('breeds')}
                onHowItWorks={() => navigate('how')}
              />

              <CmsPageNotices page="home" />
              <CmsHomeSections renderBuiltin={renderHomeSection} />
          </>
        )}

        {/* LISTINGS DIRECTORY */}
        {page === 'listings' && (
          <ListingsDirectory
            listings={publishedListings}
            categories={bootstrap.categories}
            breeds={bootstrap.breeds}
            regions={bootstrap.regions}
            sellers={bootstrap.sellers}
            favoriteIds={bootstrap.favoriteIds}
            likedListingIds={bootstrap.likedListingIds || []}
            filters={filters}
            isSignedIn={Boolean(bootstrap.currentUser)}
            isAdmin={bootstrap.currentUser?.role === 'admin'}
            refreshSignal={listingsRefreshNonce}
            onChangeFilters={(nextFilters) => {
              setFilters(nextFilters);
              applyRoute(createRoute({ page: 'listings', listingFilters: nextFilters }), {
                preserveScroll: true,
              });
            }}
            onResetFilters={() => {
              setFilters(DEFAULT_FILTERS);
              applyRoute(createRoute({ page: 'listings', listingFilters: DEFAULT_FILTERS }), {
                preserveScroll: true,
              });
            }}
            onSelectListing={handleSelectListing}
            onSelectSeller={handleSelectSeller}
            onToggleFavorite={handleToggleFavorite}
            onToggleLike={handleToggleLike}
            onGoHome={() => navigate('home')}
            onAddListing={() => navigate('add')}
          />
        )}

        {/* LISTING DETAIL */}
        {page === 'detail' && (
          selectedListing ? (
            <ListingDetailView
              key={selectedListing.id}
              listing={selectedListing}
              currentUser={bootstrap.currentUser}
              category={bootstrap.categories.find((c) => c.id === selectedListing.categoryId)}
              subCategory={bootstrap.categories.find((c) => c.id === selectedListing.subCategoryId)}
              breed={bootstrap.breeds.find((b) => b.id === selectedListing.breedId)}
              region={bootstrap.regions.find((r) => r.id === selectedListing.regionId)}
              seller={bootstrap.sellers.find((s) => s.userId === selectedListing.sellerId)}
              isFavorite={bootstrap.favoriteIds.includes(selectedListing.id)}
              isLiked={(bootstrap.likedListingIds || []).includes(selectedListing.id)}
              favoriteIds={bootstrap.favoriteIds}
              likedListingIds={bootstrap.likedListingIds || []}
              onBack={() => navigate('listings', { listingFilters: filters })}
              onGoHome={() => navigate('home')}
              onToggleFavorite={handleToggleFavorite}
              onToggleLike={handleToggleLike}
              onStartConversation={handleStartConversation}
              onReportListing={handleReportListing}
              onOpenSellerProfile={handleSelectSeller}
              onNotify={notify}
              comparableListings={publishedListings}
              allCategories={bootstrap.categories}
              allBreeds={bootstrap.breeds}
              allRegions={bootstrap.regions}
              allSellers={bootstrap.sellers}
              onSelectListing={handleSelectListing}
              onEditListing={handleStartEditListing}
              onMarkSold={handleMarkSold}
              commissionSettings={bootstrap.commissionSettings}
              commissionEligibility={bootstrap.commissionEligibility}
              onRefreshData={loadAllData}
              commentRefreshSignal={commentRefreshMap[selectedListing.id] || 0}
              offerRefreshSignal={offerRefreshMap[selectedListing.id] || 0}
              onOfferSummaryChange={(listingId, summary) => {
                const patchOfferSummary = (items: Listing[]) =>
                  items.map((item) =>
                    item.id === listingId
                      ? {
                          ...item,
                          highestBid: summary.highestBid,
                          bidsCount: summary.bidsCount,
                          acceptedBidId: summary.acceptedBidId,
                        }
                      : item
                  );
                setPublishedListings(patchOfferSummary);
                setAllListings(patchOfferSummary);
                refreshActivityData();
              }}
              targetCommentId={targetCommentId}
              onRequireAuth={(mode) => requireAuth(mode)}
            />
          ) : (
            <section className="bg-[var(--color-canvas)] pb-12">
              <div role="status">
                <DynamicHeroBanner
                  pageKey="fallback"
                  variant="oasis-horizon"
                  eyebrow="تنويه حالة الإعلان"
                  title="الإعلان غير موجود"
                  titleAccent="أو غير متاح للعرض"
                  subHeadline="تعذر العثور على الإعلان المطلوب؛ قد يكون تم بيعه أو إزالته أو لم يُنشر بعد. اختر إحدى السلالات أو المناطق أدناه للانتقال الفوري إلى الإعلانات النشطة."
                  breadcrumbs={[
                    { label: 'الرئيسية', onClick: () => navigate('home') },
                    { label: 'دليل الإعلانات', onClick: () => navigate('listings', { listingFilters: DEFAULT_FILTERS }) },
                    { label: 'إعلان غير متاح' },
                  ]}
                  contextLabel="استكشاف البدائل المتاحة الآن"
                  actions={
                    <>
                      <button
                        type="button"
                        onClick={() => navigate('listings', { listingFilters: DEFAULT_FILTERS })}
                        className="min-h-[40px] px-5 py-2 rounded-xl bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] text-white text-xs sm:text-sm font-extrabold cursor-pointer whitespace-nowrap shadow-xs transition-colors"
                      >
                        تصفح الإعلانات المتاحة
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('home')}
                        className="min-h-[40px] px-4 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-border)] text-[var(--color-ink)] text-xs sm:text-sm font-bold cursor-pointer whitespace-nowrap shadow-xs transition-colors"
                      >
                        العودة للرئيسية
                      </button>
                      {!bootstrap.currentUser && (
                        <button
                          type="button"
                          onClick={() => requireAuth('login')}
                          className="min-h-[40px] px-4 py-2 rounded-xl border border-[var(--color-border)]/55 bg-[var(--color-surface)] hover:bg-[var(--color-surface-warm)] text-[var(--color-green-ink)] dark:text-[#C79A54] text-xs sm:text-sm font-bold cursor-pointer whitespace-nowrap shadow-xs transition-colors"
                        >
                          تسجيل الدخول
                        </button>
                      )}
                    </>
                  }
                  interactiveDock={
                    bootstrap.regions.length > 0 ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-bold text-[var(--color-muted)]">
                          حسب المنطقة:
                        </span>
                        {bootstrap.regions.slice(0, 5).map((reg) => (
                          <button
                            key={reg.id}
                            type="button"
                            onClick={() =>
                              navigate('listings', { listingFilters: { ...DEFAULT_FILTERS, regionId: reg.id } })
                            }
                            className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[var(--color-canvas)] hover:border-[var(--color-border)] border border-[var(--color-border)] text-[11px] font-semibold text-[var(--color-ink)] cursor-pointer transition-colors"
                          >
                            {reg.name}
                          </button>
                        ))}
                      </div>
                    ) : undefined
                  }
                />
                {bootstrap.breeds.length > 0 && (
                  <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
                    <div className="bg-[var(--color-surface)] rounded-2xl border border-[var(--color-border)] p-5 sm:p-6">
                      <div className="flex items-center justify-between gap-2 pb-3 mb-4 border-b border-[var(--color-border)]">
                        <h2 className="font-display text-base sm:text-lg font-extrabold text-[var(--color-ink)]">
                          انتقال سريع للإعلانات البديلة حسب السلالة
                        </h2>
                        <span className="text-xs font-bold text-[var(--color-green-ink)] tabular-nums">
                          {publishedListingsTotal || publishedListings.length} إعلان نشط
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {bootstrap.breeds.slice(0, 4).map((b) => (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() =>
                              navigate('listings', { listingFilters: { ...DEFAULT_FILTERS, breedId: b.id } })
                            }
                            className="p-3.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] hover:border-[var(--color-border)] hover:bg-[var(--color-cream)]/60 text-start transition-colors cursor-pointer"
                          >
                            <span className="block font-display text-sm font-extrabold text-[var(--color-ink)]">
                              {b.name}
                            </span>
                            <span className="block text-xs text-[var(--color-green-ink)] font-semibold mt-1">
                              تصفح المتاح ←
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </section>
          )
        )}

        {/* LOGIN / REGISTER (also shown in place of pages that need an account) */}
        {!bootstrap.currentUser && (page === 'login' || page === 'add' || page === 'dashboard') && (
          <AuthView
            initialMode={page === 'login' ? authMode : 'login'}
            onModeChange={(nextMode) => {
              if (page === 'login') {
                navigate('login', { authMode: nextMode, preserveScroll: true });
              }
            }}
            googleAuth={bootstrap.googleAuth}
            facebookAuth={bootstrap.facebookAuth}
            integrations={bootstrap.integrations}
            onGoogleSuccess={handleGoogleAuthSuccess}
            onLogin={handleLogin}
            onRegister={handleRegister}
            onGoHome={() => navigate('home')}
          />
        )}

        {/* ADD / EDIT LISTING */}
        {page === 'add' && bootstrap.currentUser && (
          <AddListingView
            key={editingListing?.id || 'new'}
            categories={bootstrap.categories}
            breeds={bootstrap.breeds}
            regions={bootstrap.regions}
            isAdmin={bootstrap.currentUser.role === 'admin'}
            currentUserPhone={bootstrap.currentUser.phone}
            onProfileCompleted={loadAllData}
            editingListing={editingListing}
            commissionSettings={bootstrap.commissionSettings}
            commissionEligibility={bootstrap.commissionEligibility}
            onCreate={handleCreateListing}
            onUpdate={handleUpdateListing}
            onDirtyChange={setAddFormDirty}
            pendingExternalNavigation={Boolean(pendingAddLeaveRoute)}
            onCancelExternalNavigation={() => setPendingAddLeaveRoute(null)}
            onConfirmExternalNavigation={() => {
              const target = pendingAddLeaveRoute;
              setPendingAddLeaveRoute(null);
              setAddFormDirty(false);
              if (target) {
                applyRoute(target, { bypassUnsavedGuard: true });
              }
            }}
            onCancel={() => {
              setAddFormDirty(false);
              setPendingAddLeaveRoute(null);
              if (editingListing) {
                navigate('detail', { listingId: editingListing.id, bypassUnsavedGuard: true });
              } else {
                navigate('home', { bypassUnsavedGuard: true });
              }
            }}
            onGoHome={() => navigate('home')}
          />
        )}

        {/* SERVICES CATALOG & REQUEST FORM */}
        {page === 'services' && (
          <ServicesView
            onNavigate={(nextPage) => navigate(nextPage)}
            onContactSupport={() => navigate('contact')}
            onNotify={notify}
          />
        )}

        {/* BREEDS & INDICATIVE SEASONAL PRICES */}
        {page === 'breeds' && (
          <BreedsAndPricesView
            breeds={bootstrap.breeds}
            categories={bootstrap.categories}
            indicativePrices={bootstrap.indicativePrices}
            onFilterByBreed={(breedId) => {
              navigate('listings', { listingFilters: { ...DEFAULT_FILTERS, breedId } });
            }}
            onFilterListings={(filters) => {
              navigate('listings', { listingFilters: { ...DEFAULT_FILTERS, ...filters } });
            }}
            onNavigate={(nextPage) => navigate(nextPage)}
          />
        )}

        {/* BREEDERS & FAQ */}
        {page === 'breeders' && (
          <BreedersAndGuidesView
            sellers={bootstrap.sellers}
            faqs={bootstrap.faqs}
            indicativePrices={bootstrap.indicativePrices}
            onOpenSeller={handleSelectSeller}
            onOpenListing={(listingId) => {
              const row =
                publishedListings.find((item) => item.id === listingId) ||
                allListings.find((item) => item.id === listingId);
              if (row) handleSelectListing(row);
              else navigate('detail', { listingId });
            }}
            onOpenPricing={() => navigate('pricing')}
            onGoHome={() => navigate('home')}
            onNavigate={(nextPage) => navigate(nextPage)}
            onFilterCategory={(categoryId) =>
              navigate('listings', { listingFilters: { ...DEFAULT_FILTERS, categoryId } })
            }
          />
        )}

        {/* PRICING & PACKAGES */}
        {page === 'pricing' && (
          <PricingView
            isSignedIn={Boolean(bootstrap.currentUser)}
            commissionSettings={bootstrap.commissionSettings}
            onNavigate={(nextPage) => navigate(nextPage)}
            onNotify={notify}
          />
        )}

        {/* COMMISSION & BANK TRANSFER */}
        {page === 'commission' && (
          <CommissionView
            currentUser={bootstrap.currentUser}
            commissionSettings={bootstrap.commissionSettings}
            commissionEligibility={bootstrap.commissionEligibility}
            myCommissionRecords={bootstrap.myCommissionRecords || []}
            myListings={
              bootstrap.currentUser
                ? allListings.filter((l) => l.sellerId === bootstrap.currentUser!.id)
                : []
            }
            onNavigate={(nextPage, opts) =>
              navigate(nextPage, {
                ...(opts?.authMode ? { authMode: opts.authMode } : {}),
                ...(opts?.dashboardTab ? { dashboardTab: opts.dashboardTab } : {}),
              })
            }
            onRefreshData={loadAllData}
            onNotify={notify}
          />
        )}

        {/* WEIGHTS & YIELD CALCULATOR */}
        {page === 'weights' && (
          <WeightsCalculatorView onNavigate={(nextPage) => navigate(nextPage)} />
        )}

        {/* GESTATION & DUE DATE CALCULATOR */}
        {page === 'gestation' && (
          <GestationCalculatorView onNavigate={(nextPage) => navigate(nextPage)} />
        )}

        {/* FEAST CALCULATOR */}
        {page === 'feast' && (
          <FeastCalculatorView
            onNavigate={(nextPage, opts) =>
              navigate(nextPage, {
                listingFilters: opts?.listingFilters
                  ? { ...DEFAULT_FILTERS, ...opts.listingFilters }
                  : undefined,
              })
            }
          />
        )}

        {/* OCCASION & SEASONAL LISTINGS */}
        {page === 'occasions' && (
          <OccasionsView
            occasionSlug={occasionSlug}
            onChangeOccasion={(slug) => navigate('occasions', { occasionSlug: slug })}
            listings={publishedListings}
            categories={bootstrap.categories}
            breeds={bootstrap.breeds}
            regions={bootstrap.regions}
            sellers={bootstrap.sellers}
            favoriteIds={bootstrap.favoriteIds}
            likedListingIds={bootstrap.likedListingIds || []}
            currentUserId={bootstrap.currentUser?.id || null}
            onSelectListing={handleSelectListing}
            onSelectSeller={handleSelectSeller}
            onToggleFavorite={handleToggleFavorite}
            onToggleLike={handleToggleLike}
            onNavigate={(nextPage, opts) =>
              navigate(nextPage, {
                listingFilters: opts?.listingFilters
                  ? { ...DEFAULT_FILTERS, ...opts.listingFilters }
                  : undefined,
              })
            }
          />
        )}

        {/* HOW IT WORKS */}
        {page === 'how' && (
          <HowItWorksView
            onNavigate={(nextPage) => navigate(nextPage)}
            onContactSupport={() => navigate('contact')}
          />
        )}

        {/* STANDALONE CONTACT ROUTE */}
        {page === 'contact' && (
          <ContactSection
            onNavigate={(nextPage) => navigate(nextPage)}
            onNotify={notify}
            embedded={false}
            integrations={bootstrap?.integrations}
          />
        )}

        {page === 'newsletter' && (
          <Suspense fallback={<PageFallback />}>
            <NewsletterTokenView
              action={currentRouteSnapshot().newsletterAction === 'unsubscribe' ? 'unsubscribe' : 'confirm'}
            />
          </Suspense>
        )}

        {/* TRANSPORT COST CALCULATOR */}
        {page === 'transport' && (
          <TransportCalculatorView onNavigate={(nextPage) => navigate(nextPage)} />
        )}

        {/* HERD & FEED COST PLANNER */}
        {page === 'feed' && (
          <FeedCalculatorView onNavigate={(nextPage) => navigate(nextPage)} />
        )}

        {/* HELP CENTER & SEARCHABLE FAQ */}
        {page === 'help' && (
          <HelpCenterView
            faqs={bootstrap.faqs || []}
            articleSlug={helpArticleSlug}
            categorySlug={helpCategorySlug}
            onNavigate={(nextPage) => navigate(nextPage)}
            onOpenHelpPath={(path) => {
              const url = new URL(path, window.location.origin);
              const route = parseUrlToRoute(url.pathname, url.search);
              navigate(route.page, {
                helpArticleSlug: route.helpArticleSlug,
                helpCategorySlug: route.helpCategorySlug,
              });
            }}
          />
        )}

        {/* ABOUT / LISTING RULES / PRIVACY / TERMS */}
        {(page === 'about' || page === 'rules' || page === 'privacy' || page === 'terms') && (
          <PolicyInfoView
            mode={page}
            onNavigate={(nextPage) => navigate(nextPage)}
          />
        )}

        {/* SELLER PROFILE */}
        {page === 'seller' && (
          selectedSeller ? (
            <SellerProfileView
              seller={selectedSeller}
              currentUser={bootstrap.currentUser}
              listings={publishedListings}
              categories={bootstrap.categories}
              breeds={bootstrap.breeds}
              regions={bootstrap.regions}
              favoriteIds={bootstrap.favoriteIds}
              likedListingIds={bootstrap.likedListingIds || []}
              onBack={() => navigate('breeders')}
              onGoHome={() => navigate('home')}
              onSelectListing={handleSelectListing}
              onToggleFavorite={handleToggleFavorite}
              onToggleLike={handleToggleLike}
              onRequireAuth={(mode) => requireAuth(mode)}
              onSubmitReview={handleSubmitSellerReview}
            />
          ) : (
            <section className="bg-[var(--color-canvas)] pb-12">
              <div role="status">
                <DynamicHeroBanner
                  pageKey="fallback"
                  variant="oasis-horizon"
                  eyebrow="دليل المربين والمراحات"
                  title="ملف المربي غير موجود"
                  titleAccent="أو غير متاح حالياً"
                  subHeadline="تعذر العثور على بيانات هذا المربي في الدليل العام حالياً، أو أنه لا يمتلك ملف مراح منشوراً. استكشف المراحات الموثقة أو تصفح السوق مباشرة."
                  breadcrumbs={[
                    { label: 'الرئيسية', onClick: () => navigate('home') },
                    { label: 'دليل المربين', onClick: () => navigate('breeders') },
                    { label: 'ملف غير متاح' },
                  ]}
                  contextLabel="استكشف المربين المعتمدين"
                  actions={
                    <>
                      <button
                        type="button"
                        onClick={() => navigate('breeders')}
                        className="min-h-[40px] px-5 py-2 rounded-xl bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] text-white text-xs sm:text-sm font-extrabold cursor-pointer whitespace-nowrap shadow-xs transition-colors"
                      >
                        استعراض دليل المربين
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('listings', { listingFilters: DEFAULT_FILTERS })}
                        className="min-h-[40px] px-4 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-border)] text-[var(--color-ink)] text-xs sm:text-sm font-bold cursor-pointer whitespace-nowrap shadow-xs transition-colors"
                      >
                        تصفح الإعلانات
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('home')}
                        className="min-h-[40px] px-4 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-border)] text-[var(--color-muted)] hover:text-[var(--color-ink)] text-xs sm:text-sm font-bold cursor-pointer whitespace-nowrap shadow-xs transition-colors"
                      >
                        العودة للرئيسية
                      </button>
                    </>
                  }
                />
                {verifiedHomeSellers.length > 0 && (
                  <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
                    <div className="bg-[var(--color-surface)] rounded-2xl border border-[var(--color-border)] p-5 sm:p-6">
                      <div className="flex items-center justify-between gap-2 pb-3 mb-4 border-b border-[var(--color-border)]">
                        <h2 className="font-display text-base sm:text-lg font-extrabold text-[var(--color-ink)]">
                          مراحات موثقة يمكنك استعراضها
                        </h2>
                        <span className="text-xs font-bold text-[var(--color-green-ink)] tabular-nums">
                          {verifiedHomeSellers.length} مراح موثق
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {verifiedHomeSellers.slice(0, 3).map((s) => (
                          <button
                            key={s.userId}
                            type="button"
                            onClick={() => handleSelectSeller(s.userId)}
                            className="w-full p-3.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] hover:border-[var(--color-border)] hover:bg-[var(--color-cream)]/60 flex items-center justify-between gap-2 text-start transition-colors cursor-pointer"
                          >
                            <span className="min-w-0">
                              <span className="block font-display text-sm font-extrabold text-[var(--color-ink)] truncate">
                                {s.displayName}
                              </span>
                              <span className="block text-xs text-[var(--color-muted)] truncate mt-0.5">
                                {s.city} · {s.specialty}
                              </span>
                            </span>
                            <span className="text-xs font-bold text-[var(--color-green-ink)] tabular-nums shrink-0">
                              {(s.ratingCount ?? 0) > 0
                                ? `★ ${s.rating.toFixed(1)}`
                                : isEn
                                  ? 'No reviews yet'
                                  : 'لا توجد تقييمات بعد'}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </section>
          )
        )}

        {/* ACCOUNT / DASHBOARD / MODERATION */}
        {page === 'dashboard' && bootstrap.currentUser && (
          <AccountCenterView
            requestedTab={dashboardRequestedTab ?? activeDashboardTab}
            requestedConvId={dashboardRequestedConvId}
            onClearNavigationHint={clearDashboardHint}
            onTabChange={(tab, opts) => {
              setActiveDashboardTab(tab);
              applyRoute(
                createRoute({
                  page: 'dashboard',
                  dashboardTab: tab,
                  conversationId: tab === 'messages' ? (opts?.conversationId ?? null) : null,
                }),
                { preserveScroll: true, replace: opts?.replace, skipDashboardHint: true }
              );
            }}
            currentUser={bootstrap.currentUser}
            googleAuth={bootstrap.googleAuth}
            facebookAuth={bootstrap.facebookAuth}
            allListings={allListings}
            categories={bootstrap.categories}
            breeds={bootstrap.breeds}
            regions={bootstrap.regions}
            sellers={bootstrap.sellers}
            favoriteIds={bootstrap.favoriteIds}
            likedListingIds={bootstrap.likedListingIds || []}
            conversations={bootstrap.conversations}
            onLogout={handleLogout}
            onSelectListing={handleSelectListing}
            onSelectSeller={handleSelectSeller}
            onBrowseListings={() => {
              navigate('listings', { listingFilters: DEFAULT_FILTERS });
            }}
            onOpenPricing={() => navigate('pricing')}
            onAddListing={() => navigate('add')}
            onGoHome={() => navigate('home')}
            onEditListing={handleStartEditListing}
            onToggleFavorite={handleToggleFavorite}
            onToggleLike={handleToggleLike}
            onMarkSold={handleMarkSold}
            onSendMessage={handleSendMessage}
            onMarkConversationRead={handleMarkConversationRead}
            onRefreshData={loadAllData}
            onNotify={notify}
            notifications={notifications}
            onOpenNotification={handleOpenNotification}
            onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
            commissionSettings={bootstrap.commissionSettings}
            commissionEligibility={bootstrap.commissionEligibility}
            myCommissionRecords={bootstrap.myCommissionRecords || []}
            onOpenStandaloneAdmin={() => navigate('admin')}
            onOpenCommissionPage={() => navigate('commission')}
          />
        )}

        {/* DEDICATED ADMIN CONTROL PORTAL (/admin & /nasl-secure-admin) */}
        {page === 'admin' && (
          bootstrap.currentUser?.role === 'admin' ? (
            <AdminDashboardPanel
              activeSection={adminSection}
              onSectionChange={(section) => {
                setAdminSection(section);
                applyRoute(
                  createRoute({
                    page: 'admin',
                    adminSection: section,
                  }),
                  { preserveScroll: true }
                );
              }}
              currentUser={bootstrap.currentUser}
              allListings={allListings}
              categories={bootstrap.categories}
              breeds={bootstrap.breeds}
              regions={bootstrap.regions}
              sellers={bootstrap.sellers}
              auditLogs={bootstrap.auditLogs}
              indicativePrices={bootstrap.indicativePrices}
              faqs={bootstrap.faqs}
              theme={theme}
              onToggleTheme={toggleTheme}
              onNavigateMarketplace={() => navigate('home')}
              onNavigateAccount={() => navigate('dashboard', { dashboardTab: 'profile' })}
              onLogout={handleLogout}
              onSelectListing={handleSelectListing}
              onApproveListing={handleApproveListing}
              onRejectListing={handleRejectListing}
              onCreateBreed={handleCreateBreed}
              onCreateSubCategory={handleCreateSubCategory}
              onUpdateSubCategory={handleUpdateSubCategory}
              onDeleteSubCategory={handleDeleteSubCategory}
              onAutoCategorizeListings={handleAutoCategorizeListings}
              onRefreshData={loadAllData}
              onNotify={notify}
            />
          ) : (
            <AdminLoginPortal
              currentUser={bootstrap.currentUser}
              integrations={bootstrap.integrations}
              onLogin={handleAdminPortalLogin}
              onLogout={handleLogout}
              onBackToMarketplace={() => navigate('home')}
              onOpenUserAccount={() => navigate('dashboard', { dashboardTab: 'profile' })}
            />
          )
        )}
        {/* DEDICATED PRIVATE MESSAGES PAGE (/messages) */}
        {page === 'messages' && (
          <MessagesView
            currentUser={bootstrap.currentUser}
            conversations={bootstrap.conversations}
            allListings={allListings}
            sellers={bootstrap.sellers}
            selectedConversationId={selectedConversationId}
            onSelectConversation={(convId) => {
              setSelectedConversationId(convId);
              applyRoute(
                createRoute({
                  page: 'messages',
                  conversationId: convId,
                }),
                { replace: true, preserveScroll: true }
              );
            }}
            onSendMessage={handleSendMessage}
            onMarkConversationRead={handleMarkConversationRead}
            onSelectListing={handleSelectListing}
            onSelectSeller={handleSelectSeller}
            onBrowseListings={() => {
              navigate('listings', { listingFilters: DEFAULT_FILTERS });
            }}
            onRequireLogin={() => requireAuth('login')}
          />
        )}

        </Suspense>

        {toast && (
          <div
            role="status"
            aria-live="polite"
            className={`fixed ${dashboardShell ? 'bottom-5' : 'bottom-[calc(5.25rem+env(safe-area-inset-bottom))] md:bottom-5'} left-4 right-4 sm:right-auto sm:left-5 z-50 bg-[var(--color-green)] text-white px-5 py-3 rounded-xl shadow-lg text-sm font-medium border border-[var(--color-border)]/50 text-center sm:text-right`}
          >
            {toast}
          </div>
        )}

        {!dashboardShell && !isMessagesPage && (
          <Footer
            currentUser={bootstrap.currentUser}
            breeds={bootstrap.breeds}
            compactTop={
              page === 'home' ||
              (!bootstrap.currentUser && (page === 'login' || page === 'add' || page === 'dashboard'))
            }
            onNavigate={navigate}
          />
        )}
      </main>

      {!dashboardShell && !isMessagesPage && (
        <MobileBottomNav
          currentPage={page}
          activeDashboardTab={activeDashboardTab}
          currentUser={bootstrap.currentUser}
          unreadMessagesCount={totalUnreadMessages}
          unreadNotificationsCount={unreadNotificationsCount}
          hidden={showDetailBottomBar || page === 'login' || page === 'add'}
          onNavigate={navigate}
        />
      )}

      {!dashboardShell && !isMessagesPage && page !== 'login' && (
      <Suspense fallback={null}>
        <AiAssistantWidget
          userId={bootstrap.currentUser?.id ?? null}
          offsetForBottomBar={
            showDetailBottomBar ? 'detail' : page === 'add' ? false : 'nav'
          }
          pageContext={{
            page,
            listingId: selectedListingId,
            sellerId: selectedSellerId,
            locale: isEn ? 'en' : 'ar',
            filtersSummary: (() => {
              const parts: string[] = [];
              if (page === 'home') {
                if (homeBreedFilter !== 'all') {
                  const b = bootstrap.breeds.find((item) => item.id === homeBreedFilter);
                  if (b) parts.push(`السلالة: ${b.name}`);
                }
                if (homeRegionFilter !== 'all') {
                  const r = bootstrap.regions.find((item) => item.id === homeRegionFilter);
                  if (r) parts.push(`المنطقة: ${r.name}`);
                }
              } else if (page === 'listings') {
                if (filters.q.trim()) parts.push(`البحث: ${filters.q.trim()}`);
                if (filters.breedId !== 'all') {
                  const b = bootstrap.breeds.find((item) => item.id === filters.breedId);
                  if (b) parts.push(`السلالة: ${b.name}`);
                }
                if (filters.regionId !== 'all') {
                  const r = bootstrap.regions.find((item) => item.id === filters.regionId);
                  if (r) parts.push(`المنطقة: ${r.name}`);
                }
                if (filters.categoryId !== 'all') {
                  const c = bootstrap.categories.find((item) => item.id === filters.categoryId);
                  if (c) parts.push(`الفئة: ${c.name}`);
                }
                if (filters.minPrice) parts.push(`الحد الأدنى: ${filters.minPrice}`);
                if (filters.maxPrice) parts.push(`الحد الأقصى: ${filters.maxPrice}`);
                if (filters.vaccinatedOnly) parts.push('محصّن فقط');
              }
              return parts.length > 0 ? parts.join(' | ') : null;
            })(),
          }}
          onSelectListing={(listingId) => navigate('detail', { listingId })}
          onNavigate={(nextPage) => navigate(nextPage)}
        />
        <HelpOnboardingCoach
          onOpenPath={(path) => {
            const url = new URL(path, window.location.origin);
            const route = parseUrlToRoute(url.pathname, url.search);
            navigate(route.page, {
              helpArticleSlug: route.helpArticleSlug,
              helpCategorySlug: route.helpCategorySlug,
            });
          }}
        />
      </Suspense>
      )}

      <Modal
        open={Boolean(showProfileCompletionModal && bootstrap.currentUser && !bootstrap.currentUser.phone)}
        onClose={() => setShowProfileCompletionModal(false)}
        title="إكمال بيانات الحساب"
        subtitle="أضف رقم جوالك السعودي لتمكين نشر الإعلانات وطلب التوثيق، أو تصفح السوق الآن وأكملها لاحقاً."
        size="md"
      >
        <form onSubmit={handleSubmitProfileCompletionModal} className="space-y-4" noValidate>
          {profileCompletionError && (
            <p
              role="alert"
              className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300"
            >
              {profileCompletionError}
            </p>
          )}

          <div>
            <label
              htmlFor="modal-complete-phone"
              className="block text-xs font-semibold text-[var(--color-ink)] mb-1.5"
            >
              رقم الجوال السعودي
            </label>
            <div className="relative">
              <Phone
                size={16}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--color-muted)] pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="modal-complete-phone"
                type="tel"
                dir="ltr"
                placeholder="05XXXXXXXX"
                value={profileCompletionPhone}
                onChange={(e) => setProfileCompletionPhone(e.target.value)}
                required
                className="w-full h-11 pr-10 pl-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm text-[var(--color-ink)] text-right tabular-nums focus:outline-none focus:border-[var(--color-green-ink)]"
              />
            </div>
            <p className="mt-1 text-[11px] text-[var(--color-muted)]">
              يُحفظ الرقم للتواصل ضمن السوق ولا يُعلَم كموثق تلقائياً بدون إجراءات التحقق.
            </p>
          </div>

          <div>
            <label
              htmlFor="modal-complete-name"
              className="block text-xs font-semibold text-[var(--color-ink)] mb-1.5"
            >
              الاسم في السوق
            </label>
            <input
              id="modal-complete-name"
              type="text"
              value={profileCompletionName}
              onChange={(e) => setProfileCompletionName(e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-green-ink)]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              disabled={profileCompletionBusy}
              onClick={() => setShowProfileCompletionModal(false)}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-cream)] text-xs sm:text-sm font-semibold text-[var(--color-ink)] cursor-pointer transition-colors"
            >
              تصفح السوق وإكمالها لاحقاً
            </button>
            <button
              type="submit"
              disabled={profileCompletionBusy}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] disabled:opacity-60 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              {profileCompletionBusy && (
                <Loader2 size={15} className="animate-spin" aria-hidden="true" />
              )}
              <span>{profileCompletionBusy ? 'جاري الحفظ...' : 'حفظ وإكمال البيانات'}</span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
    </CmsLegacySiteCustomization>
    </CmsProvider>
  );
}

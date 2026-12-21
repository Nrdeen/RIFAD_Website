import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { BrandLogo } from './BrandLogo';
import {
  BadgePercent,
  Bell,
  BellRing,
  BookOpen,
  Calculator,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Compass,
  CreditCard,
  Crown,
  Globe,
  Heart,
  HelpCircle,
  LayoutGrid,
  LogOut,
  MapPin,
  MessageCircle,
  MessageSquare,
  Monitor,
  Moon,
  Plus,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Store,
  Sun,
  Tag,
  ThumbsUp,
  TrendingUp,
  User as UserIcon,
  UserCircle,
  UserRound,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import type { AppNotification, User } from '../types/marketplace';
import { api, type SiteSearchResult } from '../lib/api';
import { formatRelativeArabicTime } from '../lib/format';
import { LANGUAGE_OPTIONS, useI18n } from '../lib/i18n';
import { useSiteCustomization } from '../lib/site-customization-context';
import type { DirectoryFilters } from '../lib/listing-search';
import { getRoleAwareNavItems } from '../lib/marketplace-helpers';
import type { AuthMode, DashboardTab, PageView } from '../lib/router';
import { OCCASION_BY_SLUG, type OccasionSlug } from '../lib/occasions';
import { SAUDI_CATEGORY_TREE } from '../lib/saudi-categories';
import { useCms } from '../lib/cms/context';
import { resolveLink } from '../lib/cms/links';
import { resolveImageRef } from '../lib/cms/runtime';
import type { Bilingual, HeaderNavKey, MegaMenuCms } from '../lib/cms/types';
import { DEFAULT_DIRECTORY_FILTERS } from '../lib/listing-search';
import { parseUrlToRoute } from '../lib/router';

const ALL_MAIN_CATEGORY_IDS = new Set([
  'cat_sheep',
  'cat_goats',
  'cat_camels',
  'cat_cattle',
  'cat_breeding',
]);

export type { PageView };

interface HeaderProps {
  currentPage: PageView;
  activeDashboardTab?: DashboardTab | null;
  activeListingFilters?: Partial<DirectoryFilters>;
  onNavigate: (
    page: PageView,
    options?: {
      authMode?: AuthMode;
      dashboardTab?: DashboardTab;
      hash?: string;
      listingId?: string | null;
      sellerId?: string | null;
      listingFilters?: Partial<DirectoryFilters>;
      occasionSlug?: OccasionSlug | null;
    }
  ) => void;
  theme: 'light' | 'dark';
  themeMode?: 'light' | 'dark' | 'system';
  onSelectThemeMode?: (mode: 'light' | 'dark' | 'system') => void;
  onToggleTheme: () => void;
  notifications: AppNotification[];
  onOpenNotification: (notification: AppNotification) => void;
  onMarkAllNotificationsRead: () => void;
  unreadMessagesCount?: number;
  currentUser: User | null;
  onLogout: () => void;
}

function getUserInitials(name: string | undefined): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0].slice(0, 1);
  return `${parts[0].slice(0, 1)}${parts[parts.length - 1].slice(0, 1)}`;
}

type EditorialMegaMenuKey = 'listings' | 'breeders' | 'services' | 'about';
type MegaMenuKey = EditorialMegaMenuKey;

interface MegaNavTarget {
  page: PageView;
  hash?: string;
  dashboardTab?: DashboardTab;
  listingFilters?: Partial<DirectoryFilters>;
  occasionSlug?: OccasionSlug | null;
}

interface MegaMenuItem extends MegaNavTarget {
  key: string;
  labelAr: string;
  labelEn: string;
}

interface MegaMenuTab extends MegaNavTarget {
  id: string;
  nameAr: string;
  nameEn: string;
  image?: string;
  imagePosition?: string;
  captionAr?: string;
  captionEn?: string;
  items: MegaMenuItem[];
}

interface MegaMenuFeature extends MegaNavTarget {
  eyebrowAr: string;
  eyebrowEn: string;
  titleAr: string;
  titleEn: string;
  textAr: string;
  textEn: string;
  ctaAr: string;
  ctaEn: string;
  image?: string;
  imagePosition?: string;
}

type MegaMenuLayout = 'mega' | 'medium' | 'compact';

interface MegaMenuConfig {
  key: MegaMenuKey;
  id: string;
  layout?: MegaMenuLayout;
  labelAr: string;
  labelEn: string;
  primaryPage: PageView;
  allPrefixAr?: string;
  allPrefixEn?: string;
  feature?: MegaMenuFeature;
  tabs: MegaMenuTab[];
}

const LISTINGS_MARKET_TAB_IDS = new Set(['browse-all', 'purpose', 'seasons']);

const CATEGORY_TAB_IMAGES: Record<string, string> = {
  cat_sheep: '/assets/aistudio/image_49b44baa.png',
  cat_goats: '/src/assets/images/breed_ardhi_goat_1794608169786.jpg',
  cat_camels: '/src/assets/images/cat_maghateer_camels_1795789306949.jpg',
  cat_cattle: '/src/assets/images/cat_beef_cattle_1795789307135.jpg',
  cat_breeding: '/src/assets/images/breed_najdi_sheep_1794608169810.jpg',
};

const LISTINGS_MARKET_TAB_IMAGES: Record<string, string> = {
  'browse-all': '/src/assets/images/hero_saudi_livestock_1794608168927.jpg',
  purpose: '/src/assets/images/hero_market_heritage_arch_1795288734346.jpg',
  seasons: '/src/assets/images/hero_photo_occasions_1795297964259.jpg',
};

function occasionMenuItem(slug: OccasionSlug): MegaMenuItem {
  const occasion = OCCASION_BY_SLUG[slug];
  return {
    key: `occ-${slug}`,
    labelAr: occasion.navLabelAr,
    labelEn: occasion.navLabelEn,
    page: 'occasions',
    occasionSlug: slug,
  };
}

const EDITORIAL_MENUS: Record<EditorialMegaMenuKey, MegaMenuConfig> = {
  listings: {
    key: 'listings',
    id: 'drop-listings',
    layout: 'mega',
    labelAr: 'الإعلانات',
    labelEn: 'Listings',
    primaryPage: 'listings',
    feature: {
      eyebrowAr: 'السوق المباشر',
      eyebrowEn: 'Marketplace',
      titleAr: 'إعلانات المواشي',
      titleEn: 'Livestock Listings',
      textAr: 'تصفح الإعلانات حسب الغرض أو الموسم.',
      textEn: 'Browse listings by purpose or season.',
      ctaAr: 'جميع الإعلانات',
      ctaEn: 'All Listings',
      page: 'listings',
      image: LISTINGS_MARKET_TAB_IMAGES['browse-all'],
      imagePosition: '45% 65%',
    },
    tabs: [
      {
        id: 'browse-all',
        nameAr: 'جميع الإعلانات',
        nameEn: 'All Listings',
        page: 'listings',
        image: LISTINGS_MARKET_TAB_IMAGES['browse-all'],
        imagePosition: '45% 65%',
        items: [
          {
            key: 'all-listings',
            labelAr: 'جميع الإعلانات المتاحة',
            labelEn: 'All Active Listings',
            page: 'listings',
          },
          {
            key: 'verified-listings-shortcut',
            labelAr: 'إعلانات المربين الموثقين',
            labelEn: 'Verified Breeder Listings',
            page: 'listings',
            listingFilters: { verifiedOnly: true },
          },
          {
            key: 'breeds-prices-shortcut',
            labelAr: 'دليل السلالات والأسعار',
            labelEn: 'Breeds & Price Index',
            page: 'breeds',
          },
          {
            key: 'post-listing-shortcut',
            labelAr: 'نشر إعلان ماشية جديد',
            labelEn: 'Post a New Listing',
            page: 'add',
          },
        ],
      },
      {
        id: 'purpose',
        nameAr: 'حسب الغرض',
        nameEn: 'Browse by Purpose',
        page: 'listings',
        image: LISTINGS_MARKET_TAB_IMAGES.purpose,
        items: [
          {
            key: 'slaughter-purpose',
            labelAr: 'ذبائح وهرفي للولائم',
            labelEn: 'Slaughter & Feasts',
            page: 'listings',
            listingFilters: { subCategoryId: 'sub_slaughter' },
          },
          {
            key: 'breeding-purpose',
            labelAr: 'مواشي للتربية والإنتاج',
            labelEn: 'Breeding & Herd Stock',
            page: 'listings',
            listingFilters: { subCategoryId: 'sub_breeding' },
          },
          {
            key: 'show-purpose',
            labelAr: 'فحول وإعلانات الصنف',
            labelEn: 'Show & Pedigree Sires',
            page: 'listings',
            listingFilters: { subCategoryId: 'sub_show' },
          },
        ],
      },
      {
        id: 'seasons',
        nameAr: 'المناسبات والمواسم',
        nameEn: 'Occasions & Seasons',
        page: 'occasions',
        occasionSlug: null,
        image: LISTINGS_MARKET_TAB_IMAGES.seasons,
        items: [
          occasionMenuItem('ramadan-eid'),
          occasionMenuItem('aqiqa'),
          occasionMenuItem('hospitality'),
          {
            key: 'all-occasions',
            labelAr: 'جميع المناسبات والمواسم',
            labelEn: 'All Occasions & Seasons',
            page: 'occasions',
            occasionSlug: null,
          },
        ],
      },
    ],
  },
  breeders: {
    key: 'breeders',
    id: 'drop-breeders',
    layout: 'medium',
    labelAr: 'المربون',
    labelEn: 'Breeders',
    primaryPage: 'breeders',
    feature: {
      eyebrowAr: 'المراحات السعودية',
      eyebrowEn: 'Saudi Ranches',
      titleAr: 'المربون الموثقون',
      titleEn: 'Verified Breeders',
      textAr: 'تقييمات المشترين وتخصصات السلالات.',
      textEn: 'Buyer ratings and breed specialties.',
      ctaAr: 'دليل المربين',
      ctaEn: 'Breeders Directory',
      page: 'breeders',
      image: '/src/assets/images/hero_seller_ranch_1795031279075.jpg',
      imagePosition: '45% 58%',
    },
    tabs: [
      {
        id: 'directory',
        nameAr: 'المربون والمراحات',
        nameEn: 'Breeders & Ranches',
        page: 'breeders',
        image: '/src/assets/images/hero_seller_ranch_1795031279075.jpg',
        imagePosition: '45% 58%',
        captionAr: 'اكتشف المربين والمراحات الموثقة في مناطق المملكة.',
        captionEn: 'Discover verified breeders and ranches across the Kingdom.',
        items: [
          {
            key: 'breeders-dir',
            labelAr: 'دليل المربين الكامل',
            labelEn: 'All Breeders Directory',
            page: 'breeders',
          },
          {
            key: 'breeders-verified',
            labelAr: 'إعلانات المربين الموثقين',
            labelEn: 'Verified Ranch Listings',
            page: 'listings',
            listingFilters: { verifiedOnly: true },
          },
          {
            key: 'breeder-verify-request',
            labelAr: 'توثيق حساب المربي',
            labelEn: 'Verify Breeder Account',
            page: 'dashboard',
            dashboardTab: 'profile',
          },
        ],
      },
      {
        id: 'specialties',
        nameAr: 'تخصصات السلالات',
        nameEn: 'Breed Specialties',
        page: 'listings',
        listingFilters: { categoryId: 'cat_sheep' },
        items: [
          {
            key: 'breeders-naimi',
            labelAr: 'مربو النعيمي والنجدي',
            labelEn: 'Naimi & Najdi Breeders',
            page: 'listings',
            listingFilters: { categoryId: 'cat_sheep' },
          },
          {
            key: 'breeders-goats',
            labelAr: 'مربو الماعز العارضي',
            labelEn: 'Ardhi Goat Breeders',
            page: 'listings',
            listingFilters: { categoryId: 'cat_goats', breedId: 'brd_ardhi' },
          },
          {
            key: 'breeders-camels',
            labelAr: 'مراحات الإبل والأبقار',
            labelEn: 'Camel & Cattle Ranches',
            page: 'listings',
            listingFilters: { categoryId: 'cat_camels' },
          },
        ],
      },
    ],
  },
  services: {
    key: 'services',
    id: 'drop-services',
    layout: 'medium',
    labelAr: 'أدواتنا',
    labelEn: 'Our Tools',
    primaryPage: 'services',
    feature: {
      eyebrowAr: 'الأدوات والخدمات',
      eyebrowEn: 'Tools & Services',
      titleAr: 'الحاسبات والخدمات',
      titleEn: 'Smart Calculators',
      textAr: 'تقدير الأوزان والولائم والنقل والأعلاف.',
      textEn: 'Weights, feasts, transport, and feed.',
      ctaAr: 'مركز الأدوات',
      ctaEn: 'All Tools',
      page: 'services',
      image: '/src/assets/images/hero_photo_weights_1795297964240.jpg',
      imagePosition: '50% 42%',
    },
    tabs: [
      {
        id: 'estimators',
        nameAr: 'حاسبات التقدير',
        nameEn: 'Estimators',
        page: 'services',
        image: '/src/assets/images/hero_photo_weights_1795297964240.jpg',
        imagePosition: '50% 42%',
        captionAr: 'حاسبات عملية للوزن والتصافي والولائم والحمل.',
        captionEn: 'Practical calculators for weight, feasts, and gestation.',
        items: [
          {
            key: 'feast',
            labelAr: 'حاسبة الولائم الذكية',
            labelEn: 'Feast Calculator',
            page: 'feast',
          },
          {
            key: 'weights',
            labelAr: 'حاسبة الوزن والتصافي',
            labelEn: 'Weight & Yield',
            page: 'weights',
          },
          {
            key: 'gestation',
            labelAr: 'حاسبة الحمل والولادة',
            labelEn: 'Gestation Calculator',
            page: 'gestation',
          },
        ],
      },
      {
        id: 'logistics',
        nameAr: 'النقل والأعلاف والرسوم',
        nameEn: 'Transport, Feed & Fees',
        page: 'transport',
        image: '/src/assets/images/hero_livestock_transport_1795288735598.jpg',
        imagePosition: '50% 50%',
        captionAr: 'احسب تكاليف الشحن والأعلاف وسداد الرسوم بوضوح.',
        captionEn: 'Estimate transport costs, feed plans, and platform fees.',
        items: [
          {
            key: 'transport',
            labelAr: 'حاسبة تكلفة النقل',
            labelEn: 'Transport Estimator',
            page: 'transport',
          },
          {
            key: 'feed',
            labelAr: 'مخطط الأعلاف والقطيع',
            labelEn: 'Herd & Feed Planner',
            page: 'feed',
          },
          {
            key: 'commission-calc',
            labelAr: 'حاسبة وسداد الرسوم',
            labelEn: 'Fee & IBAN Payment',
            page: 'commission',
          },
        ],
      },
      {
        id: 'support',
        nameAr: 'الأسعار والخدمات',
        nameEn: 'Prices & Support',
        page: 'breeds',
        image: '/src/assets/images/hero_photo_ranch_sunrise_1795297964222.jpg',
        imagePosition: '50% 35%',
        captionAr: 'تابع مؤشر الأسعار الموسمي وخدمات المنصة المساندة.',
        captionEn: 'Track seasonal price trends and support services.',
        items: [
          {
            key: 'breeds-guide-link',
            labelAr: 'مؤشر الأسعار الموسمي',
            labelEn: 'Seasonal Price Index',
            page: 'breeds',
          },
          {
            key: 'services-hub',
            labelAr: 'طلب خدمات مساندة',
            labelEn: 'Request Support Services',
            page: 'services',
            hash: 'service-request',
          },
          {
            key: 'pricing-link',
            labelAr: 'باقات المنصة',
            labelEn: 'Platform Packages',
            page: 'pricing',
          },
        ],
      },
    ],
  },
  about: {
    key: 'about',
    id: 'drop-about',
    layout: 'compact',
    labelAr: 'من نحن',
    labelEn: 'About Us',
    primaryPage: 'about',
    feature: {
      eyebrowAr: 'عن رِفاد',
      eyebrowEn: 'Platform',
      titleAr: 'منصة رِفاد السعودية',
      titleEn: 'RIFAD Marketplace',
      textAr: 'آلية البيع الآمن والدعم وضوابط النشر.',
      textEn: 'Safe trading, help center, and policies.',
      ctaAr: 'عن رِفاد',
      ctaEn: 'About RIFAD',
      page: 'about',
    },
    tabs: [
      {
        id: 'platform',
        nameAr: 'عن المنصة وآلية السوق',
        nameEn: 'Platform & Workflow',
        page: 'about',
        items: [
          {
            key: 'about-page',
            labelAr: 'عن رِفاد',
            labelEn: 'About RIFAD',
            page: 'about',
          },
          {
            key: 'how',
            labelAr: 'كيف يعمل السوق؟',
            labelEn: 'How It Works',
            page: 'how',
          },
        ],
      },
      {
        id: 'support',
        nameAr: 'الدعم وضوابط النشر',
        nameEn: 'Support & Guidelines',
        page: 'help',
        items: [
          {
            key: 'help',
            labelAr: 'مركز المساعدة والأسئلة',
            labelEn: 'Help Center & FAQ',
            page: 'help',
          },
          {
            key: 'rules',
            labelAr: 'شروط النشر والسياسات',
            labelEn: 'Listing Rules & Policies',
            page: 'rules',
          },
          {
            key: 'privacy',
            labelAr: 'سياسة الخصوصية',
            labelEn: 'Privacy Policy',
            page: 'privacy',
          },
        ],
      },
    ],
  },
};

/** Converts a validated CMS internal link into the header's typed navigation target. */
function cmsTargetToNav(target: string, fallback: PageView): MegaNavTarget {
  const link = resolveLink(target);
  if (link.kind !== 'internal') return { page: fallback };
  const route = parseUrlToRoute(link.pathname, link.search);
  const patch: Partial<DirectoryFilters> = {};
  for (const [key, value] of Object.entries(route.listingFilters) as Array<[keyof DirectoryFilters, unknown]>) {
    if (value !== DEFAULT_DIRECTORY_FILTERS[key]) (patch as Record<string, unknown>)[key] = value;
  }
  return {
    page: route.page,
    ...(route.page === 'listings' && Object.keys(patch).length ? { listingFilters: patch } : {}),
    ...(route.dashboardTab ? { dashboardTab: route.dashboardTab } : {}),
    ...(route.page === 'occasions' ? { occasionSlug: route.occasionSlug } : {}),
    ...(link.hash ? { hash: link.hash } : {}),
  };
}

/** Published navigation document → approved mega menu structure (layout and styling stay code-owned). */
function buildCmsMegaMenu(
  base: MegaMenuConfig,
  cms: MegaMenuCms,
  label: Bilingual,
  img: (ref: string) => string | undefined
): MegaMenuConfig {
  const f = cms.feature;
  return {
    ...base,
    labelAr: label.ar || base.labelAr,
    labelEn: label.en || base.labelEn,
    feature: f.visible
      ? {
          eyebrowAr: f.eyebrow.ar,
          eyebrowEn: f.eyebrow.en,
          titleAr: f.title.ar,
          titleEn: f.title.en,
          textAr: f.text.ar,
          textEn: f.text.en,
          ctaAr: f.cta.ar,
          ctaEn: f.cta.en,
          ...cmsTargetToNav(f.target, base.primaryPage),
          image: img(f.image),
          imagePosition: f.imagePosition || undefined,
        }
      : undefined,
    tabs: cms.tabs
      .filter((tab) => tab.visible)
      .map((tab) => ({
        id: tab.id,
        nameAr: tab.name.ar || tab.name.en,
        nameEn: tab.name.en || tab.name.ar,
        ...cmsTargetToNav(tab.target, base.primaryPage),
        image: img(tab.image),
        imagePosition: tab.imagePosition || undefined,
        captionAr: tab.caption.ar || undefined,
        captionEn: tab.caption.en || undefined,
        items: tab.items
          .filter((item) => item.visible)
          .map((item) => ({
            key: item.id,
            labelAr: item.label.ar || item.label.en,
            labelEn: item.label.en || item.label.ar,
            ...cmsTargetToNav(item.target, base.primaryPage),
          })),
      })),
  };
}

export function Header({
  currentPage,
  activeDashboardTab,
  activeListingFilters,
  onNavigate,
  theme,
  themeMode,
  onSelectThemeMode,
  onToggleTheme,
  notifications,
  onOpenNotification,
  onMarkAllNotificationsRead,
  unreadMessagesCount = 0,
  currentUser,
  onLogout,
}: HeaderProps) {
  const { lang, dir, setLanguage, t } = useI18n();
  const { config: siteConfig } = useSiteCustomization();
  const isEn = lang === 'en';
  const { docs: cmsDocs, media: cmsMedia } = useCms();
  const cmsNav = cmsDocs.navigation;
  const cmsCatalog = cmsDocs.catalog;
  const editorialMenus = useMemo<Record<EditorialMegaMenuKey, MegaMenuConfig>>(() => {
    const label = (key: HeaderNavKey) => cmsNav.header.find((h) => h.key === key)?.label ?? { ar: '', en: '' };
    const img = (ref: string) => resolveImageRef(ref, cmsMedia)?.src;
    return {
      listings: buildCmsMegaMenu(EDITORIAL_MENUS.listings, cmsNav.megaMenus.listings, label('listings'), img),
      breeders: buildCmsMegaMenu(EDITORIAL_MENUS.breeders, cmsNav.megaMenus.breeders, label('breeders'), img),
      services: buildCmsMegaMenu(EDITORIAL_MENUS.services, cmsNav.megaMenus.services, label('services'), img),
      about: buildCmsMegaMenu(EDITORIAL_MENUS.about, cmsNav.megaMenus.about, label('about'), img),
    };
  }, [cmsNav, cmsMedia]);
  const headerVisible = (key: HeaderNavKey) => cmsNav.header.find((h) => h.key === key)?.visible !== false;
  const headerLabel = (key: HeaderNavKey, fallback: string) => {
    const item = cmsNav.header.find((h) => h.key === key);
    return (item && (isEn ? item.label.en : item.label.ar)) || fallback;
  };

  const [openMenu, setOpenMenu] = useState<MegaMenuKey | null>(null);
  const [activeTabs, setActiveTabs] = useState<Record<MegaMenuKey, string>>({
    listings: 'browse-all',
    breeders: 'directory',
    services: 'estimators',
    about: 'platform',
  });
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [mobileExpandedCategoryId, setMobileExpandedCategoryId] = useState<string | null>(null);
  const [mobileExpandedMenu, setMobileExpandedMenu] = useState<MegaMenuKey | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchResults, setSearchResults] = useState<SiteSearchResult | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);

  const headerRef = useRef<HTMLElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const searchTriggerRef = useRef<HTMLButtonElement | null>(null);
  const langTriggerRef = useRef<HTMLButtonElement | null>(null);
  const themeTriggerRef = useRef<HTMLButtonElement | null>(null);
  const searchSeqRef = useRef(0);
  const notifContainerRef = useRef<HTMLDivElement | null>(null);
  const accountContainerRef = useRef<HTMLDivElement | null>(null);
  const langContainerRef = useRef<HTMLDivElement | null>(null);
  const themeContainerRef = useRef<HTMLDivElement | null>(null);
  const menuPinnedRef = useRef(false);
  const hoverCloseTimerRef = useRef<number | null>(null);
  const lastPointerTypeRef = useRef<string>('mouse');

  const activeThemeMode: 'light' | 'dark' | 'system' = themeMode ?? theme;

  const themeMenuOptions: Array<{
    mode: 'light' | 'dark' | 'system';
    label: string;
    icon: typeof Sun;
  }> = [
    { mode: 'light', label: isEn ? 'Light' : 'فاتح', icon: Sun },
    { mode: 'dark', label: isEn ? 'Dark' : 'داكن', icon: Moon },
    { mode: 'system', label: isEn ? 'System' : 'النظام', icon: Monitor },
  ];

  const handleThemeSelect = (mode: 'light' | 'dark' | 'system') => {
    if (onSelectThemeMode) {
      onSelectThemeMode(mode);
    } else if (mode === 'light' && theme === 'dark') {
      onToggleTheme();
    } else if (mode === 'dark' && theme === 'light') {
      onToggleTheme();
    } else if (mode === 'system') {
      const prefersDark =
        typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(prefers-color-scheme: dark)').matches;
      if ((prefersDark && theme !== 'dark') || (!prefersDark && theme !== 'light')) {
        onToggleTheme();
      }
    }
    setThemeOpen(false);
    themeTriggerRef.current?.focus();
  };

  const handleUtilityMenuKeyDown = (
    event: React.KeyboardEvent<HTMLDivElement>,
    closeMenu: () => void,
    triggerRef: React.RefObject<HTMLButtonElement | null>
  ) => {
    const items = Array.from(
      event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]')
    );
    if (items.length === 0) return;
    const currentIndex = items.indexOf(document.activeElement as HTMLButtonElement);
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      items[(currentIndex + 1 + items.length) % items.length]?.focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      items[(currentIndex - 1 + items.length) % items.length]?.focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      items[0]?.focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      items[items.length - 1]?.focus();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      closeMenu();
      triggerRef.current?.focus();
    }
  };

  const unreadCount = notifications.filter((n) => !n.read).length;
  const roleNavItems = getRoleAwareNavItems(currentUser?.role ?? null);
  const hasAdminNav = roleNavItems.some((item) => item.page === 'admin');
  const userInitials = getUserInitials(currentUser?.name);

  const formatRoleLabel = (role: User['role']) => {
    if (role === 'admin') return t.roleAdmin;
    return t.roleMemberShort;
  };

  const userTierLabel =
    currentUser?.role === 'admin'
      ? isEn
        ? 'Admin'
        : 'مشرف'
      : t.tierBaseLabel;

  const accountMenuItems: Array<{
    key: string;
    label: string;
    dashboardTab: DashboardTab;
    page?: PageView;
    icon: typeof UserIcon;
    iconColorClass: string;
    iconBoxClass?: string;
    badge?: number;
  }> = currentUser
    ? [
        {
          key: 'profile',
          label: t.menuProfile,
          dashboardTab: 'profile',
          icon: UserCircle,
          iconColorClass: 'text-[#6E6254] dark:text-[#C9BFB2]',
        },
        ...(hasAdminNav
          ? [
              {
                key: 'admin',
                label: isEn ? 'Admin Dashboard' : 'لوحة الإدارة',
                dashboardTab: 'admin' as DashboardTab,
                page: 'admin' as PageView,
                icon: ShieldCheck,
                iconColorClass: 'text-[#16A34A] dark:text-emerald-400',
              },
            ]
          : []),
      ]
    : [];

  const cancelHoverClose = () => {
    if (hoverCloseTimerRef.current !== null) {
      window.clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = null;
    }
  };

  const dismissDesktopMenu = () => {
    cancelHoverClose();
    menuPinnedRef.current = false;
    setOpenMenu(null);
  };

  const closeAll = () => {
    dismissDesktopMenu();
    setMobileExpandedCategoryId(null);
    setMobileExpandedMenu(null);
    setMobileOpen(false);
    setSearchOpen(false);
    setNotifOpen(false);
    setAccountOpen(false);
    setLangOpen(false);
    setThemeOpen(false);
  };

  const handleNav = (
    page: PageView,
    options?: {
      authMode?: AuthMode;
      dashboardTab?: DashboardTab;
      hash?: string;
      listingId?: string | null;
      sellerId?: string | null;
      listingFilters?: Partial<DirectoryFilters>;
      occasionSlug?: OccasionSlug | null;
    }
  ) => {
    if (page === 'dashboard' && !currentUser) {
      onNavigate('login', { authMode: 'login' });
      closeAll();
      return;
    }
    onNavigate(page, options);
    closeAll();
  };

  useEffect(() => {
    if (!currentUser) {
      setNotifOpen(false);
      setAccountOpen(false);
    }
  }, [currentUser]);

  useEffect(() => {
    if (searchOpen) {
      window.requestAnimationFrame(() => searchInputRef.current?.focus());
    }
  }, [searchOpen]);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!searchOpen || !trimmed) {
      setSearchLoading(false);
      setSearchResults(null);
      return;
    }

    const seq = ++searchSeqRef.current;
    const controller = new AbortController();
    setSearchLoading(true);

    const timer = window.setTimeout(async () => {
      try {
        const res = await api.searchSite(trimmed, { signal: controller.signal });
        if (searchSeqRef.current === seq) {
          setSearchResults(res);
          setSearchLoading(false);
        }
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
        if (searchSeqRef.current === seq) {
          setSearchResults(null);
          setSearchLoading(false);
        }
      }
    }, 160);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [searchOpen, searchQuery]);

  useEffect(() => {
    if (!mobileOpen && !(searchOpen && typeof window !== 'undefined' && window.innerWidth < 640)) {
      return;
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileOpen, searchOpen]);

  useEffect(() => {
    const handleDocumentPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (headerRef.current && !headerRef.current.contains(target)) {
        menuPinnedRef.current = false;
        setOpenMenu(null);
        setMobileOpen(false);
        setSearchOpen(false);
        setNotifOpen(false);
        setAccountOpen(false);
        setLangOpen(false);
        setThemeOpen(false);
        return;
      }
      if (notifContainerRef.current && !notifContainerRef.current.contains(target)) {
        setNotifOpen(false);
      }
      if (accountContainerRef.current && !accountContainerRef.current.contains(target)) {
        setAccountOpen(false);
      }
      if (langContainerRef.current && !langContainerRef.current.contains(target)) {
        setLangOpen(false);
      }
      if (themeContainerRef.current && !themeContainerRef.current.contains(target)) {
        setThemeOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        const returnToSearch = searchOpen;
        const returnToLang = langOpen;
        const returnToTheme = themeOpen;
        closeAll();
        if (returnToSearch) searchTriggerRef.current?.focus();
        else if (returnToLang) langTriggerRef.current?.focus();
        else if (returnToTheme) themeTriggerRef.current?.focus();
      }
    };

    const handleResize = () => {
      if (window.innerWidth > 1080) {
        setMobileOpen(false);
      }
    };

    document.addEventListener('mousedown', handleDocumentPointerDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleResize);
    return () => {
      cancelHoverClose();
      document.removeEventListener('mousedown', handleDocumentPointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleResize);
    };
  }, [searchOpen, langOpen, themeOpen]);

  const hasCategoryFilter = Boolean(
    activeListingFilters?.categoryId || activeListingFilters?.breedId
  );

  const isMenuActive = (key: MegaMenuKey) => {
    if (key === 'listings') {
      return (
        currentPage === 'listings' ||
        currentPage === 'detail' ||
        currentPage === 'occasions' ||
        currentPage === 'breeds' ||
        currentPage === 'add'
      );
    }
    if (key === 'breeders') {
      return currentPage === 'breeders' || currentPage === 'seller';
    }
    if (key === 'services') {
      return (
        currentPage === 'services' ||
        currentPage === 'commission' ||
        currentPage === 'weights' ||
        currentPage === 'gestation' ||
        currentPage === 'feast' ||
        currentPage === 'transport' ||
        currentPage === 'feed'
      );
    }
    if (key === 'about') {
      return (
        currentPage === 'about' ||
        currentPage === 'how' ||
        currentPage === 'help' ||
        currentPage === 'rules' ||
        currentPage === 'privacy' ||
        currentPage === 'terms'
      );
    }
    return false;
  };

  const desktopCategories = SAUDI_CATEGORY_TREE.filter((cat) => {
    const presentation = cmsCatalog.categories[cat.id];
    return ALL_MAIN_CATEGORY_IDS.has(cat.id) && presentation?.visible !== false && !presentation?.archived;
  });

  const listingsMenuConfig: MegaMenuConfig = useMemo(() => {
    const base = editorialMenus.listings;
    const showCategoryTabs = cmsNav.megaMenus.listings.showCategoryTabs;
    const livestockCategoryTabs: MegaMenuTab[] = (showCategoryTabs ? desktopCategories : []).map((cat) => ({
      id: cat.id,
      nameAr: cmsCatalog.categories[cat.id]?.name.ar || cat.nameAr,
      nameEn: cmsCatalog.categories[cat.id]?.name.en || cat.nameEn,
      image: resolveImageRef(cmsCatalog.categories[cat.id]?.image, cmsMedia)?.src || CATEGORY_TAB_IMAGES[cat.id],
      page: 'listings' as PageView,
      listingFilters: cat.filterPatch,
      items: cat.subBranches
        .filter((sub) => !sub.isViewAll)
        .map((sub) => ({
          key: sub.id,
          labelAr: sub.nameAr,
          labelEn: sub.nameEn,
          page: 'listings' as PageView,
          listingFilters: sub.filterPatch,
        })),
    }));
    return {
      ...base,
      allPrefixAr: 'عرض كل إعلانات ',
      allPrefixEn: 'View all ',
      tabs: [...base.tabs, ...livestockCategoryTabs],
    };
  }, [desktopCategories, editorialMenus, cmsNav, cmsCatalog, cmsMedia]);

  const DirArrow = isEn ? ChevronRight : ChevronLeft;

  const setMenuActiveTab = (menuKey: MegaMenuKey, tabId: string) => {
    setActiveTabs((prev) => (prev[menuKey] === tabId ? prev : { ...prev, [menuKey]: tabId }));
  };

  const handleDesktopMenuHover = (key: MegaMenuKey) => {
    cancelHoverClose();
    if (typeof window !== 'undefined' && window.innerWidth > 1080) {
      if (menuPinnedRef.current && openMenu === key) return;
      menuPinnedRef.current = false;
      setOpenMenu(key);
      setNotifOpen(false);
      setAccountOpen(false);
      setLangOpen(false);
      setThemeOpen(false);
    }
  };

  const scheduleHoverClose = (key?: MegaMenuKey) => {
    if (menuPinnedRef.current) return;
    cancelHoverClose();
    hoverCloseTimerRef.current = window.setTimeout(() => {
      setOpenMenu((prev) => {
        if (!key || prev === key) return null;
        return prev;
      });
      hoverCloseTimerRef.current = null;
    }, 200);
  };

  const handleTriggerKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    key: MegaMenuKey,
    menuId: string
  ) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      cancelHoverClose();
      menuPinnedRef.current = true;
      setOpenMenu(key);
      window.requestAnimationFrame(() => {
        const panel = document.getElementById(menuId);
        const firstFocusable = panel?.querySelector<HTMLElement>(
          '.mm__tab, .mm__item, .mm__all, .mm__visual-link, button'
        );
        firstFocusable?.focus();
      });
    } else if (event.key === 'Escape') {
      dismissDesktopMenu();
    }
  };

  const handleDesktopMenuClick = (menu: MegaMenuConfig) => {
    if (lastPointerTypeRef.current === 'touch') {
      cancelHoverClose();
      if (openMenu !== menu.key) {
        menuPinnedRef.current = true;
        setOpenMenu(menu.key);
        setNotifOpen(false);
        setAccountOpen(false);
        setLangOpen(false);
        setThemeOpen(false);
        return;
      }
    }
    handleNav(menu.primaryPage);
  };

  const handleSearchSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = searchQuery.trim();
    if (
      trimmed &&
      searchResults &&
      searchResults.query === trimmed &&
      searchResults.listings.length === 0
    ) {
      if (searchResults.catalog[0]) {
        const cat = searchResults.catalog[0];
        handleNav(cat.page as PageView, {
          listingFilters: cat.listingFilters as Partial<DirectoryFilters> | undefined,
          occasionSlug: (cat.occasionSlug as OccasionSlug | undefined) || undefined,
        });
        setSearchQuery('');
        return;
      }
      if (searchResults.breeders[0]) {
        handleNav('seller', { sellerId: searchResults.breeders[0].userId });
        setSearchQuery('');
        return;
      }
      if (searchResults.resources[0]) {
        handleNav(searchResults.resources[0].page as PageView);
        setSearchQuery('');
        return;
      }
    }
    handleNav('listings', {
      listingFilters: trimmed ? { q: trimmed } : undefined,
    });
    setSearchQuery('');
  };

  const renderMegaMenuTabButton = (menu: MegaMenuConfig, tab: MegaMenuTab, tabActive: boolean) => {
    const tabName = isEn ? tab.nameEn : tab.nameAr;
    return (
      <li key={tab.id}>
        <button
          type="button"
          className={`mm__tab ${tabActive ? 'is-active' : ''}`}
          aria-current={tabActive ? 'true' : undefined}
          onMouseEnter={() => setMenuActiveTab(menu.key, tab.id)}
          onFocus={() => setMenuActiveTab(menu.key, tab.id)}
          onClick={() =>
            handleNav(tab.page, {
              hash: tab.hash,
              dashboardTab: tab.dashboardTab,
              listingFilters: tab.listingFilters,
              occasionSlug: tab.occasionSlug,
            })
          }
        >
          <span className="truncate">{tabName}</span>
          <DirArrow className="mm__tab-arrow" size={13} strokeWidth={2} aria-hidden="true" />
        </button>
      </li>
    );
  };

  const renderTabbedMegaMenu = (menu: MegaMenuConfig, triggerId?: string) => {
    const isOpen = openMenu === menu.key;
    const isActive = isMenuActive(menu.key);
    const layout: MegaMenuLayout = menu.layout || 'medium';
    const activeTab =
      menu.tabs.find((tab) => tab.id === activeTabs[menu.key]) || menu.tabs[0];
    const activeTabName = isEn ? activeTab.nameEn : activeTab.nameAr;
    const hasAllLink = Boolean(
      menu.allPrefixAr && !LISTINGS_MARKET_TAB_IDS.has(activeTab.id)
    );
    const panelImage = activeTab.image || menu.feature?.image;
    const panelImagePos = activeTab.imagePosition || menu.feature?.imagePosition || '50% 42%';
    const imageCacheKey = activeTab.image
      ? `${menu.key}:${activeTab.id}`
      : `${menu.key}:feature`;
    const showVisualImage = Boolean(panelImage && !failedImages[imageCacheKey]);
    const visualTitle = activeTab.image
      ? activeTabName
      : menu.feature
        ? isEn
          ? menu.feature.titleEn
          : menu.feature.titleAr
        : activeTabName;
    const visualCaption = activeTab.captionAr || activeTab.captionEn
      ? isEn
        ? activeTab.captionEn
        : activeTab.captionAr
      : menu.feature
        ? isEn
          ? menu.feature.textEn
          : menu.feature.textAr
        : '';
    const visualTarget: MegaNavTarget = activeTab.image
      ? activeTab
      : menu.feature || activeTab;
    const visualCtaLabel = activeTab.image && hasAllLink
      ? isEn
        ? `${menu.allPrefixEn || 'View all '}${activeTabName}`
        : `${menu.allPrefixAr}${activeTabName}`
      : menu.feature
        ? isEn
          ? menu.feature.ctaEn
          : menu.feature.ctaAr
        : isEn
          ? 'Explore'
          : 'تصفح الآن';

    const marketTabs =
      menu.key === 'listings'
        ? menu.tabs.filter((tab) => LISTINGS_MARKET_TAB_IDS.has(tab.id))
        : [];
    const categoryTabs =
      menu.key === 'listings'
        ? menu.tabs.filter((tab) => !LISTINGS_MARKET_TAB_IDS.has(tab.id))
        : [];

    const triggerButton = (
      <button
        type="button"
        id={triggerId}
        aria-expanded={isOpen}
        aria-controls={menu.id}
        aria-current={isActive ? 'page' : undefined}
        onPointerDown={(e) => {
          lastPointerTypeRef.current = e.pointerType || 'mouse';
        }}
        onFocus={() => handleDesktopMenuHover(menu.key)}
        onKeyDown={(e) => handleTriggerKeyDown(e, menu.key, menu.id)}
        onClick={() => handleDesktopMenuClick(menu)}
        className={`mm__trigger ${isOpen ? 'is-open' : ''} ${isActive ? 'is-route-active' : ''}`}
      >
        <span>{isEn ? menu.labelEn : menu.labelAr}</span>
        <ChevronDown className="mm__chev" size={14} strokeWidth={2} aria-hidden="true" />
      </button>
    );

    const handlePanelKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        const trigger = event.currentTarget.previousElementSibling as HTMLButtonElement | null;
        dismissDesktopMenu();
        trigger?.focus();
      }
    };

    if (layout === 'compact') {
      return (
        <div
          key={menu.key}
          className={`mm mm--compact ${isOpen ? 'open' : ''}`}
          dir={dir}
          onPointerEnter={(e) => {
            lastPointerTypeRef.current = e.pointerType || 'mouse';
            if (e.pointerType !== 'touch') {
              handleDesktopMenuHover(menu.key);
            }
          }}
          onMouseEnter={() => handleDesktopMenuHover(menu.key)}
          onMouseLeave={() => scheduleHoverClose(menu.key)}
        >
          {triggerButton}

          <nav
            id={menu.id}
            className="mm__panel mm__panel--compact"
            aria-label={isEn ? menu.labelEn : menu.labelAr}
            hidden={!isOpen}
            onKeyDown={handlePanelKeyDown}
            onMouseEnter={() => handleDesktopMenuHover(menu.key)}
            onMouseLeave={() => scheduleHoverClose(menu.key)}
          >
            <div className="mm__compact-grid">
              {menu.tabs.map((group) => (
                <div key={group.id} className="mm__compact-col">
                  <p className="mm__group-heading">{isEn ? group.nameEn : group.nameAr}</p>
                  <ul className="mm__links">
                    {group.items.map((item) => (
                      <li key={item.key}>
                        <button
                          type="button"
                          className="mm__item"
                          onClick={() =>
                            handleNav(item.page, {
                              hash: item.hash,
                              dashboardTab: item.dashboardTab,
                              listingFilters: item.listingFilters,
                              occasionSlug: item.occasionSlug,
                            })
                          }
                        >
                          <span>{isEn ? item.labelEn : item.labelAr}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            {menu.feature && (
              <div className="mm__compact-foot">
                <span className="mm__compact-foot-note">
                  {isEn ? menu.feature.textEn : menu.feature.textAr}
                </span>
                <button
                  type="button"
                  className="mm__all"
                  onClick={() =>
                    handleNav(menu.feature!.page, {
                      hash: menu.feature!.hash,
                      dashboardTab: menu.feature!.dashboardTab,
                      listingFilters: menu.feature!.listingFilters,
                      occasionSlug: menu.feature!.occasionSlug,
                    })
                  }
                >
                  <span>{isEn ? menu.feature.ctaEn : menu.feature.ctaAr}</span>
                  <DirArrow size={13} strokeWidth={2.2} aria-hidden="true" />
                </button>
              </div>
            )}
          </nav>
        </div>
      );
    }

    return (
      <div
        key={menu.key}
        className={`mm ${isOpen ? 'open' : ''} ${
          layout === 'mega' ? 'mm--mega' : 'mm--medium'
        } ${
          menu.key === 'listings'
            ? 'mm--listings'
            : menu.key === 'breeders'
              ? 'mm--breeders'
              : menu.key === 'services'
                ? 'mm--services'
                : ''
        }`}
        dir={dir}
        onPointerEnter={(e) => {
          lastPointerTypeRef.current = e.pointerType || 'mouse';
          if (e.pointerType !== 'touch') {
            handleDesktopMenuHover(menu.key);
          }
        }}
        onMouseEnter={() => handleDesktopMenuHover(menu.key)}
        onMouseLeave={() => scheduleHoverClose(menu.key)}
      >
        {triggerButton}

        <nav
          id={menu.id}
          className={`mm__panel ${
            layout === 'mega' ? 'mm__panel--mega' : 'mm__panel--medium'
          }`}
          aria-label={isEn ? menu.labelEn : menu.labelAr}
          hidden={!isOpen}
          onKeyDown={handlePanelKeyDown}
          onMouseEnter={() => handleDesktopMenuHover(menu.key)}
          onMouseLeave={() => scheduleHoverClose(menu.key)}
        >
          {/* Start Column: Category Rail (Warm Ivory) */}
          <div className="mm__rail">
            {menu.key === 'listings' ? (
              <ul className="mm__tab-list">
                {marketTabs.slice(0, 1).map((tab) =>
                  renderMegaMenuTabButton(menu, tab, tab.id === activeTab.id)
                )}
                {categoryTabs.map((tab) =>
                  renderMegaMenuTabButton(menu, tab, tab.id === activeTab.id)
                )}
              </ul>
            ) : (
              <>
                <p className="mm__rail-label">
                  {menu.feature
                    ? isEn
                      ? menu.feature.eyebrowEn
                      : menu.feature.eyebrowAr
                    : isEn
                      ? menu.labelEn
                      : menu.labelAr}
                </p>
                <ul className="mm__tab-list">
                  {menu.tabs.map((tab) =>
                    renderMegaMenuTabButton(menu, tab, tab.id === activeTab.id)
                  )}
                </ul>
              </>
            )}
          </div>

          {/* Center Column: Clean Subcategory Links */}
          <div className="mm__content">
            <header className="mm__head">
              <h3>{activeTabName}</h3>
              {hasAllLink ? (
                <button
                  type="button"
                  className="mm__all"
                  onClick={() =>
                    handleNav(activeTab.page, {
                      hash: activeTab.hash,
                      dashboardTab: activeTab.dashboardTab,
                      listingFilters: activeTab.listingFilters,
                      occasionSlug: activeTab.occasionSlug,
                    })
                  }
                >
                  <span>
                    {isEn
                      ? `${menu.allPrefixEn || 'View all '}${activeTabName}`
                      : `${menu.allPrefixAr}${activeTabName}`}
                  </span>
                  <DirArrow size={13} strokeWidth={2.2} aria-hidden="true" />
                </button>
              ) : menu.key === 'listings' ? (
                <button
                  type="button"
                  className="mm__all"
                  onClick={() => handleNav('listings')}
                >
                  <span>{isEn ? 'All listings' : 'عرض جميع الإعلانات'}</span>
                  <DirArrow size={13} strokeWidth={2.2} aria-hidden="true" />
                </button>
              ) : null}
            </header>

            {menu.key === 'listings' && LISTINGS_MARKET_TAB_IDS.has(activeTab.id) ? (
              <div className="mm__listings-cols">
                {marketTabs.map((group) => (
                  <div key={group.id} className="mm__listings-group">
                    <p className="mm__group-heading">
                      {group.id === 'browse-all'
                        ? isEn
                          ? 'Quick Browse'
                          : 'تصفح سريع'
                        : isEn
                          ? group.nameEn
                          : group.nameAr}
                    </p>
                    <ul className="mm__links mm__links--single">
                      {group.items.map((item) => (
                        <li key={item.key}>
                          <button
                            type="button"
                            className="mm__item"
                            onClick={() =>
                              handleNav(item.page, {
                                hash: item.hash,
                                dashboardTab: item.dashboardTab,
                                listingFilters: item.listingFilters,
                                occasionSlug: item.occasionSlug,
                              })
                            }
                          >
                            <span>{isEn ? item.labelEn : item.labelAr}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            ) : (
              <ul
                className={`mm__links mm__links--cols ${
                  activeTab.items.length <= 4 ? 'mm__links--single' : ''
                }`}
              >
                {activeTab.items.map((item) => (
                  <li key={item.key}>
                    <button
                      type="button"
                      className="mm__item"
                      onClick={() =>
                        handleNav(item.page, {
                          hash: item.hash,
                          dashboardTab: item.dashboardTab,
                          listingFilters: item.listingFilters,
                          occasionSlug: item.occasionSlug,
                        })
                      }
                    >
                      <span>{isEn ? item.labelEn : item.labelAr}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* End Column: Compact Framed Photographic Panel */}
          <aside className="mm__visual-col">
            {showVisualImage && panelImage ? (
              <div className="mm__visual-frame">
                <img
                  src={panelImage}
                  alt={visualTitle}
                  loading="lazy"
                  decoding="async"
                  style={{ objectPosition: panelImagePos }}
                  onError={() =>
                    setFailedImages((prev) => ({
                      ...prev,
                      [imageCacheKey]: true,
                    }))
                  }
                />
              </div>
            ) : null}

            <div className="mm__visual-meta">
              <p className="mm__visual-title">{visualTitle}</p>
              {menu.key !== 'listings' &&
                menu.key !== 'breeders' &&
                menu.key !== 'services' &&
                visualCaption && (
                  <p className="mm__visual-caption">{visualCaption}</p>
                )}
              <button
                type="button"
                className="mm__visual-link"
                onClick={() =>
                  handleNav(visualTarget.page, {
                    hash: visualTarget.hash,
                    dashboardTab: visualTarget.dashboardTab,
                    listingFilters: visualTarget.listingFilters,
                    occasionSlug: visualTarget.occasionSlug,
                  })
                }
              >
                <span>{visualCtaLabel}</span>
                <DirArrow size={13} strokeWidth={2.2} aria-hidden="true" />
              </button>
            </div>
          </aside>
        </nav>
      </div>
    );
  };

  return (
    <>
      <div
        aria-hidden="true"
        className="mm__backdrop"
        hidden={openMenu === null}
        onClick={dismissDesktopMenu}
      />
      <header
        ref={headerRef}
        id="header"
        dir={dir}
        aria-label={isEn ? 'Site header' : 'رأس الموقع'}
        className={`souq-header ${openMenu !== null ? 'is-menu-open' : ''}`}
        onMouseLeave={() => scheduleHoverClose()}
      >
        <a
          href="#main-content"
          className="fixed top-2 start-2 z-[100] px-3 py-2 rounded-lg bg-[var(--color-green)] text-white text-sm font-semibold -translate-y-24 opacity-0 focus:translate-y-0 focus:opacity-100 transition-all"
        >
          {isEn ? 'Skip to main content' : 'تخطي إلى المحتوى الرئيسي'}
        </a>
        <div className="souq-header-inner">
          {/* Refined Saudi Heritage Brand Lockup */}
          <button
            type="button"
            className="souq-brand"
            aria-label={isEn ? 'RIFAD - Home' : 'رِفاد - الرئيسية'}
            onClick={() => handleNav('home')}
          >
            <span className="souq-brand-mark">
              <BrandLogo
                variant="header"
                loading="eager"
                className="h-full w-full object-contain"
                decorative={false}
              />
            </span>
          </button>

          {/* Organized Saudi Marketplace Navigation */}
          <nav className="souq-desktop-nav" aria-label={t.navAriaLabel}>
            {cmsNav.header
              .filter((item) => item.visible)
              .map((item) => {
                if (item.key === 'listings') {
                  return <Fragment key={item.key}>{renderTabbedMegaMenu(listingsMenuConfig)}</Fragment>;
                }
                if (item.key === 'breeders' || item.key === 'services' || item.key === 'about') {
                  return <Fragment key={item.key}>{renderTabbedMegaMenu(editorialMenus[item.key])}</Fragment>;
                }
                const target: PageView = item.key;
                const fallback = item.key === 'home' ? t.navHome : item.key === 'pricing' ? t.navPricing : t.navContact;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => handleNav(target)}
                    aria-current={currentPage === target ? 'page' : undefined}
                    className={`souq-nav-link ${currentPage === target ? 'active' : ''}`}
                  >
                    {headerLabel(item.key, fallback)}
                  </button>
                );
              })}
          </nav>

          {/* End Utility Controls & Auth Actions */}
          <div className="souq-actions">
            <div className="souq-utility-group">
              <div className="souq-util-controls" role="group" aria-label={isEn ? 'Utility controls' : 'أدوات المساعدة'}>
                <button
                  ref={searchTriggerRef}
                  type="button"
                  id="searchToggle"
                  className={`souq-util-btn ${searchOpen ? 'is-active' : ''}`}
                  aria-label={isEn ? 'Search' : 'البحث'}
                  title={isEn ? 'Search' : 'البحث'}
                  aria-expanded={searchOpen}
                  aria-controls="searchOverlay"
                  onClick={() => {
                    dismissDesktopMenu();
                    setMobileOpen(false);
                    setNotifOpen(false);
                    setAccountOpen(false);
                    setLangOpen(false);
                    setThemeOpen(false);
                    setSearchOpen((prev) => !prev);
                  }}
                >
                  <Search size={22} strokeWidth={1.6} aria-hidden="true" />
                </button>

                {/* Globe + AR/EN + Chevron */}
                <div className="relative souq-util-lang-wrap" ref={langContainerRef}>
                  <button
                    ref={langTriggerRef}
                    type="button"
                    id="languageToggle"
                    className={`souq-util-btn souq-util-lang ${langOpen ? 'is-active' : ''}`}
                    aria-label={`${isEn ? 'EN' : 'AR'} — ${t.langMenuLabel}`}
                    title={`${isEn ? 'EN' : 'AR'} — ${t.langMenuLabel}`}
                    aria-expanded={langOpen}
                    aria-haspopup="menu"
                    onClick={() => {
                      dismissDesktopMenu();
                      setMobileOpen(false);
                      setSearchOpen(false);
                      setNotifOpen(false);
                      setAccountOpen(false);
                      setThemeOpen(false);
                      setLangOpen((prev) => !prev);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'ArrowDown' && !langOpen) {
                        e.preventDefault();
                        dismissDesktopMenu();
                        setSearchOpen(false);
                        setNotifOpen(false);
                        setAccountOpen(false);
                        setThemeOpen(false);
                        setLangOpen(true);
                        window.requestAnimationFrame(() => {
                          langContainerRef.current
                            ?.querySelector<HTMLButtonElement>('[role="menuitemradio"]')
                            ?.focus();
                        });
                      }
                    }}
                  >
                    <Globe size={22} strokeWidth={1.6} className="souq-util-icon" aria-hidden="true" />
                    <span className="souq-util-lang-code" dir="ltr">
                      {isEn ? 'EN' : 'AR'}
                    </span>
                    <ChevronDown
                      size={13}
                      strokeWidth={1.6}
                      className={`souq-util-chevron ${langOpen ? 'rotate-180' : ''}`}
                      aria-hidden="true"
                    />
                  </button>

                  {langOpen && (
                    <div
                      role="menu"
                      aria-label={t.langMenuLabel}
                      onKeyDown={(e) =>
                        handleUtilityMenuKeyDown(e, () => setLangOpen(false), langTriggerRef)
                      }
                      className="header-dropdown-enter souq-util-menu"
                    >
                      {LANGUAGE_OPTIONS.map((opt) => {
                        const active = lang === opt.code;
                        return (
                          <button
                            key={opt.code}
                            type="button"
                            role="menuitemradio"
                            aria-checked={active}
                            onClick={() => {
                              setLanguage(opt.code);
                              setLangOpen(false);
                              langTriggerRef.current?.focus();
                            }}
                            className={`souq-util-menu-item ${active ? 'is-active' : ''}`}
                          >
                            <span>{opt.label}</span>
                            {active && (
                              <Check
                                size={15}
                                strokeWidth={2.2}
                                className="souq-util-check"
                                aria-hidden="true"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Theme Selector Dropdown (Light / Dark / System) */}
                <div className="relative souq-util-theme-wrap" ref={themeContainerRef}>
                  <button
                    ref={themeTriggerRef}
                    type="button"
                    id="themeToggle"
                    className={`souq-util-btn ${themeOpen ? 'is-active' : ''}`}
                    aria-label={isEn ? 'Appearance theme' : 'مظهر العرض'}
                    title={isEn ? 'Appearance theme' : 'مظهر العرض'}
                    aria-expanded={themeOpen}
                    aria-haspopup="menu"
                    onClick={() => {
                      dismissDesktopMenu();
                      setMobileOpen(false);
                      setSearchOpen(false);
                      setNotifOpen(false);
                      setAccountOpen(false);
                      setLangOpen(false);
                      setThemeOpen((prev) => !prev);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'ArrowDown' && !themeOpen) {
                        e.preventDefault();
                        dismissDesktopMenu();
                        setSearchOpen(false);
                        setNotifOpen(false);
                        setAccountOpen(false);
                        setLangOpen(false);
                        setThemeOpen(true);
                        window.requestAnimationFrame(() => {
                          themeContainerRef.current
                            ?.querySelector<HTMLButtonElement>('[role="menuitemradio"]')
                            ?.focus();
                        });
                      }
                    }}
                  >
                    {theme === 'dark' ? (
                      <Moon size={22} strokeWidth={1.6} aria-hidden="true" />
                    ) : (
                      <Sun size={22} strokeWidth={1.6} aria-hidden="true" />
                    )}
                  </button>

                  {themeOpen && (
                    <div
                      role="menu"
                      aria-label={isEn ? 'Theme preference' : 'تفضيل المظهر'}
                      onKeyDown={(e) =>
                        handleUtilityMenuKeyDown(e, () => setThemeOpen(false), themeTriggerRef)
                      }
                      className="header-dropdown-enter souq-util-menu souq-util-menu--theme"
                    >
                      {themeMenuOptions.map((opt) => {
                        const OptIcon = opt.icon;
                        const active = activeThemeMode === opt.mode;
                        return (
                          <button
                            key={opt.mode}
                            type="button"
                            role="menuitemradio"
                            aria-checked={active}
                            onClick={() => handleThemeSelect(opt.mode)}
                            className={`souq-util-menu-item ${active ? 'is-active' : ''}`}
                          >
                            <span className="souq-util-menu-label">
                              <OptIcon
                                size={16}
                                strokeWidth={1.7}
                                className="souq-util-menu-icon"
                                aria-hidden="true"
                              />
                              <span>{opt.label}</span>
                            </span>
                            {active && (
                              <Check
                                size={15}
                                strokeWidth={2.2}
                                className="souq-util-check"
                                aria-hidden="true"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
                {currentUser && (
                  <button
                    type="button"
                    id="headerMessagesBtn"
                    onClick={() => handleNav('messages')}
                    aria-label={
                      unreadMessagesCount > 0
                        ? `${isEn ? 'Private Messages' : 'الرسائل الخاصة'} (${unreadMessagesCount})`
                        : isEn
                        ? 'Private Messages'
                        : 'الرسائل الخاصة'
                    }
                    aria-current={currentPage === 'messages' ? 'page' : undefined}
                    title={isEn ? 'Private Messages' : 'الرسائل الخاصة'}
                    className={`souq-util-btn ${currentPage === 'messages' ? 'is-active' : ''}`}
                  >
                    <MessageCircle size={22} strokeWidth={1.6} aria-hidden="true" />
                    {unreadMessagesCount > 0 && (
                      <span className="souq-util-badge">
                        {unreadMessagesCount > 99 ? '+99' : unreadMessagesCount}
                      </span>
                    )}
                  </button>
                )}

                {currentUser && (
                  <div className="relative souq-util-notif-wrap" ref={notifContainerRef}>
                    <button
                      type="button"
                      onClick={() => {
                        dismissDesktopMenu();
                        setSearchOpen(false);
                        setAccountOpen(false);
                        setLangOpen(false);
                        setThemeOpen(false);
                        setNotifOpen((prev) => !prev);
                      }}
                      aria-label={`${t.notificationsTitle}${unreadCount > 0 ? ` (${unreadCount})` : ''}`}
                      title={t.notificationsTitle}
                      aria-expanded={notifOpen}
                      aria-haspopup="true"
                      className={`souq-util-btn ${notifOpen ? 'is-active' : ''}`}
                    >
                      {unreadCount > 0 ? (
                        <BellRing size={22} strokeWidth={1.6} aria-hidden="true" />
                      ) : (
                        <Bell size={22} strokeWidth={1.6} aria-hidden="true" />
                      )}
                      {unreadCount > 0 && (
                        <span className="souq-util-badge">
                          {unreadCount > 99 ? '+99' : unreadCount}
                        </span>
                      )}
                    </button>

                    {notifOpen && (
                      <div
                        role="region"
                        aria-label={t.notificationsTitle}
                        className="header-dropdown-enter souq-notif-menu fixed inset-x-3 top-[calc(56px+env(safe-area-inset-top)+0.5rem)] w-auto sm:absolute sm:inset-x-auto sm:end-0 sm:top-full sm:mt-2.5 sm:w-[380px] max-w-[calc(100vw-1.5rem)] bg-[var(--color-surface)] rounded-2xl border border-[var(--color-border)] shadow-[0_20px_48px_-12px_rgba(61,46,32,0.28)] overflow-hidden z-50 text-[var(--color-ink)]"
                      >
                      <div className="px-4 py-3 border-b border-[var(--color-border)] flex items-center justify-between gap-2">
                        <span className="font-display text-sm sm:text-base font-extrabold text-[var(--color-ink)]">
                          {t.notificationsTitle}
                        </span>
                        {unreadCount > 0 && (
                          <button
                            type="button"
                            onClick={onMarkAllNotificationsRead}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-green-ink)] hover:underline cursor-pointer"
                          >
                            <CheckCheck size={14} aria-hidden="true" />
                            <span>{t.markAllRead}</span>
                          </button>
                        )}
                      </div>

                      <div className="max-h-[65vh] sm:max-h-[400px] overflow-y-auto divide-y divide-[var(--color-border)]/70 p-1">
                        {notifications.length === 0 ? (
                          <div className="p-8 text-center space-y-2">
                            <Bell
                              size={28}
                              className="mx-auto text-[var(--color-muted)]/70"
                              aria-hidden="true"
                            />
                            <p className="text-sm font-medium text-[var(--color-muted)]">
                              {t.notificationsEmpty}
                            </p>
                          </div>
                        ) : (
                          notifications.slice(0, 10).map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => {
                                onOpenNotification(item);
                                setNotifOpen(false);
                              }}
                              className={`w-full text-start rounded-xl p-3 transition-colors flex items-start gap-3 cursor-pointer ${
                                item.read
                                  ? 'bg-[var(--color-surface)] hover:bg-[var(--color-cream)]/50'
                                  : 'bg-[var(--color-cream)]/85 hover:bg-[var(--color-cream)]'
                              }`}
                            >
                              <div className="w-9 h-9 rounded-full bg-[var(--color-cream)] border border-[var(--color-border)] flex items-center justify-center mt-0.5 shrink-0">
                                {item.type === 'listing_approved' ||
                                item.type === 'commission_approved' ? (
                                  <CheckCircle2
                                    size={16}
                                    className="text-[var(--color-green-ink)]"
                                    aria-hidden="true"
                                  />
                                ) : item.type === 'featured_approved' ? (
                                  <Sparkles
                                    size={16}
                                    className="text-[var(--color-gold)]"
                                    aria-hidden="true"
                                  />
                                ) : item.type === 'commission_due' ||
                                  item.type === 'commission_submitted' ? (
                                  <BadgePercent
                                    size={16}
                                    className="text-[var(--color-green-ink)]"
                                    aria-hidden="true"
                                  />
                                ) : item.type === 'listing_rejected' ||
                                  item.type === 'commission_rejected' ? (
                                  <XCircle
                                    size={16}
                                    className="text-red-700 dark:text-red-400"
                                    aria-hidden="true"
                                  />
                                ) : item.type === 'seller_verified' ? (
                                  <ShieldCheck
                                    size={16}
                                    className="text-[var(--color-green-ink)]"
                                    aria-hidden="true"
                                  />
                                ) : item.type === 'seller_verification_rejected' ? (
                                  <ShieldAlert
                                    size={16}
                                    className="text-red-700 dark:text-red-400"
                                    aria-hidden="true"
                                  />
                                ) : item.type === 'new_comment' ||
                                  item.type === 'comment_reply' ? (
                                  <MessageCircle
                                    size={16}
                                    className="text-[var(--color-green-ink)]"
                                    aria-hidden="true"
                                  />
                                ) : item.type === 'listing_liked' ? (
                                  <ThumbsUp
                                    size={16}
                                    className="text-[var(--color-gold)]"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <MessageSquare
                                    size={16}
                                    className="text-[var(--color-gold)]"
                                    aria-hidden="true"
                                  />
                                )}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-start justify-between gap-2">
                                  <p className="text-[13px] font-bold text-[var(--color-ink)] line-clamp-1">
                                    {item.title}
                                  </p>
                                  {!item.read && (
                                    <span className="px-1.5 py-0.5 rounded bg-[var(--color-gold-soft)] text-[var(--color-ink)] text-[10px] font-bold shrink-0">
                                      {t.newBadge}
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-[var(--color-muted)] mt-0.5 line-clamp-2 leading-5">
                                  {item.body}
                                </p>
                                <p className="text-[11px] text-[var(--color-muted)]/80 mt-1 tabular-nums">
                                  {formatRelativeArabicTime(item.createdAt, undefined, lang)}
                                </p>
                              </div>
                            </button>
                          ))
                        )}
                      </div>

                      <div className="border-t border-[var(--color-border)] bg-[var(--color-surface)]">
                        <button
                          type="button"
                          onClick={() => handleNav('dashboard', { dashboardTab: 'notifications' })}
                          className="w-full px-4 py-3 text-center text-xs sm:text-sm font-bold text-[var(--color-green-ink)] hover:bg-[var(--color-cream)]/60 transition-colors cursor-pointer"
                        >
                          {t.viewAllNotifications}
                        </button>
                      </div>
                    </div>
                  )}
                  </div>
                )}
              </div>
            </div>

            <span className="souq-separator" aria-hidden="true" />

            {currentUser ? (
              <>
                <div className="relative souq-login-wrap" ref={accountContainerRef}>
                  <button
                    type="button"
                    onClick={() => {
                      dismissDesktopMenu();
                      setSearchOpen(false);
                      setNotifOpen(false);
                      setLangOpen(false);
                      setThemeOpen(false);
                      setAccountOpen((prev) => !prev);
                    }}
                    aria-label={`${t.myAccount}: ${currentUser.name}`}
                    aria-expanded={accountOpen}
                    aria-haspopup="menu"
                    title={`${currentUser.name} — ${formatRoleLabel(currentUser.role)}`}
                    className="souq-login souq-avatar-trigger"
                  >
                    <UserIcon size={22} strokeWidth={1.6} className="souq-login-icon" aria-hidden="true" />
                    <span className="souq-avatar-name">
                      {currentUser.name.trim().split(/\s+/)[0] || currentUser.name}
                    </span>
                    <ChevronDown
                      size={13}
                      strokeWidth={1.6}
                      className={`souq-util-chevron shrink-0 ${
                        accountOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                    <span className="sr-only">
                      <span>{t.myAccount}</span>
                    </span>
                  </button>

                  {accountOpen && (
                    <div
                      role="menu"
                      aria-label={t.myAccount}
                      className="header-dropdown-enter souq-account-menu absolute end-0 top-full mt-2.5 w-[264px] sm:w-[276px] rounded-2xl bg-[var(--color-surface)] border border-[#EAE3D5] dark:border-[var(--color-border)] shadow-[0_18px_44px_-14px_rgba(61,46,32,0.18)] overflow-hidden z-50 text-[var(--color-ink)]"
                    >
                      <div className="px-4 pt-4 pb-3.5 border-b border-[#EFEAE0] dark:border-[var(--color-border)] flex items-start justify-between gap-2.5">
                        <div className="min-w-0">
                          <p className="text-[15px] font-extrabold text-[var(--color-ink)] truncate leading-tight">
                            {currentUser.name}
                          </p>
                          <span className="mt-2 inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#EBF3FB] dark:bg-sky-950/50 border border-[#C6DDF4] dark:border-sky-800/60 text-[#2B6CB0] dark:text-sky-300">
                            {formatRoleLabel(currentUser.role)}
                          </span>
                        </div>

                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[12px] font-bold bg-[#F7F1DF] dark:bg-[#2F2619] border border-[#E6D6AE] dark:border-[#C79A54]/40 text-[#9A7426] dark:text-[#E4D1AB] shrink-0">
                          <Crown size={13} className="shrink-0" aria-hidden="true" />
                          <span>{userTierLabel}</span>
                        </span>
                      </div>

                      <div className="p-2 space-y-1">
                        {accountMenuItems.map((item) => {
                          const Icon = item.icon;
                          const isAdminEntry = item.key === 'admin';
                          const isMessagesEntry = item.key === 'messages';
                          const active = isAdminEntry
                            ? currentPage === 'admin' ||
                              (currentPage === 'dashboard' && activeDashboardTab === 'admin')
                            : isMessagesEntry
                            ? currentPage === 'messages' ||
                              (currentPage === 'dashboard' && activeDashboardTab === 'messages')
                            : currentPage === 'dashboard' &&
                              (activeDashboardTab === item.dashboardTab ||
                                (!activeDashboardTab && item.key === 'profile'));
                          return (
                            <button
                              key={item.key}
                              type="button"
                              role="menuitem"
                              onClick={() =>
                                isAdminEntry
                                  ? handleNav('admin')
                                  : isMessagesEntry
                                  ? handleNav('messages')
                                  : handleNav('dashboard', { dashboardTab: item.dashboardTab })
                              }
                              className={`w-full text-start px-3 py-2.5 rounded-xl text-[14px] flex items-center gap-3 transition-colors cursor-pointer ${
                                active
                                  ? 'bg-[#FAF7F2] dark:bg-[var(--color-cream)] text-[var(--color-ink)] font-bold'
                                  : isAdminEntry
                                  ? 'mt-1 border-t border-[#EFEAE0] dark:border-[var(--color-border)] pt-2.5 text-[var(--color-green-ink)] font-bold hover:bg-[#FAF7F2] dark:hover:bg-[var(--color-cream)]/70'
                                  : 'text-[var(--color-ink)]/90 font-medium hover:bg-[#FAF7F2] dark:hover:bg-[var(--color-cream)]/70'
                              }`}
                            >
                              {item.iconBoxClass ? (
                                <span
                                  className={`w-5 h-5 rounded-md inline-flex items-center justify-center shrink-0 ${item.iconBoxClass}`}
                                  aria-hidden="true"
                                >
                                  <Icon size={13} className={item.iconColorClass} />
                                </span>
                              ) : (
                                <Icon
                                  size={17}
                                  className={`${item.iconColorClass} shrink-0`}
                                  aria-hidden="true"
                                />
                              )}
                              <span className="flex-1 truncate">{item.label}</span>
                              {typeof item.badge === 'number' && item.badge > 0 && (
                                <span className="px-1.5 py-0.5 rounded-md bg-[var(--color-gold-soft)] text-[var(--color-ink)] text-[11px] font-bold tabular-nums shrink-0">
                                  {item.badge}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>

                      <div className="p-2 border-t border-[#EFEAE0] dark:border-[var(--color-border)]">
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            onLogout();
                            closeAll();
                          }}
                          className="w-full text-start px-3 py-2.5 rounded-xl text-[14px] font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center gap-3 transition-colors cursor-pointer"
                        >
                          <LogOut size={17} className="shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
                          <span>{t.menuLogout}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  className="souq-post"
                  onClick={() => handleNav('add')}
                >
                  <Plus size={14} strokeWidth={2.5} className="souq-post-plus" aria-hidden="true" />
                  <span>{t.addListing}</span>
                </button>
              </>
            ) : (
              <>
                <div className="souq-login-wrap">
                  <button
                    type="button"
                    className="souq-login"
                    onClick={() => handleNav('login', { authMode: 'login' })}
                  >
                    <UserRound size={22} strokeWidth={1.6} className="souq-login-icon" aria-hidden="true" />
                    <span>{t.signIn}</span>
                  </button>
                </div>

                <button
                  type="button"
                  className="souq-post"
                  onClick={() => handleNav('add')}
                >
                  <Plus size={14} strokeWidth={2.5} className="souq-post-plus" aria-hidden="true" />
                  <span>{t.addListing}</span>
                </button>
              </>
            )}

            <button
              type="button"
              id="mobileToggle"
              className="souq-util-btn souq-mobile-toggle"
              aria-label={mobileOpen ? t.mobileMenuClose : t.mobileMenuOpen}
              aria-expanded={mobileOpen}
              aria-controls="mobile-nav-drawer"
              onClick={() => {
                dismissDesktopMenu();
                setSearchOpen(false);
                setNotifOpen(false);
                setAccountOpen(false);
                setLangOpen(false);
                setThemeOpen(false);
                setMobileOpen((prev) => !prev);
              }}
            >
              {mobileOpen ? (
                <X size={22} strokeWidth={1.6} aria-hidden="true" />
              ) : (
                <svg
                  viewBox="0 0 24 24"
                  width="22"
                  height="22"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <path d="M4 7h16M4 12h16M4 17h16" />
                </svg>
              )}
            </button>
          </div>
        </div>

        {/* Search Overlay Backdrop (Mobile & Desktop dismissal) */}
        {searchOpen && (
          <div
            aria-hidden="true"
            className="souq-search-backdrop"
            onClick={() => setSearchOpen(false)}
          />
        )}

        {/* Search Overlay (Desktop dropdown panel / Mobile native-app search sheet) */}
        <div
          className={`souq-search-overlay ${searchOpen ? 'open' : ''}`}
          id="searchOverlay"
          role="dialog"
          aria-modal="false"
          aria-label={isEn ? 'Search RIFAD' : 'البحث في رِفاد'}
        >
          <div className="souq-search-inner">
            <div className="souq-search-mobile-head">
              <span className="souq-search-mobile-title">
                {isEn ? 'Search RIFAD' : 'البحث في رِفاد'}
              </span>
              <button
                type="button"
                className="souq-search-close"
                aria-label={isEn ? 'Close search' : 'إغلاق البحث'}
                onClick={() => {
                  setSearchOpen(false);
                  searchTriggerRef.current?.focus();
                }}
              >
                <X size={20} strokeWidth={1.7} aria-hidden="true" />
              </button>
            </div>

            <form className="souq-search-form" onSubmit={handleSearchSubmit}>
              <div className="souq-search-input-wrap">
                <Search
                  size={18}
                  strokeWidth={1.7}
                  className="souq-search-leading-icon"
                  aria-hidden="true"
                />
                <input
                  ref={searchInputRef}
                  name="q"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  aria-label={isEn ? 'Search across RIFAD' : 'ابحث في كامل منصة رِفاد'}
                  placeholder={
                    isEn
                      ? 'Search listings, breeders, breeds, tools, or help...'
                      : 'ابحث عن إعلان، سلالة، مدينة، مربي، حاسبة أو صفحة...'
                  }
                  required
                />
                {searchQuery && (
                  <button
                    type="button"
                    className="souq-search-clear"
                    aria-label={isEn ? 'Clear search' : 'مسح البحث'}
                    onClick={() => {
                      setSearchQuery('');
                      setSearchResults(null);
                      searchInputRef.current?.focus();
                    }}
                  >
                    <X size={16} strokeWidth={1.8} aria-hidden="true" />
                  </button>
                )}
              </div>
              <button type="submit" className="souq-search-submit">
                {isEn ? 'Search' : 'بحث'}
              </button>
              <button
                type="button"
                className="souq-search-close souq-search-close--desktop"
                aria-label={isEn ? 'Close search' : 'إغلاق البحث'}
                title={isEn ? 'Close' : 'إغلاق'}
                onClick={() => {
                  setSearchOpen(false);
                  searchTriggerRef.current?.focus();
                }}
              >
                <X size={19} strokeWidth={1.7} aria-hidden="true" />
              </button>
            </form>
          </div>

          {searchQuery.trim().length > 0 && (
            <div className="souq-search-results-wrap p-3 sm:p-4 text-[var(--nav-text)]">
              {searchLoading && !searchResults ? (
                <div className="py-6 text-center text-xs font-semibold text-[var(--nav-muted)]">
                  {isEn ? 'Searching across RIFAD...' : 'جارٍ البحث في جميع أقسام المنصة...'}
                </div>
              ) : searchResults && searchResults.total === 0 ? (
                <div className="py-6 px-3 text-center space-y-3">
                  <p className="text-sm font-bold text-[var(--nav-text)]">
                    {isEn
                      ? `No exact matches found for "${searchQuery.trim()}"`
                      : `لم يتم العثور على نتائج مطابقة لـ «${searchQuery.trim()}»`}
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleNav('listings')}
                      className="px-3 py-1.5 rounded-lg border border-[var(--nav-border)] bg-[var(--nav-bg)] hover:border-[var(--nav-gold)] text-xs font-bold cursor-pointer"
                    >
                      {isEn ? 'Browse All Listings' : 'تصفح جميع الإعلانات'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNav('breeds')}
                      className="px-3 py-1.5 rounded-lg border border-[var(--nav-border)] bg-[var(--nav-bg)] hover:border-[var(--nav-gold)] text-xs font-bold cursor-pointer"
                    >
                      {isEn ? 'Seasonal Price Index' : 'مؤشر الأسعار الموسمي'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNav('breeders')}
                      className="px-3 py-1.5 rounded-lg border border-[var(--nav-border)] bg-[var(--nav-bg)] hover:border-[var(--nav-gold)] text-xs font-bold cursor-pointer"
                    >
                      {isEn ? 'Breeders Directory' : 'دليل المربين'}
                    </button>
                  </div>
                </div>
              ) : searchResults ? (
                <div className="space-y-4">
                  {/* 1. Listings */}
                  {searchResults.listings.length > 0 && (
                    <div>
                      <div className="flex items-center justify-between px-1 pb-2 border-b border-[var(--nav-border)]">
                        <span className="text-[11px] font-extrabold text-[var(--nav-muted)]">
                          {isEn
                            ? `Listings (${searchResults.counts.listings})`
                            : `الإعلانات (${searchResults.counts.listings})`}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const q = searchQuery.trim();
                            setSearchQuery('');
                            handleNav('listings', { listingFilters: q ? { q } : undefined });
                          }}
                          className="text-[11px] font-bold text-[#7A582B] dark:text-[#D4AA68] hover:underline cursor-pointer"
                        >
                          {isEn ? 'View all in directory →' : 'عرض جميع نتائج الإعلانات ←'}
                        </button>
                      </div>
                      <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {searchResults.listings.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              setSearchQuery('');
                              handleNav('detail', { listingId: item.id });
                            }}
                            className="flex items-center gap-2.5 p-2 rounded-xl border border-[var(--nav-border)] bg-[var(--nav-bg)] hover:border-[var(--nav-gold)] text-start transition-colors cursor-pointer"
                          >
                            {item.imageUrl ? (
                              <img
                                src={item.imageUrl}
                                alt={item.title}
                                className="w-12 h-12 rounded-lg object-cover shrink-0 border border-[var(--nav-border)]"
                              />
                            ) : (
                              <span className="w-12 h-12 rounded-lg bg-[#FAF6EE] dark:bg-[#2A2119] border border-[var(--nav-border)] flex items-center justify-center shrink-0">
                                <Tag size={16} className="text-[var(--nav-gold)]" aria-hidden="true" />
                              </span>
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-extrabold text-[var(--nav-text)] truncate">
                                {item.title}
                              </div>
                              <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[var(--nav-muted)] truncate">
                                <MapPin size={11} className="shrink-0" aria-hidden="true" />
                                <span className="truncate">
                                  {item.city || item.regionName}
                                  {item.breedName ? ` · ${item.breedName}` : ''}
                                </span>
                              </div>
                              <div className="mt-0.5 text-[11.5px] font-extrabold text-[#7A582B] dark:text-[#D4AA68] tabular-nums">
                                {item.priceAmount.toLocaleString('en-US')} {isEn ? 'SAR' : 'ر.س'}
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 2. Catalog: Breeds, Categories & Occasions */}
                  {searchResults.catalog.length > 0 && (
                    <div>
                      <div className="px-1 pb-2 border-b border-[var(--nav-border)] text-[11px] font-extrabold text-[var(--nav-muted)]">
                        {isEn
                          ? `Categories, Breeds & Occasions (${searchResults.counts.catalog})`
                          : `الأقسام والسلالات والمناسبات (${searchResults.counts.catalog})`}
                      </div>
                      <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {searchResults.catalog.map((cat) => (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => {
                              setSearchQuery('');
                              handleNav(cat.page as PageView, {
                                listingFilters: cat.listingFilters as
                                  | Partial<DirectoryFilters>
                                  | undefined,
                                occasionSlug:
                                  (cat.occasionSlug as OccasionSlug | undefined) || undefined,
                              });
                            }}
                            className="flex items-center gap-2.5 px-3 py-2 rounded-xl border border-[var(--nav-border)] bg-[var(--nav-bg)] hover:border-[var(--nav-gold)] text-start transition-colors cursor-pointer"
                          >
                            <Compass
                              size={15}
                              className="text-[var(--nav-gold)] shrink-0"
                              aria-hidden="true"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-bold text-[var(--nav-text)] truncate">
                                {isEn ? cat.titleEn : cat.titleAr}
                              </div>
                              <div className="text-[11px] text-[var(--nav-muted)] truncate">
                                {isEn ? cat.subtitleEn : cat.subtitleAr}
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 3. Breeders */}
                  {searchResults.breeders.length > 0 && (
                    <div>
                      <div className="px-1 pb-2 border-b border-[var(--nav-border)] text-[11px] font-extrabold text-[var(--nav-muted)]">
                        {isEn
                          ? `Breeders (${searchResults.counts.breeders})`
                          : `المربّون والمراحات (${searchResults.counts.breeders})`}
                      </div>
                      <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {searchResults.breeders.map((breeder) => (
                          <button
                            key={breeder.userId}
                            type="button"
                            onClick={() => {
                              setSearchQuery('');
                              handleNav('seller', { sellerId: breeder.userId });
                            }}
                            className="flex items-center gap-2.5 px-3 py-2 rounded-xl border border-[var(--nav-border)] bg-[var(--nav-bg)] hover:border-[var(--nav-gold)] text-start transition-colors cursor-pointer"
                          >
                            <Store
                              size={15}
                              className="text-[#7A582B] dark:text-[#D4AA68] shrink-0"
                              aria-hidden="true"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1 text-xs font-bold text-[var(--nav-text)] truncate">
                                <span className="truncate">{breeder.displayName}</span>
                                {breeder.verified && (
                                  <ShieldCheck
                                    size={13}
                                    className="text-emerald-600 dark:text-emerald-400 shrink-0"
                                    aria-hidden="true"
                                  />
                                )}
                              </div>
                              <div className="text-[11px] text-[var(--nav-muted)] truncate">
                                {breeder.city || breeder.regionName}
                                {breeder.specialty ? ` · ${breeder.specialty}` : ''}
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 4. Tools, Pages, Guides & FAQs */}
                  {searchResults.resources.length > 0 && (
                    <div>
                      <div className="px-1 pb-2 border-b border-[var(--nav-border)] text-[11px] font-extrabold text-[var(--nav-muted)]">
                        {isEn
                          ? `Tools, Pages & Help (${searchResults.counts.resources})`
                          : `الأدوات والصفحات والمساعدة (${searchResults.counts.resources})`}
                      </div>
                      <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {searchResults.resources.map((resItem) => {
                          const ResIcon =
                            resItem.kind === 'tool'
                              ? Calculator
                              : resItem.kind === 'faq'
                              ? HelpCircle
                              : Sparkles;
                          return (
                            <button
                              key={resItem.id}
                              type="button"
                              onClick={() => {
                                setSearchQuery('');
                                handleNav(resItem.page as PageView);
                              }}
                              className="flex items-center gap-2.5 px-3 py-2 rounded-xl border border-[var(--nav-border)] bg-[var(--nav-bg)] hover:border-[var(--nav-gold)] text-start transition-colors cursor-pointer"
                            >
                              <ResIcon
                                size={15}
                                className="text-[var(--nav-gold)] shrink-0"
                                aria-hidden="true"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="text-xs font-bold text-[var(--nav-text)] truncate">
                                  {isEn ? resItem.titleEn : resItem.titleAr}
                                </div>
                                <div className="text-[11px] text-[var(--nav-muted)] truncate">
                                  {isEn ? resItem.subtitleEn : resItem.subtitleAr}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          )}
        </div>

        {/* Mobile Drawer Backdrop */}
        {mobileOpen && (
          <div
            aria-hidden="true"
            className="souq-mobile-backdrop"
            onClick={() => setMobileOpen(false)}
          />
        )}

        {/* Mobile Drawer Panel (Zero horizontal overflow, structured Categories & Unified Submenus) */}
        <nav
          id="mobile-nav-drawer"
          className={`souq-mobile-panel ${mobileOpen ? 'open' : ''}`}
          aria-label={isEn ? 'Mobile navigation' : 'القائمة على الجوال'}
        >
          <button
            type="button"
            className={`souq-mobile-link ${currentPage === 'home' ? 'is-active' : ''}`}
            onClick={() => handleNav('home')}
          >
            {headerLabel('home', t.navHome)}
          </button>

          {(['listings', 'breeders', 'services'] as EditorialMegaMenuKey[]).filter((menuKey) => headerVisible(menuKey)).map((menuKey) => {
            const menu = editorialMenus[menuKey];
            const isExpanded = mobileExpandedMenu === menu.key;

            return (
              <div key={menu.key} className="souq-mobile-details">
                <div className={`souq-mobile-summary ${isMenuActive(menu.key) ? 'is-active' : ''}`}>
                  <button
                    type="button"
                    onClick={() => handleNav(menu.primaryPage)}
                    className="flex-1 text-start bg-transparent border-0 text-inherit font-inherit cursor-pointer"
                  >
                    {isEn ? menu.labelEn : menu.labelAr}
                  </button>
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    aria-label={
                      isEn
                        ? `Toggle ${menu.labelEn} submenu`
                        : `عرض القائمة الفرعية لـ ${menu.labelAr}`
                    }
                    onClick={() =>
                      setMobileExpandedMenu((prev) => (prev === menu.key ? null : menu.key))
                    }
                    className="w-9 h-9 inline-flex items-center justify-center rounded-lg hover:bg-[var(--nav-hover)] cursor-pointer shrink-0"
                  >
                    <ChevronDown
                      size={14}
                      className={`transition-transform duration-150 ${isExpanded ? 'rotate-180 text-[var(--nav-gold)]' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                </div>
                {isExpanded && (
                  <div className="souq-mobile-sub-groups souq-cat-panel-animate">
                    {menuKey === 'listings' ? (
                      <>
                        <p className="souq-mobile-sub-heading">
                          {isEn ? 'Browse the market' : 'تصفح السوق'}
                        </p>
                        {listingsMenuConfig.tabs
                          .filter((tab) => LISTINGS_MARKET_TAB_IDS.has(tab.id))
                          .map((tab) => (
                            <div
                              key={`mob-col-${menu.key}-${tab.id}`}
                              className="souq-mobile-sub-group"
                            >
                              <p className="souq-mobile-sub-heading text-[12px] opacity-90">
                                {isEn ? tab.nameEn : tab.nameAr}
                              </p>
                              <div className="souq-mobile-sub">
                                {tab.items.map((item) => (
                                  <button
                                    key={`mob-row-${item.key}`}
                                    type="button"
                                    onClick={() =>
                                      handleNav(item.page, {
                                        hash: item.hash,
                                        dashboardTab: item.dashboardTab,
                                        listingFilters: item.listingFilters,
                                        occasionSlug: item.occasionSlug,
                                      })
                                    }
                                  >
                                    {isEn ? item.labelEn : item.labelAr}
                                  </button>
                                ))}
                              </div>
                            </div>
                          ))}
                        <p className="souq-mobile-sub-heading mt-2 pt-2 border-t border-[var(--nav-border)]">
                          {isEn ? 'Animal categories' : 'فئات الحيوانات'}
                        </p>
                        {listingsMenuConfig.tabs
                          .filter((tab) => !LISTINGS_MARKET_TAB_IDS.has(tab.id))
                          .map((tab) => {
                            const catExpanded = mobileExpandedCategoryId === tab.id;
                            return (
                              <div key={`mob-cat-${tab.id}`} className="py-0.5">
                                <button
                                  type="button"
                                  aria-expanded={catExpanded}
                                  onClick={() =>
                                    setMobileExpandedCategoryId((prev) =>
                                      prev === tab.id ? null : tab.id
                                    )
                                  }
                                  className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 text-start rounded-lg transition-colors cursor-pointer ${
                                    catExpanded
                                      ? 'bg-[#C79A54]/12 border border-[#C79A54]/45'
                                      : 'hover:bg-[var(--nav-hover)] border border-transparent'
                                  }`}
                                >
                                  <span className="text-[13px] font-semibold truncate text-[var(--nav-text)]">
                                    {isEn ? tab.nameEn : tab.nameAr}
                                  </span>
                                  <ChevronDown
                                    size={14}
                                    className={`shrink-0 transition-transform duration-150 ${
                                      catExpanded
                                        ? 'rotate-180 text-[var(--nav-gold)]'
                                        : 'text-[var(--nav-muted)]'
                                    }`}
                                    aria-hidden="true"
                                  />
                                </button>
                                {catExpanded && (
                                  <div className="ps-2 pt-1.5 pb-1 grid grid-cols-2 gap-1.5">
                                    {tab.items.map((item) => (
                                      <button
                                        key={`mob-sub-${item.key}`}
                                        type="button"
                                        onClick={() =>
                                          handleNav(item.page, {
                                            listingFilters: item.listingFilters,
                                            occasionSlug: item.occasionSlug,
                                          })
                                        }
                                        className="w-full flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-lg border border-[var(--nav-border)] bg-[var(--nav-panel)] text-start text-[12px] font-semibold"
                                      >
                                        <span className="truncate">
                                          {isEn ? item.labelEn : item.labelAr}
                                        </span>
                                        <DirArrow size={11} aria-hidden="true" />
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                      </>
                    ) : (
                      menu.tabs.map((tab) => (
                        <div key={`mob-col-${menu.key}-${tab.id}`} className="souq-mobile-sub-group">
                          <p className="souq-mobile-sub-heading">
                            {isEn ? tab.nameEn : tab.nameAr}
                          </p>
                          <div className="souq-mobile-sub">
                            {tab.items.map((item) => (
                              <button
                                key={`mob-row-${item.key}`}
                                type="button"
                                onClick={() =>
                                  handleNav(item.page, {
                                    hash: item.hash,
                                    dashboardTab: item.dashboardTab,
                                    listingFilters: item.listingFilters,
                                    occasionSlug: item.occasionSlug,
                                  })
                                }
                              >
                                {isEn ? item.labelEn : item.labelAr}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {headerVisible('pricing') && (
          <button
            type="button"
            className={`souq-mobile-link ${currentPage === 'pricing' ? 'is-active' : ''}`}
            onClick={() => handleNav('pricing')}
          >
            {headerLabel('pricing', t.navPricing)}
          </button>
          )}

          {headerVisible('about') && (() => {
            const menu = editorialMenus.about;
            const isExpanded = mobileExpandedMenu === 'about';
            return (
              <div className="souq-mobile-details">
                <div className={`souq-mobile-summary ${isMenuActive('about') ? 'is-active' : ''}`}>
                  <button
                    type="button"
                    onClick={() => handleNav('about')}
                    className="flex-1 text-start bg-transparent border-0 text-inherit font-inherit cursor-pointer"
                  >
                    {t.navAbout}
                  </button>
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    aria-label={isEn ? 'Toggle About submenu' : 'عرض القائمة الفرعية لمن نحن'}
                    onClick={() =>
                      setMobileExpandedMenu((prev) => (prev === 'about' ? null : 'about'))
                    }
                    className="w-9 h-9 inline-flex items-center justify-center rounded-lg hover:bg-[var(--nav-hover)] cursor-pointer shrink-0"
                  >
                    <ChevronDown
                      size={14}
                      className={`transition-transform duration-150 ${isExpanded ? 'rotate-180 text-[var(--nav-gold)]' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                </div>
                {isExpanded && (
                  <div className="souq-mobile-sub-groups souq-cat-panel-animate">
                    {menu.tabs.map((tab) => (
                      <div key={`mob-col-about-${tab.id}`} className="souq-mobile-sub-group">
                        <p className="souq-mobile-sub-heading">
                          {isEn ? tab.nameEn : tab.nameAr}
                        </p>
                        <div className="souq-mobile-sub">
                          {tab.items.map((item) => (
                            <button
                              key={`mob-row-${item.key}`}
                              type="button"
                              onClick={() =>
                                handleNav(item.page, {
                                  hash: item.hash,
                                  dashboardTab: item.dashboardTab,
                                  listingFilters: item.listingFilters,
                                  occasionSlug: item.occasionSlug,
                                })
                              }
                            >
                              {isEn ? item.labelEn : item.labelAr}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}

          {headerVisible('contact') && (
          <button
            type="button"
            className={`souq-mobile-link ${currentPage === 'contact' ? 'is-active' : ''}`}
            onClick={() => handleNav('contact')}
          >
            {headerLabel('contact', t.navContact)}
          </button>
          )}

          {currentUser && (
            <div className="mt-4 pt-3 border-t border-[var(--nav-border)]">
              <p className="px-2 pb-2 text-[11px] font-bold text-[var(--nav-muted)]">
                {t.myAccount}
              </p>
              <div className="space-y-1">
                {accountMenuItems.map((item) => {
                  const Icon = item.icon;
                  const isAdminEntry = item.key === 'admin';
                  const isMessagesEntry = item.key === 'messages';
                  const active = isAdminEntry
                    ? currentPage === 'admin' ||
                      (currentPage === 'dashboard' && activeDashboardTab === 'admin')
                    : isMessagesEntry
                    ? currentPage === 'messages' ||
                      (currentPage === 'dashboard' && activeDashboardTab === 'messages')
                    : currentPage === 'dashboard' && activeDashboardTab === item.dashboardTab;
                  return (
                    <button
                      key={`mob-${item.key}`}
                      type="button"
                      onClick={() =>
                        isAdminEntry
                          ? handleNav('admin')
                          : isMessagesEntry
                          ? handleNav('messages')
                          : handleNav('dashboard', { dashboardTab: item.dashboardTab })
                      }
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-colors cursor-pointer ${
                        active
                          ? 'bg-[var(--nav-hover)] text-[var(--nav-ink)] font-bold'
                          : isAdminEntry
                          ? 'text-[var(--color-green-ink)] font-bold hover:bg-[var(--nav-hover)]'
                          : 'text-[var(--nav-text)] font-medium hover:bg-[var(--nav-hover)]'
                      }`}
                    >
                      <Icon size={17} className={`${item.iconColorClass} shrink-0`} aria-hidden="true" />
                      <span className="flex-1 text-start">{item.label}</span>
                      {typeof item.badge === 'number' && item.badge > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-[var(--nav-gold)]/20 text-[var(--nav-gold)] text-[11px] font-bold tabular-nums">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Mobile Drawer Preferences: Language & Theme */}
          <div className="mt-4 pt-3 border-t border-[var(--nav-border)] space-y-3">
            <p className="px-1 text-[11px] font-bold text-[var(--nav-muted)]">
              {isEn ? 'Preferences' : 'التفضيلات'}
            </p>

            {/* Language Toggle */}
            <div className="flex items-center justify-between gap-2 px-1">
              <span className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--nav-text)]">
                <Globe size={16} strokeWidth={1.65} className="text-[var(--nav-gold)]" aria-hidden="true" />
                <span>{isEn ? 'Language' : 'اللغة'}</span>
              </span>
              <div
                role="group"
                aria-label={t.langMenuLabel}
                className="inline-flex items-center gap-1 p-1 rounded-[10px] border border-[#E5DED3] dark:border-[#3E3022] bg-[#F8F5EF] dark:bg-[#261C13]"
              >
                {LANGUAGE_OPTIONS.map((opt) => {
                  const active = lang === opt.code;
                  return (
                    <button
                      key={`mob-lang-${opt.code}`}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setLanguage(opt.code)}
                      className={`min-h-[34px] px-3 rounded-[7px] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-white dark:bg-[#3A2C1E] text-[#3D2E20] dark:text-[#FAF4E8] shadow-2xs font-bold'
                          : 'text-[#6B5A48] dark:text-[#CBBCA4] hover:text-[#3D2E20] dark:hover:text-[#FAF4E8]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Theme Mode Selector */}
            <div className="px-1 space-y-2">
              <span className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--nav-text)]">
                {theme === 'dark' ? (
                  <Moon size={16} strokeWidth={1.65} className="text-[var(--nav-gold)]" aria-hidden="true" />
                ) : (
                  <Sun size={16} strokeWidth={1.65} className="text-[var(--nav-gold)]" aria-hidden="true" />
                )}
                <span>{isEn ? 'Appearance' : 'المظهر'}</span>
              </span>
              <div
                role="group"
                aria-label={isEn ? 'Theme preference' : 'تفضيل المظهر'}
                className="grid grid-cols-3 gap-1 p-1 rounded-[10px] border border-[#E5DED3] dark:border-[#3E3022] bg-[#F8F5EF] dark:bg-[#261C13]"
              >
                {themeMenuOptions.map((opt) => {
                  const OptIcon = opt.icon;
                  const active = activeThemeMode === opt.mode;
                  return (
                    <button
                      key={`mob-theme-${opt.mode}`}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handleThemeSelect(opt.mode)}
                      className={`min-h-[38px] px-2 rounded-[7px] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-white dark:bg-[#3A2C1E] text-[#3D2E20] dark:text-[#FAF4E8] shadow-2xs font-bold'
                          : 'text-[#6B5A48] dark:text-[#CBBCA4] hover:text-[#3D2E20] dark:hover:text-[#FAF4E8]'
                      }`}
                    >
                      <OptIcon
                        size={14}
                        strokeWidth={1.7}
                        className={active ? 'text-[#C79A54] dark:text-[#D4AA68]' : ''}
                        aria-hidden="true"
                      />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="souq-mobile-actions">
            {!currentUser && (
              <button
                type="button"
                className="souq-mobile-login"
                onClick={() => handleNav('login', { authMode: 'login' })}
              >
                <UserRound size={16} strokeWidth={1.9} className="souq-login-icon" aria-hidden="true" />
                <span>{t.signIn}</span>
              </button>
            )}
            <button
              type="button"
              className="souq-post"
              onClick={() => handleNav('add')}
            >
              <Plus size={16} strokeWidth={2.5} className="souq-post-plus" aria-hidden="true" />
              <span>{t.addListing}</span>
            </button>
          </div>

          {currentUser && (
            <div className="mt-4 pt-3 border-t border-[var(--nav-border)] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-10 h-10 rounded-full bg-[#F7F1DF] dark:bg-[#2F2619] border border-[#E6D6AE] dark:border-[#C79A54]/40 text-[#9A7426] dark:text-[#E4D1AB] text-xs font-extrabold flex items-center justify-center shrink-0">
                  {userInitials || <UserIcon size={15} />}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[var(--nav-text)] truncate">
                    {currentUser.name}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#EBF3FB] dark:bg-sky-950/50 border border-[#C6DDF4] dark:border-sky-800/60 text-[#2B6CB0] dark:text-sky-300">
                      {formatRoleLabel(currentUser.role)}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#F7F1DF] dark:bg-[#2F2619] border border-[#E6D6AE] dark:border-[#C79A54]/40 text-[#9A7426] dark:text-[#E4D1AB]">
                      <Crown size={10} aria-hidden="true" />
                      <span>{userTierLabel}</span>
                    </span>
                    <span className="sr-only">{t.memberBadge}</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onLogout();
                  closeAll();
                }}
                className="min-h-[40px] px-3 py-2 rounded-xl bg-red-500/10 text-red-500 hover:bg-red-500/20 text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <LogOut size={14} aria-hidden="true" />
                <span>{t.menuLogout}</span>
              </button>
            </div>
          )}
        </nav>
      </header>
    </>
  );
}

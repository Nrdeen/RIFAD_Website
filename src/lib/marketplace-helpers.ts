import type { Listing, SellerProfile, UserRole } from '../types/marketplace';
import type { Language } from './i18n';
import type { AuthMode, DashboardTab, PageView } from './router';

export type ListingStatusBadgeKind =
  | 'sold'
  | 'featured'
  | 'new'
  | 'pending'
  | 'rejected'
  | 'draft'
  | 'expired';

export interface ListingStatusBadge {
  kind: ListingStatusBadgeKind;
  label: string;
}

const NEW_BADGE_WINDOW_MS = 72 * 60 * 60 * 1000;

export function resolveListingStatusBadge(
  listing: Listing,
  opts?: { lang?: Language }
): ListingStatusBadge | null {
  const isEn = opts?.lang === 'en';
  if (listing.status === 'Sold') {
    return { kind: 'sold', label: isEn ? 'Sold' : 'تم البيع' };
  }
  if (listing.status === 'Pending') {
    return { kind: 'pending', label: isEn ? 'Pending Review' : 'قيد المراجعة' };
  }
  if (listing.status === 'Rejected') {
    return { kind: 'rejected', label: isEn ? 'Rejected' : 'مرفوض' };
  }
  if (listing.status === 'Draft') {
    return { kind: 'draft', label: isEn ? 'Draft' : 'مسودة' };
  }
  if (listing.status === 'Expired') {
    return { kind: 'expired', label: isEn ? 'Expired' : 'منتهي' };
  }
  if (listing.isFeatured) {
    return { kind: 'featured', label: isEn ? 'Featured' : 'إعلان مميز' };
  }
  const pubTs = Date.parse(listing.publishedAt || listing.createdAt);
  if (Number.isFinite(pubTs) && Date.now() - pubTs <= NEW_BADGE_WINDOW_MS) {
    return { kind: 'new', label: isEn ? 'New' : 'جديد' };
  }
  return null;
}

export interface SellerContactLinksResult {
  canViewContact: boolean;
  requiresSignIn: boolean;
  phoneDisplay: string | null;
  telHref: string | null;
  whatsappHref: string | null;
}

function toWaDigits(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const digits = raw.replace(/[^\d]/g, '');
  if (!digits) return null;
  if (digits.startsWith('05') && digits.length === 10) {
    return `966${digits.slice(1)}`;
  }
  if (digits.startsWith('5') && digits.length === 9) {
    return `966${digits}`;
  }
  return digits;
}

export function buildSellerContactLinks({
  isSignedIn,
  isOwner,
  seller,
  listingTitle,
  lang = 'ar',
}: {
  isSignedIn: boolean;
  isOwner: boolean;
  seller?: { phone?: string | null; whatsapp?: string | null } | null;
  listingTitle: string;
  lang?: Language;
}): SellerContactLinksResult {
  if (!isSignedIn && !isOwner) {
    return {
      canViewContact: false,
      requiresSignIn: true,
      phoneDisplay: null,
      telHref: null,
      whatsappHref: null,
    };
  }
  const rawPhone = seller?.phone?.trim() || seller?.whatsapp?.trim() || null;
  const rawWa = seller?.whatsapp?.trim() || rawPhone;
  const waDigits = toWaDigits(rawWa);
  const msg =
    lang === 'en'
      ? `Hello, I saw your listing "${listingTitle}" on RIFAD marketplace.`
      : `السلام عليكم، بخصوص إعلانك "${listingTitle}" في منصة رِفاد.`;

  return {
    canViewContact: Boolean(rawPhone || waDigits),
    requiresSignIn: false,
    phoneDisplay: rawPhone,
    telHref: rawPhone ? `tel:${rawPhone.replace(/[^\d+]/g, '')}` : null,
    whatsappHref: waDigits
      ? `https://wa.me/${waDigits}?text=${encodeURIComponent(msg)}`
      : null,
  };
}

export function partitionSellersByVerification(sellers: SellerProfile[]): {
  verifiedSellers: SellerProfile[];
  otherSellers: SellerProfile[];
} {
  const verifiedSellers: SellerProfile[] = [];
  const otherSellers: SellerProfile[] = [];
  for (const s of sellers) {
    if (s.verificationStatus === 'Verified' || s.verified) {
      verifiedSellers.push(s);
    } else {
      otherSellers.push(s);
    }
  }
  return { verifiedSellers, otherSellers };
}

export function resolveRequestedListing({
  listingId,
  allListings,
  publishedListings,
}: {
  listingId: string | null;
  allListings: Listing[];
  publishedListings: Listing[];
}): Listing | null {
  if (!listingId) return null;
  return (
    allListings.find((l) => l.id === listingId) ||
    publishedListings.find((l) => l.id === listingId) ||
    null
  );
}

export function resolveRequestedSeller({
  sellerId,
  sellers,
}: {
  sellerId: string | null;
  sellers: SellerProfile[];
}): SellerProfile | null {
  if (!sellerId) return null;
  return sellers.find((s) => s.userId === sellerId) || null;
}

export interface RoleAwareNavItem {
  key: string;
  page: PageView;
  labelAr: string;
  labelEn: string;
}

export function getRoleAwareNavItems(role: UserRole | null): RoleAwareNavItem[] {
  const items: RoleAwareNavItem[] = [
    { key: 'home', page: 'home', labelAr: 'الرئيسية', labelEn: 'Home' },
    { key: 'listings', page: 'listings', labelAr: 'الإعلانات', labelEn: 'Listings' },
    { key: 'breeds', page: 'breeds', labelAr: 'الأسعار والسلالات', labelEn: 'Prices & Breeds' },
    { key: 'breeders', page: 'breeders', labelAr: 'المربون', labelEn: 'Breeders' },
  ];
  if (role === 'admin') {
    items.push({ key: 'admin', page: 'admin', labelAr: 'لوحة الإدارة', labelEn: 'Admin' });
  }
  return items;
}

export interface FooterAccountLink {
  key: string;
  label: string;
  page: PageView;
  authMode?: AuthMode;
  dashboardTab?: DashboardTab;
}

export function getRoleAwareFooterAccountLinks(
  role: UserRole | null,
  lang: Language = 'ar'
): FooterAccountLink[] {
  const isEn = lang === 'en';
  if (!role) {
    return [
      {
        key: 'login',
        label: isEn ? 'Sign In' : 'تسجيل الدخول',
        page: 'login',
        authMode: 'login',
      },
      {
        key: 'register',
        label: isEn ? 'Create Breeder Account' : 'إنشاء حساب مربي',
        page: 'login',
        authMode: 'register',
      },
      {
        key: 'add',
        label: isEn ? 'Post a Listing' : 'أضف إعلانك',
        page: 'add',
      },
      {
        key: 'commission',
        label: isEn ? 'Fee Settlement' : 'سداد رسوم المنصة',
        page: 'commission',
      },
    ];
  }

  const links: FooterAccountLink[] = [
    {
      key: 'profile',
      label: isEn ? 'My Profile' : 'الملف الشخصي',
      page: 'dashboard',
      dashboardTab: 'profile',
    },
    {
      key: 'my-listings',
      label: isEn ? 'My Listings' : 'إعلاناتي',
      page: 'dashboard',
      dashboardTab: 'my-listings',
    },
    {
      key: 'messages',
      label: isEn ? 'Messages' : 'الرسائل',
      page: 'messages',
    },
    {
      key: 'financials',
      label: isEn ? 'Financial Dues' : 'المستحقات المالية',
      page: 'dashboard',
      dashboardTab: 'financials',
    },
  ];

  if (role === 'admin') {
    links.push({
      key: 'admin',
      label: isEn ? 'Admin Portal' : 'لوحة الإدارة',
      page: 'admin',
    });
  }

  return links;
}

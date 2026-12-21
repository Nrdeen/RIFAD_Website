import type { CommissionRecord } from '../../../lib/commission';
import type {
  AppNotification,
  Breed,
  Category,
  Conversation as ProdConversation,
  Listing,
  Message,
  Region,
  SellerProfile,
  User,
} from '../../../types/marketplace';
import { trBreedName, trCategoryName, trCityName, trRegionName } from '../../../lib/bilingual';
import type {
  Conversation,
  FinancialDue,
  Language,
  ListingStatus,
  LivestockListing,
  NotificationItem,
  UserProfile,
  UserRole,
} from '../types/account';
import type { AccountRoute } from '../types/account';

function splitDisplayName(name: string): { first: string; last: string } {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { first: '', last: '' };
  if (parts.length === 1) return { first: parts[0], last: '' };
  return { first: parts[0], last: parts.slice(1).join(' ') };
}

export function mapUserRole(user: User, seller?: SellerProfile | null): UserRole {
  if (user.role === 'admin') return 'admin';
  if (user.role === 'seller') {
    if (seller?.verificationStatus === 'Verified') return 'breeder';
    return 'seller';
  }
  return 'buyer';
}

export function mapUserToProfile(
  user: User,
  seller: SellerProfile | null | undefined,
  lang: Language,
): UserProfile {
  const fromName = splitDisplayName(user.name || '');
  const region = seller?.regionId ? undefined : undefined;
  void region;
  const regionName = seller?.city || '';
  const verificationDone = seller?.verificationStatus === 'Verified';
  const phoneOk = Boolean(user.phoneVerifiedAt || user.phone);
  const completion =
    35 +
    (phoneOk ? 25 : 0) +
    (verificationDone ? 25 : 0) +
    (seller?.bio?.trim() ? 15 : 0);

  return {
    firstNameAr: fromName.first,
    lastNameAr: fromName.last,
    firstNameEn: fromName.first,
    lastNameEn: fromName.last,
    username: user.username || user.email?.split('@')[0] || user.id.slice(0, 8),
    phone: user.phone || '—',
    cityAr: seller?.city || regionName || '—',
    cityEn: seller?.city || regionName || '—',
    regionAr: 'المملكة العربية السعودية',
    regionEn: 'Saudi Arabia',
    bioAr: seller?.bio || '',
    bioEn: seller?.bio || '',
    farmNameAr: seller?.displayName || user.name,
    farmNameEn: seller?.displayName || user.name,
    avatarUrl: '',
    memberSince: user.createdAt?.slice(0, 7) || '',
    identityVerified: verificationDone,
    breederVerified: verificationDone,
    phoneVerified: phoneOk,
    completionPercent: Math.min(100, completion),
  };
}

function mapListingStatus(status: Listing['status']): ListingStatus {
  switch (status) {
    case 'Published':
      return 'active';
    case 'Pending':
      return 'pending';
    case 'Sold':
      return 'sold';
    default:
      return 'archived';
  }
}

export function mapListingToLivestock(
  listing: Listing,
  opts: {
    categories: Category[];
    breeds: Breed[];
    regions: Region[];
    sellers: SellerProfile[];
    lang: Language;
  },
): LivestockListing {
  const category = opts.categories.find((c) => c.id === listing.categoryId);
  const breed = opts.breeds.find((b) => b.id === listing.breedId);
  const region = opts.regions.find((r) => r.id === listing.regionId);
  const seller = opts.sellers.find((s) => s.userId === listing.sellerId);
  const title = listing.title || '';
  const ageMonths = listing.ageMonths ?? 0;
  const ageEn = ageMonths ? `${ageMonths} mo` : '—';
  const ageAr = ageMonths ? `${ageMonths} شهر` : '—';

  return {
    id: listing.id,
    code: listing.slug || listing.id.slice(0, 8).toUpperCase(),
    titleAr: title,
    titleEn: title,
    breedAr: breed ? trBreedName(breed.name, 'ar') : '—',
    breedEn: breed ? trBreedName(breed.name, 'en') : '—',
    categoryAr: category ? trCategoryName(category.name, 'ar') : '—',
    categoryEn: category ? trCategoryName(category.name, 'en') : '—',
    cityAr: trCityName(listing.city, 'ar'),
    cityEn: trCityName(listing.city, 'en'),
    ageAr,
    ageEn,
    count: listing.quantity ?? 1,
    priceSar: listing.priceAmount ?? 0,
    status: mapListingStatus(listing.status),
    views: listing.viewsCount ?? 0,
    inquiries: listing.bidsCount ?? 0,
    favorites: listing.likesCount ?? 0,
    imageUrl: listing.images[0]?.url || breed?.imageUrl || '',
    listedAt: listing.createdAt?.slice(0, 10) || '',
    notesAr: listing.description?.slice(0, 120) || '',
    notesEn: listing.description?.slice(0, 120) || '',
    sellerNameAr: seller?.displayName,
    sellerNameEn: seller?.displayName,
  };
}

function formatRelativeTime(iso: string, lang: Language): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return lang === 'ar' ? '—' : '—';
  const diffMs = Date.now() - then;
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return lang === 'ar' ? 'الآن' : 'Just now';
  if (mins < 60) return lang === 'ar' ? `منذ ${mins} د` : `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return lang === 'ar' ? `منذ ${hours} س` : `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return lang === 'ar' ? `منذ ${days} يوم` : `${days}d ago`;
}

export function mapConversation(
  conv: ProdConversation,
  currentUserId: string,
  lang: Language,
): Conversation {
  const otherName = conv.otherParticipantName || '—';
  const initials = otherName
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return {
    id: conv.id,
    participantNameAr: otherName,
    participantNameEn: otherName,
    participantRoleAr: conv.otherParticipantVerified ? 'بائع موثّق' : 'عضو',
    participantRoleEn: conv.otherParticipantVerified ? 'Verified seller' : 'Member',
    avatarInitials: initials || 'RF',
    unreadCount: conv.unreadCount ?? 0,
    lastActiveAr: formatRelativeTime(conv.updatedAt, 'ar'),
    lastActiveEn: formatRelativeTime(conv.updatedAt, 'en'),
    relatedListingId: conv.listingId,
    messages: (conv.messages || []).map((m: Message) => ({
      id: m.id,
      sender: m.senderId === currentUserId ? 'me' : 'other',
      textAr: m.body,
      textEn: m.body,
      timestamp: formatRelativeTime(m.createdAt, lang),
    })),
  };
}

function notificationTarget(type: AppNotification['type']): AccountRoute {
  if (type === 'new_message') return 'messages';
  if (type.startsWith('commission')) return 'dues';
  if (type === 'listing_approved' || type === 'listing_rejected') return 'seller';
  if (type === 'seller_verified' || type === 'seller_verification_rejected') return 'profile';
  return 'notifications';
}

function notificationCategory(type: AppNotification['type']): NotificationItem['category'] {
  if (type === 'new_message') return 'messages';
  if (type.startsWith('commission')) return 'financial';
  if (type.includes('listing') || type.includes('offer')) return 'listings';
  return 'system';
}

export function mapAppNotification(n: AppNotification, lang: Language): NotificationItem {
  return {
    id: n.id,
    category: notificationCategory(n.type),
    titleAr: n.title,
    titleEn: n.title,
    bodyAr: n.body,
    bodyEn: n.body,
    timeAr: formatRelativeTime(n.createdAt, 'ar'),
    timeEn: formatRelativeTime(n.createdAt, 'en'),
    read: n.read,
    targetRoute: notificationTarget(n.type),
  };
}

function mapCommissionStatus(status: CommissionRecord['status']): FinancialDue['status'] {
  switch (status) {
    case 'pending_payment':
      return 'outstanding';
    case 'pending_review':
      return 'under_review';
    case 'approved':
      return 'paid';
    case 'exempt':
    case 'not_applicable':
      return 'waived';
    case 'rejected':
      return 'under_review';
    default:
      return 'under_review';
  }
}

export function mapCommissionToDue(rec: CommissionRecord): FinancialDue {
  return {
    id: rec.id,
    reference: rec.id.slice(0, 8).toUpperCase(),
    listingCode: rec.listingTitle?.slice(0, 12) || '—',
    descriptionAr: rec.listingTitle,
    descriptionEn: rec.listingTitle,
    saleAmountSar: rec.saleAmountSar,
    commissionRate: rec.ratePercent,
    commissionSar: rec.commissionAmountSar,
    status: mapCommissionStatus(rec.status),
    date: rec.createdAt?.slice(0, 10) || '',
    dueDate: rec.updatedAt?.slice(0, 10) || rec.createdAt?.slice(0, 10) || '',
  };
}

export function buildCurrentSession(lang: Language) {
  const nav = typeof navigator !== 'undefined' ? navigator : null;
  const ua = nav?.userAgent || 'Browser';
  const deviceEn = ua.includes('Mobile') ? 'Mobile browser' : 'Desktop browser';
  const deviceAr = ua.includes('Mobile') ? 'متصفح جوال' : 'متصفح سطح المكتب';
  return [
    {
      id: 'current',
      deviceAr,
      deviceEn,
      locationAr: 'المملكة العربية السعودية',
      locationEn: 'Saudi Arabia',
      lastActiveAr: 'الجلسة الحالية',
      lastActiveEn: 'Current session',
      current: true,
    },
  ];
}
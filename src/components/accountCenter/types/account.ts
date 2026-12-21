export type Language = 'ar' | 'en';

export type UserRole = 'buyer' | 'seller' | 'breeder' | 'admin';

export type AccountRoute =
  | 'overview'
  | 'profile'
  | 'halali'
  | 'seller'
  | 'reports'
  | 'messages'
  | 'subscription'
  | 'dues'
  | 'favorites'
  | 'notifications'
  | 'settings';

export type LocalizedText = {
  ar: string;
  en: string;
};

export interface UserProfile {
  firstNameAr: string;
  lastNameAr: string;
  firstNameEn: string;
  lastNameEn: string;
  username: string;
  phone: string;
  cityAr: string;
  cityEn: string;
  regionAr: string;
  regionEn: string;
  bioAr: string;
  bioEn: string;
  farmNameAr: string;
  farmNameEn: string;
  avatarUrl: string;
  memberSince: string;
  identityVerified: boolean;
  breederVerified: boolean;
  phoneVerified: boolean;
  completionPercent: number;
}

export type ListingStatus = 'active' | 'pending' | 'sold' | 'archived';

export interface LivestockListing {
  id: string;
  code: string;
  titleAr: string;
  titleEn: string;
  breedAr: string;
  breedEn: string;
  categoryAr: string;
  categoryEn: string;
  cityAr: string;
  cityEn: string;
  ageAr: string;
  ageEn: string;
  count: number;
  priceSar: number;
  status: ListingStatus;
  views: number;
  inquiries: number;
  favorites: number;
  imageUrl: string;
  listedAt: string;
  notesAr: string;
  notesEn: string;
  sellerNameAr?: string;
  sellerNameEn?: string;
}

export interface ChatMessage {
  id: string;
  sender: 'me' | 'other';
  textAr: string;
  textEn: string;
  timestamp: string;
  attachment?: {
    name: string;
    size: string;
    kind: 'image' | 'document';
  };
}

export interface Conversation {
  id: string;
  participantNameAr: string;
  participantNameEn: string;
  participantRoleAr: string;
  participantRoleEn: string;
  avatarInitials: string;
  unreadCount: number;
  lastActiveAr: string;
  lastActiveEn: string;
  relatedListingId: string;
  messages: ChatMessage[];
}

export interface FinancialDue {
  id: string;
  reference: string;
  listingCode: string;
  descriptionAr: string;
  descriptionEn: string;
  saleAmountSar: number;
  commissionRate: number;
  commissionSar: number;
  status: 'outstanding' | 'paid' | 'under_review' | 'waived';
  date: string;
  dueDate: string;
}

export interface NotificationItem {
  id: string;
  category: 'listings' | 'messages' | 'financial' | 'system';
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  timeAr: string;
  timeEn: string;
  read: boolean;
  targetRoute: AccountRoute;
}

export interface SubscriptionPlan {
  id: 'basic' | 'breeder_plus' | 'enterprise';
  nameAr: string;
  nameEn: string;
  audienceAr: string;
  audienceEn: string;
  monthlySar: number;
  yearlySar: number;
  activeListingsLimit: string;
  featuredCreditsAr: string;
  featuredCreditsEn: string;
  analyticsLevelAr: string;
  analyticsLevelEn: string;
  verificationLabelAr: string;
  verificationLabelEn: string;
  benefitsAr: string[];
  benefitsEn: string[];
}

export interface ActiveSession {
  id: string;
  deviceAr: string;
  deviceEn: string;
  locationAr: string;
  locationEn: string;
  lastActiveAr: string;
  lastActiveEn: string;
  current: boolean;
}

export interface AnalyticsPoint {
  periodAr: string;
  periodEn: string;
  views: number;
  inquiries: number;
  salesSar: number;
  listingsCount: number;
}

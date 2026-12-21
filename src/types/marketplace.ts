import type {
  CommissionEligibility,
  CommissionRecord,
  CommissionSettings,
} from '../lib/commission';

export type UserRole = 'buyer' | 'seller' | 'admin';
export type UserStatus = 'active' | 'suspended';
export type LivestockSex = 'ذكر' | 'أنثى' | 'قطيع مختلط';
export type ListingStatus = 'Draft' | 'Pending' | 'Published' | 'Rejected' | 'Sold' | 'Expired';
export type SellerVerificationStatus = 'Pending' | 'Verified' | 'Rejected';
export type SellerVerificationState = SellerProfile;

export type AdminSection =
  | 'overview'
  | 'listings'
  | 'catalog'
  | 'users'
  | 'verification'
  | 'moderation'
  | 'commissions'
  | 'subscription-plans'
  | 'content'
  | 'design'
  | 'inquiries'
  | 'audit'
  | 'ai-command'
  | 'intelligent-reports'
  | 'monitoring-risk'
  | 'decision-intelligence'
  | 'newsletter-campaigns'
  | 'admin-access';

export type InquiryStatus = 'new' | 'in_progress' | 'resolved';

export interface User {
  id: string;
  phone: string | null;
  username?: string | null;
  subscriptionPlanId?: string | null;
  email: string;
  name: string;
  role: UserRole;
  status: UserStatus;
  createdAt: string;
  phoneVerifiedAt?: string | null;
  isDemo?: boolean;
  googleLinked?: boolean;
  facebookLinked?: boolean;
  hasPassword?: boolean;
  needsProfileCompletion?: boolean;
}

export interface SellerProfile {
  userId: string;
  displayName: string;
  bio: string;
  regionId: string;
  city: string;
  phone?: string | null;
  whatsapp?: string | null;
  verificationStatus: SellerVerificationStatus;
  verified?: boolean;
  verifiedAt?: string | null;
  verificationNote?: string | null;
  verificationRequestedAt?: string | null;
  verificationReviewedAt?: string | null;
  contactAvailable?: boolean;
  yearsExperience: number;
  specialty: string;
  rating: number;
  ratingCount: number;
  totalSales: number;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  description?: string;
  keywords?: string[];
  sortOrder?: number;
}

export interface Breed {
  id: string;
  categoryId: string;
  name: string;
  slug: string;
  origin: string;
  summary: string;
  avgWeightKg: string;
  priceRangeSar: string;
  imageUrl: string;
  characteristics?: string[];
}

export interface Region {
  id: string;
  name: string;
  parentId: string | null;
  sortOrder?: number;
}

export interface UploadedMedia {
  id: string;
  url: string;
  kind: 'image' | 'video' | 'receipt';
  mimeType: string;
  sizeBytes: number;
  originalName: string;
  createdAt?: string;
}

export interface ListingImage {
  id: string;
  mediaId?: string | null;
  url: string;
  position?: number;
}

export interface ListingVideo {
  id?: string;
  mediaId?: string;
  url: string;
  mimeType?: string;
  sizeBytes?: number;
  originalName?: string;
}

export interface Listing {
  id: string;
  sellerId: string;
  categoryId: string;
  subCategoryId?: string | null;
  breedId: string;
  regionId: string;
  city: string;
  title: string;
  slug?: string;
  description: string;
  priceAmount: number;
  expectedPrice?: number | null;
  currency?: string;
  sex: LivestockSex;
  ageMonths: number;
  weightKg: number;
  quantity: number;
  isNegotiable: boolean;
  allowPriceOffers: boolean;
  vaccinated: boolean;
  status: ListingStatus;
  rejectionReason?: string | null;
  isFeatured: boolean;
  commissionPledgeAccepted?: boolean;
  featuredRequested?: boolean;
  likesCount: number;
  viewsCount: number;
  highestBid?: number | null;
  bidsCount?: number;
  acceptedBidId?: string | null;
  images: ListingImage[];
  video?: ListingVideo | null;
  publishedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  seller?: SellerProfile | null;
}

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  body: string;
  createdAt: string;
}

export interface Conversation {
  id: string;
  listingId: string;
  listingTitle?: string;
  listingImageUrl?: string | null;
  listingPriceAmount?: number | null;
  listingCity?: string | null;
  buyerId: string;
  sellerId: string;
  otherParticipantId?: string;
  otherParticipantName?: string;
  otherParticipantVerified?: boolean;
  otherParticipantCity?: string | null;
  otherParticipantLastReadAt?: string | null;
  updatedAt: string;
  messages: Message[];
  unreadCount?: number;
  lastReadAt?: string | null;
}

export interface PriceOffer {
  id: string;
  listingId: string;
  buyerId: string;
  buyerName: string;
  sellerId: string;
  offeredPrice: number;
  quantity: number;
  note?: string;
  status: 'pending' | 'accepted' | 'rejected';
  createdAt: string;
  updatedAt: string;
}

export interface PublicListingBid {
  id: string;
  listingId: string;
  bidderDisplayName: string;
  offeredPrice: number;
  quantity: number;
  note?: string;
  status: 'pending' | 'accepted' | 'rejected';
  createdAt: string;
  isMine?: boolean;
  canRespond?: boolean;
}

export interface ListingOffersResponse {
  listingId: string;
  allowPriceOffers: boolean;
  highestBid: number | null;
  bidsCount: number;
  acceptedBidId: string | null;
  offers: PublicListingBid[];
}

export type NotificationType =
  | 'offer_accepted'
  | 'offer_rejected'
  | 'new_message'
  | 'new_comment'
  | 'comment_reply'
  | 'listing_liked'
  | 'listing_approved'
  | 'listing_rejected'
  | 'seller_verified'
  | 'seller_verification_rejected'
  | 'commission_due'
  | 'commission_submitted'
  | 'commission_approved'
  | 'commission_rejected'
  | 'featured_approved';

export interface AppNotification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  listingId?: string | null;
  conversationId?: string | null;
  commentId?: string | null;
  read: boolean;
  createdAt: string;
}

export interface SellerReview {
  id: string;
  sellerId: string;
  reviewerId: string;
  reviewerName: string;
  rating: number;
  comment: string;
  createdAt: string;
  updatedAt: string;
}

export interface SellerReviewsPageResponse {
  sellerId?: string;
  reviews: SellerReview[];
  totalCount: number;
  averageRating?: number;
  ratingBreakdown?: Record<1 | 2 | 3 | 4 | 5, number>;
  myReview?: SellerReview | null;
  canReview?: boolean;
  reviewEligibilityReason?: 'unauthenticated' | 'self_review' | 'no_interaction' | null;
  rating?: number;
  ratingCount?: number;
  limit: number;
  offset: number;
  hasMore: boolean;
  nextOffset: number | null;
}

export interface IndicativePrice {
  id: string;
  breedId: string;
  breedName: string;
  categoryName: string;
  ageGroup: string;
  minPrice: number;
  maxPrice: number;
  avgPrice: number;
  trend: 'up' | 'down' | 'stable';
  regionNote: string;
  updatedAt: string;
}

export interface FAQ {
  id: string;
  question: string;
  answer: string;
  sortOrder?: number;
}

export interface AuditLog {
  id: string;
  actorId: string | null;
  actorName: string;
  action: string;
  targetType: string;
  targetId: string;
  note?: string | null;
  createdAt: string;
}

export interface ListingComment {
  id: string;
  listingId: string;
  parentId: string | null;
  authorId: string;
  authorName: string;
  body: string;
  isEdited: boolean;
  createdAt: string;
  updatedAt: string;
  canDelete?: boolean;
  canEdit?: boolean;
  isSeller?: boolean;
  isVerifiedSeller?: boolean;
  isListingSeller?: boolean;
}

export interface ListingCommentThread extends ListingComment {
  replies: ListingComment[];
}

export interface GoogleAuthConfig {
  enabled: boolean;
  clientId: string | null;
  codeFlowEnabled?: boolean;
}

export interface FacebookAuthConfig {
  enabled: boolean;
  appId?: string | null;
}

export interface AdminOverviewStats {
  totalUsers: number;
  activeUsers: number;
  suspendedUsers: number;
  totalSellers: number;
  verifiedSellers: number;
  pendingSellers: number;
  totalListings: number;
  publishedListings: number;
  pendingListings: number;
  soldListings: number;
  openReports: number;
  totalComments: number;
}

export interface AdminUserSummary {
  id: string;
  name: string;
  phone: string | null;
  email: string;
  role: UserRole;
  status: UserStatus;
  createdAt: string;
  phoneVerifiedAt?: string | null;
  isDemo?: boolean;
  listingsCount: number;
  verificationStatus?: SellerVerificationStatus | null;
  suspensionReason?: string | null;
  suspendedAt?: string | null;
}

export interface AdminReportItem {
  id: string;
  targetType: 'listing' | 'comment';
  reporterId: string;
  reporterName: string;
  listingId: string;
  listingTitle: string;
  commentId: string | null;
  commentBody?: string | null;
  reason: string;
  details: string;
  status: 'open' | 'resolved' | 'dismissed';
  createdAt: string;
  resolvedAt: string | null;
  resolutionNote: string | null;
}

export interface AdminCommentItem {
  id: string;
  listingId: string;
  listingTitle: string;
  parentId: string | null;
  authorId: string;
  authorName: string;
  body: string;
  isEdited: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdminInquiryItem {
  kind: 'contact' | 'service_request';
  referenceId: string;
  userId: string | null;
  name: string | null;
  email: string | null;
  contact: string | null;
  category: string | null;
  topic: string | null;
  region: string | null;
  preferredReply: string | null;
  message: string | null;
  serviceType: string | null;
  phone: string | null;
  details: string | null;
  status: InquiryStatus;
  adminNote: string | null;
  reviewedByName: string | null;
  reviewedAt: string | null;
  receivedAt: string;
}

export interface BootstrapPayload {
  currentUser: User | null;
  csrfToken: string | null;
  googleAuth?: GoogleAuthConfig;
  facebookAuth?: FacebookAuthConfig;
  categories: Category[];
  breeds: Breed[];
  regions: Region[];
  sellers: SellerProfile[];
  listings?: Listing[];
  allListings?: Listing[];
  favoriteIds: string[];
  likedListingIds: string[];
  conversations: Conversation[];
  priceOffers: PriceOffer[];
  notifications: AppNotification[];
  indicativePrices: IndicativePrice[];
  faqs: FAQ[];
  reports?: AdminReportItem[];
  auditLogs: AuditLog[];
  commissionSettings?: CommissionSettings;
  commissionEligibility?: CommissionEligibility | null;
  myCommissionRecords?: CommissionRecord[];
  siteCustomization?: import('../lib/site-customization').SiteCustomizationConfig;
  /** Published, public-only CMS configuration (drafts are never included). */
  cms?: import('../lib/cms/types').CmsPublicConfig;
}

// AI Assistant client types (mirroring server/ai/types.ts)
export type AiAttachmentKind = 'image' | 'pdf';
export type AiFeedbackValue = 'up' | 'down' | null;

export interface AiAttachmentMeta {
  id: string;
  kind: AiAttachmentKind;
  mimeType: string;
  name: string;
  sizeBytes: number;
  url: string;
  createdAt: string;
}

export interface AiPageContext {
  page?: string;
  listingId?: string | null;
  sellerId?: string | null;
  locale?: 'ar' | 'en';
  filtersSummary?: string | null;
}

export interface AiMarketStats {
  count: number;
  minPrice: number;
  maxPrice: number;
  avgPrice: number;
  medianPrice: number;
  currency: 'SAR';
  breedName?: string;
  regionName?: string;
}

export interface AiChatHistoryItem {
  role: 'user' | 'assistant';
  content: string;
}

export interface AiBreederCard {
  userId: string;
  displayName: string;
  city: string;
  specialty: string;
  verified: boolean;
  rating: number | null;
  ratingCount: number;
  totalSales: number;
}

export interface AiStructuredLink {
  route: string;
  labelAr: string;
  labelEn: string;
}

export type AdminAnalyticsPeriod = 'today' | '7d' | '30d';
export type AdminPeriodPreset =
  | 'today'
  | 'yesterday'
  | '7d'
  | '30d'
  | 'current_month'
  | 'previous_month'
  | 'year';
export interface AdminPeriodQuery {
  preset?: AdminPeriodPreset;
  period?: AdminPeriodPreset | AdminAnalyticsPeriod;
  compare?: 'previous_period';
}
export type AdminMetricStatus = 'available' | 'zero' | 'missing' | 'partial' | 'stale';

export interface AdminMetricReading {
  id: string;
  domain: string;
  labelAr: string;
  labelEn: string;
  status: AdminMetricStatus;
  value: number | string | null;
  noteAr?: string;
  noteEn?: string;
}

export interface AdminAnalyticsSnapshot {
  asOfIso: string;
  asOfRiyadh: string;
  timezone: 'Asia/Riyadh';
  period: AdminAnalyticsPeriod;
  periodPreset?: AdminPeriodPreset;
  periodLabelRiyadh: { start: string; end: string };
  reconciliation?: { dataFreshnessIso: string; compareActive: boolean; boundsPreset: string };
  historical?: { auditEventsInPeriod: number; auditEventsInComparePeriod?: number };
  metrics: AdminMetricReading[];
  unavailableMetrics: string[];
}

export interface AdminExecutiveBriefSectionV2 {
  id: string;
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
}

export interface AdminExecutiveBrief {
  version: 2 | 3;
  schemaVersion?: '2.1';
  generatedAtIso: string;
  riyadhDate: string;
  period: AdminAnalyticsPeriod;
  periodPreset?: AdminPeriodPreset;
  titleAr: string;
  titleEn: string;
  sectionsV2: AdminExecutiveBriefSectionV2[];
  sectionsAr: string[];
  sectionsEn: string[];
  comparison?: { periodLabelRiyadh: { start: string; end: string }; summaryAr: string; summaryEn: string };
  reconciliation?: { schemaVersion: string; compareIncluded: boolean; auditEventsPrimary: number };
  enrichedByProvider: boolean;
  snapshot?: AdminAnalyticsSnapshot;
}

export interface AdminAiConversationSummary {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messageCount: number;
}

export interface AdminAiConversationDetail extends AdminAiConversationSummary {
  messages: Array<{ id: string; role: 'user' | 'assistant'; content: string; createdAt: string }>;
}

export type AdminReportTypeId =
  | 'executive'
  | 'financial'
  | 'user'
  | 'breeder'
  | 'marketplace'
  | 'moderation'
  | 'security_ops'
  | 'support'
  | 'ai_ops'
  | 'custom';

export type AdminReportFormat = 'pdf' | 'xlsx' | 'csv';
export type AdminReportJobStatus =
  | 'requested'
  | 'queued'
  | 'generating'
  | 'ready'
  | 'failed'
  | 'expired'
  | 'deleted';

export interface AdminReportJobSummary {
  id: string;
  reportType: AdminReportTypeId;
  format: AdminReportFormat;
  status: AdminReportJobStatus;
  locale: 'ar' | 'en';
  titleAr: string;
  titleEn: string;
  createdAt: string;
  updatedAt: string;
  expiresAt: string | null;
  error?: string;
}

export interface AdminReportJobDetail extends AdminReportJobSummary {
  period: AdminPeriodQuery & { preset?: AdminPeriodPreset };
  snapshotChecksum?: string;
  formatsAvailable: AdminReportFormat[];
}

export interface AdminReportCapabilities {
  reportTypes: Array<{
    id: AdminReportTypeId;
    titleAr: string;
    titleEn: string;
    formats: AdminReportFormat[];
  }>;
  formats: AdminReportFormat[];
  maxActiveJobs: number;
  schemaVersion: '2.2';
  schedulingEnabled: boolean;
  schedulerWorkerEnabled: boolean;
}

export type AdminReportScheduleStatus = 'active' | 'paused' | 'deleted';

export type AdminReportRecurrenceKind =
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'quarterly'
  | 'custom_interval'
  | 'one_time';

export interface AdminReportRecurrenceSpec {
  kind: AdminReportRecurrenceKind;
  runAtLocalTime?: string;
  dayOfWeek?: number;
  dayOfMonth?: number;
  intervalDays?: number;
  runAtIso?: string;
}

export interface AdminReportScheduleSummary {
  id: string;
  nameAr: string;
  nameEn: string;
  reportType: AdminReportTypeId;
  format: AdminReportFormat;
  locale: 'ar' | 'en';
  status: AdminReportScheduleStatus;
  recurrence: AdminReportRecurrenceSpec;
  nextRunAtIso: string | null;
  lastRunAtIso: string | null;
}

export interface AdminReportIntentPreview {
  valid: boolean;
  reportType?: AdminReportTypeId;
  format?: AdminReportFormat;
  locale?: 'ar' | 'en';
  period?: AdminPeriodQuery;
  customSectionIds?: string[];
  titleAr?: string;
  titleEn?: string;
  issues: string[];
  requiresConfirmation: true;
}

export interface AdminAiChatResponse {
  reply: string;
  provider: 'gemini' | 'mock';
  usage: AiUsageSnapshot;
  conversationId?: string;
  structured: {
    version: 1;
    text: string;
    metrics?: AdminAnalyticsSnapshot;
    highlights?: string[];
    followUps?: string[];
  };
}

export interface AiStructuredResponseV1 {
  version: 1;
  text: string;
  listingCards?: AiListingCard[];
  breederCards?: AiBreederCard[];
  stats?: AiMarketStats | null;
  links?: AiStructuredLink[];
  calculator?: { route: string; labelAr: string; labelEn: string };
  followUps?: string[];
}

export interface AiListingCard {
  id: string;
  title: string;
  priceAmount: number;
  currency: 'SAR';
  city: string;
  regionName: string;
  breedName: string;
  categoryName: string;
  ageMonths: number;
  weightKg: number;
  quantity: number;
  vaccinated: boolean;
  isNegotiable: boolean;
  allowPriceOffers: boolean;
  imageUrl: string | null;
  sellerDisplayName: string;
  sellerVerified: boolean;
  likesCount: number;
}

export interface AiUsageSnapshot {
  remainingToday: number;
  dailyLimit: number;
  usedToday: number;
  resetAtIso: string;
}

export interface AiConversationSummary {
  id: string;
  title: string;
  messageCount: number;
  lastMessagePreview: string;
  createdAt: string;
  updatedAt: string;
}

export type AdminMonitoringDomain =
  | 'security'
  | 'financial'
  | 'marketplace'
  | 'operational'
  | 'ai_usage';

export type AdminMonitoringSeverity = 'info' | 'low' | 'medium' | 'high' | 'critical';

export type AdminMonitoringAlertStatus = 'open' | 'acknowledged' | 'resolved' | 'dismissed';

export interface AdminMonitoringRuleDefinition {
  id: string;
  version: number;
  domain: AdminMonitoringDomain;
  severity: AdminMonitoringSeverity;
  titleAr: string;
  titleEn: string;
  metricPath: string;
  threshold: number;
  comparator: 'gt' | 'gte';
  cooldownMs: number;
  recommendationAr: string;
  recommendationEn: string;
}

export interface AdminMonitoringOverview {
  openCount: number;
  bySeverity: Record<AdminMonitoringSeverity, number>;
  byDomain: Record<AdminMonitoringDomain, number>;
  evaluatorEnabled: boolean;
  lastEvaluationAt: string | null;
  dataAvailabilityNote: string;
}

export interface AdminMonitoringAlertSummary {
  id: string;
  ruleId: string;
  domain: AdminMonitoringDomain;
  severity: AdminMonitoringSeverity;
  status: AdminMonitoringAlertStatus;
  titleAr: string;
  titleEn: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminMonitoringNotification {
  id: string;
  titleAr: string;
  titleEn: string;
  href: string;
  readAt: string | null;
  createdAt: string;
}

export interface AdminDecisionOverview {
  metricCount: number;
  insightCount: number;
  openMonitoringAlerts: number;
  scenarioWorkspaceIsolated: true;
}

export interface AdminDecisionMetricReading {
  id: string;
  labelAr: string;
  labelEn: string;
  value: number | null;
  status: string;
  sourcePath: string;
  noteAr?: string;
  noteEn?: string;
}

export interface AdminDecisionInsight {
  id: string;
  ruleId: string;
  kind: string;
  titleAr: string;
  titleEn: string;
  evidence: Record<string, unknown>;
  recommendationAr?: string;
  recommendationEn?: string;
  hypothesisAr?: string;
  hypothesisEn?: string;
  priorityScore: number;
}

export interface AdminDecisionPriority {
  rank: number;
  insightId: string;
  titleAr: string;
  titleEn: string;
  score: number;
  explainAr: string;
  explainEn: string;
}

export interface AdminDecisionForecast {
  metricId: string;
  method: string;
  points: Array<{ periodLabel: string; value: number | null; status: string }>;
  backtestNoteAr: string;
  backtestNoteEn: string;
  confidencePercent: null;
}

export interface AdminDecisionScenarioPreview {
  scenarioOnly: true;
  labelAr: string;
  labelEn: string;
  totalHypotheticalCommissionSar: number;
  lineItems: Array<{
    saleAmountSar: number;
    commissionAmountSar: number;
    status: string;
    ratePercent: number;
  }>;
  disclaimerAr: string;
  disclaimerEn: string;
}

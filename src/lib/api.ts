import type {
  AdminCommentItem,
  AdminInquiryItem,
  AdminOverviewStats,
  AdminReportItem,
  AdminUserSummary,
  AiAttachmentMeta,
  AiChatHistoryItem,
  AiConversationSummary,
  AiFeedbackValue,
  AiListingCard,
  AiMarketStats,
  AiPageContext,
  AiUsageSnapshot,
  AppNotification,
  AuditLog,
  BootstrapPayload,
  Breed,
  Category,
  Conversation,
  FAQ,
  FacebookAuthConfig,
  GoogleAuthConfig,
  IndicativePrice,
  InquiryStatus,
  Listing,
  ListingComment,
  ListingCommentThread,
  ListingOffersResponse,
  Message,
  PriceOffer,
  SellerProfile,
  SellerReview,
  SellerReviewsPageResponse,
  SellerVerificationStatus,
  UploadedMedia,
  User,
  UserRole,
} from '../types/marketplace';
import type {
  CommissionAdminSummary,
  CommissionEligibility,
  CommissionRecord,
  CommissionSettings,
} from './commission';
import type { SiteCustomizationConfig } from './site-customization';

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code?: string,
    public readonly retryAfterSeconds?: number
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

let csrfToken: string | null = null;

export function setCsrfToken(token: string | null): void {
  csrfToken = token;
}

export function getCsrfToken(): string | null {
  return csrfToken;
}

const MUTATING_METHODS = new Set(['POST', 'PATCH', 'PUT', 'DELETE']);

function buildQuery(params?: Record<string, string | number | boolean | undefined | null>): string {
  if (!params) return '';
  const search = new URLSearchParams();
  for (const [key, val] of Object.entries(params)) {
    if (val === undefined || val === null || val === '') continue;
    search.set(key, String(val));
  }
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

async function parseErrorResponse(res: Response): Promise<ApiError> {
  let payload: Record<string, unknown> | null = null;
  try {
    payload = (await res.json()) as Record<string, unknown>;
  } catch {
    payload = null;
  }
  const message =
    (typeof payload?.error === 'string' && payload.error) ||
    `تعذر إتمام الطلب (${res.status})`;
  const code = typeof payload?.code === 'string' ? payload.code : undefined;
  const retryAfterSeconds =
    typeof payload?.retryAfterSeconds === 'number' ? payload.retryAfterSeconds : undefined;

  if (
    typeof window !== 'undefined' &&
    res.status === 401 &&
    code === 'unauthenticated'
  ) {
    window.dispatchEvent(new CustomEvent('souq:unauthenticated'));
  }

  return new ApiError(message, res.status, code, retryAfterSeconds);
}

export type RegisterOutcome =
  | { outcome: 'created'; user: User; csrfToken: string }
  | { outcome: 'acknowledged'; message: string; httpStatus: 202 };

/** SEC-ENUM-01: 201 creates a session; 202 returns unified ack without logging the browser in. */
export async function registerWithStatus(payload: {
  name: string;
  phone: string;
  email?: string;
  password: string;
  role?: 'buyer' | 'seller';
  turnstileToken?: string;
}): Promise<RegisterOutcome> {
  const res = await fetch('/api/v1/auth/register', {
    method: 'POST',
    credentials: 'include',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const contentType = res.headers.get('content-type') || '';
  const json =
    contentType.includes('application/json') ? ((await res.json()) as Record<string, unknown>) : {};

  if (res.status === 202) {
    const message =
      (typeof json.message === 'string' && json.message) ||
      'تم استلام طلب التسجيل. يمكنك محاولة تسجيل الدخول إن كان لديك حساب.';
    return { outcome: 'acknowledged', message, httpStatus: 202 };
  }

  if (!res.ok) {
    throw await parseErrorResponse(res);
  }

  const user = json.user as User | undefined;
  const csrfTokenValue = typeof json.csrfToken === 'string' ? json.csrfToken : '';
  if (!user || !csrfTokenValue) {
    throw new ApiError('رد التسجيل غير متوقع من الخادم', res.status);
  }
  setCsrfToken(csrfTokenValue);
  return { outcome: 'created', user, csrfToken: csrfTokenValue };
}

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const method = (init.method || 'GET').toUpperCase();
  const headers = new Headers(init.headers || {});
  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json');
  }
  if (!(init.body instanceof FormData) && init.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (MUTATING_METHODS.has(method) && csrfToken && !headers.has('x-csrf-token')) {
    headers.set('x-csrf-token', csrfToken);
  }

  const res = await fetch(path, {
    ...init,
    method,
    credentials: 'include',
    headers,
  });

  if (!res.ok) {
    throw await parseErrorResponse(res);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    return {} as T;
  }
  return (await res.json()) as T;
}

export interface PaginatedListingsResult {
  listings: Listing[];
  total: number;
  totalCount: number;
  limit: number;
  offset: number;
  page: number;
  totalPages: number;
  hasMore: boolean;
  nextOffset: number | null;
}

export interface SiteSearchResult {
  query: string;
  total: number;
  counts: {
    listings: number;
    breeders: number;
    catalog: number;
    resources: number;
  };
  listings: Array<{
    id: string;
    title: string;
    city: string;
    regionName: string;
    breedName: string;
    categoryName: string;
    priceAmount: number;
    quantity: number;
    isFeatured: boolean;
    sellerName: string;
    sellerVerified: boolean;
    imageUrl: string | null;
  }>;
  breeders: Array<{
    userId: string;
    displayName: string;
    city: string;
    regionName: string;
    specialty: string;
    verified: boolean;
    totalSales: number;
    rating: number;
  }>;
  catalog: Array<{
    id: string;
    kind: 'breed' | 'category' | 'occasion';
    titleAr: string;
    titleEn: string;
    subtitleAr: string;
    subtitleEn: string;
    page: 'listings' | 'breeds' | 'occasions';
    listingFilters?: Record<string, string>;
    occasionSlug?: string;
  }>;
  resources: Array<{
    id: string;
    kind: 'tool' | 'page' | 'faq';
    titleAr: string;
    titleEn: string;
    subtitleAr: string;
    subtitleEn: string;
    page: string;
  }>;
}

export interface AiConversationDetail {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: Array<{
    id: string;
    role: 'user' | 'assistant';
    content: string;
    attachments?: AiAttachmentMeta[];
    cards?: AiListingCard[];
    stats?: AiMarketStats | null;
    suggestedFollowUps?: string[];
    feedback?: AiFeedbackValue;
    interrupted?: boolean;
    createdAt: string;
  }>;
}

export interface AiGlobalProviderBudgetStatus {
  configured: boolean;
  dailyLimit: number | null;
  usedToday: number;
  remainingToday: number | null;
  resetAtIso: string;
}

export interface AiStatusResponse {
  enabled: boolean;
  mode: 'gemini' | 'fallback' | 'unconfigured';
  geminiConfigured: boolean;
  guestAccess: 'allowed' | 'login_required';
  globalProviderBudget: AiGlobalProviderBudgetStatus;
  model: string;
  maxMessageLength: number;
  usage: AiUsageSnapshot;
  limits: {
    maxAttachmentsPerMessage: number;
    maxImageBytes: number;
    maxPdfBytes: number;
    maxAudioBytes: number;
  };
  features: {
    streaming: boolean;
    attachments: boolean;
    stt: boolean;
    tts: boolean;
  };
}

export interface AiChatResponse {
  reply: string;
  intent: string;
  cards: AiListingCard[];
  breederCards?: import('../types/marketplace').AiBreederCard[];
  stats?: AiMarketStats | null;
  suggestedFollowUps: string[];
  provider: 'gemini' | 'mock';
  usage: AiUsageSnapshot;
  conversationId?: string;
  userMessageId?: string;
  assistantMessageId?: string;
  attachments?: AiAttachmentMeta[];
  interrupted?: boolean;
  structured?: import('../types/marketplace').AiStructuredResponseV1;
}

export const api = {
  // Bootstrap & activity
  bootstrap: () => apiFetch<BootstrapPayload>('/api/v1/bootstrap'),
  getActivitySnapshot: () =>
    apiFetch<{
      favoriteIds: string[];
      likedListingIds: string[];
      conversations: Conversation[];
      priceOffers: PriceOffer[];
      notifications: AppNotification[];
      reports: AdminReportItem[];
      auditLogs: AuditLog[];
      commissionSettings?: CommissionSettings;
      commissionEligibility?: CommissionEligibility | null;
      myCommissionRecords?: CommissionRecord[];
    }>('/api/v1/me/activity'),

  // Authentication
  login: (payload: {
    username?: string;
    phone?: string;
    email?: string;
    password: string;
    turnstileToken?: string;
    loginContext?: 'admin_portal';
  }) =>
    apiFetch<{ user: User; csrfToken: string }>('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  register: (payload: {
    name: string;
    phone: string;
    phoneCountry?: string;
    email?: string;
    password: string;
    role?: 'buyer' | 'seller';
    turnstileToken?: string;
  }) => registerWithStatus(payload),
  requestPasswordRecovery: (payload: { email: string; turnstileToken?: string }) =>
    apiFetch<{ ok: boolean; message: string }>('/api/v1/auth/password-recovery/request', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  confirmPasswordRecovery: (payload: { token: string; password: string }) =>
    apiFetch<{ ok: boolean }>('/api/v1/auth/password-recovery/confirm', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  changePassword: (payload: { currentPassword: string; newPassword: string }) =>
    apiFetch<{
      ok: boolean;
      revokedOtherSessions: number;
      user: User;
      csrfToken: string;
    }>('/api/v1/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  logout: () => apiFetch<{ ok: boolean }>('/api/v1/auth/logout', { method: 'POST' }),
  logoutAll: () => apiFetch<{ ok: boolean }>('/api/v1/auth/logout-all', { method: 'POST' }),
  completeProfile: (payload: {
    phone: string;
    phoneCountry?: string;
    name?: string;
    role?: 'buyer' | 'seller';
  }) =>
    apiFetch<{ user: User; needsProfileCompletion: boolean }>('/api/v1/auth/complete-profile', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Google OAuth
  getGoogleAuthConfig: () => apiFetch<GoogleAuthConfig>('/api/v1/auth/google/config'),
  getGoogleOAuthUrl: (params?: { role?: 'buyer' | 'seller'; mode?: 'login' | 'register' }) =>
    apiFetch<{ url: string }>(`/api/v1/auth/google/url${buildQuery(params)}`),
  loginWithGoogle: (payload: {
    credential: string;
    role?: 'buyer' | 'seller';
    mode?: 'login' | 'register';
  }) =>
    apiFetch<{
      user: User;
      csrfToken: string;
      isNewUser: boolean;
      needsProfileCompletion: boolean;
    }>('/api/v1/auth/google', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  linkGoogleWithPassword: (payload: {
    phone: string;
    phoneCountry?: string;
    password: string;
    credential: string;
  }) =>
    apiFetch<{
      user: User;
      csrfToken: string;
      linked: boolean;
      needsProfileCompletion: boolean;
    }>('/api/v1/auth/google/link-with-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  linkGoogleIdentity: (payload: { credential: string; password?: string }) =>
    apiFetch<{ user: User; linked: boolean }>('/api/v1/auth/google/link', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Facebook OAuth
  getFacebookAuthConfig: () => apiFetch<FacebookAuthConfig>('/api/v1/auth/facebook/config'),
  getFacebookOAuthUrl: (params?: {
    role?: 'buyer' | 'seller';
    mode?: 'login' | 'register';
    intent?: 'auth' | 'link';
  }) => apiFetch<{ url: string }>(`/api/v1/auth/facebook/url${buildQuery(params)}`),
  linkFacebookWithPassword: (payload: {
    phone?: string;
    email?: string;
    password: string;
    linkToken: string;
  }) =>
    apiFetch<{
      user: User;
      csrfToken: string;
      linked: boolean;
      needsProfileCompletion: boolean;
    }>('/api/v1/auth/facebook/link-with-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  linkFacebookIdentity: (payload: { linkToken: string; password?: string }) =>
    apiFetch<{ user: User; linked: boolean }>('/api/v1/auth/facebook/link', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Listings & media
  searchSite: (q: string, options?: { signal?: AbortSignal }) =>
    apiFetch<SiteSearchResult>(`/api/v1/search${buildQuery({ q })}`, {
      signal: options?.signal,
    }),
  getListings: (
    params?: Record<string, string | number | boolean | undefined | null>,
    options?: { signal?: AbortSignal }
  ) =>
    apiFetch<PaginatedListingsResult>(`/api/v1/listings${buildQuery(params)}`, {
      signal: options?.signal,
    }),
  getAllListingsPaginated: async (
    params?: Record<string, string | number | boolean | undefined | null>
  ): Promise<{ listings: Listing[]; totalCount: number }> => {
    const collected: Listing[] = [];
    const seen = new Set<string>();
    let offset = 0;
    let totalCount = 0;
    let guard = 0;

    while (guard < 40) {
      guard += 1;
      const res = await api.getListings({
        ...(params || {}),
        limit: 50,
        offset,
      });
      if (guard === 1) {
        totalCount = res.totalCount ?? res.listings.length;
      }
      for (const item of res.listings) {
        if (!seen.has(item.id)) {
          seen.add(item.id);
          collected.push(item);
        }
      }
      if (!res.hasMore || res.nextOffset === null || res.listings.length === 0) {
        break;
      }
      offset = res.nextOffset;
    }

    return { listings: collected, totalCount: totalCount || collected.length };
  },
  createListing: (payload: Record<string, unknown>) =>
    apiFetch<{ listing: Listing }>('/api/v1/listings', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateListing: (id: string, payload: Record<string, unknown>) =>
    apiFetch<{ listing: Listing }>(`/api/v1/listings/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  revealListingContact: (id: string) =>
    apiFetch<{
      listingId: string;
      sellerId: string;
      phone: string | null;
      whatsapp: string | null;
    }>(`/api/v1/listings/${encodeURIComponent(id)}/contact`, {
      method: 'POST',
    }),
  recordListingView: (id: string) =>
    apiFetch<{ listingId: string; viewsCount: number }>(
      `/api/v1/listings/${encodeURIComponent(id)}/view`,
      {
        method: 'POST',
      }
    ),
  setListingLike: (id: string, action: 'like' | 'unlike') =>
    apiFetch<{
      listingId: string;
      likesCount: number;
      isLiked: boolean;
      likedListingIds: string[];
    }>(`/api/v1/listings/${encodeURIComponent(id)}/like`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    }),
  getListingComments: (id: string, params?: { limit?: number; offset?: number }) =>
    apiFetch<{
      threads: ListingCommentThread[];
      totalThreads: number;
      totalCount: number;
      limit: number;
      offset: number;
      hasMore: boolean;
      nextOffset: number | null;
    }>(`/api/v1/listings/${encodeURIComponent(id)}/comments${buildQuery(params)}`),
  postListingComment: (id: string, payload: { body: string; parentId?: string | null }) =>
    apiFetch<{ comment: ListingComment }>(
      `/api/v1/listings/${encodeURIComponent(id)}/comments`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
  updateListingComment: (commentId: string, body: string) =>
    apiFetch<{ comment: ListingComment }>(`/api/v1/comments/${encodeURIComponent(commentId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ body }),
    }),
  deleteListingComment: (commentId: string, reason?: string) =>
    apiFetch<{ ok: true; deletedIds: string[] }>(
      `/api/v1/comments/${encodeURIComponent(commentId)}`,
      {
        method: 'DELETE',
        body: JSON.stringify(reason ? { reason } : {}),
      }
    ),
  getListingOffers: (listingId: string) =>
    apiFetch<ListingOffersResponse>(`/api/v1/listings/${encodeURIComponent(listingId)}/offers`),
  createOffer: (
    listingId: string,
    payload: { offeredPrice: number; quantity?: number; note?: string }
  ) =>
    apiFetch<{
      offer: PriceOffer;
      summary: { highestBid: number | null; bidsCount: number; acceptedBidId: string | null };
    }>(`/api/v1/listings/${encodeURIComponent(listingId)}/offers`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  respondToOffer: (offerId: string, status: 'accepted' | 'rejected') =>
    apiFetch<{
      offer: PriceOffer;
      summary: { highestBid: number | null; bidsCount: number; acceptedBidId: string | null };
    }>(`/api/v1/offers/${encodeURIComponent(offerId)}/respond`, {
      method: 'POST',
      body: JSON.stringify({ status }),
    }),
  uploadMedia: (file: File, kind: 'image' | 'video' | 'receipt') => {
    const form = new FormData();
    form.append('file', file);
    form.append('kind', kind);
    return apiFetch<{
      media: UploadedMedia;
      limits?: { maxImageBytes: number; maxVideoBytes: number };
    }>('/api/v1/media/upload', {
      method: 'POST',
      body: form,
    });
  },
  deleteMedia: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/v1/media/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  toggleFavorite: (listingId: string) =>
    apiFetch<{ favoriteIds: string[]; isFavorite: boolean }>('/api/v1/favorites/toggle', {
      method: 'POST',
      body: JSON.stringify({ listingId }),
    }),

  // Commissions & featured
  markListingSold: (
    id: string,
    payload: {
      soldViaPlatform?: boolean;
      saleAmountSar?: number;
      soldQuantity?: number;
      transferReference?: string;
      payerName?: string;
      transferNote?: string;
      receiptMediaId?: string;
      idempotencyKey?: string;
    }
  ) =>
    apiFetch<{
      listing: Listing;
      commissionRecord: CommissionRecord;
      eligibility: CommissionEligibility;
    }>(`/api/v1/listings/${encodeURIComponent(id)}/mark-sold`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  requestListingFeatured: (
    id: string,
    payload: {
      transferReference?: string;
      payerName?: string;
      transferNote?: string;
      receiptMediaId?: string;
    } = {}
  ) =>
    apiFetch<{ listing: Listing; commissionRecord: CommissionRecord }>(
      `/api/v1/listings/${encodeURIComponent(id)}/request-featured`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
  declareCommissionSale: (payload: {
    listingId?: string;
    customTitle?: string;
    soldViaPlatform?: boolean;
    saleAmountSar?: number;
    soldQuantity?: number;
    transferReference?: string;
    payerName?: string;
    transferNote?: string;
    receiptMediaId?: string;
    idempotencyKey?: string;
  }) =>
    apiFetch<{
      commissionRecord: CommissionRecord;
      eligibility: CommissionEligibility;
    }>('/api/v1/commissions/declare', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  submitCommissionPayment: (payload: {
    recordId?: string;
    listingId?: string;
    customTitle?: string;
    saleAmountSar?: number;
    soldQuantity?: number;
    commissionAmountSar?: number;
    transferReference: string;
    payerName: string;
    transferNote?: string;
    receiptMediaId?: string;
    idempotencyKey?: string;
  }) =>
    apiFetch<{ commissionRecord: CommissionRecord }>('/api/v1/commissions/submit', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Sellers, reviews, conversations & notifications
  getSellerReviews: (sellerId: string, params?: { limit?: number; offset?: number }) =>
    apiFetch<SellerReviewsPageResponse>(
      `/api/v1/sellers/${encodeURIComponent(sellerId)}/reviews${buildQuery(params)}`
    ),
  submitSellerReview: (sellerId: string, payload: { rating: number; comment: string }) =>
    apiFetch<{ review: SellerReview; seller: SellerProfile; reviews: SellerReview[] }>(
      `/api/v1/sellers/${encodeURIComponent(sellerId)}/reviews`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
  getConversations: () =>
    apiFetch<{ conversations: Conversation[] }>('/api/v1/conversations'),
  startConversation: (listingId: string, initialMessage: string) =>
    apiFetch<{ conversation: Conversation }>('/api/v1/conversations', {
      method: 'POST',
      body: JSON.stringify({ listingId, initialMessage }),
    }),
  sendMessage: (conversationId: string, body: string) =>
    apiFetch<{ message: Message; conversation: Conversation }>(
      `/api/v1/conversations/${encodeURIComponent(conversationId)}/messages`,
      {
        method: 'POST',
        body: JSON.stringify({ body }),
      }
    ),
  markConversationRead: (conversationId: string) =>
    apiFetch<{ conversation: Conversation }>(
      `/api/v1/conversations/${encodeURIComponent(conversationId)}/read`,
      {
        method: 'POST',
      }
    ),
  markNotificationRead: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/v1/notifications/${encodeURIComponent(id)}/read`, {
      method: 'POST',
    }),
  markAllNotificationsRead: () =>
    apiFetch<{ ok: boolean }>('/api/v1/notifications/read-all', { method: 'POST' }),
  getMySellerVerification: () =>
    apiFetch<{ seller: SellerProfile | null }>('/api/v1/seller/verification'),
  getSellerHalaliReport: () =>
    apiFetch<{
      series: Record<'7d' | '30d' | '90d' | '12m', import('../components/accountCenter/types/account').AnalyticsPoint[]>;
      analyticsTier: string;
    }>('/api/v1/seller/reports/halali'),
  getSellerAnalyticsReport: () =>
    apiFetch<{
      series: Record<'30d' | '90d' | '12m', import('../components/accountCenter/types/account').AnalyticsPoint[]>;
      categoryBreakdown: Array<{
        nameAr: string;
        nameEn: string;
        share: number;
        revenueSar: number;
      }>;
      analyticsTier: string;
    }>('/api/v1/seller/reports/analytics'),
  requestSellerVerification: () =>
    apiFetch<{ seller: SellerProfile | null }>('/api/v1/seller/verification/request', {
      method: 'POST',
    }),
  createReport: (listingId: string, reason: string, details = '', commentId?: string) =>
    apiFetch<{ report: AdminReportItem }>('/api/v1/reports', {
      method: 'POST',
      body: JSON.stringify({
        listingId,
        reason,
        details,
        ...(commentId ? { commentId } : {}),
      }),
    }),
  submitContactMessage: (payload: {
    name: string;
    email?: string;
    contact?: string;
    category?: string;
    topic?: string;
    region?: string;
    preferredReply?: string;
    message: string;
    website?: string;
    turnstileToken?: string;
  }) =>
    apiFetch<{
      ok: boolean;
      referenceId: string;
      receivedAt: string;
      preferredReply: string;
      status: InquiryStatus;
    }>('/api/v1/contact', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  submitServiceRequest: (payload: {
    serviceType: string;
    region: string;
    phone: string;
    name?: string;
    details: string;
  }) =>
    apiFetch<{
      ok: boolean;
      referenceId: string;
      serviceType: string;
      region: string;
      receivedAt: string;
    }>('/api/v1/service-requests', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  subscribeNewsletter: (payload: {
    email: string;
    source?: string;
    website?: string;
    consent: boolean;
    policyVersion: string;
  }) =>
    apiFetch<{
      ok: boolean;
      alreadySubscribed: boolean;
      pendingConfirmation: boolean;
      email: string;
      policyVersion: string;
    }>('/api/v1/newsletter', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  confirmNewsletter: (token: string) =>
    apiFetch<{ ok: boolean; confirmed: boolean }>(
      `/api/v1/newsletter/confirm?token=${encodeURIComponent(token)}`
    ),
  unsubscribeNewsletter: (token: string) =>
    apiFetch<{ ok: boolean; unsubscribed: boolean }>('/api/v1/newsletter/unsubscribe', {
      method: 'POST',
      body: JSON.stringify({ token }),
    }),
  getAdminNewsletterOverview: () =>
    apiFetch<{ overview: Record<string, unknown> }>('/api/v1/admin/newsletter/overview'),
  getAdminNewsletterSubscribers: (params?: { status?: string; q?: string; limit?: number; offset?: number }) =>
    apiFetch<{
      subscribers: Array<Record<string, unknown>>;
      totalCount: number;
      hasMore: boolean;
      nextOffset: number | null;
    }>(`/api/v1/admin/newsletter/subscribers${buildQuery(params)}`),
  getAdminNewsletterCampaigns: () =>
    apiFetch<{ campaigns: Array<Record<string, unknown>> }>('/api/v1/admin/newsletter/campaigns'),
  createAdminNewsletterCampaign: (body: Record<string, unknown>) =>
    apiFetch<{ campaign: Record<string, unknown> }>('/api/v1/admin/newsletter/campaigns', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  sendAdminNewsletterCampaign: (
    id: string,
    body: { confirmed: boolean; version: number; recipientCount: number }
  ) =>
    apiFetch<{ ok: boolean; sent: number; failed: number; skipped: number; queued?: number }>(
      `/api/v1/admin/newsletter/campaigns/${encodeURIComponent(id)}/send`,
      { method: 'POST', body: JSON.stringify(body) }
    ),
  updateAdminNewsletterCampaign: (id: string, body: Record<string, unknown>) =>
    apiFetch<{ campaign: Record<string, unknown> }>(
      `/api/v1/admin/newsletter/campaigns/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify(body) }
    ),
  scheduleAdminNewsletterCampaign: (
    id: string,
    body: { confirmed: boolean; version: number; recipientCount: number; scheduledAtRiyadh: string }
  ) =>
    apiFetch<{ campaign: Record<string, unknown> }>(
      `/api/v1/admin/newsletter/campaigns/${encodeURIComponent(id)}/schedule`,
      { method: 'POST', body: JSON.stringify(body) }
    ),
  cancelAdminNewsletterCampaign: (id: string) =>
    apiFetch<{ ok: boolean }>(
      `/api/v1/admin/newsletter/campaigns/${encodeURIComponent(id)}/cancel`,
      { method: 'POST', body: JSON.stringify({}) }
    ),
  getAdminNewsletterCampaignStats: (id: string) =>
    apiFetch<{ stats: Record<string, number> }>(
      `/api/v1/admin/newsletter/campaigns/${encodeURIComponent(id)}/stats`
    ),
  getAdminNewsletterConsent: (email: string) =>
    apiFetch<{ email: string; events: Array<Record<string, unknown>> }>(
      `/api/v1/admin/newsletter/subscribers/consent?email=${encodeURIComponent(email)}`
    ),
  getAdminNewsletterTemplates: () =>
    apiFetch<{ templates: Array<Record<string, unknown>> }>('/api/v1/admin/newsletter/templates'),
  saveAdminNewsletterTemplate: (body: Record<string, unknown>) =>
    apiFetch<{ template: Record<string, unknown> }>('/api/v1/admin/newsletter/templates', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  getAdminNewsletterDeliveries: (limit?: number) =>
    apiFetch<{ deliveries: Array<Record<string, unknown>> }>(
      `/api/v1/admin/newsletter/deliveries${buildQuery({ limit })}`
    ),
  getAdminNewsletterActiveRecipientCount: () =>
    apiFetch<{ activeCount: number }>('/api/v1/admin/newsletter/recipients/count'),
  countAdminNewsletterRecipients: (recipientFilter: Record<string, unknown>) =>
    apiFetch<{ count: number }>('/api/v1/admin/newsletter/recipients/count', {
      method: 'POST',
      body: JSON.stringify({ recipientFilter }),
    }),
  duplicateAdminNewsletterCampaign: (id: string) =>
    apiFetch<{ campaign: Record<string, unknown> }>(
      `/api/v1/admin/newsletter/campaigns/${encodeURIComponent(id)}/duplicate`,
      { method: 'POST', body: '{}' }
    ),
  sendAdminNewsletterTestEmail: (id: string, testEmail: string) =>
    apiFetch<{ ok: boolean }>(`/api/v1/admin/newsletter/campaigns/${encodeURIComponent(id)}/test`, {
      method: 'POST',
      body: JSON.stringify({ testEmail }),
    }),

  // Admin APIs
  getAdminOverview: () => apiFetch<{ overview: AdminOverviewStats }>('/api/v1/admin/overview'),
  getAdminMediaStorage: () =>
    apiFetch<{
      provider: string;
      selfHosted: boolean;
      rootConfigured: boolean;
      healthy: boolean;
      usage: { assetCount: number; totalBytes: number; totalBytesLabel: string };
      limits: {
        globalMaxBytes: number;
        perUserMaxBytes: number;
        diskFreeMinBytes: number;
        globalMaxLabel: string;
        perUserMaxLabel: string;
      };
      disk: { totalBytes: number; availableBytes: number; totalLabel: string; availableLabel: string } | null;
    }>('/api/v1/admin/media/storage'),
  getAdminUsers: (params?: {
    q?: string;
    role?: string;
    status?: string;
    verificationStatus?: string;
    limit?: number;
    offset?: number;
  }) =>
    apiFetch<{
      users: AdminUserSummary[];
      total?: number;
      totalCount: number;
      hasMore: boolean;
      nextOffset: number | null;
    }>(`/api/v1/admin/users${buildQuery(params)}`),
  suspendUser: (userId: string, reason?: string) =>
    apiFetch<{ user: AdminUserSummary; auditEntry: AuditLog }>(
      `/api/v1/admin/users/${encodeURIComponent(userId)}/suspend`,
      {
        method: 'POST',
        body: JSON.stringify({ reason }),
      }
    ),
  reactivateUser: (userId: string, reason?: string) =>
    apiFetch<{ user: AdminUserSummary; auditEntry: AuditLog }>(
      `/api/v1/admin/users/${encodeURIComponent(userId)}/reactivate`,
      {
        method: 'POST',
        body: JSON.stringify({ reason }),
      }
    ),
  changeUserRole: (userId: string, role: UserRole) =>
    apiFetch<{ user: AdminUserSummary; auditEntry: AuditLog; seller?: SellerProfile }>(
      `/api/v1/admin/users/${encodeURIComponent(userId)}/role`,
      {
        method: 'POST',
        body: JSON.stringify({ role }),
      }
    ),
  getAdminSellers: (params?: {
    status?: string;
    q?: string;
    limit?: number;
    offset?: number;
  }) =>
    apiFetch<{
      sellers: AdminUserSummary[];
      totalCount: number;
      hasMore: boolean;
      nextOffset: number | null;
    }>(`/api/v1/admin/sellers${buildQuery(params)}`),
  reviewSellerVerification: (
    userId: string,
    status: SellerVerificationStatus,
    reason?: string
  ) =>
    apiFetch<{ user: AdminUserSummary; seller: SellerProfile; auditEntry: AuditLog }>(
      `/api/v1/admin/sellers/${encodeURIComponent(userId)}/verification`,
      {
        method: 'POST',
        body: JSON.stringify({ status, reason }),
      }
    ),
  getAdminReports: (params?: {
    status?: string;
    targetType?: string;
    q?: string;
    limit?: number;
    offset?: number;
  }) =>
    apiFetch<{
      reports: AdminReportItem[];
      totalCount: number;
      hasMore: boolean;
      nextOffset: number | null;
    }>(`/api/v1/admin/reports${buildQuery(params)}`),
  resolveReport: (reportId: string, status: 'resolved' | 'dismissed', note?: string) =>
    apiFetch<{ report: AdminReportItem }>(
      `/api/v1/admin/reports/${encodeURIComponent(reportId)}/resolve`,
      {
        method: 'POST',
        body: JSON.stringify({ status, note }),
      }
    ),
  getAdminComments: (params?: {
    q?: string;
    listingId?: string;
    limit?: number;
    offset?: number;
  }) =>
    apiFetch<{
      comments: AdminCommentItem[];
      totalCount: number;
      hasMore: boolean;
      nextOffset: number | null;
    }>(`/api/v1/admin/comments${buildQuery(params)}`),
  getAdminAuditLogs: (params?: {
    targetType?: string;
    q?: string;
    limit?: number;
    offset?: number;
  }) =>
    apiFetch<{
      auditLogs: AuditLog[];
      totalCount: number;
      hasMore: boolean;
      nextOffset: number | null;
    }>(`/api/v1/admin/audit-logs${buildQuery(params)}`),
  getAdminCommissions: (params?: {
    status?: string;
    kind?: string;
    q?: string;
    limit?: number;
    offset?: number;
  }) =>
    apiFetch<{
      settings: CommissionSettings;
      summary: CommissionAdminSummary;
      records: CommissionRecord[];
      totalCount: number;
      hasMore: boolean;
      nextOffset: number | null;
    }>(`/api/v1/admin/commissions${buildQuery(params)}`),
  updateCommissionSettings: (
    payload: Partial<CommissionSettings> & { effectiveAt?: string; note?: string }
  ) =>
    apiFetch<{
      settings: CommissionSettings;
      auditEntry?: AuditLog;
      version?: { id: string; effectiveAt: string; scheduled?: boolean };
      scheduled?: boolean;
    }>('/api/v1/admin/commission-settings', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  listCommissionSettingsVersions: () =>
    apiFetch<{ versions: Array<{ id: string; effectiveAt: string; note: string }> }>(
      '/api/v1/admin/commission-settings/versions'
    ),
  previewCommissionSettings: (payload: Partial<CommissionSettings>) =>
    apiFetch<{
      changedFields: string[];
      current: CommissionSettings;
      proposed: CommissionSettings;
    }>('/api/v1/admin/commission-settings/preview', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getPublicSubscriptionPlans: () =>
    apiFetch<{ plans: Array<Record<string, unknown>> }>('/api/v1/subscription-plans'),
  getAdminSubscriptionPlans: () =>
    apiFetch<{ plans: Array<Record<string, unknown>> }>('/api/v1/admin/subscription-plans'),
  updateAdminSubscriptionPlan: (plan: Record<string, unknown>) =>
    apiFetch<{ plans: Array<Record<string, unknown>> }>('/api/v1/admin/subscription-plans', {
      method: 'PATCH',
      body: JSON.stringify({ plan }),
    }),
  reviewCommissionRecord: (
    recordId: string,
    status: 'approved' | 'rejected',
    note?: string
  ) =>
    apiFetch<{ commissionRecord: CommissionRecord; listing?: Listing; auditEntry: AuditLog }>(
      `/api/v1/admin/commissions/${encodeURIComponent(recordId)}/review`,
      {
        method: 'POST',
        body: JSON.stringify({ status, note }),
      }
    ),
  getAdminInquiries: (params?: {
    status?: string;
    kind?: string;
    q?: string;
    limit?: number;
    offset?: number;
  }) =>
    apiFetch<{
      inquiries: AdminInquiryItem[];
      summary: {
        total: number;
        newCount: number;
        inProgressCount: number;
        resolvedCount: number;
      };
      totalCount: number;
      hasMore: boolean;
      nextOffset: number | null;
    }>(`/api/v1/admin/inquiries${buildQuery(params)}`),
  updateAdminInquiry: (
    referenceId: string,
    payload: { status: InquiryStatus; adminNote?: string }
  ) =>
    apiFetch<{ ok: boolean; inquiry: AdminInquiryItem }>(
      `/api/v1/admin/inquiries/${encodeURIComponent(referenceId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    ),
  approveListing: (listingId: string) =>
    apiFetch<{ listing: Listing }>(
      `/api/v1/admin/listings/${encodeURIComponent(listingId)}/approve`,
      { method: 'POST' }
    ),
  rejectListing: (listingId: string, reason: string) =>
    apiFetch<{ listing: Listing }>(
      `/api/v1/admin/listings/${encodeURIComponent(listingId)}/reject`,
      {
        method: 'POST',
        body: JSON.stringify({ reason }),
      }
    ),
  adminUpdateListing: (listingId: string, payload: Record<string, unknown>) =>
    apiFetch<{ listing: Listing; auditEntry: AuditLog }>(
      `/api/v1/admin/listings/${encodeURIComponent(listingId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    ),
  adminDeleteListing: (listingId: string) =>
    apiFetch<{ ok: boolean; auditEntry: AuditLog }>(
      `/api/v1/admin/listings/${encodeURIComponent(listingId)}`,
      { method: 'DELETE' }
    ),
  autoCategorizeListings: (payload: { listingId?: string; subCategoryId?: string } = {}) =>
    apiFetch<{ updatedCount: number }>('/api/v1/admin/listings/auto-categorize', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  createBreed: (payload: {
    name: string;
    categoryId: string;
    origin: string;
    summary: string;
    avgWeightKg: string;
    priceRangeSar: string;
  }) =>
    apiFetch<{ breed: Breed }>('/api/v1/admin/breeds', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateBreed: (id: string, payload: Partial<Breed>) =>
    apiFetch<{ breed: Breed }>(`/api/v1/admin/breeds/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteBreed: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/v1/admin/breeds/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  createSubCategory: (payload: {
    name: string;
    parentId: string;
    description: string;
    keywords: string;
  }) =>
    apiFetch<{ category: Category }>('/api/v1/admin/categories', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateSubCategory: (
    id: string,
    payload: {
      name: string;
      parentId: string;
      description: string;
      keywords: string;
    }
  ) =>
    apiFetch<{ category: Category }>(`/api/v1/admin/categories/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteSubCategory: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/v1/admin/categories/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  createIndicativePrice: (payload: Partial<IndicativePrice>) =>
    apiFetch<{ price: IndicativePrice }>('/api/v1/admin/prices', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateIndicativePrice: (id: string, payload: Partial<IndicativePrice>) =>
    apiFetch<{ price: IndicativePrice }>(`/api/v1/admin/prices/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteIndicativePrice: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/v1/admin/prices/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  createFaq: (payload: Partial<FAQ>) =>
    apiFetch<{ faq: FAQ }>('/api/v1/admin/faqs', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateFaq: (id: string, payload: Partial<FAQ>) =>
    apiFetch<{ faq: FAQ }>(`/api/v1/admin/faqs/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteFaq: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/v1/admin/faqs/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  updateSiteCustomization: (payload: SiteCustomizationConfig) =>
    apiFetch<{ siteCustomization: SiteCustomizationConfig }>('/api/v1/admin/site-customization', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  resetSiteCustomization: (scope = 'all') =>
    apiFetch<{ siteCustomization: SiteCustomizationConfig }>(
      '/api/v1/admin/site-customization/reset',
      {
        method: 'POST',
        body: JSON.stringify({ scope }),
      }
    ),

  // AI Assistant APIs
  getAiStatus: () => apiFetch<AiStatusResponse>('/api/v1/ai/status'),
  getAiConversations: (q?: string) =>
    apiFetch<{ conversations: AiConversationSummary[] }>(
      `/api/v1/ai/conversations${buildQuery({ q })}`
    ),
  getAiConversation: (id: string) =>
    apiFetch<{ conversation: AiConversationDetail }>(
      `/api/v1/ai/conversations/${encodeURIComponent(id)}`
    ),
  renameAiConversation: (id: string, title: string) =>
    apiFetch<{ conversation: AiConversationSummary }>(
      `/api/v1/ai/conversations/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ title }),
      }
    ),
  deleteAiConversation: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/v1/ai/conversations/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  sendAiFeedback: (conversationId: string, messageId: string, feedback: AiFeedbackValue) =>
    apiFetch<{ ok: boolean; feedback: AiFeedbackValue }>('/api/v1/ai/feedback', {
      method: 'POST',
      body: JSON.stringify({ conversationId, messageId, feedback }),
    }),
  uploadAiAttachment: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return apiFetch<{ attachment: AiAttachmentMeta }>('/api/v1/ai/attachments', {
      method: 'POST',
      body: form,
    });
  },
  deleteAiAttachment: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/v1/ai/attachments/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  transcribeAiAudio: (audioBlob: Blob, locale: 'ar' | 'en' = 'ar') => {
    const form = new FormData();
    const ext = audioBlob.type.includes('webm')
      ? 'webm'
      : audioBlob.type.includes('mp4')
      ? 'mp4'
      : audioBlob.type.includes('ogg')
      ? 'ogg'
      : 'wav';
    form.append('file', audioBlob, `voice-input.${ext}`);
    return apiFetch<{ text: string }>(`/api/v1/ai/transcribe?locale=${encodeURIComponent(locale)}`, {
      method: 'POST',
      headers: {
        'x-ai-locale': locale,
      },
      body: form,
    });
  },
  synthesizeAiSpeech: (text: string, locale: 'ar' | 'en' = 'ar', signal?: AbortSignal) =>
    apiFetch<{ audioBase64: string; mimeType: string }>('/api/v1/ai/tts', {
      method: 'POST',
      signal,
      body: JSON.stringify({ text, locale }),
    }),
  streamAiChat: async (
    payload: {
      message: string;
      history?: AiChatHistoryItem[];
      conversationId?: string | null;
      attachmentIds?: string[];
      pageContext?: AiPageContext | null;
      locale?: 'ar' | 'en';
      regenerate?: boolean;
    },
    callbacks: {
      signal?: AbortSignal;
      onMeta?: (meta: { cards?: AiListingCard[]; stats?: AiMarketStats | null }) => void;
      onDelta?: (chunkText: string) => void;
    } = {}
  ): Promise<AiChatResponse> => {
    const headers = new Headers({
      Accept: 'text/event-stream, application/json',
      'Content-Type': 'application/json',
    });
    if (csrfToken) {
      headers.set('x-csrf-token', csrfToken);
    }

    const res = await fetch('/api/v1/ai/chat/stream', {
      method: 'POST',
      credentials: 'include',
      headers,
      signal: callbacks.signal,
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      throw await parseErrorResponse(res);
    }

    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json') || !res.body) {
      const json = (await res.json()) as AiChatResponse;
      return json;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';
    let finalResponse: AiChatResponse | null = null;
    let accumulatedReply = '';

    const processEventBlock = (rawBlock: string) => {
      const lines = rawBlock.split(/\r?\n/);
      let eventName = 'message';
      const dataLines: string[] = [];

      for (const line of lines) {
        if (!line || line.startsWith(':')) continue;
        if (line.startsWith('event:')) {
          eventName = line.slice(6).trim();
        } else if (line.startsWith('data:')) {
          dataLines.push(line.slice(5).trimStart());
        }
      }

      if (dataLines.length === 0) return;
      const dataRaw = dataLines.join('\n');
      let parsed: any;
      try {
        parsed = JSON.parse(dataRaw);
      } catch {
        return;
      }

      if (eventName === 'meta') {
        callbacks.onMeta?.(parsed);
      } else if (eventName === 'delta') {
        const chunk = typeof parsed?.text === 'string' ? parsed.text : '';
        if (chunk) {
          accumulatedReply += chunk;
          callbacks.onDelta?.(chunk);
        }
      } else if (eventName === 'done') {
        finalResponse = parsed as AiChatResponse;
      } else if (eventName === 'error') {
        throw new ApiError(
          typeof parsed?.error === 'string'
            ? parsed.error
            : 'حدث خطأ غير متوقع أثناء المحادثة.',
          typeof parsed?.status === 'number' ? parsed.status : 500,
          typeof parsed?.code === 'string' ? parsed.code : 'ai_stream_error',
          typeof parsed?.retryAfterSeconds === 'number' ? parsed.retryAfterSeconds : undefined
        );
      }
    };

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        let boundaryIdx = buffer.search(/\r?\n\r?\n/);
        while (boundaryIdx !== -1) {
          const match = /\r?\n\r?\n/.exec(buffer.slice(boundaryIdx));
          const sepLen = match ? match[0].length : 2;
          const block = buffer.slice(0, boundaryIdx);
          buffer = buffer.slice(boundaryIdx + sepLen);
          if (block.trim()) {
            processEventBlock(block);
          }
          boundaryIdx = buffer.search(/\r?\n\r?\n/);
        }
      }
      buffer += decoder.decode();
      if (buffer.trim()) {
        processEventBlock(buffer);
      }
    } finally {
      reader.releaseLock();
    }

    if (finalResponse) {
      return finalResponse;
    }

    throw new ApiError(
      accumulatedReply ? 'انقطع البث قبل اكتمال الرد.' : 'تعذر إتمام الاتصال بالمساعد الذكي.',
      502,
      'incomplete_stream'
    );
  },

  adminAiStatus: () =>
    apiFetch<{ enabled: boolean; provider: string; scope: string }>('/api/v1/admin/ai/status'),
  adminAiAnalytics: (query?: import('../types/marketplace').AdminPeriodQuery) =>
    apiFetch<{ snapshot: import('../types/marketplace').AdminAnalyticsSnapshot }>(
      `/api/v1/admin/ai/analytics${buildQuery({
        period: query?.period ?? query?.preset,
        preset: query?.preset,
        compare: query?.compare,
      })}`
    ),
  adminAiBrief: (query?: import('../types/marketplace').AdminPeriodQuery) =>
    apiFetch<{ brief: import('../types/marketplace').AdminExecutiveBrief }>('/api/v1/admin/ai/brief', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        period: query?.period ?? query?.preset ?? 'today',
        preset: query?.preset,
        compare: query?.compare,
      }),
    }),
  adminAiListConversations: () =>
    apiFetch<{ conversations: import('../types/marketplace').AdminAiConversationSummary[] }>(
      '/api/v1/admin/ai/conversations'
    ),
  adminAiGetConversation: (id: string) =>
    apiFetch<{ conversation: import('../types/marketplace').AdminAiConversationDetail }>(
      `/api/v1/admin/ai/conversations/${encodeURIComponent(id)}`
    ),
  adminAiCreateConversation: (title?: string) =>
    apiFetch<{ conversation: import('../types/marketplace').AdminAiConversationDetail }>(
      '/api/v1/admin/ai/conversations',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title }),
      }
    ),
  adminAiDeleteConversation: (id: string) =>
    apiFetch<{ deleted: boolean }>(`/api/v1/admin/ai/conversations/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  adminAiChat: (payload: {
    message: string;
    history?: Array<{ role: 'user' | 'assistant'; content: string }>;
    locale?: 'ar' | 'en';
    conversationId?: string | null;
    period?: import('../types/marketplace').AdminPeriodQuery['period'];
    preset?: import('../types/marketplace').AdminPeriodPreset;
    compare?: 'previous_period';
  }) =>
    apiFetch<import('../types/marketplace').AdminAiChatResponse>('/api/v1/admin/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  adminReportsCapabilities: () =>
    apiFetch<{ capabilities: import('../types/marketplace').AdminReportCapabilities }>(
      '/api/v1/admin/reports/capabilities'
    ),
  adminReportsPreviewIntent: (body: Record<string, unknown>) =>
    apiFetch<{ preview: import('../types/marketplace').AdminReportIntentPreview }>(
      '/api/v1/admin/reports/intent/preview',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }
    ),
  adminReportsListJobs: () =>
    apiFetch<{ jobs: import('../types/marketplace').AdminReportJobSummary[] }>(
      '/api/v1/admin/reports/jobs'
    ),
  adminReportsCreateJob: (body: {
    reportType: import('../types/marketplace').AdminReportTypeId;
    format: import('../types/marketplace').AdminReportFormat;
    locale: 'ar' | 'en';
    confirmed: boolean;
    preset?: import('../types/marketplace').AdminPeriodPreset;
    period?: string;
    compare?: 'previous_period';
    customSectionIds?: string[];
    idempotencyKey?: string;
    includeNarrative?: boolean;
  }) =>
    apiFetch<{ job: import('../types/marketplace').AdminReportJobDetail }>('/api/v1/admin/reports/jobs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  adminReportsGetJob: (id: string) =>
    apiFetch<{ job: import('../types/marketplace').AdminReportJobDetail }>(
      `/api/v1/admin/reports/jobs/${encodeURIComponent(id)}`
    ),
  adminReportsDeleteJob: (id: string) =>
    apiFetch<{ deleted: boolean }>(`/api/v1/admin/reports/jobs/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  adminReportsDownloadUrl: (id: string, format: import('../types/marketplace').AdminReportFormat) =>
    `/api/v1/admin/reports/jobs/${encodeURIComponent(id)}/download?format=${format}`,
  adminReportSchedulesList: () =>
    apiFetch<{ schedules: import('../types/marketplace').AdminReportScheduleSummary[] }>(
      '/api/v1/admin/reports/schedules'
    ),
  adminReportSchedulesCreate: (body: Record<string, unknown>) =>
    apiFetch<{ schedule: import('../types/marketplace').AdminReportScheduleSummary }>(
      '/api/v1/admin/reports/schedules',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }
    ),
  adminReportSchedulesRunNow: (id: string, confirmed: boolean) =>
    apiFetch<Record<string, unknown>>(`/api/v1/admin/reports/schedules/${encodeURIComponent(id)}/run-now`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirmed }),
    }),
  adminReportScheduleNotifications: () =>
    apiFetch<{ notifications: Array<{ id: string; titleAr: string; titleEn: string; href: string; readAt: string | null }> }>(
      '/api/v1/admin/reports/schedule-notifications'
    ),
  adminMonitoringOverview: () =>
    apiFetch<{ overview: import('../types/marketplace').AdminMonitoringOverview }>(
      '/api/v1/admin/monitoring/overview'
    ),
  adminMonitoringRules: () =>
    apiFetch<{ rules: import('../types/marketplace').AdminMonitoringRuleDefinition[] }>(
      '/api/v1/admin/monitoring/rules'
    ),
  adminMonitoringAlerts: () =>
    apiFetch<{ alerts: import('../types/marketplace').AdminMonitoringAlertSummary[] }>(
      '/api/v1/admin/monitoring/alerts'
    ),
  adminMonitoringEvaluate: () =>
    apiFetch<{ raised: number }>('/api/v1/admin/monitoring/evaluate', { method: 'POST' }),
  adminMonitoringAcknowledge: (id: string) =>
    apiFetch<{ alert: unknown }>(`/api/v1/admin/monitoring/alerts/${encodeURIComponent(id)}/acknowledge`, {
      method: 'POST',
    }),
  adminMonitoringNotifications: () =>
    apiFetch<{ notifications: import('../types/marketplace').AdminMonitoringNotification[] }>(
      '/api/v1/admin/monitoring/notifications'
    ),
  adminDecisionOverview: () =>
    apiFetch<{ overview: import('../types/marketplace').AdminDecisionOverview }>('/api/v1/admin/decision/overview'),
  adminDecisionMetrics: () =>
    apiFetch<{ metrics: import('../types/marketplace').AdminDecisionMetricReading[] }>('/api/v1/admin/decision/metrics'),
  adminDecisionInsights: () =>
    apiFetch<{ insights: import('../types/marketplace').AdminDecisionInsight[] }>('/api/v1/admin/decision/insights'),
  adminDecisionPriorities: () =>
    apiFetch<{ priorities: import('../types/marketplace').AdminDecisionPriority[] }>('/api/v1/admin/decision/priorities'),
  adminDecisionForecast: () =>
    apiFetch<{ forecast: import('../types/marketplace').AdminDecisionForecast }>('/api/v1/admin/decision/forecast'),
  adminDecisionScenarioPreview: (body: { sales: unknown[] }) =>
    apiFetch<{ preview: import('../types/marketplace').AdminDecisionScenarioPreview }>(
      '/api/v1/admin/decision/scenarios/preview',
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
    ),
};

import crypto from 'node:crypto';
import { phoneToWhatsappDigits } from '../../src/lib/phone-e164';
import type { AppConfig } from '../config';
import {
  applySellerVerificationDecision,
  applyUserReactivation,
  applyUserSuspension,
  buildAdminOverview,
  createAuditLogEntry,
  filterAdminUsers,
  normalizeReportRecord,
  paginateAdminItems,
  resolveSellerVerificationStatus,
  toAdminReportItem,
  toAdminUserSummary,
  validateAdminNote,
  type AdminReviewItem,
} from '../admin';
import {
  buildSellerProfile,
  createGoogleIdentityRecord,
  createUserRecord,
} from '../auth/accounts';
import type { VerifiedGoogleClaims } from '../auth/google';
import type { VerifiedFacebookClaims } from '../auth/facebook';
import { DEMO_USER_IDS } from '../auth/migrate';
import { normalizeUsername } from '../auth/username';
import {
  canAccessConversation,
  canChangeUserRole,
  canDeleteComment,
  canEditComment,
  canEditListing,
  canLikeListing,
  canReplyToListingComment,
  canRespondToOffer,
  canViewListing,
  canViewListingComments,
  computeListingOfferSummary,
  isAdmin,
  toPublicListingBid,
  visibleConversations,
  visibleOffers,
} from '../auth/policy';
import { toPublicSeller, toSelfUser } from '../auth/serialize';
import { SessionManager, type SessionRecord } from '../auth/sessions';
import type { Credential } from '../auth/types';
import {
  isDuplicateRecentComment,
  normalizeAndValidateCommentBody,
  paginateListingThreads,
  toPublicComment,
  type CommentRecord,
} from '../comments';
import { toUserConversation } from '../conversations';
import {
  type CreateNotificationInput,
  IMG,
  inferSubCategoryId,
  loadStore,
  RepositoryError,
  type StoreData,
  type StorePaths,
} from '../domain/marketplace';
import {
  applyListingLikeMutation,
  attachLikesCountToListing,
  getListingLikesCount,
  getUserLikedListingIds,
  hasUserLikedListing,
  type LikeAction,
  recordLikeNotification,
  shouldSendLikeNotification,
} from '../likes';
import {
  cleanupOrphanedDraftMediaAsync,
  extractMediaIdFromUrl,
  MediaUploadError,
  resolveListingMedia,
  type MediaAsset,
} from '../media';
import {
  resolveAdapterFromTarget,
  resolveAssetObjectRef,
  type MediaStorageAdapter,
} from '../mediaStorage';
import { appendAuditArchive, StorePersister } from '../storage';
import {
  INPUT_LIMITS,
  parseAndValidateKeywords,
  parseFinitePositiveNumber,
  parsePositiveInteger,
  validateCategoryParentAssignment,
  validateOptionalText,
  validateRequiredText,
} from '../validation';
import {
  listingMatchesCity,
  listingMatchesSearchQuery,
  sortListingsDeterministic,
  type ValidatedListingQuery,
} from '../../src/lib/listing-search';
import { hasMaterialListingChanges, validateExpectedPriceRule } from '../../src/lib/listing-validation';
import {
  buildCommissionAdminSummary,
  calculateCommissionAmount,
  createDefaultCommissionSettings,
  evaluateSellerCommissionEligibility,
  isValidSaudiIban,
  normalizeSaudiIban,
  roundCurrencySar,
  type CommissionEligibility,
  type CommissionRecord,
  type CommissionSettings,
} from '../../src/lib/commission';
import type { MarketplaceRepository, PaginatedListingsResult } from './types';
import {
  applyCommissionSettingsUpdate,
  getSubscriptionPlansStore,
  listCommissionVersions,
  previewCommissionSettingsChange,
  publicSubscriptionPlans,
  upsertSubscriptionPlan,
} from './financialAdminRepository';
import { materializeCommissionSettings } from '../financial/commissionSettingsVersions';
import {
  assertCanPublishListing,
  assertFeaturedCreditAvailable,
  countFeaturedCreditsUsedThisMonthJson,
} from '../financial/subscriptionPlans';
import {
  executeSiteSearch,
  type SiteSearchResult,
} from '../siteSearch';
import { computeSaleCommissionOutcome } from '../financial/commissionOutcome';
import {
  assertSaleStatusNotSetViaOwnerPatch,
  listingUnitPriceSar,
  resolveSaleAmountSar,
  resolveSoldViaPlatform,
} from '../financial/saleCompletion';

function toPublicListingRecord<T extends { id: string; viewsCount?: number }>(
  listing: T,
  likes: Record<string, string[]> | undefined,
  priceOffers: any[] = []
): T & {
  likesCount: number;
  viewsCount: number;
  highestBid: number | null;
  bidsCount: number;
  acceptedBidId: string | null;
} {
  const listingOffers = (priceOffers || []).filter((o) => o.listingId === listing.id);
  const summary = computeListingOfferSummary(listingOffers);
  return {
    ...attachLikesCountToListing(listing, likes),
    viewsCount: Math.max(0, Number(listing.viewsCount) || 0),
    highestBid: summary.highestBid,
    bidsCount: summary.bidsCount,
    acceptedBidId: summary.acceptedBidId,
  };
}

function collectCandidateMediaIds(imageInputs: unknown, videoInput: unknown): string[] {
  const ids: string[] = [];
  if (Array.isArray(imageInputs)) {
    for (const entry of imageInputs) {
      const rawUrl =
        typeof entry === 'string'
          ? entry.trim()
          : typeof (entry as any)?.url === 'string'
          ? String((entry as any).url).trim()
          : '';
      const rawMediaId =
        typeof (entry as any)?.mediaId === 'string'
          ? String((entry as any).mediaId).trim()
          : extractMediaIdFromUrl(rawUrl);
      if (rawMediaId) ids.push(rawMediaId);
    }
  }
  if (videoInput !== undefined && videoInput !== null && videoInput !== '') {
    const rawVideoId =
      typeof videoInput === 'string'
        ? extractMediaIdFromUrl(videoInput) || videoInput.trim()
        : typeof (videoInput as any)?.mediaId === 'string'
        ? String((videoInput as any).mediaId).trim()
        : typeof (videoInput as any)?.url === 'string'
        ? extractMediaIdFromUrl(String((videoInput as any).url))
        : null;
    if (rawVideoId) ids.push(rawVideoId);
  }
  return ids;
}

export class JsonMarketplaceRepository implements MarketplaceRepository {
  public readonly backend = 'json' as const;
  private store: StoreData;
  private readonly persister: StorePersister<StoreData>;
  public readonly sessions: SessionManager;

  constructor(
    private readonly config: AppConfig,
    private readonly paths: StorePaths,
    onSessionsRevoked?: (ids: string[]) => void
  ) {
    this.persister = new StorePersister<StoreData>(paths.dataDir, paths.storePath, 200);
    this.store = loadStore(paths);
    this.sessions = new SessionManager({
      getSessions: () => this.store.sessions,
      setSessions: (list) => {
        this.store.sessions = list;
      },
      persist: () => this.saveImmediate(),
      persistTouch: () => this.scheduleTouchSave(),
      idleMs: config.sessionIdleMs,
      absoluteMs: config.sessionAbsoluteMs,
      maxPerUser: config.maxSessionsPerUser,
      onRevoked: onSessionsRevoked,
    });
  }

  private enforceRetention() {
    if (
      this.config.auditLogMaxActive > 0 &&
      Array.isArray(this.store.auditLogs) &&
      this.store.auditLogs.length > this.config.auditLogMaxActive
    ) {
      const overflow = this.store.auditLogs.slice(this.config.auditLogMaxActive);
      try {
        appendAuditArchive(this.paths.dataDir, overflow.slice().reverse());
        this.store.auditLogs = this.store.auditLogs.slice(0, this.config.auditLogMaxActive);
      } catch (err) {
        console.error('Failed to archive overflowing audit logs; keeping active entries intact:', err);
      }
    }
  }

  public saveImmediate() {
    this.enforceRetention();
    this.persister.saveImmediate(this.store);
  }

  public scheduleTouchSave() {
    this.persister.scheduleSave(() => this.store);
  }

  public getRawJsonStore(): StoreData {
    return this.store;
  }

  public flush(): boolean {
    this.enforceRetention();
    return this.persister.flushSync(() => this.store);
  }

  async healthCheck(): Promise<boolean> {
    return true;
  }

  async close(): Promise<void> {
    this.flush();
  }

  private isUserSuspended(userId: string): boolean {
    const user = this.store.users.find((u) => u.id === userId);
    return Boolean(!user || user.status === 'suspended');
  }

  private isSellerContactAvailable(seller: any): boolean {
    const sellerUser = this.store.users.find((u) => u.id === seller?.userId);
    if (!sellerUser || sellerUser.status === 'suspended') return false;
    return Boolean(seller?.phone || seller?.whatsapp || sellerUser.phone);
  }

  private hasSellerInteraction(viewerId: string, sellerId: string): boolean {
    const hasConversationMessage = (this.store.conversations || []).some(
      (c) =>
        c.sellerId === sellerId &&
        c.buyerId === viewerId &&
        Array.isArray(c.messages) &&
        c.messages.length > 0
    );
    if (hasConversationMessage) return true;
    return (this.store.priceOffers || []).some(
      (o) => o.sellerId === sellerId && o.buyerId === viewerId
    );
  }

  private createNotificationRecord(input: CreateNotificationInput) {
    const item = {
      id: `ntf_${crypto.randomUUID().slice(0, 8)}`,
      userId: input.userId,
      type: input.type,
      title: input.title,
      body: input.body,
      listingId: input.listingId,
      conversationId: input.conversationId,
      commentId: input.commentId,
      read: false,
      createdAt: new Date().toISOString(),
    };
    this.store.notifications = this.store.notifications || [];
    this.store.notifications.unshift(item);

    if (this.config.maxReadNotificationsPerUser > 0) {
      let readSeen = 0;
      this.store.notifications = this.store.notifications.filter((n) => {
        if (n.userId !== input.userId || !n.read) return true;
        readSeen += 1;
        return readSeen <= this.config.maxReadNotificationsPerUser;
      });
    }
    return item;
  }

  private getCommissionSettingsInternal(): CommissionSettings {
    this.materializeScheduledCommissionSettingsIfDue();
    const defaults = createDefaultCommissionSettings();
    return { ...defaults, ...(this.store.commissionSettings || {}) };
  }

  private materializeScheduledCommissionSettingsIfDue() {
    if (!this.store.commissionSettingsVersions?.length) return;
    const defaults = createDefaultCommissionSettings();
    const base = { ...defaults, ...(this.store.commissionSettings || {}) };
    const { settings, versions } = materializeCommissionSettings(
      base,
      this.store.commissionSettingsVersions
    );
    if (settings.updatedAt !== base.updatedAt) {
      this.store.commissionSettings = settings;
      this.store.commissionSettingsVersions = versions;
    }
  }

  private getSellerPlatformSalesCount(sellerId: string): number {
    return (this.store.commissionRecords || []).filter(
      (r) => r.sellerId === sellerId && r.kind === 'sale_commission' && r.soldViaPlatform
    ).length;
  }

  private getCommissionEligibilityForUser(user: any): CommissionEligibility {
    const settings = this.getCommissionSettingsInternal();
    const priorSales = this.getSellerPlatformSalesCount(user.id);
    return evaluateSellerCommissionEligibility({
      settings,
      userCreatedAt: user.createdAt,
      priorPlatformSalesCount: priorSales,
    });
  }

  private notifyActiveAdmins(
    excludeUserId: string | null,
    input: Omit<CreateNotificationInput, 'userId'>
  ): Array<{ userId: string; notification: any }> {
    const created: Array<{ userId: string; notification: any }> = [];
    for (const u of this.store.users || []) {
      if (u.role === 'admin' && u.status === 'active' && u.id !== excludeUserId) {
        const ntf = this.createNotificationRecord({ ...input, userId: u.id });
        created.push({ userId: u.id, notification: ntf });
      }
    }
    return created;
  }

  private markConversationMessageNotificationsReadInternal(
    userId: string,
    conversationId: string
  ): boolean {
    let changed = false;
    for (const ntf of this.store.notifications || []) {
      if (
        ntf.userId === userId &&
        ntf.type === 'new_message' &&
        ntf.conversationId === conversationId &&
        !ntf.read
      ) {
        ntf.read = true;
        changed = true;
      }
    }
    return changed;
  }

  // ---- Auth & sessions ----

  async findUserById(userId: string) {
    return this.store.users.find((u) => u.id === userId);
  }

  async findUserByPhone(phone: string) {
    const { phoneLookupKeys } = await import('../auth/phone');
    const keys = phoneLookupKeys(phone);
    for (const key of keys) {
      const found = this.store.users.find((u) => u.phone === key);
      if (found) return found;
    }
    return undefined;
  }

  async findUserByEmail(email: string) {
    const emailLower = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (!emailLower) return undefined;
    return this.store.users.find(
      (u) => typeof u.email === 'string' && u.email.trim().toLowerCase() === emailLower
    );
  }

  async findUserByUsername(username: string) {
    const key = normalizeUsername(username);
    if (!key) return undefined;
    return this.store.users.find(
      (u) => typeof u.username === 'string' && normalizeUsername(u.username) === key
    );
  }

  async getCredential(userId: string): Promise<Credential | undefined> {
    return this.store.credentials.find((c) => c.userId === userId);
  }

  async updateCredential(userId: string, passwordHash: string): Promise<void> {
    const existing = this.store.credentials.find((c) => c.userId === userId);
    const nowIso = new Date().toISOString();
    if (existing) {
      existing.passwordHash = passwordHash;
      existing.updatedAt = nowIso;
    } else {
      this.store.credentials.push({ userId, passwordHash, updatedAt: nowIso });
    }
    this.saveImmediate();
  }

  async registerUser(params: {
    name: string;
    phone: string;
    email?: string | null;
    role: 'buyer' | 'seller';
    passwordHash: string;
  }) {
    const existingPhone = await this.findUserByPhone(params.phone);
    if (existingPhone) {
      throw new RepositoryError(409, 'رقم الجوال مسجل مسبقاً، سجّل الدخول بدلاً من ذلك', 'phone_exists');
    }
    const cleanEmail =
      typeof params.email === 'string' && params.email.trim()
        ? params.email.trim().toLowerCase().slice(0, 255)
        : undefined;
    if (
      cleanEmail &&
      this.store.users.some(
        (u) => typeof u.email === 'string' && u.email.trim().toLowerCase() === cleanEmail
      )
    ) {
      throw new RepositoryError(
        409,
        'البريد الإلكتروني مسجل مسبقاً، سجّل الدخول بدلاً من ذلك',
        'email_exists'
      );
    }
    const user = createUserRecord({
      name: params.name,
      phone: params.phone,
      ...(cleanEmail ? { email: cleanEmail } : {}),
      role: params.role,
    });
    this.store.users.push(user);
    let seller: any | undefined;
    if (params.role === 'seller') {
      seller = buildSellerProfile(user);
      this.store.sellers.push(seller);
    }
    this.store.credentials.push({
      userId: user.id,
      passwordHash: params.passwordHash,
      updatedAt: new Date().toISOString(),
    });
    this.saveImmediate();
    return { user, seller };
  }

  async getUserAuthMeta(
    userId: string
  ): Promise<{ googleLinked: boolean; facebookLinked: boolean; hasPassword: boolean }> {
    const identities = this.store.googleIdentities || [];
    const googleLinked = identities.some((g) => g.userId === userId && g.provider === 'google');
    const facebookLinked = identities.some((g) => g.userId === userId && g.provider === 'facebook');
    const hasPassword = (this.store.credentials || []).some((c) => c.userId === userId);
    return { googleLinked, facebookLinked, hasPassword };
  }

  async findUserByGoogleSubject(subject: string) {
    const identity = (this.store.googleIdentities || []).find(
      (g) => g.provider === 'google' && g.subject === subject
    );
    if (!identity) return undefined;
    return this.store.users.find((u) => u.id === identity.userId);
  }

  async findUserByFacebookSubject(subject: string) {
    const identity = (this.store.googleIdentities || []).find(
      (g) => g.provider === 'facebook' && g.subject === subject
    );
    if (!identity) return undefined;
    return this.store.users.find((u) => u.id === identity.userId);
  }

  async authenticateWithGoogle(params: {
    claims: VerifiedGoogleClaims;
    role?: 'buyer' | 'seller';
    mode?: 'login' | 'register';
  }) {
    this.store.googleIdentities = this.store.googleIdentities || [];
    const existingIdentity = this.store.googleIdentities.find(
      (g) => g.provider === 'google' && g.subject === params.claims.sub
    );

    if (existingIdentity) {
      const user = this.store.users.find((u) => u.id === existingIdentity.userId);
      if (!user) {
        throw new RepositoryError(404, 'الحساب المرتبط بهوية Google غير موجود', 'linked_user_missing');
      }
      existingIdentity.email = params.claims.email;
      existingIdentity.emailVerified = params.claims.emailVerified;
      existingIdentity.name = params.claims.name;
      existingIdentity.pictureUrl = params.claims.picture || null;
      existingIdentity.updatedAt = new Date().toISOString();
      this.saveImmediate();
      const meta = await this.getUserAuthMeta(user.id);
      return { user, isNewUser: false, ...meta };
    }

    const emailLower = params.claims.email.trim().toLowerCase();
    const matchingEmailUser = this.store.users.find(
      (u) => typeof u.email === 'string' && u.email.trim().toLowerCase() === emailLower
    );
    if (matchingEmailUser) {
      // Never auto-link solely on matching email; require explicit proof of existing account ownership.
      throw new RepositoryError(
        409,
        'يوجد حساب مسجل مسبقاً بهذا البريد الإلكتروني. سجّل الدخول بحسابك الحالي وأكّد ملكيته لربطه بحساب Google.',
        'account_exists_link_required'
      );
    }

    const role: 'buyer' | 'seller' = params.role === 'seller' ? 'seller' : 'buyer';
    const user = createUserRecord({
      name: params.claims.name,
      phone: null,
      email: emailLower,
      role,
    });
    this.store.users.push(user);

    if (role === 'seller') {
      const seller = buildSellerProfile(user);
      this.store.sellers.push(seller);
    }

    const identity = createGoogleIdentityRecord({
      userId: user.id,
      provider: 'google',
      subject: params.claims.sub,
      email: emailLower,
      emailVerified: params.claims.emailVerified,
      name: params.claims.name,
      pictureUrl: params.claims.picture || null,
    });
    this.store.googleIdentities.push(identity);
    this.saveImmediate();
    return { user, isNewUser: true, googleLinked: true, facebookLinked: false, hasPassword: false };
  }

  async linkGoogleIdentity(params: { userId: string; claims: VerifiedGoogleClaims }) {
    const user = this.store.users.find((u) => u.id === params.userId);
    if (!user) {
      throw new RepositoryError(404, 'الحساب غير موجود', 'user_not_found');
    }
    if (user.status !== 'active') {
      throw new RepositoryError(403, 'هذا الحساب موقوف، تواصل مع إدارة المنصة', 'account_suspended');
    }

    this.store.googleIdentities = this.store.googleIdentities || [];
    const bySub = this.store.googleIdentities.find(
      (g) => g.provider === 'google' && g.subject === params.claims.sub
    );
    if (bySub && bySub.userId !== user.id) {
      throw new RepositoryError(
        409,
        'حساب Google هذا مرتبط بحساب آخر بالفعل',
        'google_subject_conflict'
      );
    }

    const byUser = this.store.googleIdentities.find(
      (g) => g.provider === 'google' && g.userId === user.id
    );
    if (byUser && byUser.subject !== params.claims.sub) {
      throw new RepositoryError(
        409,
        'هذا الحساب مرتبط بالفعل بحساب Google آخر',
        'google_already_linked'
      );
    }

    const nowIso = new Date().toISOString();
    if (bySub) {
      bySub.email = params.claims.email;
      bySub.emailVerified = params.claims.emailVerified;
      bySub.name = params.claims.name;
      bySub.pictureUrl = params.claims.picture || null;
      bySub.updatedAt = nowIso;
    } else {
      this.store.googleIdentities.push(
        createGoogleIdentityRecord({
          userId: user.id,
          provider: 'google',
          subject: params.claims.sub,
          email: params.claims.email,
          emailVerified: params.claims.emailVerified,
          name: params.claims.name,
          pictureUrl: params.claims.picture || null,
        })
      );
    }

    this.saveImmediate();
    const meta = await this.getUserAuthMeta(user.id);
    return { user, ...meta };
  }

  async authenticateWithFacebook(params: {
    claims: VerifiedFacebookClaims;
    role?: 'buyer' | 'seller';
    mode?: 'login' | 'register';
  }) {
    this.store.googleIdentities = this.store.googleIdentities || [];
    const existingIdentity = this.store.googleIdentities.find(
      (g) => g.provider === 'facebook' && g.subject === params.claims.sub
    );

    const emailLower = params.claims.email ? params.claims.email.trim().toLowerCase() : '';

    if (existingIdentity) {
      const user = this.store.users.find((u) => u.id === existingIdentity.userId);
      if (!user) {
        throw new RepositoryError(404, 'الحساب المرتبط بهوية Facebook غير موجود', 'linked_user_missing');
      }
      if (emailLower) {
        existingIdentity.email = emailLower;
        existingIdentity.emailVerified = params.claims.emailVerified;
      }
      existingIdentity.name = params.claims.name;
      existingIdentity.pictureUrl = params.claims.picture || null;
      existingIdentity.updatedAt = new Date().toISOString();
      this.saveImmediate();
      const meta = await this.getUserAuthMeta(user.id);
      return { user, isNewUser: false, ...meta };
    }

    if (emailLower) {
      const matchingEmailUser = this.store.users.find(
        (u) => typeof u.email === 'string' && u.email.trim().toLowerCase() === emailLower
      );
      if (matchingEmailUser) {
        // Never auto-link solely on matching email; require explicit proof of existing account ownership.
        throw new RepositoryError(
          409,
          'يوجد حساب مسجل مسبقاً بهذا البريد الإلكتروني. أدخل بيانات حسابك الحالي لتأكيد ملكيته وربطه بحساب Facebook.',
          'account_exists_link_required'
        );
      }
    }

    const role: 'buyer' | 'seller' = params.role === 'seller' ? 'seller' : 'buyer';
    const user = createUserRecord({
      name: params.claims.name,
      phone: null,
      ...(emailLower ? { email: emailLower } : {}),
      role,
    });
    this.store.users.push(user);

    if (role === 'seller') {
      const seller = buildSellerProfile(user);
      this.store.sellers.push(seller);
    }

    const identity = createGoogleIdentityRecord({
      userId: user.id,
      provider: 'facebook',
      subject: params.claims.sub,
      email: emailLower || user.email,
      emailVerified: Boolean(emailLower && params.claims.emailVerified),
      name: params.claims.name,
      pictureUrl: params.claims.picture || null,
    });
    this.store.googleIdentities.push(identity);
    this.saveImmediate();
    return { user, isNewUser: true, googleLinked: false, facebookLinked: true, hasPassword: false };
  }

  async linkFacebookIdentity(params: { userId: string; claims: VerifiedFacebookClaims }) {
    const user = this.store.users.find((u) => u.id === params.userId);
    if (!user) {
      throw new RepositoryError(404, 'الحساب غير موجود', 'user_not_found');
    }
    if (user.status !== 'active') {
      throw new RepositoryError(403, 'هذا الحساب موقوف، تواصل مع إدارة المنصة', 'account_suspended');
    }

    this.store.googleIdentities = this.store.googleIdentities || [];
    const bySub = this.store.googleIdentities.find(
      (g) => g.provider === 'facebook' && g.subject === params.claims.sub
    );
    if (bySub && bySub.userId !== user.id) {
      throw new RepositoryError(
        409,
        'حساب Facebook هذا مرتبط بحساب آخر بالفعل',
        'facebook_subject_conflict'
      );
    }

    const byUser = this.store.googleIdentities.find(
      (g) => g.provider === 'facebook' && g.userId === user.id
    );
    if (byUser && byUser.subject !== params.claims.sub) {
      throw new RepositoryError(
        409,
        'هذا الحساب مرتبط بالفعل بحساب Facebook آخر',
        'facebook_already_linked'
      );
    }

    const emailLower = params.claims.email ? params.claims.email.trim().toLowerCase() : user.email;
    const nowIso = new Date().toISOString();
    if (bySub) {
      bySub.email = emailLower;
      bySub.emailVerified = Boolean(params.claims.email && params.claims.emailVerified);
      bySub.name = params.claims.name;
      bySub.pictureUrl = params.claims.picture || null;
      bySub.updatedAt = nowIso;
    } else {
      this.store.googleIdentities.push(
        createGoogleIdentityRecord({
          userId: user.id,
          provider: 'facebook',
          subject: params.claims.sub,
          email: emailLower,
          emailVerified: Boolean(params.claims.email && params.claims.emailVerified),
          name: params.claims.name,
          pictureUrl: params.claims.picture || null,
        })
      );
    }

    this.saveImmediate();
    const meta = await this.getUserAuthMeta(user.id);
    return { user, ...meta };
  }

  async completeUserProfile(params: {
    userId: string;
    phone: string;
    name?: string;
    role?: 'buyer' | 'seller';
  }) {
    const user = this.store.users.find((u) => u.id === params.userId);
    if (!user) {
      throw new RepositoryError(404, 'الحساب غير موجود', 'user_not_found');
    }
    if (user.status !== 'active') {
      throw new RepositoryError(403, 'هذا الحساب موقوف، تواصل مع إدارة المنصة', 'account_suspended');
    }

    const duplicate = await this.findUserByPhone(params.phone);
    if (duplicate && duplicate.id !== user.id) {
      throw new RepositoryError(409, 'رقم الجوال مسجل لحساب آخر بالفعل', 'phone_exists');
    }

    if (user.phone !== params.phone) {
      user.phone = params.phone;
      // Never forge verification when adding or changing a phone number without OTP proof.
      user.phoneVerifiedAt = null;
    }
    if (typeof params.name === 'string' && params.name.trim()) {
      user.name = params.name.trim().slice(0, 80);
    }
    if ((params.role === 'buyer' || params.role === 'seller') && user.role !== 'admin') {
      user.role = params.role;
    }

    const existingSeller = this.store.sellers.find((s) => s.userId === user.id);
    if (existingSeller) {
      existingSeller.phone = params.phone;
      existingSeller.whatsapp = phoneToWhatsappDigits(params.phone);
    } else if (user.role === 'seller') {
      this.store.sellers.push(buildSellerProfile(user));
    }

    this.saveImmediate();
    const meta = await this.getUserAuthMeta(user.id);
    return { user, ...meta };
  }

  async createSession(params: {
    userId: string;
    ip?: string;
    userAgent?: string;
    absoluteMs: number;
    maxPerUser: number;
  }) {
    const evictedIds: string[] = [];
    const { token, session } = this.sessions.create(params.userId, {
      ip: params.ip,
      userAgent: params.userAgent,
    });
    return { token, session, evictedIds };
  }

  async validateSession(params: { token: string | undefined }): Promise<SessionRecord | null> {
    return this.sessions.validate(params.token);
  }

  async isSessionAlive(params: { sessionId: string }): Promise<boolean> {
    return this.sessions.isAlive(params.sessionId);
  }

  async revokeSession(sessionId: string): Promise<boolean> {
    return this.sessions.revoke(sessionId);
  }

  async revokeAllSessionsForUser(userId: string, exceptId?: string): Promise<string[]> {
    const beforeIds = this.store.sessions
      .filter((s) => s.userId === userId && s.id !== exceptId)
      .map((s) => s.id);
    this.sessions.revokeAllForUser(userId, exceptId);
    return beforeIds;
  }

  async listSessionsForUser(userId: string): Promise<SessionRecord[]> {
    return this.store.sessions.filter((s) => s.userId === userId);
  }

  async getSessionOperatorSummary(): Promise<{ activeSessions: number; distinctUsers: number }> {
    const now = Date.now();
    const active = this.store.sessions.filter(
      (s) => now < s.expiresAt && now - s.lastSeenAt < this.config.sessionIdleMs
    );
    return { activeSessions: active.length, distinctUsers: new Set(active.map((s) => s.userId)).size };
  }

  async sweepExpiredSessions(): Promise<string[]> {
    this.sessions.sweep();
    return [];
  }

  async ensureDemoCredentials(hashPasswordFn: (password: string) => Promise<string>) {
    const created: Array<{ phone: string; role: string; password: string }> = [];
    for (const u of this.store.users) {
      if (!DEMO_USER_IDS.has(u.id) || this.store.credentials.some((c) => c.userId === u.id)) {
        continue;
      }
      const password = crypto.randomBytes(12).toString('base64url');
      this.store.credentials.push({
        userId: u.id,
        passwordHash: await hashPasswordFn(password),
        updatedAt: new Date().toISOString(),
      });
      created.push({ phone: u.phone, role: u.role, password });
    }
    if (created.length > 0) {
      this.saveImmediate();
    }
    return created;
  }

  async hasNonDemoAdminWithCredentials(): Promise<boolean> {
    return this.store.users.some(
      (u) =>
        u.role === 'admin' &&
        !u.isDemo &&
        this.store.credentials.some((c) => c.userId === u.id)
    );
  }

  // ---- Bootstrap & notifications ----

  async getBootstrap(viewer: any | null, csrfToken: string | null) {
    const favoriteIds = viewer ? this.store.favorites[viewer.id] || [] : [];
    const likedListingIds = viewer
      ? getUserLikedListingIds(this.store.likes, viewer.id, this.store.listings)
      : [];
    const visibleSellers = !viewer
      ? this.store.sellers.filter((s) => !this.isUserSuspended(s.userId))
      : this.store.sellers;

    return {
      sellers: visibleSellers.map((s) => toPublicSeller(s, this.isSellerContactAvailable(s))),
      categories: this.store.categories,
      breeds: this.store.breeds,
      regions: this.store.regions,
      indicativePrices: this.store.indicativePrices,
      faqs: this.store.faqs,
      currentUser: viewer ? toSelfUser(viewer, await this.getUserAuthMeta(viewer.id)) : null,
      csrfToken: csrfToken ?? null,
      favoriteIds,
      likedListingIds,
      conversations: viewer
        ? visibleConversations(viewer, this.store.conversations).map((c) =>
            toUserConversation(c, viewer.id, this.store)
          )
        : [],
      priceOffers: visibleOffers(viewer, this.store.priceOffers || []),
      notifications: viewer
        ? (this.store.notifications || []).filter((n) => n.userId === viewer.id)
        : [],
      reports: isAdmin(viewer) ? (this.store.reports || []).slice(0, 50) : [],
      auditLogs: isAdmin(viewer) ? (this.store.auditLogs || []).slice(0, 50) : [],
      commissionSettings: this.getCommissionSettingsInternal(),
      commissionEligibility: viewer ? this.getCommissionEligibilityForUser(viewer) : null,
      myCommissionRecords: viewer
        ? (this.store.commissionRecords || []).filter((r) => r.sellerId === viewer.id)
        : [],
    };
  }

  async getUserActivity(viewer: any) {
    return {
      favoriteIds: this.store.favorites[viewer.id] || [],
      likedListingIds: getUserLikedListingIds(this.store.likes, viewer.id, this.store.listings),
      conversations: visibleConversations(viewer, this.store.conversations).map((c) =>
        toUserConversation(c, viewer.id, this.store)
      ),
      priceOffers: visibleOffers(viewer, this.store.priceOffers || []),
      notifications: (this.store.notifications || []).filter((n) => n.userId === viewer.id),
      reports: isAdmin(viewer) ? (this.store.reports || []).slice(0, 50) : [],
      auditLogs: isAdmin(viewer) ? (this.store.auditLogs || []).slice(0, 50) : [],
      commissionSettings: this.getCommissionSettingsInternal(),
      commissionEligibility: this.getCommissionEligibilityForUser(viewer),
      myCommissionRecords: (this.store.commissionRecords || []).filter(
        (r) => r.sellerId === viewer.id
      ),
    };
  }

  async getNotificationsForUser(userId: string) {
    return (this.store.notifications || []).filter((n) => n.userId === userId);
  }

  async markNotificationRead(userId: string, notificationId: string) {
    const target = (this.store.notifications || []).find(
      (n) => n.id === notificationId && n.userId === userId
    );
    if (!target) return null;
    target.read = true;
    this.scheduleTouchSave();
    return (this.store.notifications || []).filter((n) => n.userId === userId);
  }

  async markAllNotificationsRead(userId: string) {
    let changed = false;
    this.store.notifications = (this.store.notifications || []).map((n) => {
      if (n.userId === userId && !n.read) {
        changed = true;
        return { ...n, read: true };
      }
      return n;
    });
    if (changed) {
      this.scheduleTouchSave();
    }
    return {
      changed,
      notifications: (this.store.notifications || []).filter((n) => n.userId === userId),
    };
  }

  // ---- Listings & Media ----

  async queryListings(
    params: ValidatedListingQuery,
    currentUser: any | null
  ): Promise<PaginatedListingsResult> {
    let items = [...this.store.listings];

    if (params.status) {
      if (params.status === 'Published') {
        items = items.filter((l) => l.status === 'Published');
        if (params.sellerId) {
          items = items.filter((l) => l.sellerId === params.sellerId);
        }
      } else if (isAdmin(currentUser)) {
        items = items.filter(
          (l) =>
            l.status === params.status && (!params.sellerId || l.sellerId === params.sellerId)
        );
      } else if (currentUser && params.sellerId && params.sellerId === currentUser.id) {
        items = items.filter((l) => l.sellerId === currentUser.id && l.status === params.status);
      } else if (currentUser && !params.sellerId && params.status === 'Sold') {
        items = items.filter((l) => l.sellerId === currentUser.id && l.status === 'Sold');
      } else {
        items = items.filter(
          (l) => l.status === 'Published' && (!params.sellerId || l.sellerId === params.sellerId)
        );
      }
    } else if (params.sellerId) {
      if ((currentUser && params.sellerId === currentUser.id) || isAdmin(currentUser)) {
        items = items.filter((l) => l.sellerId === params.sellerId);
      } else {
        items = items.filter((l) => l.sellerId === params.sellerId && l.status === 'Published');
      }
    } else if (params.availability === 'sold') {
      items = items.filter((l) => l.status === 'Sold' && canViewListing(currentUser, l));
    } else if (params.includeAllStatuses && isAdmin(currentUser)) {
      // Admin dashboard inventory across all listing statuses
    } else {
      items = items.filter((l) => l.status === 'Published');
    }

    if (!isAdmin(currentUser)) {
      items = items.filter((l) => !this.isUserSuspended(l.sellerId));
    }

    if (params.availability === 'available') {
      items = items.filter((l) => l.quantity > 0);
    } else if (params.availability === 'accepts_offers') {
      items = items.filter((l) => Boolean(l.allowPriceOffers));
    } else if (params.availability === 'negotiable') {
      items = items.filter((l) => Boolean(l.isNegotiable));
    }

    if (params.q) {
      const searchContext = {
        breeds: this.store.breeds,
        categories: this.store.categories,
        regions: this.store.regions,
        sellers: this.store.sellers,
      };
      items = items.filter((l) => listingMatchesSearchQuery(l, params.q, searchContext));
    }

    if (params.categoryId) items = items.filter((l) => l.categoryId === params.categoryId);
    if (params.subCategoryId) items = items.filter((l) => l.subCategoryId === params.subCategoryId);
    if (params.breedId) items = items.filter((l) => l.breedId === params.breedId);
    if (params.regionId) items = items.filter((l) => l.regionId === params.regionId);
    if (params.city) items = items.filter((l) => listingMatchesCity(l.city, params.city));
    if (params.minPrice !== undefined) items = items.filter((l) => l.priceAmount >= params.minPrice!);
    if (params.maxPrice !== undefined) items = items.filter((l) => l.priceAmount <= params.maxPrice!);
    if (params.minQty !== undefined) items = items.filter((l) => l.quantity >= params.minQty!);
    if (params.maxQty !== undefined) items = items.filter((l) => l.quantity <= params.maxQty!);
    if (params.sex) items = items.filter((l) => l.sex === params.sex);
    if (params.minAge !== undefined) items = items.filter((l) => l.ageMonths >= params.minAge!);
    if (params.maxAge !== undefined) items = items.filter((l) => l.ageMonths <= params.maxAge!);
    if (params.verifiedOnly) {
      const verifiedSellerIds = new Set(
        this.store.sellers.filter((s) => s.verificationStatus === 'Verified').map((s) => s.userId)
      );
      items = items.filter((l) => verifiedSellerIds.has(l.sellerId));
    }
    if (params.vaccinatedOnly) items = items.filter((l) => Boolean(l.vaccinated));
    if (params.negotiableOnly) items = items.filter((l) => Boolean(l.isNegotiable));
    if (params.acceptsOffersOnly) items = items.filter((l) => Boolean(l.allowPriceOffers));

    const withLikes = sortListingsDeterministic(
      items.map((l) => toPublicListingRecord(l, this.store.likes, this.store.priceOffers)),
      params.sort
    );

    const totalCount = withLikes.length;
    const paged = withLikes.slice(params.offset, params.offset + params.limit);
    const hasMore = params.offset + paged.length < totalCount;
    const nextOffset = hasMore ? params.offset + paged.length : null;
    const page = Math.floor(params.offset / params.limit) + 1;
    const totalPages = totalCount === 0 ? 0 : Math.ceil(totalCount / params.limit);

    return {
      listings: paged,
      total: totalCount,
      totalCount,
      limit: params.limit,
      offset: params.offset,
      page,
      totalPages,
      hasMore,
      nextOffset,
    };
  }

  async searchSite(rawQuery: string, viewer: any | null): Promise<SiteSearchResult> {
    const clean = typeof rawQuery === 'string' ? rawQuery.trim() : '';
    const searchCtx = {
      breeds: this.store.breeds,
      categories: this.store.categories,
      regions: this.store.regions,
      sellers: this.store.sellers,
    };
    const published = this.store.listings.filter(
      (l) => l.status === 'Published' && !this.isUserSuspended(l.sellerId)
    );
    const candidateListings =
      clean.length > 0
        ? published.filter((l) => listingMatchesSearchQuery(l, clean, searchCtx))
        : [];
    const hydratedListings = candidateListings.map((l) =>
      toPublicListingRecord(l, this.store.likes, this.store.priceOffers)
    );
    return executeSiteSearch({
      q: rawQuery,
      viewer,
      listings: hydratedListings,
      sellers: this.store.sellers,
      categories: this.store.categories,
      breeds: this.store.breeds,
      regions: this.store.regions,
      faqs: this.store.faqs,
      isUserSuspended: (userId) => this.isUserSuspended(userId),
    });
  }

  async getListingById(listingId: string, viewer: any | null) {
    const item = this.store.listings.find((l) => l.id === listingId);
    if (!item || !canViewListing(viewer, item) || (!isAdmin(viewer) && this.isUserSuspended(item.sellerId))) {
      return null;
    }
    return toPublicListingRecord(item, this.store.likes, this.store.priceOffers);
  }

  async revealListingContact(listingId: string, currentUser: any) {
    const listing = this.store.listings.find((l) => l.id === listingId);
    if (!listing || !canViewListing(currentUser, listing)) {
      throw new RepositoryError(404, 'الإعلان غير موجود');
    }
    if (listing.status !== 'Published') {
      throw new RepositoryError(
        403,
        'بيانات الاتصال المباشر متاحة فقط للإعلانات المنشورة',
        'listing_not_published'
      );
    }

    const sellerUser = this.store.users.find((u) => u.id === listing.sellerId);
    if (!sellerUser || sellerUser.status === 'suspended') {
      throw new RepositoryError(403, 'لا تتوفر بيانات التواصل لهذا الحساب حالياً', 'seller_suspended');
    }

    const seller = this.store.sellers.find((s) => s.userId === listing.sellerId);
    return {
      listingId: listing.id,
      sellerId: listing.sellerId,
      phone: seller?.phone || sellerUser.phone || null,
      whatsapp: seller?.whatsapp || null,
    };
  }

  async createListing(
    currentUser: any,
    body: any,
    hooks?: { onCandidateMediaIds?: (ids: string[]) => void; onDoneMediaIds?: (ids: string[]) => void }
  ) {
    if (!currentUser?.phone) {
      throw new RepositoryError(
        403,
        'يرجى إكمال بيانات الحساب وإضافة رقم الجوال السعودي أولاً قبل نشر إعلان',
        'phone_required'
      );
    }
    const {
      categoryId,
      subCategoryId,
      breedId,
      regionId,
      city,
      title,
      description,
      priceAmount,
      expectedPrice,
      sex,
      ageMonths,
      weightKg,
      quantity,
      isNegotiable,
      allowPriceOffers,
      vaccinated,
      status: requestedStatus,
      imageUrls,
      images,
      video,
      videoMediaId,
      commissionPledgeAccepted,
      featuredRequested,
    } = body || {};

    if (
      commissionPledgeAccepted === false &&
      requestedStatus !== 'Draft' &&
      !isAdmin(currentUser)
    ) {
      throw new RepositoryError(
        400,
        'يجب الموافقة على إقرار الأمانة لعمولة المنصة قبل نشر الإعلان',
        'commission_pledge_required'
      );
    }

    try {
      assertCanPublishListing({
        plans: getSubscriptionPlansStore(this.store),
        user: currentUser,
        listings: this.store.listings || [],
        isAdmin: isAdmin(currentUser),
        isDraft: requestedStatus === 'Draft',
      });
    } catch (limitErr) {
      if ((limitErr as Error).message === 'subscription_listing_limit') {
        const limit = (limitErr as Error & { limit: number }).limit;
        throw new RepositoryError(
          403,
          `وصلت إلى حد الإعلانات النشطة لباقتك (${limit}). رقِّ باقتك من مركز الحساب أو أوقف إعلاناً نشطاً.`,
          'subscription_listing_limit'
        );
      }
      throw limitErr;
    }

    const cleanTitle = validateRequiredText(title, {
      label: 'عنوان الإعلان',
      minLength: INPUT_LIMITS.listingTitleMin,
      maxLength: INPUT_LIMITS.listingTitleMax,
      code: 'invalid_title',
    });
    const cleanDescription = validateOptionalText(description, {
      label: 'وصف الإعلان',
      maxLength: INPUT_LIMITS.listingDescriptionMax,
      allowNewlines: true,
      defaultValue: '',
      code: 'invalid_description',
    });
    const cleanCity =
      city !== undefined && city !== null
        ? validateRequiredText(city, {
            label: 'المدينة',
            minLength: INPUT_LIMITS.listingCityMin,
            maxLength: INPUT_LIMITS.listingCityMax,
            code: 'invalid_city',
          })
        : 'الرياض';

    const cleanBreedId = typeof breedId === 'string' ? breedId.trim() : '';
    const breed = this.store.breeds.find((b) => b.id === cleanBreedId);
    if (!breed) {
      throw new RepositoryError(400, 'السلالة المحددة غير صالحة', 'invalid_breed');
    }

    const cleanRegionId = typeof regionId === 'string' ? regionId.trim() : '';
    if (!this.store.regions.some((r) => r.id === cleanRegionId)) {
      throw new RepositoryError(400, 'المنطقة المحددة غير صالحة', 'invalid_region');
    }

    const resolvedCategoryId =
      typeof categoryId === 'string' && categoryId.trim() ? categoryId.trim() : breed.categoryId;
    if (!this.store.categories.some((c) => c.id === resolvedCategoryId && c.parentId === null)) {
      throw new RepositoryError(400, 'التصنيف الرئيسي المحدد غير صالح', 'invalid_category');
    }

    let explicitSubCategoryId: string | null = null;
    if (subCategoryId !== undefined && subCategoryId !== null && subCategoryId !== '' && subCategoryId !== 'auto') {
      if (
        typeof subCategoryId !== 'string' ||
        !this.store.categories.some((c) => c.id === subCategoryId.trim() && c.parentId !== null)
      ) {
        throw new RepositoryError(400, 'الفئة الفرعية المحددة غير صالحة', 'invalid_subcategory');
      }
      explicitSubCategoryId = subCategoryId.trim();
    }

    const allowedSexes = new Set(['ذكر', 'أنثى', 'قطيع مختلط']);
    const resolvedSex = sex === undefined || sex === null || sex === '' ? 'ذكر' : sex;
    if (typeof resolvedSex !== 'string' || !allowedSexes.has(resolvedSex)) {
      throw new RepositoryError(400, 'قيمة الجنس غير صالحة', 'invalid_sex');
    }

    const parsedPrice = parseFinitePositiveNumber(priceAmount, {
      label: 'السعر المطلوب للرأس',
      max: INPUT_LIMITS.listingPriceMax,
      code: 'invalid_price',
    });

    const expectedCheck = validateExpectedPriceRule({
      priceAmount: parsedPrice,
      expectedPrice,
    });
    if (!expectedCheck.ok) {
      throw new RepositoryError(400, expectedCheck.error, 'invalid_expected_price');
    }
    const parsedExpected = expectedCheck.value;

    const parsedQuantity =
      quantity !== undefined && quantity !== null && quantity !== ''
        ? parsePositiveInteger(quantity, {
            label: 'الكمية',
            min: 1,
            max: INPUT_LIMITS.listingQuantityMax,
            code: 'invalid_quantity',
          })
        : 1;
    const parsedAgeMonths =
      ageMonths !== undefined && ageMonths !== null && ageMonths !== ''
        ? parsePositiveInteger(ageMonths, {
            label: 'العمر بالأشهر',
            min: INPUT_LIMITS.listingAgeMin,
            max: INPUT_LIMITS.listingAgeMax,
            code: 'invalid_age',
          })
        : 8;
    const parsedWeightKg =
      weightKg !== undefined && weightKg !== null && weightKg !== ''
        ? parseFinitePositiveNumber(weightKg, {
            label: 'الوزن التقريبي',
            minInclusive: INPUT_LIMITS.listingWeightMin,
            max: INPUT_LIMITS.listingWeightMax,
            code: 'invalid_weight',
          })
        : 42;

    const fallbackUrl = breed.imageUrl || IMG.naimi;
    const listingId = `lst_${crypto.randomUUID().slice(0, 6)}`;
    const candidateImageInputs = images !== undefined ? images : imageUrls;
    const candidateVideoInput = video !== undefined ? video : videoMediaId;
    const candidateMediaIds = collectCandidateMediaIds(candidateImageInputs, candidateVideoInput);
    hooks?.onCandidateMediaIds?.(candidateMediaIds);

    try {
      const resolvedMedia = resolveListingMedia({
        actorId: currentUser.id,
        actorIsAdmin: isAdmin(currentUser),
        targetListingId: listingId,
        mediaStore: this.store.media || [],
        imageInputs: candidateImageInputs,
        videoInput: candidateVideoInput,
        fallbackImageUrl: fallbackUrl,
      });

      if (!this.store.sellers.some((s) => s.userId === currentUser.id)) {
        const requestedAt = new Date().toISOString();
        this.store.sellers.push({
          userId: currentUser.id,
          displayName: `مراح ${currentUser.name}`,
          bio: 'مربٍ وبائع مواشٍ مسجل في منصة رِفاد.',
          regionId: cleanRegionId,
          city: cleanCity,
          phone: currentUser.phone,
          whatsapp: phoneToWhatsappDigits(currentUser.phone),
          verificationStatus: 'Pending',
          verifiedAt: null,
          verificationNote: null,
          verificationRequestedAt: requestedAt,
          verificationReviewedAt: null,
          yearsExperience: 2,
          specialty: 'أغنام وماعز',
          rating: 0,
          ratingCount: 0,
          totalSales: 0,
        });
      }

      for (const asset of this.store.media || []) {
        if (resolvedMedia.boundMediaIds.has(asset.id)) {
          asset.listingId = listingId;
        }
      }

      const resolvedSubCategoryId =
        explicitSubCategoryId ??
        inferSubCategoryId(
          {
            title: cleanTitle,
            description: cleanDescription,
            sex: resolvedSex,
            ageMonths: parsedAgeMonths,
            categoryId: resolvedCategoryId,
          },
          this.store.categories
        );

      const allowOffers =
        allowPriceOffers !== undefined ? Boolean(allowPriceOffers) : Boolean(isNegotiable);

      const initialStatus =
        requestedStatus === 'Draft'
          ? 'Draft'
          : isAdmin(currentUser)
          ? 'Published'
          : 'Pending';

      const pledgeAccepted = Boolean(commissionPledgeAccepted);
      const wantFeatured = Boolean(featuredRequested);
      const nowIso = new Date().toISOString();
      const newListing = {
        id: listingId,
        sellerId: currentUser.id,
        categoryId: resolvedCategoryId,
        subCategoryId: resolvedSubCategoryId,
        breedId: cleanBreedId,
        regionId: cleanRegionId,
        city: cleanCity,
        title: cleanTitle,
        slug: `listing-${Date.now()}`,
        description: cleanDescription,
        priceAmount: parsedPrice,
        expectedPrice: parsedExpected,
        currency: 'SAR',
        sex: resolvedSex,
        ageMonths: parsedAgeMonths,
        weightKg: parsedWeightKg,
        quantity: parsedQuantity,
        isNegotiable: Boolean(isNegotiable) || allowOffers,
        allowPriceOffers: allowOffers,
        vaccinated: Boolean(vaccinated),
        status: initialStatus,
        publishedAt: nowIso,
        createdAt: nowIso,
        updatedAt: nowIso,
        isFeatured: false,
        commissionPledgeAccepted: pledgeAccepted,
        featuredRequested: wantFeatured,
        viewsCount: 0,
        images: resolvedMedia.images,
        ...(resolvedMedia.video ? { video: resolvedMedia.video } : {}),
      };

      this.store.listings.unshift(newListing);

      if (wantFeatured && initialStatus !== 'Draft') {
        if (!isAdmin(currentUser)) {
          const plans = getSubscriptionPlansStore(this.store);
          const used = countFeaturedCreditsUsedThisMonthJson(
            this.store.commissionRecords || [],
            currentUser.id
          );
          try {
            assertFeaturedCreditAvailable({
              plans,
              user: currentUser,
              usedThisMonth: used,
              isAdmin: false,
            });
          } catch (featErr) {
            const msg = (featErr as Error).message;
            if (msg === 'subscription_featured_unavailable' || msg === 'subscription_featured_limit') {
              throw new RepositoryError(403, 'باقتك لا تتضمن أرصدة تمييز كافية هذا الشهر', msg);
            }
            throw featErr;
          }
        }
        const settings = this.getCommissionSettingsInternal();
        const feeSar = roundCurrencySar(Number(settings.featuredWeeklyPriceSar || 35));
        this.store.commissionRecords = this.store.commissionRecords || [];
        this.store.commissionRecords.unshift({
          id: `cmr_${crypto.randomUUID().slice(0, 8)}`,
          kind: 'featured_listing',
          listingId: newListing.id,
          listingTitle: newListing.title,
          sellerId: currentUser.id,
          sellerName: currentUser.name,
          soldViaPlatform: true,
          saleAmountSar: 0,
          ratePercent: 0,
          commissionAmountSar: feeSar,
          isExempt: feeSar <= 0,
          exemptionReason: 'none',
          status: feeSar > 0 ? 'pending_payment' : 'approved',
          transferReference: null,
          payerName: null,
          transferAmountSar: null,
          transferNote: 'طلب تمييز وتثبيت الإعلان في الصفحة الرئيسية لمدة أسبوع',
          reviewedBy: null,
          reviewedAt: null,
          reviewNote: null,
          createdAt: nowIso,
          updatedAt: nowIso,
        });
      }

      this.saveImmediate();
      return toPublicListingRecord(newListing, this.store.likes, this.store.priceOffers);
    } finally {
      hooks?.onDoneMediaIds?.(candidateMediaIds);
    }
  }

  async updateListing(
    currentUser: any,
    listingId: string,
    body: any,
    hooks?: { onCandidateMediaIds?: (ids: string[]) => void; onDoneMediaIds?: (ids: string[]) => void }
  ) {
    const idx = this.store.listings.findIndex((l) => l.id === listingId);
    if (idx === -1) throw new RepositoryError(404, 'الإعلان غير موجود');

    const existing = this.store.listings[idx];
    if (!canEditListing(currentUser, existing)) {
      throw new RepositoryError(403, 'غير مصرح لك بتعديل هذا الإعلان');
    }

    const {
      categoryId,
      breedId,
      regionId,
      city,
      sex,
      vaccinated,
      title,
      description,
      priceAmount,
      expectedPrice,
      ageMonths,
      weightKg,
      quantity,
      isNegotiable,
      allowPriceOffers,
      status,
      subCategoryId,
      images,
      imageUrls,
      video,
      videoMediaId,
    } = body || {};

    let nextStatus = existing.status;
    if (status !== undefined) {
      assertSaleStatusNotSetViaOwnerPatch(currentUser, status);
      if (isAdmin(currentUser)) {
        if (['Published', 'Pending', 'Rejected', 'Sold', 'Draft', 'Expired'].includes(String(status))) {
          nextStatus = String(status);
        } else {
          throw new RepositoryError(400, 'حالة الإعلان المطلوبة غير صالحة', 'invalid_status');
        }
      } else if (status === 'Draft' || status === 'Pending') {
        nextStatus = String(status);
      } else if (status === 'Published' && existing.status !== 'Published') {
        throw new RepositoryError(
          403,
          'لا يمكن نشر الإعلان أو إعادة نشر إعلان مرفوض دون موافقة المشرف',
          'moderation_required'
        );
      } else if (status === 'Rejected') {
        throw new RepositoryError(403, 'صلاحيات المشرف مطلوبة لهذا الإجراء', 'forbidden');
      } else if (status !== existing.status) {
        throw new RepositoryError(400, 'حالة الإعلان المطلوبة غير صالحة', 'invalid_status');
      }
    }

    const nextTitle =
      title !== undefined
        ? validateRequiredText(title, {
            label: 'عنوان الإعلان',
            minLength: INPUT_LIMITS.listingTitleMin,
            maxLength: INPUT_LIMITS.listingTitleMax,
            code: 'invalid_title',
          })
        : existing.title;
    const nextDescription =
      description !== undefined
        ? validateOptionalText(description, {
            label: 'وصف الإعلان',
            maxLength: INPUT_LIMITS.listingDescriptionMax,
            allowNewlines: true,
            defaultValue: '',
            code: 'invalid_description',
          })
        : existing.description;
    const nextCity =
      city !== undefined
        ? validateRequiredText(city, {
            label: 'المدينة',
            minLength: INPUT_LIMITS.listingCityMin,
            maxLength: INPUT_LIMITS.listingCityMax,
            code: 'invalid_city',
          })
        : existing.city;

    let nextBreedId = existing.breedId;
    if (breedId !== undefined) {
      if (typeof breedId !== 'string' || !this.store.breeds.some((b) => b.id === breedId.trim())) {
        throw new RepositoryError(400, 'السلالة المحددة غير صالحة', 'invalid_breed');
      }
      nextBreedId = breedId.trim();
    }

    let nextRegionId = existing.regionId;
    if (regionId !== undefined) {
      if (typeof regionId !== 'string' || !this.store.regions.some((r) => r.id === regionId.trim())) {
        throw new RepositoryError(400, 'المنطقة المحددة غير صالحة', 'invalid_region');
      }
      nextRegionId = regionId.trim();
    }

    let nextCategoryId = existing.categoryId;
    if (categoryId !== undefined) {
      if (
        typeof categoryId !== 'string' ||
        !this.store.categories.some((c) => c.id === categoryId.trim() && c.parentId === null)
      ) {
        throw new RepositoryError(400, 'التصنيف الرئيسي المحدد غير صالح', 'invalid_category');
      }
      nextCategoryId = categoryId.trim();
    }

    let nextSex = existing.sex;
    if (sex !== undefined) {
      const allowedSexes = new Set(['ذكر', 'أنثى', 'قطيع مختلط']);
      if (typeof sex !== 'string' || !allowedSexes.has(sex)) {
        throw new RepositoryError(400, 'قيمة الجنس غير صالحة', 'invalid_sex');
      }
      nextSex = sex;
    }

    const nextPriceAmount =
      priceAmount !== undefined
        ? parseFinitePositiveNumber(priceAmount, {
            label: 'السعر المطلوب للرأس',
            max: INPUT_LIMITS.listingPriceMax,
            code: 'invalid_price',
          })
        : existing.priceAmount;

    let nextExpectedPrice = existing.expectedPrice;
    if (expectedPrice !== undefined) {
      const expectedCheck = validateExpectedPriceRule({
        priceAmount: nextPriceAmount,
        expectedPrice,
      });
      if (!expectedCheck.ok) {
        throw new RepositoryError(400, expectedCheck.error, 'invalid_expected_price');
      }
      nextExpectedPrice = expectedCheck.value;
    } else if (
      priceAmount !== undefined &&
      existing.expectedPrice !== null &&
      existing.expectedPrice !== undefined &&
      Number(existing.expectedPrice) > nextPriceAmount
    ) {
      throw new RepositoryError(
        400,
        'السعر المتوقع للتفاوض يجب أن يكون مساوياً أو أقل من السعر المطلوب للرأس',
        'invalid_expected_price'
      );
    }

    const nextAgeMonths =
      ageMonths !== undefined
        ? parsePositiveInteger(ageMonths, {
            label: 'العمر بالأشهر',
            min: INPUT_LIMITS.listingAgeMin,
            max: INPUT_LIMITS.listingAgeMax,
            code: 'invalid_age',
          })
        : existing.ageMonths;
    const nextWeightKg =
      weightKg !== undefined
        ? parseFinitePositiveNumber(weightKg, {
            label: 'الوزن التقريبي',
            minInclusive: INPUT_LIMITS.listingWeightMin,
            max: INPUT_LIMITS.listingWeightMax,
            code: 'invalid_weight',
          })
        : existing.weightKg;
    const nextQuantity =
      quantity !== undefined
        ? parsePositiveInteger(quantity, {
            label: 'الكمية',
            min: 1,
            max: INPUT_LIMITS.listingQuantityMax,
            code: 'invalid_quantity',
          })
        : existing.quantity;

    let nextSubCategoryId = existing.subCategoryId;
    if (subCategoryId !== undefined) {
      if (subCategoryId === 'auto') {
        nextSubCategoryId = inferSubCategoryId(
          {
            title: nextTitle,
            description: nextDescription,
            sex: nextSex,
            ageMonths: nextAgeMonths,
            categoryId: nextCategoryId,
          },
          this.store.categories
        );
      } else if (subCategoryId === null || subCategoryId === '') {
        nextSubCategoryId = null;
      } else if (
        typeof subCategoryId === 'string' &&
        this.store.categories.some((c) => c.id === subCategoryId.trim() && c.parentId !== null)
      ) {
        nextSubCategoryId = subCategoryId.trim();
      } else {
        throw new RepositoryError(400, 'الفئة الفرعية المحددة غير صالحة', 'invalid_subcategory');
      }
    }

    const nextVaccinated = vaccinated !== undefined ? Boolean(vaccinated) : existing.vaccinated;

    let nextImages = existing.images;
    let nextVideo = existing.video ?? null;
    const hasMediaPayload =
      images !== undefined ||
      imageUrls !== undefined ||
      video !== undefined ||
      videoMediaId !== undefined;
    const incomingImages = hasMediaPayload
      ? images !== undefined
        ? images
        : imageUrls !== undefined
        ? imageUrls
        : existing.images
      : undefined;
    const incomingVideo = hasMediaPayload
      ? video !== undefined
        ? video
        : videoMediaId !== undefined
        ? videoMediaId
        : existing.video
      : undefined;
    const candidateMediaIds = hasMediaPayload
      ? collectCandidateMediaIds(incomingImages, incomingVideo)
      : [];
    hooks?.onCandidateMediaIds?.(candidateMediaIds);

    try {
      if (hasMediaPayload) {
        const breed = this.store.breeds.find((b) => b.id === nextBreedId);
        const fallbackUrl = breed?.imageUrl || IMG.naimi;

        const resolvedMedia = resolveListingMedia({
          actorId: currentUser.id,
          actorIsAdmin: isAdmin(currentUser),
          targetListingId: existing.id,
          mediaStore: this.store.media || [],
          imageInputs: incomingImages,
          videoInput: incomingVideo,
          fallbackImageUrl: fallbackUrl,
        });

        for (const asset of this.store.media || []) {
          if (asset.listingId === existing.id && !resolvedMedia.boundMediaIds.has(asset.id)) {
            asset.listingId = null;
          }
          if (resolvedMedia.boundMediaIds.has(asset.id)) {
            asset.listingId = existing.id;
          }
        }

        nextImages = resolvedMedia.images;
        nextVideo = resolvedMedia.video;
      }

      const materialChanged = hasMaterialListingChanges(existing, {
        categoryId: nextCategoryId,
        subCategoryId: nextSubCategoryId,
        breedId: nextBreedId,
        regionId: nextRegionId,
        city: nextCity,
        title: nextTitle,
        description: nextDescription,
        priceAmount: nextPriceAmount,
        expectedPrice: nextExpectedPrice,
        sex: nextSex,
        ageMonths: nextAgeMonths,
        weightKg: nextWeightKg,
        quantity: nextQuantity,
        vaccinated: nextVaccinated,
        images: nextImages,
        video: nextVideo,
      });

      let nextRejectionReason = existing.rejectionReason;
      if (!isAdmin(currentUser)) {
        if (existing.status === 'Published' && materialChanged && nextStatus === 'Published') {
          nextStatus = 'Pending';
          nextRejectionReason = undefined;
        } else if (
          (existing.status === 'Rejected' || existing.status === 'Expired') &&
          status !== 'Draft'
        ) {
          nextStatus = 'Pending';
          nextRejectionReason = undefined;
        } else if (nextStatus === 'Pending') {
          nextRejectionReason = undefined;
        }
      } else if (nextStatus !== 'Rejected') {
        nextRejectionReason = undefined;
      }

      const updated = {
        ...existing,
        categoryId: nextCategoryId,
        breedId: nextBreedId,
        regionId: nextRegionId,
        city: nextCity,
        sex: nextSex,
        vaccinated: nextVaccinated,
        title: nextTitle,
        description: nextDescription,
        priceAmount: nextPriceAmount,
        expectedPrice: nextExpectedPrice,
        ageMonths: nextAgeMonths,
        weightKg: nextWeightKg,
        quantity: nextQuantity,
        isNegotiable: isNegotiable !== undefined ? Boolean(isNegotiable) : existing.isNegotiable,
        allowPriceOffers:
          allowPriceOffers !== undefined ? Boolean(allowPriceOffers) : existing.allowPriceOffers,
        subCategoryId: nextSubCategoryId,
        images: nextImages,
        video: nextVideo,
        status: nextStatus,
        rejectionReason: nextRejectionReason,
        updatedAt: new Date().toISOString(),
      };

      this.store.listings[idx] = updated;
      this.saveImmediate();
      return toPublicListingRecord(updated, this.store.likes, this.store.priceOffers);
    } finally {
      hooks?.onDoneMediaIds?.(candidateMediaIds);
    }
  }

  async countUnboundMedia(uploaderId: string): Promise<number> {
    return (this.store.media || []).filter(
      (m) => m.uploaderId === uploaderId && m.listingId === null
    ).length;
  }

  async insertMediaAsset(asset: MediaAsset): Promise<void> {
    this.store.media = this.store.media || [];
    this.store.media.unshift(asset);
    this.saveImmediate();
  }

  async getMediaAssetForViewer(mediaId: string, viewer: any | null) {
    const asset = (this.store.media || []).find((m) => m.id === mediaId);
    if (!asset) return null;

    const linkedCommissionRecords = (this.store.commissionRecords || []).filter(
      (r) => r.receiptMediaId === asset.id || r.receiptUrl === asset.url
    );
    if (asset.kind === 'receipt' || linkedCommissionRecords.length > 0) {
      if (!viewer) return null;
      const isAuthorized =
        asset.uploaderId === viewer.id ||
        isAdmin(viewer) ||
        linkedCommissionRecords.some((r) => r.sellerId === viewer.id);
      if (!isAuthorized) return null;
      return { asset, isPublished: false };
    }

    let isPublished = false;
    if (asset.listingId) {
      const listing = this.store.listings.find((l) => l.id === asset.listingId);
      if (
        !listing ||
        !canViewListing(viewer, listing) ||
        (!isAdmin(viewer) && this.isUserSuspended(listing.sellerId))
      ) {
        return null;
      }
      isPublished = listing.status === 'Published';
    } else if (!viewer || (asset.uploaderId !== viewer.id && !isAdmin(viewer))) {
      return null;
    }

    return { asset, isPublished };
  }

  async deleteMediaAsset(
    currentUser: any,
    mediaId: string,
    mediaTarget: string | MediaStorageAdapter
  ): Promise<void> {
    const idx = (this.store.media || []).findIndex((m) => m.id === mediaId);
    if (idx === -1) {
      throw new RepositoryError(404, 'الملف غير موجود');
    }

    const asset = this.store.media[idx];
    if (asset.uploaderId !== currentUser.id && !isAdmin(currentUser)) {
      throw new RepositoryError(403, 'غير مصرح لك بحذف هذا الملف');
    }

    const linkedToCommission = (this.store.commissionRecords || []).some(
      (r) => r.receiptMediaId === asset.id || r.receiptUrl === asset.url
    );
    if (linkedToCommission && !isAdmin(currentUser)) {
      throw new RepositoryError(400, 'لا يمكن حذف إيصال مرتبط بسجل عمولة مالي موثق');
    }

    if (asset.listingId) {
      const listing = this.store.listings.find((l) => l.id === asset.listingId);
      if (listing) {
        if (!canEditListing(currentUser, listing)) {
          throw new RepositoryError(403, 'غير مصرح لك بتعديل وسائط هذا الإعلان');
        }
        if (Array.isArray(listing.images)) {
          listing.images = listing.images
            .filter((img: any) => img.mediaId !== asset.id && img.url !== asset.url)
            .map((img: any, i: number) => ({ ...img, position: i + 1 }));
          if (listing.images.length === 0) {
            const breed = this.store.breeds.find((b) => b.id === listing.breedId);
            listing.images = [
              {
                id: `img_${crypto.randomUUID().slice(0, 6)}`,
                url: breed?.imageUrl || IMG.naimi,
                position: 1,
              },
            ];
          }
        }
        if (listing.video && (listing.video.mediaId === asset.id || listing.video.url === asset.url)) {
          listing.video = null;
        }
        if (
          !isAdmin(currentUser) &&
          (listing.status === 'Published' ||
            listing.status === 'Rejected' ||
            listing.status === 'Expired')
        ) {
          listing.status = 'Pending';
          listing.rejectionReason = undefined;
        }
        listing.updatedAt = new Date().toISOString();
      }
    }

    const storage = resolveAdapterFromTarget(mediaTarget);
    this.store.media.splice(idx, 1);
    this.saveImmediate();
    try {
      await storage.deleteObject(resolveAssetObjectRef(asset));
    } catch (err) {
      console.error(`[media] Failed to delete object for media ${asset.id}:`, err);
    }
  }

  async cleanupOrphanedMedia(
    mediaTarget: string | MediaStorageAdapter,
    ttlMs: number,
    nowMs = Date.now(),
    protectedMediaIds?: Set<string>
  ): Promise<string[]> {
    const storage = resolveAdapterFromTarget(mediaTarget);
    const res = await cleanupOrphanedDraftMediaAsync({
      storage,
      mediaStore: this.store.media || [],
      listings: this.store.listings || [],
      commissionRecords: this.store.commissionRecords || [],
      ttlMs,
      nowMs,
      protectedMediaIds,
    });
    if (res.removedIds.length > 0) {
      this.store.media = res.mediaStore;
      this.saveImmediate();
    }
    return res.removedIds;
  }

  // ---- Favorites & Likes ----

  async toggleFavorite(currentUser: any, listingId: string) {
    const currentFavs = this.store.favorites[currentUser.id] || [];
    const exists = currentFavs.includes(listingId);
    if (!exists) {
      const listing = this.store.listings.find((l) => l.id === listingId);
      if (!listing || !canViewListing(currentUser, listing)) {
        throw new RepositoryError(404, 'الإعلان غير موجود');
      }
      if (listing.status !== 'Published') {
        throw new RepositoryError(
          400,
          'يمكن حفظ الإعلانات المنشورة فقط في المفضلة',
          'listing_not_published'
        );
      }
      if (this.isUserSuspended(listing.sellerId)) {
        throw new RepositoryError(
          403,
          'هذا الحساب موقوف حالياً ولا يمكن حفظ إعلانه في المفضلة',
          'seller_suspended'
        );
      }
    }

    const nextFavs = exists
      ? currentFavs.filter((id) => id !== listingId)
      : [...currentFavs, listingId];
    this.store.favorites[currentUser.id] = nextFavs;
    this.saveImmediate();
    return { favoriteIds: nextFavs, isFavorite: !exists };
  }

  async getListingLikes(listingId: string, viewer: any | null) {
    const listing = this.store.listings.find((l) => l.id === listingId);
    if (!listing || !canViewListing(viewer, listing) || (!isAdmin(viewer) && this.isUserSuspended(listing.sellerId))) {
      return null;
    }
    const likesEnabled = listing.status === 'Published';
    return {
      listingId: listing.id,
      likesCount: likesEnabled ? getListingLikesCount(this.store.likes, listing.id) : 0,
      isLiked:
        likesEnabled && viewer ? hasUserLikedListing(this.store.likes, listing.id, viewer.id) : false,
      likesEnabled,
    };
  }

  async mutateListingLike(currentUser: any, listingId: string, action: LikeAction) {
    const listing = this.store.listings.find((l) => l.id === listingId);
    if (!listing || !canViewListing(currentUser, listing)) {
      throw new RepositoryError(404, 'الإعلان غير موجود');
    }
    if (!canLikeListing(currentUser, listing)) {
      throw new RepositoryError(403, 'الإعجاب متاح فقط للإعلانات المنشورة');
    }
    if (this.isUserSuspended(listing.sellerId)) {
      throw new RepositoryError(
        403,
        'هذا الحساب موقوف حالياً ولا يمكن التفاعل مع إعلاناته',
        'seller_suspended'
      );
    }

    this.store.likes = this.store.likes || {};
    this.store.likeNotificationHistory = this.store.likeNotificationHistory || {};

    const result = applyListingLikeMutation({
      likes: this.store.likes,
      listingId: listing.id,
      userId: currentUser.id,
      action,
    });

    let sellerNotification: { userId: string; notification: any } | undefined;
    if (result.changed) {
      if (
        result.isLiked &&
        shouldSendLikeNotification({
          history: this.store.likeNotificationHistory,
          listingId: listing.id,
          actorId: currentUser.id,
          sellerId: listing.sellerId,
        })
      ) {
        recordLikeNotification({
          history: this.store.likeNotificationHistory,
          listingId: listing.id,
          actorId: currentUser.id,
        });
        const notification = this.createNotificationRecord({
          userId: listing.sellerId,
          type: 'listing_liked',
          title: `إعجاب جديد من ${currentUser.name}`,
          body: `أعجب ${currentUser.name} بإعلانك «${listing.title}» (إجمالي الإعجابات: ${result.likesCount})`,
          listingId: listing.id,
        });
        sellerNotification = { userId: listing.sellerId, notification };
      }
      this.saveImmediate();
    }

    return {
      listingId: listing.id,
      likesCount: result.likesCount,
      isLiked: result.isLiked,
      likedListingIds: getUserLikedListingIds(this.store.likes, currentUser.id, this.store.listings),
      changed: result.changed,
      sellerNotification,
    };
  }

  async recordListingView(listingId: string, viewer: any | null) {
    const listing = this.store.listings.find((l) => l.id === listingId);
    if (
      !listing ||
      !canViewListing(viewer, listing) ||
      (!isAdmin(viewer) && this.isUserSuspended(listing.sellerId))
    ) {
      return null;
    }
    const nextViews = Math.max(0, Number((listing as any).viewsCount) || 0) + 1;
    (listing as any).viewsCount = nextViews;
    this.saveImmediate();
    return {
      listingId: listing.id,
      viewsCount: nextViews,
    };
  }

  // ---- Comments ----

  async getListingComments(
    listingId: string,
    viewer: any | null,
    opts: { limit?: number; offset?: number }
  ) {
    const listing = this.store.listings.find((l) => l.id === listingId);
    if (!listing || !canViewListing(viewer, listing) || (!isAdmin(viewer) && this.isUserSuspended(listing.sellerId))) {
      return null;
    }

    if (!canViewListingComments(listing)) {
      return {
        threads: [],
        totalThreads: 0,
        totalCount: 0,
        limit: 5,
        offset: 0,
        hasMore: false,
        nextOffset: null,
        commentsEnabled: false,
      };
    }

    const result = paginateListingThreads({
      comments: this.store.comments || [],
      listing,
      users: this.store.users,
      sellers: this.store.sellers,
      limit: opts.limit,
      offset: opts.offset,
    });

    return {
      ...result,
      commentsEnabled: true,
    };
  }

  async createComment(currentUser: any, listingId: string, bodyRaw: unknown, parentIdRaw: unknown) {
    const listing = this.store.listings.find((l) => l.id === listingId);
    if (!listing || !canViewListing(currentUser, listing)) {
      throw new RepositoryError(404, 'الإعلان غير موجود');
    }
    if (!canViewListingComments(listing)) {
      throw new RepositoryError(403, 'الأسئلة والتعليقات متاحة فقط على الإعلانات المنشورة');
    }
    if (this.isUserSuspended(listing.sellerId)) {
      throw new RepositoryError(
        403,
        'هذا الحساب موقوف حالياً ولا يمكن التعليق على إعلاناته',
        'seller_suspended'
      );
    }

    const cleanBody = normalizeAndValidateCommentBody(bodyRaw);
    const parentId =
      typeof parentIdRaw === 'string' && parentIdRaw.trim() ? parentIdRaw.trim() : null;

    let parentComment: CommentRecord | undefined;
    if (parentId !== null) {
      if (!canReplyToListingComment(currentUser, listing)) {
        throw new RepositoryError(403, 'يجب تسجيل الدخول للرد على التعليقات في الإعلانات المنشورة', 'forbidden');
      }
      parentComment = (this.store.comments || []).find(
        (c) => c.id === parentId && c.listingId === listing.id
      );
      if (!parentComment) {
        throw new RepositoryError(404, 'التعليق الأساسي غير موجود');
      }
      if (parentComment.parentId !== null) {
        throw new RepositoryError(400, 'لا يمكن الرد على رد؛ يرجى الرد على السؤال الأساسي');
      }
    }

    this.store.comments = this.store.comments || [];
    if (
      isDuplicateRecentComment({
        comments: this.store.comments,
        listingId: listing.id,
        parentId,
        authorId: currentUser.id,
        body: cleanBody,
      })
    ) {
      throw new RepositoryError(400, 'تم إرسال هذا التعليق بالفعل قبل قليل');
    }

    const nowIso = new Date().toISOString();
    const record: CommentRecord = {
      id: `cmt_${crypto.randomUUID().slice(0, 8)}`,
      listingId: listing.id,
      parentId,
      authorId: currentUser.id,
      authorName: currentUser.name,
      body: cleanBody,
      isEdited: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    this.store.comments.push(record);

    let notifyUserId: string | undefined;
    let notification: any;
    if (parentId === null && currentUser.id !== listing.sellerId) {
      notification = this.createNotificationRecord({
        userId: listing.sellerId,
        type: 'new_comment',
        title: `سؤال جديد من ${currentUser.name}`,
        body: `على إعلان «${listing.title}»: ${cleanBody.slice(0, 90)}`,
        listingId: listing.id,
        commentId: record.id,
      });
      notifyUserId = listing.sellerId;
    } else if (parentComment && parentComment.authorId !== currentUser.id) {
      const isReplierSeller = currentUser.id === listing.sellerId;
      const sellerProfile = isReplierSeller
        ? this.store.sellers.find((s) => s.userId === listing.sellerId)
        : undefined;
      const replierLabel = isReplierSeller
        ? sellerProfile?.displayName || currentUser.name
        : currentUser.name;
      notification = this.createNotificationRecord({
        userId: parentComment.authorId,
        type: 'comment_reply',
        title: `رد ${replierLabel} على ${isReplierSeller ? 'سؤالك' : 'تعليقك'}`,
        body: `على إعلان «${listing.title}»: ${cleanBody.slice(0, 90)}`,
        listingId: listing.id,
        commentId: record.id,
      });
      notifyUserId = parentComment.authorId;
    }

    this.saveImmediate();
    return {
      comment: toPublicComment(record, listing, this.store.users, this.store.sellers),
      notifyUserId,
      notification,
    };
  }

  async updateComment(currentUser: any, commentId: string, bodyRaw: unknown) {
    const comment = (this.store.comments || []).find((c) => c.id === commentId);
    if (!comment) {
      throw new RepositoryError(404, 'التعليق غير موجود');
    }
    const listing = this.store.listings.find((l) => l.id === comment.listingId);
    if (!listing || !canViewListing(currentUser, listing)) {
      throw new RepositoryError(404, 'التعليق غير موجود');
    }
    if (!canViewListingComments(listing)) {
      throw new RepositoryError(403, 'لا يمكن تعديل تعليقات إعلان غير منشور');
    }
    if (!canEditComment(currentUser, comment, listing)) {
      throw new RepositoryError(403, 'غير مصرح لك بتعديل هذا التعليق');
    }

    const cleanBody = normalizeAndValidateCommentBody(bodyRaw);
    comment.body = cleanBody;
    comment.isEdited = true;
    comment.updatedAt = new Date().toISOString();
    this.saveImmediate();

    return {
      comment: toPublicComment(comment, listing, this.store.users, this.store.sellers),
    };
  }

  async deleteComment(currentUser: any, commentId: string, reasonRaw: unknown) {
    const comment = (this.store.comments || []).find((c) => c.id === commentId);
    if (!comment) {
      throw new RepositoryError(404, 'التعليق غير موجود');
    }
    const listing = this.store.listings.find((l) => l.id === comment.listingId);
    if (!listing || !canViewListing(currentUser, listing)) {
      throw new RepositoryError(404, 'التعليق غير موجود');
    }
    if (!canDeleteComment(currentUser, comment)) {
      throw new RepositoryError(403, 'غير مصرح لك بحذف هذا التعليق');
    }

    const deletedIds = new Set<string>([comment.id]);
    for (const c of this.store.comments || []) {
      if (c.parentId === comment.id) {
        deletedIds.add(c.id);
      }
    }

    const reason = validateOptionalText(reasonRaw, {
      label: 'سبب الحذف',
      maxLength: 300,
      defaultValue: '',
    });

    this.store.comments = (this.store.comments || []).filter((c) => !deletedIds.has(c.id));

    if (isAdmin(currentUser) && comment.authorId !== currentUser.id) {
      const nowIso = new Date().toISOString();
      for (const rep of this.store.reports || []) {
        if (rep.status === 'open' && rep.commentId && deletedIds.has(rep.commentId)) {
          rep.status = 'resolved';
          rep.resolvedAt = nowIso;
          rep.resolvedBy = currentUser.id;
          rep.resolutionNote = reason || 'تمت إزالة التعليق المخالف';
        }
      }
      this.store.auditLogs.unshift(
        createAuditLogEntry({
          actorId: currentUser.id,
          actorName: currentUser.name,
          action: 'إزالة تعليق مخالف',
          targetType: 'comment',
          targetId: comment.id,
          note: reason || comment.body.slice(0, 90),
          createdAt: nowIso,
        })
      );
    }

    this.saveImmediate();
    return { ok: true as const, deletedIds: [...deletedIds] };
  }

  // ---- Conversations & messages ----

  async getConversationsForUser(currentUser: any) {
    return visibleConversations(currentUser, this.store.conversations).map((c) =>
      toUserConversation(c, currentUser.id, this.store)
    );
  }

  async startConversation(currentUser: any, rawListingId: unknown, initialMessage: unknown) {
    if (typeof rawListingId !== 'string' || !rawListingId.trim()) {
      throw new RepositoryError(400, 'معرف الإعلان مطلوب');
    }
    const listingId = rawListingId.trim();
    const listing = this.store.listings.find((l) => l.id === listingId);
    if (!listing || !canViewListing(currentUser, listing)) {
      throw new RepositoryError(404, 'الإعلان غير موجود');
    }
    if (listing.sellerId === currentUser.id) {
      throw new RepositoryError(400, 'لا يمكنك بدء محادثة على إعلانك الخاص');
    }
    if (listing.status !== 'Published') {
      throw new RepositoryError(400, 'لا يمكن بدء محادثة على إعلان غير منشور', 'listing_not_published');
    }
    const sellerUser = this.store.users.find((u) => u.id === listing.sellerId);
    if (!sellerUser || sellerUser.status === 'suspended') {
      throw new RepositoryError(403, 'لا يمكن التواصل مع هذا الحساب حالياً', 'seller_suspended');
    }

    const cleanInitial = validateOptionalText(initialMessage, {
      label: 'نص الرسالة',
      maxLength: INPUT_LIMITS.messageBodyMax,
      allowNewlines: true,
      defaultValue: '',
      code: 'invalid_message_body',
    });

    let conv = this.store.conversations.find(
      (c) => c.listingId === listingId && c.buyerId === currentUser.id
    );

    const nowIso = new Date().toISOString();
    if (!conv) {
      conv = {
        id: `conv_${crypto.randomUUID().slice(0, 6)}`,
        listingId,
        buyerId: currentUser.id,
        sellerId: listing.sellerId,
        updatedAt: nowIso,
        readAtByUserId: { [currentUser.id]: nowIso },
        messages: [],
      };
      this.store.conversations.unshift(conv);
    }

    let recipientId: string | undefined;
    let recipientConversation: any;
    let notification: any;

    if (cleanInitial) {
      const msgIso = new Date().toISOString();
      conv.messages.push({
        id: `msg_${crypto.randomUUID().slice(0, 6)}`,
        conversationId: conv.id,
        senderId: currentUser.id,
        body: cleanInitial,
        createdAt: msgIso,
      });
      conv.updatedAt = msgIso;
      conv.readAtByUserId = { ...(conv.readAtByUserId || {}), [currentUser.id]: msgIso };
      this.markConversationMessageNotificationsReadInternal(currentUser.id, conv.id);

      const otherId = currentUser.id === conv.buyerId ? conv.sellerId : conv.buyerId;
      if (otherId && otherId !== currentUser.id) {
        recipientId = otherId;
        notification = this.createNotificationRecord({
          userId: otherId,
          type: 'new_message',
          title: `رسالة جديدة من ${currentUser.name}`,
          body: cleanInitial.slice(0, 90),
          listingId: conv.listingId,
          conversationId: conv.id,
        });
        recipientConversation = toUserConversation(conv, otherId, this.store);
      }
    }

    this.saveImmediate();
    return {
      conversation: toUserConversation(conv, currentUser.id, this.store),
      recipientId,
      recipientConversation,
      notification,
    };
  }

  async sendMessage(currentUser: any, conversationId: string, bodyRaw: unknown) {
    const conv = this.store.conversations.find((c) => c.id === conversationId);
    if (!conv) throw new RepositoryError(404, 'المحادثة غير موجودة');
    if (!canAccessConversation(currentUser, conv)) {
      throw new RepositoryError(403, 'غير مصرح لك بالوصول لهذه المحادثة');
    }
    const otherId = currentUser.id === conv.buyerId ? conv.sellerId : conv.buyerId;
    if (otherId && this.isUserSuspended(otherId)) {
      throw new RepositoryError(
        403,
        'لا يمكن إرسال رسائل لهذا الحساب لأنه موقوف حالياً',
        'seller_suspended'
      );
    }
    const cleanBody = validateRequiredText(bodyRaw, {
      label: 'نص الرسالة',
      minLength: INPUT_LIMITS.messageBodyMin,
      maxLength: INPUT_LIMITS.messageBodyMax,
      allowNewlines: true,
      code: 'invalid_message_body',
    });

    const message = {
      id: `msg_${crypto.randomUUID().slice(0, 6)}`,
      conversationId: conv.id,
      senderId: currentUser.id,
      body: cleanBody,
      createdAt: new Date().toISOString(),
    };
    conv.messages.push(message);
    conv.updatedAt = message.createdAt;
    conv.readAtByUserId = { ...(conv.readAtByUserId || {}), [currentUser.id]: message.createdAt };
    this.markConversationMessageNotificationsReadInternal(currentUser.id, conv.id);

    let recipientId: string | undefined;
    let recipientConversation: any;
    let notification: any;
    if (otherId && otherId !== currentUser.id) {
      recipientId = otherId;
      notification = this.createNotificationRecord({
        userId: otherId,
        type: 'new_message',
        title: `رسالة جديدة من ${currentUser.name}`,
        body: message.body.slice(0, 90),
        listingId: conv.listingId,
        conversationId: conv.id,
      });
      recipientConversation = toUserConversation(conv, otherId, this.store);
    }

    this.saveImmediate();
    return {
      message,
      conversation: toUserConversation(conv, currentUser.id, this.store),
      recipientId,
      recipientConversation,
      notification,
    };
  }

  async markConversationRead(currentUser: any, conversationId: string) {
    const conv = this.store.conversations.find((c) => c.id === conversationId);
    if (!conv) throw new RepositoryError(404, 'المحادثة غير موجودة');
    if (!canAccessConversation(currentUser, conv)) {
      throw new RepositoryError(403, 'غير مصرح لك بالوصول لهذه المحادثة');
    }

    const nowIso = new Date().toISOString();
    conv.readAtByUserId = { ...(conv.readAtByUserId || {}), [currentUser.id]: nowIso };
    const changed = this.markConversationMessageNotificationsReadInternal(currentUser.id, conv.id);
    const otherId = currentUser.id === conv.buyerId ? conv.sellerId : conv.buyerId;
    const recipientConversation =
      otherId && otherId !== currentUser.id
        ? toUserConversation(conv, otherId, this.store)
        : undefined;

    this.saveImmediate();
    return {
      conversation: toUserConversation(conv, currentUser.id, this.store),
      recipientId: otherId && otherId !== currentUser.id ? otherId : undefined,
      recipientConversation,
      notificationsUpdatedUserId: changed ? currentUser.id : undefined,
      notifications: changed
        ? (this.store.notifications || []).filter((n) => n.userId === currentUser.id)
        : undefined,
    };
  }

  // ---- Price offers / Sowm ----

  async getListingOffers(listingId: string, viewer: any | null) {
    const listing = this.store.listings.find((l) => l.id === listingId);
    if (
      !listing ||
      !canViewListing(viewer, listing) ||
      (!isAdmin(viewer) && this.isUserSuspended(listing.sellerId))
    ) {
      return null;
    }

    const rawOffers = (this.store.priceOffers || []).filter((o) => o.listingId === listing.id);
    const summary = computeListingOfferSummary(rawOffers);
    const allowPriceOffers =
      listing.allowPriceOffers !== undefined
        ? Boolean(listing.allowPriceOffers)
        : Boolean(listing.isNegotiable);

    const activeOffers = rawOffers
      .filter((o) => o.status !== 'rejected')
      .sort((a, b) => {
        const diff = Number(b.offeredPrice) - Number(a.offeredPrice);
        if (diff !== 0) return diff;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      })
      .slice(0, 30);

    const visibleRejectedOffers = viewer
      ? rawOffers
          .filter(
            (o) =>
              o.status === 'rejected' &&
              (o.buyerId === viewer.id || o.sellerId === viewer.id || isAdmin(viewer))
          )
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
          .slice(0, 10)
      : [];

    const publicOffers = [...activeOffers, ...visibleRejectedOffers].map((o) =>
      toPublicListingBid(o, viewer)
    );

    return {
      listingId: listing.id,
      allowPriceOffers,
      highestBid: summary.highestBid,
      bidsCount: summary.bidsCount,
      acceptedBidId: summary.acceptedBidId,
      offers: publicOffers,
    };
  }

  async createOffer(currentUser: any, listingId: string, body: any) {
    const listing = this.store.listings.find((l) => l.id === listingId);
    if (!listing || !canViewListing(currentUser, listing)) {
      throw new RepositoryError(404, 'الإعلان غير موجود');
    }
    if (listing.sellerId === currentUser.id) {
      throw new RepositoryError(400, 'لا يمكنك تقديم سومة على إعلانك الخاص');
    }
    if (listing.status !== 'Published') {
      throw new RepositoryError(
        400,
        'يمكن تقديم السومات وعروض الأسعار على الإعلانات المنشورة فقط',
        'listing_not_published'
      );
    }
    const sellerUser = this.store.users.find((u) => u.id === listing.sellerId);
    if (!sellerUser || sellerUser.status === 'suspended') {
      throw new RepositoryError(403, 'لا يمكن تقديم سومات لهذا الحساب حالياً', 'seller_suspended');
    }

    const offersAllowed =
      listing.allowPriceOffers !== undefined ? listing.allowPriceOffers : listing.isNegotiable;
    if (!offersAllowed) {
      throw new RepositoryError(400, 'هذا الإعلان بالحد (سعر نهائي) ولا يقبل السومات');
    }

    const offeredPrice = parseFinitePositiveNumber(body?.offeredPrice, {
      label: 'قيمة السومة',
      minInclusive: 100,
      max: INPUT_LIMITS.offerPriceMax,
      code: 'invalid_offer_price',
    });

    const existingListingOffers = (this.store.priceOffers || []).filter(
      (o) => o.listingId === listing.id
    );
    const currentSummary = computeListingOfferSummary(existingListingOffers);
    if (currentSummary.highestBid !== null && offeredPrice <= currentSummary.highestBid) {
      throw new RepositoryError(
        400,
        `يجب أن تكون سومتك أعلى من أعلى سوم حالي (${currentSummary.highestBid.toLocaleString('en-US')} ر.س)`,
        'bid_too_low'
      );
    }

    const maxQty = Math.max(1, Number(listing.quantity) || 1);
    const rawQty = body?.quantity === undefined || body?.quantity === null ? 1 : body?.quantity;
    const quantity = parsePositiveInteger(rawQty, {
      label: 'الكمية',
      min: 1,
      max: maxQty,
      code: 'invalid_offer_quantity',
    });
    const note = validateOptionalText(body?.note, {
      label: 'ملاحظات السومة',
      maxLength: INPUT_LIMITS.offerNoteMax,
      allowNewlines: true,
      defaultValue: '',
      code: 'invalid_offer_note',
    });

    const nowIso = new Date().toISOString();
    const offer = {
      id: `off_${crypto.randomUUID().slice(0, 6)}`,
      listingId: listing.id,
      buyerId: currentUser.id,
      buyerName: currentUser.name,
      sellerId: listing.sellerId,
      offeredPrice,
      quantity,
      note,
      status: 'pending',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    this.store.priceOffers = this.store.priceOffers || [];
    this.store.priceOffers.unshift(offer);

    let conv = this.store.conversations.find(
      (c) => c.listingId === listing.id && c.buyerId === currentUser.id
    );
    if (!conv) {
      conv = {
        id: `conv_${crypto.randomUUID().slice(0, 6)}`,
        listingId: listing.id,
        buyerId: currentUser.id,
        sellerId: listing.sellerId,
        updatedAt: nowIso,
        readAtByUserId: { [currentUser.id]: nowIso },
        messages: [],
      };
      this.store.conversations.unshift(conv);
    }
    const offerMsgBody = `سومة جديدة: ${offeredPrice.toLocaleString('en-US')} ر.س للرأس${offer.quantity > 1 ? ` (الكمية: ${offer.quantity} رأس)` : ''}${note ? ` — ${note}` : ''}`;
    conv.messages.push({
      id: `msg_${crypto.randomUUID().slice(0, 6)}`,
      conversationId: conv.id,
      senderId: currentUser.id,
      body: offerMsgBody,
      createdAt: nowIso,
    });
    conv.updatedAt = nowIso;
    conv.readAtByUserId = { ...(conv.readAtByUserId || {}), [currentUser.id]: nowIso };

    let recipientId: string | undefined;
    let recipientConversation: any;
    let notification: any;
    if (listing.sellerId !== currentUser.id) {
      recipientId = listing.sellerId;
      notification = this.createNotificationRecord({
        userId: listing.sellerId,
        type: 'new_message',
        title: `سومة جديدة بقيمة ${offeredPrice.toLocaleString('en-US')} ر.س من ${currentUser.name}`,
        body: offerMsgBody,
        listingId: listing.id,
        conversationId: conv.id,
      });
      recipientConversation = toUserConversation(conv, listing.sellerId, this.store);
    }

    const summary = computeListingOfferSummary(
      this.store.priceOffers.filter((o) => o.listingId === listing.id)
    );
    this.saveImmediate();
    return { offer, summary, recipientId, recipientConversation, notification };
  }

  async respondToOffer(currentUser: any, offerId: string, rawStatus: unknown) {
    const offer = (this.store.priceOffers || []).find((o) => o.id === offerId);
    if (!offer) throw new RepositoryError(404, 'السومة غير موجودة');
    if (!canRespondToOffer(currentUser, offer)) {
      throw new RepositoryError(403, 'صلاحية البائع مطلوبة للرد على السومة');
    }
    if (rawStatus !== 'accepted' && rawStatus !== 'rejected') {
      throw new RepositoryError(400, 'حالة الرد على السومة يجب أن تكون accepted أو rejected');
    }

    const nextStatus = rawStatus;
    offer.status = nextStatus;
    offer.updatedAt = new Date().toISOString();

    const listing = this.store.listings.find((l) => l.id === offer.listingId);
    const listingTitle = listing?.title || 'الإعلان';

    const notification =
      nextStatus === 'accepted'
        ? this.createNotificationRecord({
            userId: offer.buyerId,
            type: 'offer_accepted',
            title: 'تم قبول سومتك بنجاح',
            body: `وافق المربي على سومتك بقيمة ${Number(offer.offeredPrice).toLocaleString('en-US')} ر.س على إعلان «${listingTitle}».`,
            listingId: offer.listingId,
          })
        : this.createNotificationRecord({
            userId: offer.buyerId,
            type: 'offer_rejected',
            title: 'تحديث على السومة المقدمة',
            body: `تم الاعتذار عن سومتك على إعلان «${listingTitle}». يمكنك تقديم سومة أعلى أو التواصل مع المربي.`,
            listingId: offer.listingId,
          });

    if (isAdmin(currentUser)) {
      this.store.auditLogs.unshift({
        id: `aud_${crypto.randomUUID().slice(0, 6)}`,
        actorId: currentUser.id,
        actorName: currentUser.name,
        action: nextStatus === 'accepted' ? 'قبول سومة' : 'رفض سومة',
        targetType: 'offer',
        targetId: offer.id,
        note: `${offer.offeredPrice} ر.س`,
        createdAt: offer.updatedAt,
      });
    }

    const summary = computeListingOfferSummary(
      (this.store.priceOffers || []).filter((o) => o.listingId === offer.listingId)
    );
    this.saveImmediate();
    return {
      offer,
      summary,
      buyerNotification: { userId: offer.buyerId, notification },
    };
  }

  // ---- Seller reviews, verification & reports ----

  async getSellerReviews(
    sellerId: string,
    viewer: any | null,
    opts: { limit: number; offset: number }
  ) {
    const seller = this.store.sellers.find((s) => s.userId === sellerId);
    if (!seller || (!isAdmin(viewer) && this.isUserSuspended(sellerId))) {
      return null;
    }

    const sellerReviewsList = (this.store.sellerReviews || [])
      .filter((r) => r.sellerId === sellerId)
      .sort(
        (a, b) =>
          new Date(b.updatedAt || b.createdAt).getTime() -
          new Date(a.updatedAt || a.createdAt).getTime()
      );

    const ratingBreakdown: Record<1 | 2 | 3 | 4 | 5, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    let ratingSum = 0;
    for (const rev of sellerReviewsList) {
      const stars = Number(rev.rating) as 1 | 2 | 3 | 4 | 5;
      if (stars >= 1 && stars <= 5) {
        ratingBreakdown[stars] += 1;
        ratingSum += stars;
      }
    }

    const totalCount = sellerReviewsList.length;
    const averageRating =
      totalCount > 0 ? Math.round((ratingSum / totalCount) * 10) / 10 : seller.rating || 0;
    const paged = sellerReviewsList.slice(opts.offset, opts.offset + opts.limit);
    const hasMore = opts.offset + paged.length < totalCount;
    const nextOffset = hasMore ? opts.offset + paged.length : null;

    const myReview = viewer
      ? sellerReviewsList.find((r) => r.reviewerId === viewer.id) || null
      : null;

    let canReview = false;
    let reviewEligibilityReason: 'unauthenticated' | 'self_review' | 'no_interaction' | null = null;
    if (!viewer) {
      reviewEligibilityReason = 'unauthenticated';
    } else if (viewer.id === sellerId) {
      reviewEligibilityReason = 'self_review';
    } else if (this.hasSellerInteraction(viewer.id, sellerId)) {
      canReview = true;
    } else {
      reviewEligibilityReason = 'no_interaction';
    }

    return {
      sellerId,
      reviews: paged,
      totalCount,
      limit: opts.limit,
      offset: opts.offset,
      hasMore,
      nextOffset,
      averageRating,
      ratingBreakdown,
      myReview,
      canReview,
      reviewEligibilityReason,
    };
  }

  async upsertSellerReview(currentUser: any, sellerId: string, body: any) {
    const seller = this.store.sellers.find((s) => s.userId === sellerId);
    if (!seller) {
      throw new RepositoryError(404, 'ملف المربي غير موجود');
    }
    if (this.isUserSuspended(sellerId)) {
      throw new RepositoryError(403, 'لا يمكن إرسال تقييم لحساب موقوف حالياً', 'seller_suspended');
    }
    if (currentUser.id === sellerId) {
      throw new RepositoryError(400, 'لا يمكنك تقييم مراحك أو حسابك الشخصي');
    }
    if (!this.hasSellerInteraction(currentUser.id, sellerId)) {
      throw new RepositoryError(
        403,
        'يتاح التقييم بعد بدء محادثة أو تقديم عرض سعر مع المربي لضمان مصداقية التقييمات',
        'review_requires_interaction'
      );
    }

    const parsedRating = parsePositiveInteger(body?.rating, {
      label: 'التقييم',
      min: 1,
      max: 5,
      code: 'invalid_rating',
    });
    const comment = validateOptionalText(body?.comment, {
      label: 'التعليق',
      maxLength: INPUT_LIMITS.reviewCommentMax,
      allowNewlines: true,
      defaultValue: '',
    });
    const nowIso = new Date().toISOString();

    this.store.sellerReviews = this.store.sellerReviews || [];
    const existingIdx = this.store.sellerReviews.findIndex(
      (r) => r.sellerId === sellerId && r.reviewerId === currentUser.id
    );

    let savedReview;
    if (existingIdx !== -1) {
      savedReview = {
        ...this.store.sellerReviews[existingIdx],
        reviewerName: currentUser.name,
        rating: parsedRating,
        comment,
        updatedAt: nowIso,
      };
      this.store.sellerReviews[existingIdx] = savedReview;
    } else {
      savedReview = {
        id: `rev_${crypto.randomUUID().slice(0, 6)}`,
        sellerId,
        reviewerId: currentUser.id,
        reviewerName: currentUser.name,
        rating: parsedRating,
        comment,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      this.store.sellerReviews.unshift(savedReview);
    }

    const sellerReviewsList = this.store.sellerReviews
      .filter((r) => r.sellerId === sellerId)
      .sort(
        (a, b) =>
          new Date(b.updatedAt || b.createdAt).getTime() -
          new Date(a.updatedAt || a.createdAt).getTime()
      );
    const sum = sellerReviewsList.reduce((acc, r) => acc + Number(r.rating || 0), 0);
    seller.ratingCount = sellerReviewsList.length;
    seller.rating =
      sellerReviewsList.length > 0 ? Math.round((sum / sellerReviewsList.length) * 10) / 10 : 0;

    this.saveImmediate();
    return {
      created: existingIdx === -1,
      review: savedReview,
      seller: toPublicSeller(seller, this.isSellerContactAvailable(seller)),
      reviews: sellerReviewsList.slice(0, 10),
    };
  }

  async getSellerVerification(currentUser: any) {
    const seller = this.store.sellers.find((s) => s.userId === currentUser.id);
    if (!seller) return { seller: null };
    const status = resolveSellerVerificationStatus(seller);
    return {
      seller: {
        userId: seller.userId,
        displayName: seller.displayName,
        verificationStatus: status,
        verifiedAt: status === 'Verified' ? seller.verifiedAt || null : null,
        verificationNote: seller.verificationNote || null,
        verificationRequestedAt: seller.verificationRequestedAt || null,
        verificationReviewedAt: seller.verificationReviewedAt || null,
      },
    };
  }

  async requestSellerVerification(currentUser: any) {
    if (!currentUser?.phone) {
      throw new RepositoryError(
        403,
        'يرجى إكمال بيانات الحساب وإضافة رقم الجوال السعودي أولاً قبل طلب توثيق الحساب',
        'phone_required'
      );
    }
    let seller = this.store.sellers.find((s) => s.userId === currentUser.id);
    const nowIso = new Date().toISOString();

    if (!seller) {
      seller = {
        userId: currentUser.id,
        displayName: `مراح ${currentUser.name}`,
        bio: 'مربٍ وبائع مواشٍ مسجل في منصة رِفاد.',
        regionId: 'reg_riyadh',
        city: 'الرياض',
        phone: currentUser.phone,
        whatsapp: phoneToWhatsappDigits(currentUser.phone),
        verificationStatus: 'Pending',
        verifiedAt: null,
        verificationNote: null,
        verificationRequestedAt: nowIso,
        verificationReviewedAt: null,
        yearsExperience: 2,
        specialty: 'أغنام وماعز',
        rating: 0,
        ratingCount: 0,
        totalSales: 0,
      };
      this.store.sellers.push(seller);
    } else {
      const currentStatus = resolveSellerVerificationStatus(seller);
      if (currentStatus === 'Verified') {
        throw new RepositoryError(400, 'حساب المربي موثق بالفعل');
      }
      if (!seller.phone && currentUser.phone) {
        seller.phone = currentUser.phone;
        seller.whatsapp = phoneToWhatsappDigits(currentUser.phone);
      }
      seller.verificationStatus = 'Pending';
      seller.verifiedAt = null;
      seller.verificationNote = null;
      seller.verificationRequestedAt = nowIso;
    }

    this.saveImmediate();
    return {
      seller: {
        userId: seller.userId,
        displayName: seller.displayName,
        verificationStatus: seller.verificationStatus,
        verifiedAt: seller.verifiedAt,
        verificationNote: seller.verificationNote,
        verificationRequestedAt: seller.verificationRequestedAt,
        verificationReviewedAt: seller.verificationReviewedAt,
      },
    };
  }

  async createReport(currentUser: any, body: any) {
    const { listingId: rawListingId, commentId, reason, details } = body || {};
    if (typeof rawListingId !== 'string' || !rawListingId.trim()) {
      throw new RepositoryError(400, 'معرف الإعلان مطلوب');
    }
    const listingId = rawListingId.trim();

    const cleanReason = validateRequiredText(reason, {
      label: 'سبب البلاغ',
      minLength: INPUT_LIMITS.reportReasonMin,
      maxLength: INPUT_LIMITS.reportReasonMax,
      code: 'invalid_report_reason',
    });
    const cleanDetails = validateOptionalText(details, {
      label: 'تفاصيل البلاغ',
      maxLength: INPUT_LIMITS.reportDetailsMax,
      allowNewlines: true,
      defaultValue: '',
      code: 'invalid_report_details',
    });

    const listing = this.store.listings.find((l) => l.id === listingId);
    if (!listing || !canViewListing(currentUser, listing)) {
      throw new RepositoryError(404, 'الإعلان غير موجود');
    }

    const cleanCommentId = typeof commentId === 'string' && commentId.trim() ? commentId.trim() : null;
    const targetType: 'listing' | 'comment' = cleanCommentId ? 'comment' : 'listing';
    if (cleanCommentId) {
      if (listing.status !== 'Published') {
        throw new RepositoryError(404, 'التعليق غير موجود');
      }
      const targetComment = (this.store.comments || []).find(
        (c) => c.id === cleanCommentId && c.listingId === listing.id
      );
      if (!targetComment) {
        throw new RepositoryError(404, 'التعليق غير موجود');
      }
      if (targetComment.authorId === currentUser.id) {
        throw new RepositoryError(400, 'لا يمكنك الإبلاغ عن تعليقك الشخصي');
      }
    }

    const duplicateOpen = (this.store.reports || []).some((r) => {
      const normalized = normalizeReportRecord(r);
      return (
        normalized.status === 'open' &&
        normalized.reporterId === currentUser.id &&
        normalized.targetType === targetType &&
        normalized.listingId === listing.id &&
        normalized.commentId === cleanCommentId
      );
    });
    if (duplicateOpen) {
      throw new RepositoryError(409, 'تم إرسال بلاغ مماثل مسبقاً وهو قيد المراجعة');
    }

    const report = {
      id: `rep_${crypto.randomUUID().slice(0, 6)}`,
      targetType,
      reporterId: currentUser.id,
      listingId: listing.id,
      commentId: cleanCommentId,
      reason: cleanReason,
      details: cleanDetails,
      status: 'open',
      createdAt: new Date().toISOString(),
      resolvedAt: null,
      resolutionNote: null,
    };
    this.store.reports.unshift(report);
    this.saveImmediate();
    return { report };
  }

  // ---- Admin ----

  async getAdminOverview() {
    return buildAdminOverview(this.store);
  }

  async listAdminUsers(query: {
    q?: string;
    role?: string;
    status?: string;
    verificationStatus?: string;
    limit?: unknown;
    offset?: unknown;
  }) {
    const summaries = this.store.users.map((user) => {
      const seller = this.store.sellers.find((s) => s.userId === user.id);
      return toAdminUserSummary(user, seller, this.store.listings);
    });
    const filtered = filterAdminUsers(summaries, query).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    const paged = paginateAdminItems(filtered, query, { defaultLimit: 50, maxLimit: 100 });
    return {
      users: paged.items,
      total: paged.totalCount,
      totalCount: paged.totalCount,
      limit: paged.limit,
      offset: paged.offset,
      hasMore: paged.hasMore,
      nextOffset: paged.nextOffset,
    };
  }

  async suspendUser(currentUser: any, targetUserId: string, reason: unknown) {
    const targetUser = this.store.users.find((u) => u.id === targetUserId);
    const { auditEntry } = applyUserSuspension({
      actor: currentUser,
      actorName: currentUser.name,
      targetUser,
      allUsers: this.store.users,
      reason,
    });
    const revokedSessionIds = await this.revokeAllSessionsForUser(targetUser.id);
    this.store.auditLogs.unshift(auditEntry);
    this.saveImmediate();
    const seller = this.store.sellers.find((s) => s.userId === targetUser.id);
    return {
      user: toAdminUserSummary(targetUser, seller, this.store.listings),
      auditEntry,
      revokedSessionIds,
    };
  }

  async reactivateUser(currentUser: any, targetUserId: string, reason: unknown) {
    const targetUser = this.store.users.find((u) => u.id === targetUserId);
    const { auditEntry } = applyUserReactivation({
      actor: currentUser,
      actorName: currentUser.name,
      targetUser,
      reason,
    });
    this.store.auditLogs.unshift(auditEntry);
    this.saveImmediate();
    const seller = this.store.sellers.find((s) => s.userId === targetUser.id);
    return {
      user: toAdminUserSummary(targetUser, seller, this.store.listings),
      auditEntry,
    };
  }

  async listAdminSellers(query: {
    status?: string;
    q?: string;
    limit?: unknown;
    offset?: unknown;
  }) {
    const statusFilter = query.status || 'all';
    const q = typeof query.q === 'string' ? query.q.trim().toLowerCase() : '';

    const items = this.store.users
      .filter((u) => this.store.sellers.some((s) => s.userId === u.id))
      .map((u) => {
        const seller = this.store.sellers.find((s) => s.userId === u.id);
        return toAdminUserSummary(u, seller, this.store.listings);
      })
      .filter((summary) => {
        if (!summary.sellerProfile) return false;
        if (
          statusFilter &&
          statusFilter !== 'all' &&
          summary.sellerProfile.verificationStatus !== statusFilter
        ) {
          return false;
        }
        if (!q) return true;
        return (
          summary.name.toLowerCase().includes(q) ||
          summary.phone.toLowerCase().includes(q) ||
          summary.sellerProfile.displayName.toLowerCase().includes(q) ||
          summary.sellerProfile.city.toLowerCase().includes(q)
        );
      });

    const paged = paginateAdminItems(items, query, { defaultLimit: 50, maxLimit: 100 });
    return {
      sellers: paged.items,
      totalCount: paged.totalCount,
      limit: paged.limit,
      offset: paged.offset,
      hasMore: paged.hasMore,
      nextOffset: paged.nextOffset,
    };
  }

  async reviewSellerVerification(
    currentUser: any,
    targetUserId: string,
    status: unknown,
    reason: unknown
  ) {
    const targetUser = this.store.users.find((u) => u.id === targetUserId);
    const seller = this.store.sellers.find((s) => s.userId === targetUserId);
    if (!targetUser || !seller) {
      throw new RepositoryError(404, 'ملف المربي غير موجود');
    }

    const { verificationStatus, auditEntry } = applySellerVerificationDecision({
      actor: currentUser,
      actorName: currentUser.name,
      seller,
      targetUserName: targetUser.name,
      status,
      reason,
    });

    let notification: { userId: string; notification: any } | undefined;
    if (verificationStatus === 'Verified') {
      notification = {
        userId: seller.userId,
        notification: this.createNotificationRecord({
          userId: seller.userId,
          type: 'seller_verified',
          title: 'تم توثيق حسابك كمربي معتمد',
          body: `أصبح حساب «${seller.displayName}» يحمل شارة المربي الموثق في السوق.`,
        }),
      };
    } else if (verificationStatus === 'Rejected') {
      notification = {
        userId: seller.userId,
        notification: this.createNotificationRecord({
          userId: seller.userId,
          type: 'seller_verification_rejected',
          title: 'تحديث حول طلب توثيق المربي',
          body: seller.verificationNote
            ? `لم يتم اعتماد التوثيق حالياً: ${seller.verificationNote}`
            : 'لم يتم اعتماد طلب التوثيق حالياً، يرجى مراجعة بيانات المراح.',
        }),
      };
    }

    this.store.auditLogs.unshift(auditEntry);
    this.saveImmediate();
    return {
      user: toAdminUserSummary(targetUser, seller, this.store.listings),
      seller: toPublicSeller(seller, this.isSellerContactAvailable(seller)),
      auditEntry,
      notification,
    };
  }

  async listAdminReports(query: {
    status?: string;
    targetType?: string;
    q?: string;
    limit?: unknown;
    offset?: unknown;
  }) {
    const statusFilter = query.status || 'all';
    const targetTypeFilter = query.targetType || 'all';
    const q = typeof query.q === 'string' ? query.q.trim().toLowerCase() : '';

    const items = (this.store.reports || [])
      .map((r) => toAdminReportItem(r, this.store))
      .filter((item) => {
        if (statusFilter !== 'all' && item.status !== statusFilter) return false;
        if (targetTypeFilter !== 'all' && item.targetType !== targetTypeFilter) return false;
        if (!q) return true;
        return (
          item.reason.toLowerCase().includes(q) ||
          item.details.toLowerCase().includes(q) ||
          item.reporterName.toLowerCase().includes(q) ||
          (item.listingTitle || '').toLowerCase().includes(q) ||
          (item.commentBody || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const paged = paginateAdminItems(items, query, { defaultLimit: 50, maxLimit: 100 });
    return {
      reports: paged.items,
      totalCount: paged.totalCount,
      limit: paged.limit,
      offset: paged.offset,
      hasMore: paged.hasMore,
      nextOffset: paged.nextOffset,
    };
  }

  async resolveReport(currentUser: any, reportId: string, statusRaw: unknown, noteRaw: unknown) {
    const report = this.store.reports.find((r) => r.id === reportId);
    if (!report) throw new RepositoryError(404, 'البلاغ غير موجود');

    const resolutionNote = validateAdminNote(noteRaw, {
      required: false,
      label: 'ملاحظة الإجراء',
      minLength: 2,
      maxLength: 300,
    });

    const nowIso = new Date().toISOString();
    report.targetType = report.targetType === 'comment' || report.commentId ? 'comment' : 'listing';
    report.status = statusRaw === 'dismissed' ? 'dismissed' : 'resolved';
    report.resolvedAt = nowIso;
    report.resolvedBy = currentUser.id;
    report.resolutionNote = resolutionNote;

    this.store.auditLogs.unshift(
      createAuditLogEntry({
        actorId: currentUser.id,
        actorName: currentUser.name,
        action: report.status === 'resolved' ? 'معالجة بلاغ' : 'إغلاق بلاغ',
        targetType: 'report',
        targetId: report.id,
        note: resolutionNote ? `${report.reason} — ${resolutionNote}` : report.reason,
        createdAt: nowIso,
      })
    );
    this.saveImmediate();
    return { report: toAdminReportItem(report, this.store) };
  }

  async listAdminAuditLogs(query: {
    targetType?: string;
    q?: string;
    limit?: unknown;
    offset?: unknown;
  }) {
    const targetTypeFilter = query.targetType || 'all';
    const q = typeof query.q === 'string' ? query.q.trim().toLowerCase() : '';

    const filteredLogs = (this.store.auditLogs || []).filter((log) => {
      if (targetTypeFilter !== 'all' && log.targetType !== targetTypeFilter) return false;
      if (!q) return true;
      return (
        String(log.action || '').toLowerCase().includes(q) ||
        String(log.actorName || '').toLowerCase().includes(q) ||
        String(log.note || '').toLowerCase().includes(q) ||
        String(log.targetId || '').toLowerCase().includes(q)
      );
    });

    const paged = paginateAdminItems(filteredLogs, query, { defaultLimit: 50, maxLimit: 200 });
    return {
      auditLogs: paged.items,
      totalCount: paged.totalCount,
      limit: paged.limit,
      offset: paged.offset,
      hasMore: paged.hasMore,
      nextOffset: paged.nextOffset,
    };
  }

  async approveListing(currentUser: any, listingId: string) {
    const listing = this.store.listings.find((l) => l.id === listingId);
    if (!listing) throw new RepositoryError(404, 'الإعلان غير موجود');

    const nowIso = new Date().toISOString();
    listing.status = 'Published';
    listing.rejectionReason = undefined;
    listing.publishedAt = nowIso;
    listing.updatedAt = nowIso;

    let notification: { userId: string; notification: any } | undefined;
    if (listing.sellerId !== currentUser.id) {
      notification = {
        userId: listing.sellerId,
        notification: this.createNotificationRecord({
          userId: listing.sellerId,
          type: 'listing_approved',
          title: 'تم اعتماد ونشر إعلانك',
          body: `تمت الموافقة على إعلان «${listing.title}» ونشره في السوق.`,
          listingId: listing.id,
        }),
      };
    }

    this.store.auditLogs.unshift(
      createAuditLogEntry({
        actorId: currentUser.id,
        actorName: currentUser.name,
        action: 'اعتماد ونشر إعلان',
        targetType: 'listing',
        targetId: listing.id,
        note: listing.title,
        createdAt: nowIso,
      })
    );

    this.saveImmediate();
    return { listing: toPublicListingRecord(listing, this.store.likes, this.store.priceOffers), notification };
  }

  async rejectListing(currentUser: any, listingId: string, reason: unknown) {
    const listing = this.store.listings.find((l) => l.id === listingId);
    if (!listing) throw new RepositoryError(404, 'الإعلان غير موجود');

    const cleanReason = validateAdminNote(reason, {
      required: true,
      label: 'سبب رفض الإعلان',
      minLength: 3,
      maxLength: 400,
    });

    const nowIso = new Date().toISOString();
    listing.status = 'Rejected';
    listing.rejectionReason = cleanReason!;
    listing.updatedAt = nowIso;

    let notification: { userId: string; notification: any } | undefined;
    if (listing.sellerId !== currentUser.id) {
      notification = {
        userId: listing.sellerId,
        notification: this.createNotificationRecord({
          userId: listing.sellerId,
          type: 'listing_rejected',
          title: 'تحديث على حالة إعلانك',
          body: `لم يُعتمد إعلان «${listing.title}» — السبب: ${listing.rejectionReason}`,
          listingId: listing.id,
        }),
      };
    }

    this.store.auditLogs.unshift(
      createAuditLogEntry({
        actorId: currentUser.id,
        actorName: currentUser.name,
        action: 'رفض إعلان',
        targetType: 'listing',
        targetId: listing.id,
        note: `${listing.title} — ${listing.rejectionReason}`,
        createdAt: nowIso,
      })
    );

    this.saveImmediate();
    return { listing: toPublicListingRecord(listing, this.store.likes, this.store.priceOffers), notification };
  }

  async createBreed(currentUser: any, body: any) {
    const { name, categoryId, origin, summary, avgWeightKg, priceRangeSar } = body || {};
    const cleanName = validateRequiredText(name, {
      label: 'اسم السلالة',
      minLength: INPUT_LIMITS.breedNameMin,
      maxLength: INPUT_LIMITS.breedNameMax,
      code: 'invalid_breed_name',
    });
    if (
      typeof categoryId !== 'string' ||
      !this.store.categories.some((c) => c.id === categoryId.trim() && c.parentId === null)
    ) {
      throw new RepositoryError(400, 'التصنيف الرئيسي المحدد غير صالح', 'invalid_category');
    }
    const cleanOrigin = validateOptionalText(origin, {
      label: 'المنشأ',
      maxLength: INPUT_LIMITS.breedFieldMax,
      defaultValue: 'المملكة العربية السعودية',
    });
    const cleanSummary = validateOptionalText(summary, {
      label: 'الوصف',
      maxLength: INPUT_LIMITS.breedFieldMax,
      allowNewlines: true,
      defaultValue: 'سلالة مضافة عبر إدارة المنصة.',
    });
    const cleanAvgWeight = validateOptionalText(avgWeightKg, {
      label: 'متوسط الوزن',
      maxLength: INPUT_LIMITS.breedFieldMax,
      defaultValue: '35 – 55 كجم',
    });
    const cleanPriceRange = validateOptionalText(priceRangeSar, {
      label: 'النطاق السعري',
      maxLength: INPUT_LIMITS.breedFieldMax,
      defaultValue: '1,200 – 2,000 ر.س',
    });

    const newBreed = {
      id: `brd_${crypto.randomUUID().slice(0, 6)}`,
      categoryId: categoryId.trim(),
      name: cleanName,
      slug: `breed-${Date.now()}`,
      origin: cleanOrigin || 'المملكة العربية السعودية',
      summary: cleanSummary || 'سلالة مضافة عبر إدارة المنصة.',
      avgWeightKg: cleanAvgWeight || '35 – 55 كجم',
      priceRangeSar: cleanPriceRange || '1,200 – 2,000 ر.س',
      imageUrl: IMG.naimi,
      characteristics: ['سلالة معتمدة في المنصة'],
    };
    this.store.breeds.push(newBreed);
    this.store.auditLogs.unshift(
      createAuditLogEntry({
        actorId: currentUser.id,
        actorName: currentUser.name,
        action: 'إضافة سلالة جديدة',
        targetType: 'breed',
        targetId: newBreed.id,
        note: newBreed.name,
      })
    );
    this.saveImmediate();
    return { breed: newBreed };
  }

  async createCategory(currentUser: any, body: any) {
    const { name, parentId, description, keywords } = body || {};
    const cleanName = validateRequiredText(name, {
      label: 'اسم الفئة الفرعية',
      minLength: INPUT_LIMITS.categoryNameMin,
      maxLength: INPUT_LIMITS.categoryNameMax,
      code: 'invalid_category_name',
    });
    const validatedParentId = validateCategoryParentAssignment({
      categories: this.store.categories,
      requestedParentId: parentId,
      isCreate: true,
    });
    const cleanDescription = validateOptionalText(description, {
      label: 'وصف الفئة',
      maxLength: INPUT_LIMITS.categoryDescriptionMax,
      allowNewlines: true,
      defaultValue: '',
    });
    const parsedKeywords = parseAndValidateKeywords(keywords);

    const newCat = {
      id: `sub_${crypto.randomUUID().slice(0, 6)}`,
      name: cleanName,
      slug: `sub-${Date.now()}`,
      parentId: validatedParentId,
      description: cleanDescription,
      keywords: parsedKeywords,
    };

    this.store.categories.push(newCat);
    this.store.auditLogs.unshift(
      createAuditLogEntry({
        actorId: currentUser.id,
        actorName: currentUser.name,
        action: 'إنشاء فئة فرعية ذكية',
        targetType: 'category',
        targetId: newCat.id,
        note: newCat.name,
      })
    );
    this.saveImmediate();
    return { category: newCat };
  }

  async updateCategory(currentUser: any, categoryId: string, body: any) {
    const idx = this.store.categories.findIndex((c) => c.id === categoryId);
    if (idx === -1) throw new RepositoryError(404, 'الفئة غير موجودة');

    const existing = this.store.categories[idx];
    const { name, parentId, description, keywords } = body || {};
    const cleanName =
      name !== undefined
        ? validateRequiredText(name, {
            label: 'اسم الفئة',
            minLength: INPUT_LIMITS.categoryNameMin,
            maxLength: INPUT_LIMITS.categoryNameMax,
            code: 'invalid_category_name',
          })
        : existing.name;

    let nextParentId = existing.parentId;
    if (parentId !== undefined) {
      nextParentId = validateCategoryParentAssignment({
        categories: this.store.categories,
        targetId: existing.id,
        existingParentId: existing.parentId,
        requestedParentId: parentId,
        isCreate: false,
      });
    }

    const cleanDescription =
      description !== undefined
        ? validateOptionalText(description, {
            label: 'وصف الفئة',
            maxLength: INPUT_LIMITS.categoryDescriptionMax,
            allowNewlines: true,
            defaultValue: '',
          })
        : existing.description;

    const parsedKeywords =
      keywords !== undefined ? parseAndValidateKeywords(keywords) : existing.keywords || [];

    const updated = {
      ...existing,
      name: cleanName,
      parentId: nextParentId,
      description: cleanDescription,
      keywords: parsedKeywords,
    };
    this.store.categories[idx] = updated;
    this.store.auditLogs.unshift(
      createAuditLogEntry({
        actorId: currentUser.id,
        actorName: currentUser.name,
        action: 'تعديل فئة فرعية',
        targetType: 'category',
        targetId: updated.id,
        note: updated.name,
      })
    );
    this.saveImmediate();
    return { category: updated };
  }

  async deleteCategory(currentUser: any, categoryId: string): Promise<void> {
    const target = this.store.categories.find((c) => c.id === categoryId);
    if (!target) throw new RepositoryError(404, 'الفئة غير موجودة');
    if (target.parentId === null) {
      throw new RepositoryError(400, 'لا يمكن حذف التصنيف الرئيسي');
    }
    const linkedListings = this.store.listings.filter(
      (l) => l.subCategoryId === categoryId || l.categoryId === categoryId
    ).length;
    if (linkedListings > 0) {
      throw new RepositoryError(
        409,
        `لا يمكن حذف الفئة لوجود ${linkedListings} إعلان مرتبط بها؛ يمكن إخفاؤها أو أرشفتها من «التصميم وإدارة المحتوى»`,
        'category_in_use'
      );
    }

    this.store.categories = this.store.categories.filter((c) => c.id !== categoryId);
    this.store.listings = this.store.listings.map((l) =>
      l.subCategoryId === categoryId
        ? { ...l, subCategoryId: inferSubCategoryId(l, this.store.categories) }
        : l
    );
    this.store.auditLogs.unshift(
      createAuditLogEntry({
        actorId: currentUser.id,
        actorName: currentUser.name,
        action: 'حذف فئة فرعية',
        targetType: 'category',
        targetId: target.id,
        note: target.name,
      })
    );
    this.saveImmediate();
  }

  async autoCategorizeListings(
    currentUser: any,
    body: { listingId?: string; subCategoryId?: string | null }
  ) {
    const { listingId, subCategoryId } = body || {};
    let updatedCount = 0;

    if (listingId) {
      const listing = this.store.listings.find((l) => l.id === listingId);
      if (!listing) throw new RepositoryError(404, 'الإعلان غير موجود');
      const nextSubId =
        subCategoryId === undefined
          ? inferSubCategoryId(listing, this.store.categories)
          : subCategoryId || null;
      listing.subCategoryId = nextSubId;
      listing.updatedAt = new Date().toISOString();
      updatedCount = 1;
    } else {
      this.store.listings = this.store.listings.map((l) => {
        const nextSub = inferSubCategoryId(l, this.store.categories);
        if (nextSub && nextSub !== l.subCategoryId) {
          updatedCount += 1;
          return { ...l, subCategoryId: nextSub, updatedAt: new Date().toISOString() };
        }
        return l;
      });
    }

    this.store.auditLogs.unshift(
      createAuditLogEntry({
        actorId: currentUser.id,
        actorName: currentUser.name,
        action: 'تشغيل التصنيف الذكي للإعلانات',
        targetType: 'listing',
        targetId: listingId || 'all',
        note: `تم تحديث تصنيف ${updatedCount} إعلان`,
      })
    );
    this.saveImmediate();
    return { updatedCount };
  }

  async listAdminComments(query: {
    q?: string;
    listingId?: string;
    limit?: unknown;
    offset?: unknown;
  }) {
    const q = typeof query.q === 'string' ? query.q.trim().toLowerCase() : '';
    const listingIdFilter = typeof query.listingId === 'string' ? query.listingId.trim() : '';

    const items = (this.store.comments || [])
      .map((comment) => {
        const listing = this.store.listings.find((l) => l.id === comment.listingId);
        if (!listing) return null;
        return {
          ...toPublicComment(comment, listing, this.store.users, this.store.sellers),
          listingTitle: listing.title,
          listingStatus: listing.status,
        };
      })
      .filter((item): item is NonNullable<typeof item> => Boolean(item))
      .filter((item) => {
        if (listingIdFilter && item.listingId !== listingIdFilter) return false;
        if (!q) return true;
        return (
          String(item.body || '').toLowerCase().includes(q) ||
          String(item.authorName || '').toLowerCase().includes(q) ||
          String(item.listingTitle || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const paged = paginateAdminItems(items, query, { defaultLimit: 50, maxLimit: 100 });
    return {
      comments: paged.items,
      totalCount: paged.totalCount,
      limit: paged.limit,
      offset: paged.offset,
      hasMore: paged.hasMore,
      nextOffset: paged.nextOffset,
    };
  }

  // ---- Commission, Mark Sold & Featured Listing Operations ----

  async getCommissionPublicInfo(viewer: any | null) {
    return {
      settings: this.getCommissionSettingsInternal(),
      eligibility: viewer ? this.getCommissionEligibilityForUser(viewer) : null,
    };
  }

  private resolveCommissionReceiptMedia(
    currentUser: any,
    rawReceiptMediaId: unknown,
    allowExistingRecordId?: string
  ): {
    receiptMediaId: string | null;
    receiptUrl: string | null;
    receiptOriginalName: string | null;
    receiptMimeType: string | null;
  } {
    if (rawReceiptMediaId === undefined || rawReceiptMediaId === null || rawReceiptMediaId === '') {
      return {
        receiptMediaId: null,
        receiptUrl: null,
        receiptOriginalName: null,
        receiptMimeType: null,
      };
    }
    const rawStr = String(rawReceiptMediaId).trim();
    const mediaId = extractMediaIdFromUrl(rawStr) || rawStr;
    const asset = (this.store.media || []).find((m) => m.id === mediaId);
    if (!asset) {
      throw new RepositoryError(400, 'ملف إيصال الحوالة المرفق غير موجود أو منتهي الصلاحية', 'invalid_receipt_media');
    }
    if (asset.kind !== 'receipt' && asset.kind !== 'image') {
      throw new RepositoryError(400, 'يجب أن يكون إيصال الحوالة صورة أو ملف PDF صالحاً', 'invalid_receipt_media');
    }
    if (asset.uploaderId !== currentUser.id && !isAdmin(currentUser)) {
      throw new RepositoryError(403, 'غير مصرح لك بإرفاق ملف مرفوع لحساب آخر');
    }
    if (asset.listingId !== null) {
      throw new RepositoryError(400, 'هذا الملف مرتبط بإعلان ولا يمكن استخدامه كإيصال حوالة', 'invalid_receipt_media');
    }
    const usedByOther = (this.store.commissionRecords || []).some(
      (r) => r.id !== allowExistingRecordId && r.receiptMediaId === asset.id
    );
    if (usedByOther) {
      throw new RepositoryError(
        400,
        'ملف الإيصال مرفق بالفعل بسجل عمولة آخر؛ يرجى رفع إيصال مخصص لهذه العملية',
        'receipt_already_used'
      );
    }
    return {
      receiptMediaId: asset.id,
      receiptUrl: asset.url,
      receiptOriginalName: asset.originalName,
      receiptMimeType: asset.mimeType,
    };
  }

  private normalizeIdempotencyKey(raw: unknown): string | null {
    if (typeof raw !== 'string') return null;
    const trimmed = raw.trim().slice(0, 80);
    return trimmed ? trimmed : null;
  }

  private findAcceptedOfferForListing(listingId: string) {
    return (
      (this.store.priceOffers || []).find(
        (o) => o.listingId === listingId && o.status === 'accepted'
      ) ?? null
    );
  }

  async markListingSold(
    currentUser: any,
    listingId: string,
    body: {
      soldViaPlatform?: unknown;
      saleAmountSar?: unknown;
      soldQuantity?: unknown;
      transferReference?: unknown;
      payerName?: unknown;
      transferNote?: unknown;
      receiptMediaId?: unknown;
      idempotencyKey?: unknown;
    }
  ) {
    const idx = this.store.listings.findIndex((l) => l.id === listingId);
    if (idx === -1) throw new RepositoryError(404, 'الإعلان غير موجود');
    const listing = this.store.listings[idx];
    if (!canEditListing(currentUser, listing)) {
      throw new RepositoryError(403, 'غير مصرح لك بتعديل حالة هذا الإعلان');
    }

    const sellerUser =
      this.store.users.find((u) => u.id === listing.sellerId) || currentUser;
    const idempotencyKey = this.normalizeIdempotencyKey(body?.idempotencyKey);
    if (idempotencyKey) {
      const existingDup = (this.store.commissionRecords || []).find(
        (r) =>
          r.listingId === listing.id &&
          r.sellerId === listing.sellerId &&
          r.idempotencyKey === idempotencyKey
      );
      if (existingDup) {
        return {
          listing: toPublicListingRecord(listing, this.store.likes, this.store.priceOffers),
          commissionRecord: existingDup,
          eligibility: this.getCommissionEligibilityForUser(sellerUser),
          adminNotifications: [],
        };
      }
    }

    if (listing.status === 'Sold') {
      throw new RepositoryError(400, 'تم تحديد هذا الإعلان كمباع مسبقاً', 'already_sold');
    }
    if (listing.status !== 'Published' && !isAdmin(currentUser)) {
      throw new RepositoryError(
        400,
        'يمكن تحديد الإعلان كمباع بعد اعتماده ونشره فقط',
        'invalid_status'
      );
    }

    if (typeof body?.soldViaPlatform !== 'boolean') {
      throw new RepositoryError(
        400,
        'يرجى تحديد هل تم البيع عن طريق المنصة أم خارجها',
        'sold_via_platform_required'
      );
    }

    const listingTotalQuantity = Math.max(1, Math.trunc(Number(listing.quantity) || 1));
    let soldQuantity = listingTotalQuantity;
    if (body?.soldQuantity !== undefined && body?.soldQuantity !== null && body?.soldQuantity !== '') {
      soldQuantity = parsePositiveInteger(body.soldQuantity, {
        label: 'عدد الرؤوس المباعة',
        min: 1,
        max: listingTotalQuantity,
        code: 'invalid_sold_quantity',
      });
    }
    const isPartialSale = soldQuantity < listingTotalQuantity;
    const remainingQuantity = listingTotalQuantity - soldQuantity;

    const acceptedOffer = this.findAcceptedOfferForListing(listing.id);
    const soldViaPlatform = resolveSoldViaPlatform({
      declaredSoldViaPlatform: body.soldViaPlatform,
      acceptedOffer: acceptedOffer
        ? {
            offeredPrice: Number(acceptedOffer.offeredPrice),
            quantity: Number(acceptedOffer.quantity) || 1,
          }
        : null,
    });
    const settings = this.getCommissionSettingsInternal();
    const nowIso = new Date().toISOString();

    let saleAmountSar = 0;
    let ratePercent = 0;
    let commissionAmountSar = 0;
    let isExempt = false;
    let exemptionReason: CommissionRecord['exemptionReason'] = 'not_sold_via_platform';
    let status: CommissionRecord['status'] = 'not_applicable';
    let amountReviewNote: string | null = null;
    let transferReference: string | null = null;
    let payerName: string | null = null;
    let transferAmountSar: number | null = null;
    let transferNote: string | null = null;
    let receiptInfo: {
      receiptMediaId: string | null;
      receiptUrl: string | null;
      receiptOriginalName: string | null;
      receiptMimeType: string | null;
    } = {
      receiptMediaId: null,
      receiptUrl: null,
      receiptOriginalName: null,
      receiptMimeType: null,
    };

    const priorPlatformSalesCount = this.getSellerPlatformSalesCount(listing.sellerId);

    if (soldViaPlatform) {
      const resolvedAmount = resolveSaleAmountSar({
        listingUnitPriceSar: listingUnitPriceSar(listing),
        soldQuantity,
        sellerDeclaredAmount: body.saleAmountSar,
        acceptedOffer: acceptedOffer
          ? {
              offeredPrice: Number(acceptedOffer.offeredPrice),
              quantity: Number(acceptedOffer.quantity) || 1,
            }
          : null,
      });
      saleAmountSar = resolvedAmount.saleAmountSar;
      amountReviewNote = resolvedAmount.amountReviewNote;

      const outcome = computeSaleCommissionOutcome({
        settings,
        userCreatedAt: sellerUser?.createdAt,
        priorPlatformSalesCount,
        saleAmountSar,
        soldViaPlatform: true,
        forcePendingReview: false,
      });
      ratePercent = outcome.ratePercent;
      commissionAmountSar = outcome.commissionAmountSar;
      isExempt = outcome.isExempt;
      exemptionReason = outcome.exemptionReason;
      status = outcome.status;

      if (
        !isExempt &&
        commissionAmountSar > 0 &&
        typeof body.transferReference === 'string' &&
        body.transferReference.trim()
      ) {
        transferReference = validateRequiredText(body.transferReference, {
          label: 'رقم مرجع الحوالة',
          minLength: 2,
          maxLength: 120,
          code: 'invalid_transfer_reference',
        });
        payerName = validateRequiredText(body.payerName ?? sellerUser?.name ?? currentUser.name, {
          label: 'اسم المحوّل',
          minLength: 2,
          maxLength: 120,
          code: 'invalid_payer_name',
        });
        transferNote = validateOptionalText(body.transferNote, {
          label: 'ملاحظة الحوالة',
          maxLength: 500,
          allowNewlines: true,
          defaultValue: '',
        });
        receiptInfo = this.resolveCommissionReceiptMedia(currentUser, body.receiptMediaId);
        transferAmountSar = commissionAmountSar;
        status = 'pending_review';
      }
    } else {
      const outcome = computeSaleCommissionOutcome({
        settings,
        userCreatedAt: sellerUser?.createdAt,
        priorPlatformSalesCount,
        saleAmountSar: 0,
        soldViaPlatform: false,
      });
      ratePercent = outcome.ratePercent;
      commissionAmountSar = outcome.commissionAmountSar;
      isExempt = outcome.isExempt;
      exemptionReason = outcome.exemptionReason;
      status = outcome.status;
    }

    const updatedListing = {
      ...listing,
      quantity: isPartialSale ? remainingQuantity : listing.quantity,
      status: isPartialSale ? listing.status : 'Sold',
      updatedAt: nowIso,
    };
    this.store.listings[idx] = updatedListing;

    const sellerProfile = this.store.sellers.find((s) => s.userId === listing.sellerId);
    if (sellerProfile) {
      sellerProfile.totalSales = Number(sellerProfile.totalSales || 0) + 1;
    }

    const recordTitle = isPartialSale
      ? `${listing.title} (بيع جزئي: ${soldQuantity} من ${listingTotalQuantity})`.slice(0, 180)
      : listing.title;

    const record: CommissionRecord = {
      id: `cmr_${crypto.randomUUID().slice(0, 8)}`,
      kind: 'sale_commission',
      listingId: listing.id,
      listingTitle: recordTitle,
      sellerId: listing.sellerId,
      sellerName: sellerUser?.name || currentUser.name,
      soldViaPlatform,
      saleAmountSar,
      soldQuantity,
      listingTotalQuantity,
      isPartialSale,
      ratePercent,
      commissionAmountSar,
      isExempt,
      exemptionReason,
      status,
      transferReference,
      payerName,
      transferAmountSar,
      transferNote: transferNote || null,
      ...receiptInfo,
      idempotencyKey,
      reviewedBy: null,
      reviewedAt: null,
      reviewNote: amountReviewNote,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    this.store.commissionRecords = this.store.commissionRecords || [];
    this.store.commissionRecords.unshift(record);

    this.store.auditLogs = this.store.auditLogs || [];
    this.store.auditLogs.unshift(
      createAuditLogEntry({
        actorId: currentUser.id,
        actorName: currentUser.name,
        action: isPartialSale ? 'تسجيل بيع جزئي وإصدار سجل عمولة' : 'إغلاق إعلان كمباع وإصدار سجل عمولة',
        targetType: 'commission',
        targetId: record.id,
        note: `${recordTitle} — ${soldViaPlatform ? `${saleAmountSar} ر.س (العمولة: ${commissionAmountSar} ر.س)` : 'بيع خارج المنصة'}`,
      })
    );

    const adminNotifications = soldViaPlatform
      ? this.notifyActiveAdmins(isAdmin(currentUser) ? currentUser.id : null, {
          type: status === 'pending_review' ? 'commission_submitted' : 'commission_due',
          title:
            status === 'exempt'
              ? 'تم تسجيل بيع عبر المنصة (معفى بعرض الإطلاق)'
              : status === 'pending_review'
              ? 'بيع وتأكيد حوالة عمولة بانتظار المراجعة'
              : 'إشعار إتمام بيع وعمولة مستحقة',
          body: isExempt
            ? `سجّل ${record.sellerName} بيعاً${isPartialSale ? ` جزئياً (${soldQuantity} رأس)` : ''} لـ «${listing.title}» عبر المنصة بمبلغ ${saleAmountSar.toLocaleString('en-US')} ر.س (معفى من العمولة ضمن عرض الإطلاق).`
            : `سجّل ${record.sellerName} بيعاً${isPartialSale ? ` جزئياً (${soldQuantity} رأس)` : ''} لـ «${listing.title}» عبر المنصة بمبلغ ${saleAmountSar.toLocaleString('en-US')} ر.س — العمولة المستحقة: ${commissionAmountSar.toLocaleString('en-US')} ر.س (${ratePercent}%).`,
          listingId: listing.id,
        })
      : [];

    this.saveImmediate();
    const updatedEligibility = this.getCommissionEligibilityForUser(sellerUser);

    return {
      listing: toPublicListingRecord(updatedListing, this.store.likes, this.store.priceOffers),
      commissionRecord: record,
      eligibility: updatedEligibility,
      adminNotifications,
    };
  }

  async declareCommissionSale(
    currentUser: any,
    body: {
      listingId?: unknown;
      customTitle?: unknown;
      soldViaPlatform?: unknown;
      saleAmountSar?: unknown;
      soldQuantity?: unknown;
      transferReference?: unknown;
      payerName?: unknown;
      transferNote?: unknown;
      receiptMediaId?: unknown;
      idempotencyKey?: unknown;
    }
  ) {
    this.store.commissionRecords = this.store.commissionRecords || [];
    const idempotencyKey = this.normalizeIdempotencyKey(body?.idempotencyKey);
    if (idempotencyKey) {
      const existingDup = this.store.commissionRecords.find(
        (r) => r.sellerId === currentUser.id && r.idempotencyKey === idempotencyKey
      );
      if (existingDup) {
        return {
          commissionRecord: existingDup,
          eligibility: this.getCommissionEligibilityForUser(currentUser),
          adminNotifications: [],
        };
      }
    }

    const listingId =
      typeof body?.listingId === 'string' && body.listingId.trim()
        ? body.listingId.trim()
        : null;
    const customTitle = validateOptionalText(body?.customTitle, {
      label: 'وصف البيع أو الإعلان',
      maxLength: 160,
      defaultValue: '',
    });

    let listing: any | null = null;
    if (listingId) {
      listing = this.store.listings.find((l) => l.id === listingId) || null;
      if (!listing) {
        throw new RepositoryError(404, 'الإعلان المحدد غير موجود');
      }
      if (listing.sellerId !== currentUser.id && !isAdmin(currentUser)) {
        throw new RepositoryError(403, 'غير مصرح لك بتسجيل عمولة لهذا الإعلان');
      }
    }

    const soldQuantity =
      body?.soldQuantity !== undefined && body?.soldQuantity !== null && body?.soldQuantity !== ''
        ? parsePositiveInteger(body.soldQuantity, {
            label: 'عدد الرؤوس المباعة',
            min: 1,
            max: 100_000,
            code: 'invalid_sold_quantity',
          })
        : null;

    if (listing) {
      const existingSaleRecords = this.store.commissionRecords.filter(
        (r) => r.kind === 'sale_commission' && r.listingId === listing.id
      );
      if (existingSaleRecords.some((r) => !r.isPartialSale)) {
        throw new RepositoryError(
          409,
          'تم تسجيل سجل بيع/عمولة كامل لهذا الإعلان مسبقاً ولا يمكن تكراره',
          'duplicate_commission_record'
        );
      }
      if (soldQuantity && soldQuantity > Math.max(1, Math.trunc(Number(listing.quantity) || 1))) {
        throw new RepositoryError(
          400,
          'عدد الرؤوس المباعة يتجاوز الكمية المتوفرة في الإعلان',
          'invalid_sold_quantity'
        );
      }
    }

    if (typeof body?.soldViaPlatform !== 'boolean') {
      throw new RepositoryError(
        400,
        'يرجى تحديد هل تم البيع عن طريق المنصة أم خارجها',
        'sold_via_platform_required'
      );
    }
    const acceptedOffer = listing ? this.findAcceptedOfferForListing(listing.id) : null;
    const soldViaPlatform = resolveSoldViaPlatform({
      declaredSoldViaPlatform: body.soldViaPlatform,
      acceptedOffer: acceptedOffer
        ? {
            offeredPrice: Number(acceptedOffer.offeredPrice),
            quantity: Number(acceptedOffer.quantity) || 1,
          }
        : null,
    });
    const declareQty = soldQuantity ?? (listing ? Math.max(1, Math.trunc(Number(listing.quantity) || 1)) : 1);
    let saleAmountSar = 0;
    let amountReviewNote: string | null = null;
    if (soldViaPlatform) {
      if (listing || acceptedOffer) {
        const resolvedAmount = resolveSaleAmountSar({
          listingUnitPriceSar: listing ? listingUnitPriceSar(listing) : 0,
          soldQuantity: declareQty,
          sellerDeclaredAmount: body?.saleAmountSar,
          acceptedOffer: acceptedOffer
            ? {
                offeredPrice: Number(acceptedOffer.offeredPrice),
                quantity: Number(acceptedOffer.quantity) || 1,
              }
            : null,
        });
        saleAmountSar = resolvedAmount.saleAmountSar;
        amountReviewNote = resolvedAmount.amountReviewNote;
      } else {
        saleAmountSar = parseFinitePositiveNumber(body?.saleAmountSar, {
          label: 'مبلغ البيع الفعلي',
          max: INPUT_LIMITS.listingPriceMax * 100,
          code: 'invalid_sale_amount',
        });
        amountReviewNote = 'إقرار بيع تاريخي بلا إعلان مرتبط — مراجعة إدارية';
      }
    }
    const settings = this.getCommissionSettingsInternal();
    const nowIso = new Date().toISOString();

    const priorPlatformSalesCount = this.getSellerPlatformSalesCount(currentUser.id);
    const historicDeclareWithoutListing =
      soldViaPlatform && !listing && !acceptedOffer && Boolean(amountReviewNote);
    const outcome = computeSaleCommissionOutcome({
      settings,
      userCreatedAt: currentUser.createdAt,
      priorPlatformSalesCount,
      saleAmountSar,
      soldViaPlatform,
      forcePendingReview: historicDeclareWithoutListing,
    });
    const ratePercent = outcome.ratePercent;
    const commissionAmountSar = outcome.commissionAmountSar;
    const isExempt = outcome.isExempt;
    const exemptionReason = outcome.exemptionReason;
    let status = outcome.status;

    let transferReference: string | null = null;
    let payerName: string | null = null;
    let transferAmountSar: number | null = null;
    let transferNote: string | null = null;
    let receiptInfo: {
      receiptMediaId: string | null;
      receiptUrl: string | null;
      receiptOriginalName: string | null;
      receiptMimeType: string | null;
    } = {
      receiptMediaId: null,
      receiptUrl: null,
      receiptOriginalName: null,
      receiptMimeType: null,
    };

    if (
      soldViaPlatform &&
      !isExempt &&
      commissionAmountSar > 0 &&
      typeof body?.transferReference === 'string' &&
      body.transferReference.trim()
    ) {
      transferReference = validateRequiredText(body.transferReference, {
        label: 'رقم مرجع الحوالة',
        minLength: 2,
        maxLength: 120,
        code: 'invalid_transfer_reference',
      });
      payerName = validateRequiredText(body.payerName ?? currentUser.name, {
        label: 'اسم المحوّل',
        minLength: 2,
        maxLength: 120,
        code: 'invalid_payer_name',
      });
      transferNote = validateOptionalText(body.transferNote, {
        label: 'ملاحظات التحويل',
        maxLength: 500,
        allowNewlines: true,
        defaultValue: '',
      });
      receiptInfo = this.resolveCommissionReceiptMedia(currentUser, body.receiptMediaId);
      transferAmountSar = commissionAmountSar;
      status = 'pending_review';
    }

    const baseTitle = listing
      ? listing.title
      : customTitle || 'إقرار عمولة بيع مباشر عبر المنصة';
    const listingTotalQuantity = listing ? Math.max(1, Math.trunc(Number(listing.quantity) || 1)) : soldQuantity;
    const isPartialSale = Boolean(
      soldQuantity && listingTotalQuantity && soldQuantity < listingTotalQuantity
    );
    const recordTitle =
      soldQuantity && !listing
        ? `${baseTitle} (${soldQuantity} رأس)`.slice(0, 180)
        : listing && listing.status !== 'Published'
        ? `${baseTitle} [سجل إعلان ${listing.status === 'Sold' ? 'مباع سابقاً' : listing.status === 'Expired' ? 'منتهي' : listing.status}]`.slice(0, 180)
        : baseTitle.slice(0, 180);

    const record: CommissionRecord = {
      id: `cmr_${crypto.randomUUID().slice(0, 8)}`,
      kind: 'sale_commission',
      listingId: listing?.id ?? null,
      listingTitle: recordTitle,
      sellerId: currentUser.id,
      sellerName: currentUser.name,
      soldViaPlatform,
      saleAmountSar: roundCurrencySar(saleAmountSar),
      soldQuantity,
      listingTotalQuantity: listingTotalQuantity ?? null,
      isPartialSale,
      ratePercent,
      commissionAmountSar,
      isExempt,
      exemptionReason,
      status,
      transferReference,
      payerName,
      transferAmountSar,
      transferNote: transferNote || null,
      ...receiptInfo,
      idempotencyKey,
      reviewedBy: null,
      reviewedAt: null,
      reviewNote: amountReviewNote,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    this.store.commissionRecords.unshift(record);
    this.store.auditLogs = this.store.auditLogs || [];
    this.store.auditLogs.unshift(
      createAuditLogEntry({
        actorId: currentUser.id,
        actorName: currentUser.name,
        action: 'إقرار بيع وإصدار سجل عمولة',
        targetType: 'commission',
        targetId: record.id,
        note: `${recordTitle} — مبلغ البيع ${saleAmountSar} ر.س (العمولة: ${commissionAmountSar} ر.س)`,
      })
    );

    const adminNotifications =
      soldViaPlatform && status !== 'not_applicable'
        ? this.notifyActiveAdmins(isAdmin(currentUser) ? currentUser.id : null, {
            type: status === 'pending_review' ? 'commission_submitted' : 'commission_due',
            title:
              status === 'exempt'
                ? 'إقرار بيع عبر المنصة (معفى بعرض الإطلاق)'
                : status === 'pending_review'
                ? 'إقرار بيع وإيصال حوالة بانتظار المراجعة'
                : 'إقرار بيع جديد وعمولة مستحقة',
            body: `أقرّ ${currentUser.name} ببيع «${recordTitle}» بمبلغ ${saleAmountSar.toLocaleString('en-US')} ر.س — العمولة: ${commissionAmountSar.toLocaleString('en-US')} ر.س.`,
            ...(record.listingId ? { listingId: record.listingId } : {}),
          })
        : [];

    this.saveImmediate();
    return {
      commissionRecord: record,
      eligibility: this.getCommissionEligibilityForUser(currentUser),
      adminNotifications,
    };
  }

  async submitCommissionPayment(
    currentUser: any,
    body: {
      recordId?: unknown;
      listingId?: unknown;
      customTitle?: unknown;
      saleAmountSar?: unknown;
      soldQuantity?: unknown;
      commissionAmountSar?: unknown;
      transferReference?: unknown;
      payerName?: unknown;
      transferNote?: unknown;
      receiptMediaId?: unknown;
      idempotencyKey?: unknown;
    }
  ) {
    const transferReference = validateRequiredText(body?.transferReference, {
      label: 'رقم مرجع الحوالة',
      minLength: 2,
      maxLength: 120,
      code: 'invalid_transfer_reference',
    });
    const payerName = validateRequiredText(body?.payerName, {
      label: 'اسم المحوّل',
      minLength: 2,
      maxLength: 120,
      code: 'invalid_payer_name',
    });
    const transferNote = validateOptionalText(body?.transferNote, {
      label: 'ملاحظات التحويل',
      maxLength: 500,
      allowNewlines: true,
      defaultValue: '',
    });

    this.store.commissionRecords = this.store.commissionRecords || [];
    const idempotencyKey = this.normalizeIdempotencyKey(body?.idempotencyKey);
    const requestedRecordId =
      typeof body?.recordId === 'string' && body.recordId.trim() ? body.recordId.trim() : null;

    if (idempotencyKey) {
      const existingDup = this.store.commissionRecords.find(
        (r) =>
          r.sellerId === currentUser.id &&
          r.idempotencyKey === idempotencyKey &&
          (!requestedRecordId || r.id === requestedRecordId)
      );
      if (existingDup) {
        return { commissionRecord: existingDup, adminNotifications: [] };
      }
    }

    const nowIso = new Date().toISOString();
    const settings = this.getCommissionSettingsInternal();
    const receiptInfo = this.resolveCommissionReceiptMedia(
      currentUser,
      body?.receiptMediaId,
      requestedRecordId ?? undefined
    );
    let record: CommissionRecord;

    if (requestedRecordId) {
      const existing = this.store.commissionRecords.find((r) => r.id === requestedRecordId);
      if (!existing) {
        throw new RepositoryError(404, 'سجل العمولة غير موجود');
      }
      if (existing.sellerId !== currentUser.id && !isAdmin(currentUser)) {
        throw new RepositoryError(403, 'غير مصرح لك بتأكيد حوالة هذا السجل');
      }
      if (existing.status === 'pending_review') {
        throw new RepositoryError(
          409,
          'يوجد تأكيد حوالة قيد المراجعة الإدارية لهذا السجل بالفعل',
          'duplicate_payment_submission'
        );
      }
      if (existing.status !== 'pending_payment' && existing.status !== 'rejected') {
        throw new RepositoryError(400, 'هذا السجل مكتمل أو معفى ولا يتطلب سداداً إضافياً');
      }

      const transferAmountSar =
        body?.commissionAmountSar !== undefined && body?.commissionAmountSar !== null && body?.commissionAmountSar !== ''
          ? parseFinitePositiveNumber(body.commissionAmountSar, {
              label: 'المبلغ المحول',
              max: INPUT_LIMITS.listingPriceMax * 10,
              code: 'invalid_transfer_amount',
            })
          : existing.commissionAmountSar;

      if (
        existing.commissionAmountSar > 0 &&
        roundCurrencySar(transferAmountSar) < roundCurrencySar(existing.commissionAmountSar)
      ) {
        throw new RepositoryError(
          400,
          'المبلغ المحوّل يجب ألا يقل عن مبلغ العمولة المستحقة',
          'underpayment_not_allowed'
        );
      }

      existing.transferReference = transferReference;
      existing.payerName = payerName;
      existing.transferAmountSar = roundCurrencySar(transferAmountSar);
      existing.transferNote = transferNote || null;
      if (receiptInfo.receiptMediaId) {
        existing.receiptMediaId = receiptInfo.receiptMediaId;
        existing.receiptUrl = receiptInfo.receiptUrl;
        existing.receiptOriginalName = receiptInfo.receiptOriginalName;
        existing.receiptMimeType = receiptInfo.receiptMimeType;
      }
      if (idempotencyKey) {
        existing.idempotencyKey = idempotencyKey;
      }
      existing.status = 'pending_review';
      existing.reviewNote = null;
      existing.updatedAt = nowIso;
      record = existing;
    } else {
      const listingId =
        typeof body?.listingId === 'string' && body.listingId.trim()
          ? body.listingId.trim()
          : null;
      const customTitle = validateOptionalText(body?.customTitle, {
        label: 'بيان السداد',
        maxLength: 160,
        defaultValue: '',
      });
      let listingTitle = customTitle || 'سداد عمولة مباشرة';
      let listingTotalQuantity: number | null = null;
      if (listingId) {
        const listing = this.store.listings.find((l) => l.id === listingId);
        if (!listing) throw new RepositoryError(404, 'الإعلان المحدد غير موجود');
        if (listing.sellerId !== currentUser.id && !isAdmin(currentUser)) {
          throw new RepositoryError(403, 'غير مصرح لك بتسجيل حوالة لهذا الإعلان');
        }
        const existingSaleRecords = this.store.commissionRecords.filter(
          (r) => r.kind === 'sale_commission' && r.listingId === listing.id
        );
        if (existingSaleRecords.some((r) => !r.isPartialSale)) {
          throw new RepositoryError(
            409,
            'يوجد سجل عمولة مسجل لهذا الإعلان مسبقاً؛ أكّد الحوالة من نفس السجل بدلاً من إنشاء سجل مكرر',
            'duplicate_commission_record'
          );
        }
        listingTitle = listing.title;
        listingTotalQuantity = Math.max(1, Math.trunc(Number(listing.quantity) || 1));
      }

      const soldQuantity =
        body?.soldQuantity !== undefined && body?.soldQuantity !== null && body?.soldQuantity !== ''
          ? parsePositiveInteger(body.soldQuantity, {
              label: 'عدد الرؤوس المباعة',
              min: 1,
              max: 100_000,
              code: 'invalid_sold_quantity',
            })
          : null;

      const saleAmountSar =
        body?.saleAmountSar !== undefined && body?.saleAmountSar !== null && body?.saleAmountSar !== ''
          ? parseFinitePositiveNumber(body.saleAmountSar, {
              label: 'مبلغ البيع',
              max: INPUT_LIMITS.listingPriceMax * 100,
              code: 'invalid_sale_amount',
            })
          : 0;

      const computedCommission =
        saleAmountSar > 0
          ? calculateCommissionAmount(saleAmountSar, settings.commissionRatePercent)
          : body?.commissionAmountSar !== undefined && body?.commissionAmountSar !== null && body?.commissionAmountSar !== ''
          ? parseFinitePositiveNumber(body.commissionAmountSar, {
              label: 'مبلغ العمولة المحول',
              max: INPUT_LIMITS.listingPriceMax * 10,
              code: 'invalid_transfer_amount',
            })
          : 0;

      if (computedCommission <= 0) {
        throw new RepositoryError(
          400,
          'يرجى إدخال مبلغ البيع أو مبلغ العمولة المحول بشكل صحيح',
          'invalid_transfer_amount'
        );
      }

      record = {
        id: `cmr_${crypto.randomUUID().slice(0, 8)}`,
        kind: 'sale_commission',
        listingId,
        listingTitle: listingTitle.slice(0, 180),
        sellerId: currentUser.id,
        sellerName: currentUser.name,
        soldViaPlatform: true,
        saleAmountSar: roundCurrencySar(saleAmountSar),
        soldQuantity,
        listingTotalQuantity,
        isPartialSale: Boolean(soldQuantity && listingTotalQuantity && soldQuantity < listingTotalQuantity),
        ratePercent: settings.commissionRatePercent,
        commissionAmountSar: roundCurrencySar(computedCommission),
        isExempt: false,
        exemptionReason: 'none',
        status: 'pending_review',
        transferReference,
        payerName,
        transferAmountSar: roundCurrencySar(computedCommission),
        transferNote: transferNote || null,
        ...receiptInfo,
        idempotencyKey,
        reviewedBy: null,
        reviewedAt: null,
        reviewNote: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      this.store.commissionRecords.unshift(record);
    }

    this.store.auditLogs = this.store.auditLogs || [];
    this.store.auditLogs.unshift(
      createAuditLogEntry({
        actorId: currentUser.id,
        actorName: currentUser.name,
        action: 'تقديم تأكيد سداد حوالة عمولة',
        targetType: 'commission',
        targetId: record.id,
        note: `${record.listingTitle} — المبلغ ${record.transferAmountSar ?? record.commissionAmountSar} ر.س (مرجع: ${transferReference})${record.receiptMediaId ? ' + إيصال مرفق' : ''}`,
      })
    );

    const adminNotifications = this.notifyActiveAdmins(
      isAdmin(currentUser) ? currentUser.id : null,
      {
        type: 'commission_submitted',
        title:
          record.kind === 'featured_listing'
            ? 'تأكيد حوالة تمييز إعلان بانتظار المراجعة'
            : 'تأكيد حوالة عمولة بانتظار المراجعة',
        body: `أرسل ${currentUser.name} تأكيد حوالة بمبلغ ${Number(record.transferAmountSar ?? record.commissionAmountSar).toLocaleString('en-US')} ر.س (مرجع: ${transferReference}) لـ «${record.listingTitle}».`,
        ...(record.listingId ? { listingId: record.listingId } : {}),
      }
    );

    this.saveImmediate();
    return { commissionRecord: record, adminNotifications };
  }

  async requestListingFeatured(
    currentUser: any,
    listingId: string,
    body: {
      transferReference?: unknown;
      payerName?: unknown;
      transferNote?: unknown;
      receiptMediaId?: unknown;
    }
  ) {
    const idx = this.store.listings.findIndex((l) => l.id === listingId);
    if (idx === -1) throw new RepositoryError(404, 'الإعلان غير موجود');
    const listing = this.store.listings[idx];
    if (!canEditListing(currentUser, listing)) {
      throw new RepositoryError(403, 'غير مصرح لك بطلب تمييز هذا الإعلان');
    }
    if (listing.isFeatured) {
      throw new RepositoryError(400, 'هذا الإعلان مميز ومثبت بالفعل في الصفحة الرئيسية');
    }
    if (listing.status === 'Sold' || listing.status === 'Rejected' || listing.status === 'Expired') {
      throw new RepositoryError(400, 'يمكن طلب التمييز للإعلانات النشطة أو قيد المراجعة فقط');
    }

    const settings = this.getCommissionSettingsInternal();
    const feeSar = roundCurrencySar(Number(settings.featuredWeeklyPriceSar || 35));
    const nowIso = new Date().toISOString();

    const hasTransfer =
      typeof body?.transferReference === 'string' && body.transferReference.trim().length > 0;
    const transferReference = hasTransfer
      ? validateRequiredText(body.transferReference, {
          label: 'رقم مرجع الحوالة',
          minLength: 2,
          maxLength: 120,
          code: 'invalid_transfer_reference',
        })
      : null;
    const payerName = hasTransfer
      ? validateRequiredText(body?.payerName ?? currentUser.name, {
          label: 'اسم المحوّل',
          minLength: 2,
          maxLength: 120,
          code: 'invalid_payer_name',
        })
      : null;
    const transferNote = validateOptionalText(body?.transferNote, {
      label: 'ملاحظات التمييز',
      maxLength: 500,
      allowNewlines: true,
      defaultValue: 'طلب تمييز وتثبيت الإعلان في الصفحة الرئيسية لمدة أسبوع',
    });
    const receiptInfo = this.resolveCommissionReceiptMedia(currentUser, body?.receiptMediaId);

    this.store.listings[idx] = {
      ...listing,
      featuredRequested: true,
      updatedAt: nowIso,
    };

    this.store.commissionRecords = this.store.commissionRecords || [];
    let record = this.store.commissionRecords.find(
      (r) =>
        r.listingId === listing.id &&
        r.kind === 'featured_listing' &&
        (r.status === 'pending_payment' || r.status === 'rejected')
    );

    const nextStatus: CommissionRecord['status'] =
      feeSar <= 0 ? 'approved' : hasTransfer ? 'pending_review' : 'pending_payment';

    if (record) {
      record.commissionAmountSar = feeSar;
      record.status = nextStatus;
      record.transferReference = transferReference;
      record.payerName = payerName;
      record.transferAmountSar = hasTransfer ? feeSar : record.transferAmountSar;
      record.transferNote = transferNote || null;
      if (receiptInfo.receiptMediaId) {
        record.receiptMediaId = receiptInfo.receiptMediaId;
        record.receiptUrl = receiptInfo.receiptUrl;
        record.receiptOriginalName = receiptInfo.receiptOriginalName;
        record.receiptMimeType = receiptInfo.receiptMimeType;
      }
      record.updatedAt = nowIso;
    } else {
      record = {
        id: `cmr_${crypto.randomUUID().slice(0, 8)}`,
        kind: 'featured_listing',
        listingId: listing.id,
        listingTitle: listing.title,
        sellerId: listing.sellerId,
        sellerName: currentUser.name,
        soldViaPlatform: true,
        saleAmountSar: 0,
        ratePercent: 0,
        commissionAmountSar: feeSar,
        isExempt: feeSar <= 0,
        exemptionReason: 'none',
        status: nextStatus,
        transferReference,
        payerName,
        transferAmountSar: hasTransfer ? feeSar : null,
        transferNote: transferNote || null,
        ...receiptInfo,
        reviewedBy: null,
        reviewedAt: null,
        reviewNote: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      this.store.commissionRecords.unshift(record);
    }

    if (feeSar <= 0) {
      this.store.listings[idx].isFeatured = true;
      this.store.listings[idx].featuredRequested = false;
    }

    this.store.auditLogs = this.store.auditLogs || [];
    this.store.auditLogs.unshift(
      createAuditLogEntry({
        actorId: currentUser.id,
        actorName: currentUser.name,
        action: 'طلب تمييز إعلان ورسوم تثبيت',
        targetType: 'commission',
        targetId: record.id,
        note: `${listing.title} — الرسوم ${feeSar} ر.س (${nextStatus})`,
      })
    );

    const adminNotifications =
      nextStatus === 'pending_review' || nextStatus === 'pending_payment'
        ? this.notifyActiveAdmins(isAdmin(currentUser) ? currentUser.id : null, {
            type: nextStatus === 'pending_review' ? 'commission_submitted' : 'commission_due',
            title:
              nextStatus === 'pending_review'
                ? 'حوالة تمييز إعلان بانتظار الاعتماد'
                : 'طلب تمييز إعلان جديد',
            body:
              nextStatus === 'pending_review'
                ? `أرسل ${currentUser.name} حوالة تمييز إعلان «${listing.title}» بمبلغ ${feeSar} ر.س (مرجع: ${transferReference}).`
                : `طلب ${currentUser.name} تمييز إعلان «${listing.title}» برسوم أسبوعية ${feeSar} ر.س.`,
            listingId: listing.id,
          })
        : [];

    this.saveImmediate();
    return {
      listing: toPublicListingRecord(this.store.listings[idx], this.store.likes, this.store.priceOffers),
      commissionRecord: record,
      adminNotifications,
    };
  }

  async getAdminCommissions(query: {
    status?: string;
    kind?: string;
    q?: string;
    limit?: unknown;
    offset?: unknown;
  }) {
    const allRecords = [...(this.store.commissionRecords || [])].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    const summary = buildCommissionAdminSummary(allRecords);

    const statusFilter = typeof query.status === 'string' ? query.status.trim() : 'all';
    const kindFilter = typeof query.kind === 'string' ? query.kind.trim() : 'all';
    const q = typeof query.q === 'string' ? query.q.trim().toLowerCase() : '';

    const filtered = allRecords.filter((r) => {
      if (statusFilter && statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (kindFilter && kindFilter !== 'all' && r.kind !== kindFilter) return false;
      if (!q) return true;
      return (
        r.listingTitle.toLowerCase().includes(q) ||
        r.sellerName.toLowerCase().includes(q) ||
        (r.transferReference || '').toLowerCase().includes(q) ||
        (r.payerName || '').toLowerCase().includes(q)
      );
    });

    const paged = paginateAdminItems(filtered, query, { defaultLimit: 50, maxLimit: 100 });
    return {
      settings: this.getCommissionSettingsInternal(),
      summary,
      records: paged.items,
      totalCount: paged.totalCount,
      limit: paged.limit,
      offset: paged.offset,
      hasMore: paged.hasMore,
      nextOffset: paged.nextOffset,
    };
  }

  async updateCommissionSettings(currentUser: any, body: any) {
    const result = applyCommissionSettingsUpdate({
      store: this.store,
      currentUser,
      body: body || {},
    });
    this.saveImmediate();
    return { settings: result.settings, version: result.version, scheduled: result.scheduled };
  }

  async listCommissionSettingsVersions(_currentUser: any) {
    this.getCommissionSettingsInternal();
    return { versions: listCommissionVersions(this.store) };
  }

  async previewCommissionSettings(_currentUser: any, body: any) {
    return previewCommissionSettingsChange(this.store, body || {});
  }

  async getSubscriptionPlans(_viewer: any | null) {
    return { plans: publicSubscriptionPlans(this.store) };
  }

  async getAdminSubscriptionPlans(currentUser: any) {
    if (!isAdmin(currentUser)) throw new RepositoryError(403, 'غير مصرح');
    return { plans: getSubscriptionPlansStore(this.store) };
  }

  private async sellerReportListingsFor(actor: any): Promise<any[]> {
    const result = await this.queryListings(
      { sellerId: actor.id, limit: 2000, offset: 0 } as ValidatedListingQuery,
      actor
    );
    return result.listings;
  }

  private categoryNameMapForReports(): Map<string, { ar: string; en: string }> {
    return new Map(
      this.store.categories.map((c) => [
        c.id,
        {
          ar: (c as { nameAr?: string }).nameAr || c.name,
          en: (c as { nameEn?: string }).nameEn || c.name,
        },
      ])
    );
  }

  async getSellerHalaliReport(actor: any) {
    if (!actor?.id) throw new RepositoryError(401, 'غير مصرح');
    const { plans } = await this.getSubscriptionPlans(actor);
    const { buildSellerHalaliReport } = await import('../financial/sellerReports');
    try {
      return buildSellerHalaliReport({
        listings: await this.sellerReportListingsFor(actor),
        plans,
        user: actor,
        isAdmin: isAdmin(actor),
      });
    } catch (e) {
      const mapped = (await import('../financial/sellerReports')).mapSellerReportError(e);
      if (mapped) throw new RepositoryError(mapped.status, mapped.code, mapped.code);
      throw e;
    }
  }

  async getSellerAnalyticsReport(actor: any) {
    if (!actor?.id) throw new RepositoryError(401, 'غير مصرح');
    const { plans } = await this.getSubscriptionPlans(actor);
    const { buildSellerAnalyticsReport } = await import('../financial/sellerReports');
    try {
      return buildSellerAnalyticsReport({
        listings: await this.sellerReportListingsFor(actor),
        plans,
        user: actor,
        isAdmin: isAdmin(actor),
        categoryNameById: this.categoryNameMapForReports(),
      });
    } catch (e) {
      const mapped = (await import('../financial/sellerReports')).mapSellerReportError(e);
      if (mapped) throw new RepositoryError(mapped.status, mapped.code, mapped.code);
      throw e;
    }
  }

  async updateAdminSubscriptionPlan(currentUser: any, body: any) {
    if (!isAdmin(currentUser)) throw new RepositoryError(403, 'غير مصرح');
    const plan = body?.plan;
    if (!plan || typeof plan.id !== 'string') {
      throw new RepositoryError(400, 'خطة غير صالحة');
    }
    const plans = upsertSubscriptionPlan(this.store, plan, { allowArchiveDelete: false });
    const auditEntry = createAuditLogEntry({
      actorId: currentUser.id,
      actorName: currentUser.name,
      action: 'تحديث باقة اشتراك',
      targetType: 'commission',
      targetId: plan.id,
      note: plan.nameAr || plan.nameEn || plan.id,
    });
    this.store.auditLogs.unshift(auditEntry);
    this.saveImmediate();
    return { plans };
  }

  async reviewCommissionRecord(
    currentUser: any,
    recordId: string,
    statusRaw: unknown,
    noteRaw: unknown
  ) {
    if (statusRaw !== 'approved' && statusRaw !== 'rejected') {
      throw new RepositoryError(400, 'قرار المراجعة يجب أن يكون approved أو rejected');
    }
    const nextStatus: 'approved' | 'rejected' = statusRaw;
    const reviewNote = validateAdminNote(noteRaw, {
      required: nextStatus === 'rejected',
      label: nextStatus === 'rejected' ? 'سبب رفض تأكيد الحوالة' : 'ملاحظة الاعتماد',
      minLength: 3,
      maxLength: 400,
    });

    this.store.commissionRecords = this.store.commissionRecords || [];
    const record = this.store.commissionRecords.find((r) => r.id === recordId);
    if (!record) {
      throw new RepositoryError(404, 'سجل العمولة غير موجود');
    }
    if (record.status === 'exempt' || record.status === 'not_applicable') {
      throw new RepositoryError(400, 'لا يمكن مراجعة سجل معفى أو مسجل كبيع خارج المنصة');
    }
    if (record.status === 'approved') {
      throw new RepositoryError(400, 'تم اعتماد هذا السجل المالي مسبقاً');
    }

    const nowIso = new Date().toISOString();
    record.status = nextStatus;
    record.reviewedBy = currentUser.id;
    record.reviewedAt = nowIso;
    record.reviewNote = reviewNote;
    record.updatedAt = nowIso;

    let updatedListing: any | undefined;
    if (record.kind === 'featured_listing' && record.listingId) {
      const lIdx = this.store.listings.findIndex((l) => l.id === record.listingId);
      if (lIdx !== -1) {
        if (nextStatus === 'approved') {
          this.store.listings[lIdx] = {
            ...this.store.listings[lIdx],
            isFeatured: true,
            featuredRequested: false,
            updatedAt: nowIso,
          };
        } else {
          this.store.listings[lIdx] = {
            ...this.store.listings[lIdx],
            isFeatured: false,
            updatedAt: nowIso,
          };
        }
        updatedListing = toPublicListingRecord(this.store.listings[lIdx], this.store.likes, this.store.priceOffers);
      }
    }

    const notificationType =
      nextStatus === 'approved'
        ? record.kind === 'featured_listing'
          ? 'featured_approved'
          : 'commission_approved'
        : 'commission_rejected';

    const notification = this.createNotificationRecord({
      userId: record.sellerId,
      type: notificationType,
      title:
        nextStatus === 'approved'
          ? record.kind === 'featured_listing'
            ? 'تم تفعيل تمييز إعلانك في الصفحة الرئيسية'
            : 'تم اعتماد حوالة العمولة بنجاح'
          : 'مراجعة حوالة العمولة / التمييز',
      body:
        nextStatus === 'approved'
          ? record.kind === 'featured_listing'
            ? `تم اعتماد حوالة التمييز وتثبيت إعلانك «${record.listingTitle}» في الصفحة الرئيسية.`
            : `تم استلام واعتماد حوالة العمولة لـ «${record.listingTitle}» — جزاك الله خيراً على أمانتك.`
          : `تعذر اعتماد تأكيد الحوالة لـ «${record.listingTitle}»${reviewNote ? `: ${reviewNote}` : ''}. يمكنك إعادة إرسال بيانات الحوالة من لوحة التحكم.`,
      ...(record.listingId ? { listingId: record.listingId } : {}),
    });

    const auditEntry = createAuditLogEntry({
      actorId: currentUser.id,
      actorName: currentUser.name,
      action:
        nextStatus === 'approved'
          ? record.kind === 'featured_listing'
            ? 'اعتماد حوالة تمييز إعلان'
            : 'اعتماد حوالة عمولة بيع'
          : 'رفض تأكيد حوالة عمولة/تمييز',
      targetType: 'commission',
      targetId: record.id,
      note: `${record.listingTitle} — ${record.sellerName}${reviewNote ? ` (${reviewNote})` : ''}`,
    });
    this.store.auditLogs.unshift(auditEntry);
    this.saveImmediate();

    return {
      commissionRecord: record,
      ...(updatedListing ? { listing: updatedListing } : {}),
      auditEntry,
      sellerNotification: { userId: record.sellerId, notification },
    };
  }

  // ---- Extended Full-Site Admin Management ----

  async changeUserRole(currentUser: any, targetUserId: string, nextRoleRaw: unknown) {
    if (nextRoleRaw !== 'buyer' && nextRoleRaw !== 'seller' && nextRoleRaw !== 'admin') {
      throw new RepositoryError(400, 'الدور المطلوب غير صالح (buyer / seller / admin)', 'invalid_role');
    }
    const nextRole = nextRoleRaw;
    const targetUser = this.store.users.find((u) => u.id === targetUserId);
    const decision = canChangeUserRole(currentUser, targetUser, nextRole, this.store.users);
    if (!decision.ok) {
      throw new RepositoryError(decision.status, decision.error, decision.code);
    }

    const prevRole = targetUser.role;
    const nowIso = new Date().toISOString();
    targetUser.role = nextRole;
    targetUser.updatedAt = nowIso;

    let createdSeller: any | undefined;
    if (nextRole === 'seller') {
      const existingSeller = this.store.sellers.find((s) => s.userId === targetUser.id);
      if (!existingSeller) {
        createdSeller = buildSellerProfile(targetUser);
        this.store.sellers.push(createdSeller);
      }
    }

    const roleLabel =
      nextRole === 'admin' ? 'مشرف' : nextRole === 'seller' ? 'بائع / مربي' : 'مشتري';
    const auditEntry = createAuditLogEntry({
      actorId: currentUser.id,
      actorName: currentUser.name,
      action: 'تغيير صلاحية مستخدم',
      targetType: 'user',
      targetId: targetUser.id,
      note: `${targetUser.name}: ${prevRole} -> ${nextRole} (${roleLabel})`,
      createdAt: nowIso,
    });
    this.store.auditLogs.unshift(auditEntry);
    this.saveImmediate();

    const seller = this.store.sellers.find((s) => s.userId === targetUser.id);
    return {
      user: toAdminUserSummary(targetUser, seller, this.store.listings),
      auditEntry,
      ...(createdSeller ? { seller: createdSeller } : {}),
    };
  }

  async adminUpdateListing(
    currentUser: any,
    listingId: string,
    body: {
      status?: unknown;
      isFeatured?: unknown;
      featuredRequested?: unknown;
      subCategoryId?: unknown;
      rejectionReason?: unknown;
    }
  ) {
    const idx = this.store.listings.findIndex((l) => l.id === listingId);
    if (idx === -1) throw new RepositoryError(404, 'الإعلان غير موجود');

    const existing = this.store.listings[idx];
    const validStatuses = ['Draft', 'Pending', 'Published', 'Rejected', 'Sold', 'Expired'];
    let nextStatus = existing.status;
    let nextRejectionReason = existing.rejectionReason;
    let nextPublishedAt = existing.publishedAt;
    const nowIso = new Date().toISOString();

    if (body?.status !== undefined) {
      if (typeof body.status !== 'string' || !validStatuses.includes(body.status)) {
        throw new RepositoryError(400, 'حالة الإعلان غير صالحة', 'invalid_listing_status');
      }
      nextStatus = body.status;
      if (nextStatus === 'Rejected') {
        const rawReason = body.rejectionReason ?? existing.rejectionReason;
        nextRejectionReason = validateAdminNote(rawReason, {
          required: true,
          label: 'سبب رفض الإعلان',
          minLength: 3,
          maxLength: 400,
        })!;
      } else {
        nextRejectionReason = undefined;
      }
      if (nextStatus === 'Published' && existing.status !== 'Published') {
        nextPublishedAt = nowIso;
      }
    }

    let nextIsFeatured = Boolean(existing.isFeatured);
    let nextFeaturedRequested = Boolean(existing.featuredRequested);
    if (body?.isFeatured !== undefined) {
      if (typeof body.isFeatured !== 'boolean') {
        throw new RepositoryError(400, 'قيمة التمييز غير صالحة');
      }
      nextIsFeatured = body.isFeatured;
      if (nextIsFeatured) {
        nextFeaturedRequested = false;
      }
    }
    if (body?.featuredRequested !== undefined && typeof body.featuredRequested === 'boolean') {
      nextFeaturedRequested = body.featuredRequested;
    }

    let nextSubCategoryId = existing.subCategoryId ?? null;
    if (body?.subCategoryId !== undefined) {
      if (body.subCategoryId === null || body.subCategoryId === '') {
        nextSubCategoryId = null;
      } else if (typeof body.subCategoryId === 'string') {
        const sub = this.store.categories.find((c) => c.id === body.subCategoryId);
        if (!sub) {
          throw new RepositoryError(400, 'الفئة الفرعية غير صالحة', 'invalid_subcategory');
        }
        nextSubCategoryId = sub.id;
      } else {
        throw new RepositoryError(400, 'الفئة الفرعية غير صالحة', 'invalid_subcategory');
      }
    }

    const updated = {
      ...existing,
      status: nextStatus,
      rejectionReason: nextRejectionReason,
      publishedAt: nextPublishedAt,
      isFeatured: nextIsFeatured,
      featuredRequested: nextFeaturedRequested,
      subCategoryId: nextSubCategoryId,
      updatedAt: nowIso,
    };
    this.store.listings[idx] = updated;

    let notification: { userId: string; notification: any } | undefined;
    if (existing.status !== nextStatus && existing.sellerId !== currentUser.id) {
      if (nextStatus === 'Published') {
        notification = {
          userId: existing.sellerId,
          notification: this.createNotificationRecord({
            userId: existing.sellerId,
            type: 'listing_approved',
            title: 'تم اعتماد ونشر إعلانك',
            body: `تمت الموافقة على إعلان «${existing.title}» ونشره في السوق.`,
            listingId: existing.id,
          }),
        };
      } else if (nextStatus === 'Rejected') {
        notification = {
          userId: existing.sellerId,
          notification: this.createNotificationRecord({
            userId: existing.sellerId,
            type: 'listing_rejected',
            title: 'تحديث على حالة إعلانك',
            body: `لم يُعتمد إعلان «${existing.title}» — السبب: ${nextRejectionReason}`,
            listingId: existing.id,
          }),
        };
      }
    }

    const changes: string[] = [];
    if (existing.status !== nextStatus) changes.push(`الحالة: ${nextStatus}`);
    if (Boolean(existing.isFeatured) !== nextIsFeatured) {
      changes.push(nextIsFeatured ? 'تمييز الإعلان' : 'إلغاء التمييز');
    }
    if ((existing.subCategoryId ?? null) !== nextSubCategoryId) {
      changes.push('تحديث الفئة الفرعية');
    }

    const auditEntry = createAuditLogEntry({
      actorId: currentUser.id,
      actorName: currentUser.name,
      action: 'تحديث إداري لإعلان',
      targetType: 'listing',
      targetId: existing.id,
      note: `${existing.title}${changes.length > 0 ? ` (${changes.join(' | ')})` : ''}`,
      createdAt: nowIso,
    });
    this.store.auditLogs.unshift(auditEntry);
    this.saveImmediate();

    return {
      listing: toPublicListingRecord(updated, this.store.likes, this.store.priceOffers),
      auditEntry,
      ...(notification ? { notification } : {}),
    };
  }

  async adminDeleteListing(currentUser: any, listingId: string) {
    const idx = this.store.listings.findIndex((l) => l.id === listingId);
    if (idx === -1) throw new RepositoryError(404, 'الإعلان غير موجود');
    const target = this.store.listings[idx];

    this.store.listings.splice(idx, 1);
    this.store.comments = (this.store.comments || []).filter((c) => c.listingId !== listingId);
    this.store.reports = (this.store.reports || []).filter((r) => r.listingId !== listingId);
    this.store.priceOffers = (this.store.priceOffers || []).filter((o) => o.listingId !== listingId);
    this.store.media = (this.store.media || []).map((m) =>
      m.listingId === listingId ? { ...m, listingId: null } : m
    );
    if (this.store.likes) delete this.store.likes[listingId];
    for (const uid of Object.keys(this.store.favorites || {})) {
      this.store.favorites[uid] = (this.store.favorites[uid] || []).filter((id) => id !== listingId);
    }

    const auditEntry = createAuditLogEntry({
      actorId: currentUser.id,
      actorName: currentUser.name,
      action: 'حذف إعلان نهائياً',
      targetType: 'listing',
      targetId: listingId,
      note: target.title,
    });
    this.store.auditLogs.unshift(auditEntry);
    this.saveImmediate();
    return { ok: true as const, auditEntry };
  }

  async updateBreed(currentUser: any, breedId: string, body: any) {
    const idx = this.store.breeds.findIndex((b) => b.id === breedId);
    if (idx === -1) throw new RepositoryError(404, 'السلالة غير موجودة');
    const existing = this.store.breeds[idx];

    const { name, categoryId, origin, summary, avgWeightKg, priceRangeSar } = body || {};
    const cleanName =
      name !== undefined
        ? validateRequiredText(name, {
            label: 'اسم السلالة',
            minLength: INPUT_LIMITS.breedNameMin,
            maxLength: INPUT_LIMITS.breedNameMax,
            code: 'invalid_breed_name',
          })
        : existing.name;

    let nextCategoryId = existing.categoryId;
    if (categoryId !== undefined) {
      if (
        typeof categoryId !== 'string' ||
        !this.store.categories.some((c) => c.id === categoryId.trim() && c.parentId === null)
      ) {
        throw new RepositoryError(400, 'التصنيف الرئيسي المحدد غير صالح', 'invalid_category');
      }
      nextCategoryId = categoryId.trim();
    }

    const nextOrigin =
      origin !== undefined
        ? validateOptionalText(origin, {
            label: 'المنشأ',
            maxLength: INPUT_LIMITS.breedFieldMax,
            defaultValue: existing.origin,
          }) || existing.origin
        : existing.origin;
    const nextSummary =
      summary !== undefined
        ? validateOptionalText(summary, {
            label: 'الوصف',
            maxLength: INPUT_LIMITS.breedFieldMax,
            allowNewlines: true,
            defaultValue: existing.summary,
          }) || existing.summary
        : existing.summary;
    const nextAvgWeight =
      avgWeightKg !== undefined
        ? validateOptionalText(avgWeightKg, {
            label: 'متوسط الوزن',
            maxLength: INPUT_LIMITS.breedFieldMax,
            defaultValue: existing.avgWeightKg,
          }) || existing.avgWeightKg
        : existing.avgWeightKg;
    const nextPriceRange =
      priceRangeSar !== undefined
        ? validateOptionalText(priceRangeSar, {
            label: 'النطاق السعري',
            maxLength: INPUT_LIMITS.breedFieldMax,
            defaultValue: existing.priceRangeSar,
          }) || existing.priceRangeSar
        : existing.priceRangeSar;

    const updated = {
      ...existing,
      name: cleanName,
      categoryId: nextCategoryId,
      origin: nextOrigin,
      summary: nextSummary,
      avgWeightKg: nextAvgWeight,
      priceRangeSar: nextPriceRange,
    };
    this.store.breeds[idx] = updated;
    this.store.auditLogs.unshift(
      createAuditLogEntry({
        actorId: currentUser.id,
        actorName: currentUser.name,
        action: 'تعديل سلالة',
        targetType: 'breed',
        targetId: updated.id,
        note: updated.name,
      })
    );
    this.saveImmediate();
    return { breed: updated };
  }

  async deleteBreed(currentUser: any, breedId: string): Promise<void> {
    const target = this.store.breeds.find((b) => b.id === breedId);
    if (!target) throw new RepositoryError(404, 'السلالة غير موجودة');

    const linkedListings = this.store.listings.filter((l) => l.breedId === breedId).length;
    if (linkedListings > 0) {
      throw new RepositoryError(
        409,
        `لا يمكن حذف السلالة لوجود ${linkedListings} إعلان مرتبط بها في السوق`,
        'breed_in_use'
      );
    }

    this.store.breeds = this.store.breeds.filter((b) => b.id !== breedId);
    this.store.indicativePrices = (this.store.indicativePrices || []).filter(
      (p) => p.breedId !== breedId
    );
    this.store.auditLogs.unshift(
      createAuditLogEntry({
        actorId: currentUser.id,
        actorName: currentUser.name,
        action: 'حذف سلالة',
        targetType: 'breed',
        targetId: target.id,
        note: target.name,
      })
    );
    this.saveImmediate();
  }

  async createIndicativePrice(currentUser: any, body: any) {
    const { breedId, ageGroup, minPrice, maxPrice, avgPrice, trend, regionNote, categoryName } =
      body || {};
    if (typeof breedId !== 'string' || !breedId.trim()) {
      throw new RepositoryError(400, 'السلالة مطلوبة');
    }
    const breed = this.store.breeds.find((b) => b.id === breedId.trim());
    if (!breed) throw new RepositoryError(404, 'السلالة غير موجودة');
    const rootCat = this.store.categories.find((c) => c.id === breed.categoryId);

    const cleanAgeGroup = validateRequiredText(ageGroup, {
      label: 'الفئة العمرية',
      minLength: 2,
      maxLength: 100,
    });
    const cleanRegionNote = validateOptionalText(regionNote, {
      label: 'ملاحظة المنطقة / السوق',
      maxLength: 160,
      defaultValue: 'متوسط أسواق المملكة',
    }) || 'متوسط أسواق المملكة';
    const cleanCategoryName = validateOptionalText(categoryName, {
      label: 'التصنيف',
      maxLength: 80,
      defaultValue: rootCat?.name || 'الأغنام',
    }) || rootCat?.name || 'الأغنام';

    const parsedMin = parseFinitePositiveNumber(minPrice, {
      label: 'الحد الأدنى للسعر',
      max: INPUT_LIMITS.listingPriceMax,
    });
    const parsedMax = parseFinitePositiveNumber(maxPrice, {
      label: 'الحد الأقصى للسعر',
      max: INPUT_LIMITS.listingPriceMax,
    });
    if (parsedMax < parsedMin) {
      throw new RepositoryError(400, 'الحد الأقصى للسعر يجب أن يكون أكبر أو مساوياً للحد الأدنى');
    }
    const parsedAvg =
      avgPrice !== undefined && avgPrice !== '' && avgPrice !== null
        ? parseFinitePositiveNumber(avgPrice, {
            label: 'متوسط السعر',
            max: INPUT_LIMITS.listingPriceMax,
          })
        : Math.round((parsedMin + parsedMax) / 2);
    if (parsedAvg < parsedMin || parsedAvg > parsedMax) {
      throw new RepositoryError(400, 'متوسط السعر يجب أن يقع بين الحد الأدنى والأقصى');
    }
    const cleanTrend = trend === 'up' || trend === 'down' ? trend : 'stable';

    const price = {
      id: `prc_${crypto.randomUUID().slice(0, 6)}`,
      breedId: breed.id,
      breedName: breed.name,
      categoryName: cleanCategoryName,
      ageGroup: cleanAgeGroup,
      minPrice: roundCurrencySar(parsedMin),
      maxPrice: roundCurrencySar(parsedMax),
      avgPrice: roundCurrencySar(parsedAvg),
      trend: cleanTrend as 'up' | 'stable' | 'down',
      regionNote: cleanRegionNote,
      updatedAt: new Date().toISOString(),
    };
    this.store.indicativePrices = this.store.indicativePrices || [];
    this.store.indicativePrices.unshift(price);
    this.store.auditLogs.unshift(
      createAuditLogEntry({
        actorId: currentUser.id,
        actorName: currentUser.name,
        action: 'إضافة مؤشر سعر استرشادي',
        targetType: 'price',
        targetId: price.id,
        note: `${price.breedName} (${price.ageGroup}): ${price.avgPrice} ر.س`,
      })
    );
    this.saveImmediate();
    return { price };
  }

  async updateIndicativePrice(currentUser: any, priceId: string, body: any) {
    this.store.indicativePrices = this.store.indicativePrices || [];
    const idx = this.store.indicativePrices.findIndex((p) => p.id === priceId);
    if (idx === -1) throw new RepositoryError(404, 'السعر الاسترشادي غير موجود');
    const existing = this.store.indicativePrices[idx];

    const breedId =
      typeof body?.breedId === 'string' && body.breedId.trim() ? body.breedId.trim() : existing.breedId;
    const breed = this.store.breeds.find((b) => b.id === breedId);
    if (!breed) throw new RepositoryError(404, 'السلالة غير موجودة');
    const rootCat = this.store.categories.find((c) => c.id === breed.categoryId);

    const nextAgeGroup =
      body?.ageGroup !== undefined
        ? validateRequiredText(body.ageGroup, {
            label: 'الفئة العمرية',
            minLength: 2,
            maxLength: 100,
          })
        : existing.ageGroup;
    const nextRegionNote =
      body?.regionNote !== undefined
        ? validateOptionalText(body.regionNote, {
            label: 'ملاحظة المنطقة',
            maxLength: 160,
            defaultValue: existing.regionNote,
          }) || existing.regionNote
        : existing.regionNote;

    const nextMin =
      body?.minPrice !== undefined
        ? parseFinitePositiveNumber(body.minPrice, {
            label: 'الحد الأدنى للسعر',
            max: INPUT_LIMITS.listingPriceMax,
          })
        : existing.minPrice;
    const nextMax =
      body?.maxPrice !== undefined
        ? parseFinitePositiveNumber(body.maxPrice, {
            label: 'الحد الأقصى للسعر',
            max: INPUT_LIMITS.listingPriceMax,
          })
        : existing.maxPrice;
    if (nextMax < nextMin) {
      throw new RepositoryError(400, 'الحد الأقصى للسعر يجب أن يكون أكبر أو مساوياً للحد الأدنى');
    }
    const nextAvg =
      body?.avgPrice !== undefined
        ? parseFinitePositiveNumber(body.avgPrice, {
            label: 'متوسط السعر',
            max: INPUT_LIMITS.listingPriceMax,
          })
        : Math.min(nextMax, Math.max(nextMin, existing.avgPrice));
    if (nextAvg < nextMin || nextAvg > nextMax) {
      throw new RepositoryError(400, 'متوسط السعر يجب أن يقع بين الحد الأدنى والأقصى');
    }
    const nextTrend =
      body?.trend === 'up' || body?.trend === 'down' || body?.trend === 'stable'
        ? body.trend
        : existing.trend;

    const updated = {
      ...existing,
      breedId: breed.id,
      breedName: breed.name,
      categoryName: rootCat?.name || existing.categoryName,
      ageGroup: nextAgeGroup,
      minPrice: roundCurrencySar(nextMin),
      maxPrice: roundCurrencySar(nextMax),
      avgPrice: roundCurrencySar(nextAvg),
      trend: nextTrend,
      regionNote: nextRegionNote,
      updatedAt: new Date().toISOString(),
    };
    this.store.indicativePrices[idx] = updated;
    this.store.auditLogs.unshift(
      createAuditLogEntry({
        actorId: currentUser.id,
        actorName: currentUser.name,
        action: 'تحديث مؤشر سعر استرشادي',
        targetType: 'price',
        targetId: updated.id,
        note: `${updated.breedName} (${updated.ageGroup}): ${updated.avgPrice} ر.س`,
      })
    );
    this.saveImmediate();
    return { price: updated };
  }

  async deleteIndicativePrice(currentUser: any, priceId: string): Promise<void> {
    this.store.indicativePrices = this.store.indicativePrices || [];
    const target = this.store.indicativePrices.find((p) => p.id === priceId);
    if (!target) throw new RepositoryError(404, 'السعر الاسترشادي غير موجود');
    this.store.indicativePrices = this.store.indicativePrices.filter((p) => p.id !== priceId);
    this.store.auditLogs.unshift(
      createAuditLogEntry({
        actorId: currentUser.id,
        actorName: currentUser.name,
        action: 'حذف مؤشر سعر استرشادي',
        targetType: 'price',
        targetId: target.id,
        note: `${target.breedName} (${target.ageGroup})`,
      })
    );
    this.saveImmediate();
  }

  async createFaq(currentUser: any, body: any) {
    const cleanQuestion = validateRequiredText(body?.question, {
      label: 'السؤال الشائع',
      minLength: 5,
      maxLength: 400,
    });
    const cleanAnswer = validateRequiredText(body?.answer, {
      label: 'الإجابة',
      minLength: 5,
      maxLength: 3000,
      allowNewlines: true,
    });
    const faq = {
      id: `faq_${crypto.randomUUID().slice(0, 6)}`,
      question: cleanQuestion,
      answer: cleanAnswer,
    };
    this.store.faqs = this.store.faqs || [];
    this.store.faqs.push(faq);
    this.store.auditLogs.unshift(
      createAuditLogEntry({
        actorId: currentUser.id,
        actorName: currentUser.name,
        action: 'إضافة سؤال شائع',
        targetType: 'faq',
        targetId: faq.id,
        note: faq.question.slice(0, 80),
      })
    );
    this.saveImmediate();
    return { faq };
  }

  async updateFaq(currentUser: any, faqId: string, body: any) {
    this.store.faqs = this.store.faqs || [];
    const idx = this.store.faqs.findIndex((f) => f.id === faqId);
    if (idx === -1) throw new RepositoryError(404, 'السؤال الشائع غير موجود');
    const existing = this.store.faqs[idx];
    const updated = {
      ...existing,
      question:
        body?.question !== undefined
          ? validateRequiredText(body.question, {
              label: 'السؤال الشائع',
              minLength: 5,
              maxLength: 400,
            })
          : existing.question,
      answer:
        body?.answer !== undefined
          ? validateRequiredText(body.answer, {
              label: 'الإجابة',
              minLength: 5,
              maxLength: 3000,
              allowNewlines: true,
            })
          : existing.answer,
    };
    this.store.faqs[idx] = updated;
    this.store.auditLogs.unshift(
      createAuditLogEntry({
        actorId: currentUser.id,
        actorName: currentUser.name,
        action: 'تحديث سؤال شائع',
        targetType: 'faq',
        targetId: updated.id,
        note: updated.question.slice(0, 80),
      })
    );
    this.saveImmediate();
    return { faq: updated };
  }

  async deleteFaq(currentUser: any, faqId: string): Promise<void> {
    this.store.faqs = this.store.faqs || [];
    const target = this.store.faqs.find((f) => f.id === faqId);
    if (!target) throw new RepositoryError(404, 'السؤال الشائع غير موجود');
    this.store.faqs = this.store.faqs.filter((f) => f.id !== faqId);
    this.store.auditLogs.unshift(
      createAuditLogEntry({
        actorId: currentUser.id,
        actorName: currentUser.name,
        action: 'حذف سؤال شائع',
        targetType: 'faq',
        targetId: target.id,
        note: target.question.slice(0, 80),
      })
    );
    this.saveImmediate();
  }

  async listAdminReviews(query: {
    q?: string;
    sellerId?: string;
    limit?: unknown;
    offset?: unknown;
  }) {
    const q = typeof query.q === 'string' ? query.q.trim().toLowerCase() : '';
    const sellerFilter = typeof query.sellerId === 'string' ? query.sellerId.trim() : '';

    const items: AdminReviewItem[] = (this.store.sellerReviews || [])
      .map((rev) => {
        const seller = this.store.sellers.find((s) => s.userId === rev.sellerId);
        return {
          id: String(rev.id),
          sellerId: String(rev.sellerId),
          sellerName: seller?.displayName || 'مربي',
          reviewerId: String(rev.reviewerId),
          reviewerName: String(rev.reviewerName || 'مشتري'),
          rating: Number(rev.rating || 0),
          comment: String(rev.comment || ''),
          createdAt: String(rev.createdAt || ''),
          updatedAt: String(rev.updatedAt || rev.createdAt || ''),
        };
      })
      .filter((item) => {
        if (sellerFilter && item.sellerId !== sellerFilter) return false;
        if (!q) return true;
        return (
          item.sellerName.toLowerCase().includes(q) ||
          item.reviewerName.toLowerCase().includes(q) ||
          item.comment.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

    const paged = paginateAdminItems(items, query, { defaultLimit: 50, maxLimit: 100 });
    return {
      reviews: paged.items,
      totalCount: paged.totalCount,
      limit: paged.limit,
      offset: paged.offset,
      hasMore: paged.hasMore,
      nextOffset: paged.nextOffset,
    };
  }

  async deleteSellerReview(currentUser: any, reviewId: string) {
    this.store.sellerReviews = this.store.sellerReviews || [];
    const idx = this.store.sellerReviews.findIndex((r) => r.id === reviewId);
    if (idx === -1) throw new RepositoryError(404, 'التقييم غير موجود');
    const target = this.store.sellerReviews[idx];
    this.store.sellerReviews.splice(idx, 1);

    const remaining = this.store.sellerReviews.filter((r) => r.sellerId === target.sellerId);
    const seller = this.store.sellers.find((s) => s.userId === target.sellerId);
    if (seller) {
      const sum = remaining.reduce((acc, r) => acc + Number(r.rating || 0), 0);
      seller.ratingCount = remaining.length;
      seller.rating = remaining.length > 0 ? Math.round((sum / remaining.length) * 10) / 10 : 0;
    }

    this.store.auditLogs.unshift(
      createAuditLogEntry({
        actorId: currentUser.id,
        actorName: currentUser.name,
        action: 'حذف تقييم مربي',
        targetType: 'review',
        targetId: target.id,
        note: `${target.reviewerName} (${target.rating}/5): ${(target.comment || '').slice(0, 80)}`,
      })
    );
    this.saveImmediate();
    return { ok: true as const, ...(seller ? { seller } : {}) };
  }
}

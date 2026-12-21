import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BadgePercent,
  Bell,
  Building2,
  Check,
  CheckCheck,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Crown,
  ExternalLink,
  FileText,
  Heart,
  Link2,
  LogOut,
  Loader2,
  Lock,
  MessageCircle,
  MessageSquare,
  PackageOpen,
  Pencil,
  Phone,
  Plus,
  PlusCircle,
  Search,
  Send,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Store,
  ThumbsUp,
  TrendingUp,
  UserCircle,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { useI18n } from '../lib/i18n';
import type {
  CommissionEligibility,
  CommissionRecord,
  CommissionRecordStatus,
  CommissionSettings,
} from '../lib/commission';
import {
  buildSellerFinancialSummary,
  calculateCommissionAmount,
  formatIbanSpaced,
  getCommissionStatusMeta,
} from '../lib/commission';
import type {
  AppNotification,
  Breed,
  Category,
  Conversation,
  FacebookAuthConfig,
  GoogleAuthConfig,
  Listing,
  Region,
  SellerProfile,
  SellerVerificationState,
  UploadedMedia,
  User,
} from '../types/marketplace';
import { api } from '../lib/api';
import {
  DEFAULT_PHONE_COUNTRY,
  normalizeSaudiMobileClient,
  validatePasswordClient,
  validateAdminPasswordClient,
  type CountryCode,
} from '../lib/auth-validation';
import { IntlPhoneField } from './IntlPhoneField';
import { openFacebookOAuthPopup } from '../lib/facebook-auth';
import {
  promptGoogleOneTap,
  renderGoogleOfficialButton,
} from '../lib/google-auth';
import { formatPriceSar, formatRelativeArabicTime, formatStatusLabel } from '../lib/format';
import { scopeAnalyticsDataset } from '../lib/analytics';
import { copyTextWithFallback } from '../lib/share';
import { ListingCard } from './ListingCard';
import { MarkSoldModal } from './MarkSoldModal';
import { Modal } from './Modal';
import { ReceiptUploader } from './ReceiptUploader';
import { SafeImage } from './SafeImage';
import { VerifiedSellerBadge } from './VerifiedSellerBadge';

// Recharts & AdminDashboardPanel are loaded on demand so buyers/sellers do not pay for chart or admin code upfront.
const DashboardAnalytics = lazy(() =>
  import('./DashboardAnalytics').then((m) => ({ default: m.DashboardAnalytics })),
);
export type DashboardTab =
  | 'my-listings'
  | 'profile'
  | 'command'
  | 'favorites'
  | 'likes'
  | 'messages'
  | 'financials'
  | 'subscription'
  | 'settings'
  | 'notifications'
  | 'analytics'
  | 'admin';

interface DashboardViewProps {
  requestedTab?: DashboardTab | null;
  requestedConvId?: string | null;
  onClearNavigationHint?: () => void;
  onTabChange?: (
    tab: DashboardTab,
    options?: { replace?: boolean; conversationId?: string | null }
  ) => void;
  currentUser: User;
  googleAuth?: GoogleAuthConfig;
  facebookAuth?: FacebookAuthConfig;
  allListings: Listing[];
  categories: Category[];
  breeds: Breed[];
  regions: Region[];
  sellers: SellerProfile[];
  favoriteIds: string[];
  likedListingIds: string[];
  conversations: Conversation[];
  onLogout: () => Promise<void>;
  onSelectListing: (listing: Listing) => void;
  onSelectSeller?: (sellerId: string) => void;
  onBrowseListings?: () => void;
  onOpenPricing?: () => void;
  onAddListing?: () => void;
  onGoHome?: () => void;
  onEditListing: (listing: Listing) => void;
  onToggleFavorite: (listingId: string) => void;
  onToggleLike: (listingId: string) => void;
  onMarkSold: (listingId: string) => Promise<void>;
  onSendMessage: (conversationId: string, body: string) => Promise<void>;
  onMarkConversationRead?: (conversationId: string) => Promise<void> | void;
  onRefreshData?: () => Promise<void>;
  onNotify?: (message: string) => void;
  notifications?: AppNotification[];
  onOpenNotification?: (item: AppNotification) => void;
  onMarkAllNotificationsRead?: () => void;
  commissionSettings?: CommissionSettings | null;
  commissionEligibility?: CommissionEligibility | null;
  myCommissionRecords?: CommissionRecord[];
  onOpenStandaloneAdmin?: () => void;
  onOpenCommissionPage?: () => void;
}

function getListingStatusBadge(status: Listing['status']) {
  if (status === 'Published') {
    return {
      label: formatStatusLabel(status),
      cls: 'bg-[var(--color-green)]/10 text-[var(--color-green-ink)] border-[var(--color-green-ink)]/25',
      Icon: CheckCircle2,
    };
  }
  if (status === 'Pending') {
    return {
      label: formatStatusLabel(status),
      cls: 'bg-[var(--color-gold-soft)] text-[var(--color-ink)] border-[var(--color-border)]/35',
      Icon: Clock,
    };
  }
  if (status === 'Rejected') {
    return {
      label: formatStatusLabel(status),
      cls: 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border-red-200 dark:border-red-900/60',
      Icon: XCircle,
    };
  }
  return {
    label: formatStatusLabel(status),
    cls: 'bg-[var(--color-cream)] text-[var(--color-muted)] border-[var(--color-border)]',
    Icon: CheckCircle2,
  };
}

function AnalyticsFallback() {
  return (
    <div className="py-16 text-center" role="status" aria-live="polite">
      <p className="text-sm text-[var(--color-muted)]">جاري تحميل الرسوم البيانية...</p>
    </div>
  );
}

function DashboardShellIcon({ id, className }: { id: DashboardTab; className?: string }) {
  const props = { size: 16, 'aria-hidden': true as const, className };
  if (id === 'profile') return <UserCircle {...props} />;
  if (id === 'command') return <Crown {...props} />;
  if (id === 'my-listings') return <Store {...props} />;
  if (id === 'analytics') return <TrendingUp {...props} />;
  if (id === 'subscription') return <Crown {...props} />;
  if (id === 'favorites') return <Heart {...props} />;
  if (id === 'likes') return <ThumbsUp {...props} />;
  if (id === 'messages') return <MessageSquare {...props} />;
  if (id === 'financials') return <Wallet {...props} />;
  if (id === 'settings') return <Settings {...props} />;
  if (id === 'notifications') return <Bell {...props} />;
  if (id === 'admin') return <ShieldCheck {...props} />;
  return <PackageOpen {...props} />;
}

export function DashboardView({
  requestedTab,
  requestedConvId,
  onClearNavigationHint,
  onTabChange,
  currentUser,
  googleAuth,
  facebookAuth,
  allListings,
  categories,
  breeds,
  regions,
  sellers,
  favoriteIds,
  likedListingIds,
  conversations,
  onLogout,
  onSelectListing,
  onSelectSeller,
  onBrowseListings,
  onOpenPricing,
  onAddListing,
  onGoHome,
  onEditListing,
  onToggleFavorite,
  onToggleLike,
  onMarkSold,
  onSendMessage,
  onMarkConversationRead,
  onRefreshData,
  onNotify,
  notifications = [],
  onOpenNotification,
  onMarkAllNotificationsRead,
  commissionSettings = null,
  commissionEligibility = null,
  myCommissionRecords = [],
  onOpenStandaloneAdmin,
  onOpenCommissionPage,
}: DashboardViewProps) {
  const { t, lang, bi } = useI18n();
  const resolveAllowedTab = useCallback(
    (tab: DashboardTab | null | undefined): DashboardTab => {
      if (tab === 'admin') return 'profile';
      return tab || 'profile';
    },
    []
  );

  const [activeTab, setActiveTab] = useState<DashboardTab>(() => resolveAllowedTab(requestedTab));
  const [selectedConvId, setSelectedConvId] = useState<string>(
    requestedConvId || conversations[0]?.id || ''
  );
  const [mobileThreadOpen, setMobileThreadOpen] = useState<boolean>(() => Boolean(requestedConvId));
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const [isDesktopViewport, setIsDesktopViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(min-width: 1024px)').matches
      : true
  );

  const messagesContainerRef = useRef<HTMLDivElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const lastMarkedReadKeyRef = useRef<string>('');

  const [myVerification, setMyVerification] = useState<SellerVerificationState | null>(null);
  const [requestingVerification, setRequestingVerification] = useState(false);

  const [completionPhone, setCompletionPhone] = useState('');
  const [completionPhoneCountry, setCompletionPhoneCountry] = useState<CountryCode>(DEFAULT_PHONE_COUNTRY);
  const [completionName, setCompletionName] = useState(currentUser.name);
  const [completionBusy, setCompletionBusy] = useState(false);
  const [completionError, setCompletionError] = useState('');

  const [linkGoogleOpen, setLinkGoogleOpen] = useState(false);
  const [linkCurrentPassword, setLinkCurrentPassword] = useState('');
  const [linkGoogleBusy, setLinkGoogleBusy] = useState(false);
  const [linkGoogleError, setLinkGoogleError] = useState('');
  const [showLinkGisButton, setShowLinkGisButton] = useState(false);
  const linkGisContainerRef = useRef<HTMLDivElement | null>(null);

  // Account Settings & Facebook linking state
  const [settingsName, setSettingsName] = useState(currentUser.name);
  const [settingsPhone, setSettingsPhone] = useState(currentUser.phone || '');
  const [settingsPhoneCountry, setSettingsPhoneCountry] = useState<CountryCode>(DEFAULT_PHONE_COUNTRY);
  const [settingsBusy, setSettingsBusy] = useState(false);
  const [settingsError, setSettingsError] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');
  const [fbLinkPassword, setFbLinkPassword] = useState('');
  const [fbLinkBusy, setFbLinkBusy] = useState(false);
  const [fbLinkError, setFbLinkError] = useState('');
  const [logoutAllBusy, setLogoutAllBusy] = useState(false);
  const [notifFilter, setNotifFilter] = useState<'all' | 'unread'>('all');

  const [markSoldListing, setMarkSoldListing] = useState<Listing | null>(null);
  const [featuringListingId, setFeaturingListingId] = useState<string | null>(null);
  const [transferRecord, setTransferRecord] = useState<CommissionRecord | null>(null);
  const [transferReference, setTransferReference] = useState('');
  const [transferPayerName, setTransferPayerName] = useState('');
  const [transferAmountInput, setTransferAmountInput] = useState('');
  const [transferNote, setTransferNote] = useState('');
  const [transferReceiptMedia, setTransferReceiptMedia] = useState<UploadedMedia | null>(null);
  const transferIdempotencyKeyRef = useRef<string>('');
  const [transferBusy, setTransferBusy] = useState(false);
  const [transferError, setTransferError] = useState('');
  const [copiedIban, setCopiedIban] = useState(false);

  const [finStatusFilter, setFinStatusFilter] = useState<'all' | CommissionRecordStatus>('all');
  const [declOpen, setDeclOpen] = useState(false);
  const [declListingId, setDeclListingId] = useState<string>('');
  const [declCustomTitle, setDeclCustomTitle] = useState('');
  const [declSoldViaPlatform, setDeclSoldViaPlatform] = useState(true);
  const [declSoldQuantity, setDeclSoldQuantity] = useState('1');
  const [declSaleAmount, setDeclSaleAmount] = useState('');
  const [declTransferRef, setDeclTransferRef] = useState('');
  const [declPayerName, setDeclPayerName] = useState(currentUser.name || '');
  const [declTransferNote, setDeclTransferNote] = useState('');
  const [declReceiptMedia, setDeclReceiptMedia] = useState<UploadedMedia | null>(null);
  const [declBusy, setDeclBusy] = useState(false);
  const [declError, setDeclError] = useState('');
  const declIdempotencyKeyRef = useRef<string>('');

  const unreadNotificationsCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(min-width: 1024px)');
    const update = () => setIsDesktopViewport(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  const loadMyVerification = useCallback(async () => {
    try {
      const res = await api.getMySellerVerification();
      setMyVerification(res.seller);
    } catch {
      // Ignore silent check failure
    }
  }, []);

  useEffect(() => {
    loadMyVerification();
  }, [loadMyVerification, currentUser.id]);

  const handleRequestVerification = async () => {
    setRequestingVerification(true);
    try {
      const res = await api.requestSellerVerification();
      setMyVerification(res.seller);
      onNotify?.('تم إرسال طلب توثيق المربي لمراجعة الإدارة');
      await onRefreshData?.();
    } catch (err: any) {
      onNotify?.(err?.message || 'تعذر إرسال طلب التوثيق');
    } finally {
      setRequestingVerification(false);
    }
  };

  const handleRequestFeaturedListing = async (item: Listing) => {
    if (featuringListingId) return;
    setFeaturingListingId(item.id);
    try {
      await api.requestListingFeatured(item.id);
      onNotify?.('تم تسجيل طلب تمييز الإعلان؛ يمكنك تأكيد الحوالة من سجل العمولة أدناه');
      await onRefreshData?.();
    } catch (err: any) {
      onNotify?.(err?.message || 'تعذر تسجيل طلب التمييز');
    } finally {
      setFeaturingListingId(null);
    }
  };

  const makeClientIdempotencyKey = (prefix: string) =>
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? `${prefix}_${crypto.randomUUID()}`
      : `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

  const openTransferModal = (rec: CommissionRecord) => {
    setTransferRecord(rec);
    setTransferReference(rec.transferReference || '');
    setTransferPayerName(rec.payerName || currentUser.name || '');
    setTransferAmountInput(String(rec.transferAmountSar || rec.commissionAmountSar || ''));
    setTransferNote(rec.transferNote || '');
    setTransferReceiptMedia(null);
    transferIdempotencyKeyRef.current = makeClientIdempotencyKey('trf');
    setTransferError('');
  };

  const handleConfirmTransferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferRecord || transferBusy) return;
    setTransferError('');
    const parsedAmt = Number(transferAmountInput);
    if (!Number.isFinite(parsedAmt) || parsedAmt <= 0) {
      setTransferError(
        bi('يرجى إدخال مبلغ الحوالة الصحيح بالريال السعودي', 'Please enter a valid transfer amount in SAR')
      );
      return;
    }
    if (transferRecord.commissionAmountSar > 0 && parsedAmt < transferRecord.commissionAmountSar) {
      setTransferError(
        bi(
          `مبلغ الحوالة يجب ألا يقل عن المبلغ المستحق (${formatPriceSar(transferRecord.commissionAmountSar)})`,
          `Transfer amount must be at least ${formatPriceSar(transferRecord.commissionAmountSar)}`
        )
      );
      return;
    }
    if (transferReference.trim().length < 2) {
      setTransferError(
        bi('يرجى إدخال رقم مرجع الحوالة (حرفان على الأقل)', 'Please enter a transfer reference (at least 2 characters)')
      );
      return;
    }
    if (transferPayerName.trim().length < 2) {
      setTransferError(
        bi('يرجى إدخال اسم المحوّل (حرفان على الأقل)', 'Please enter the payer name (at least 2 characters)')
      );
      return;
    }
    setTransferBusy(true);
    try {
      await api.submitCommissionPayment({
        recordId: transferRecord.id,
        transferReference: transferReference.trim(),
        payerName: transferPayerName.trim(),
        commissionAmountSar: parsedAmt,
        transferNote: transferNote.trim(),
        receiptMediaId: transferReceiptMedia?.id,
        idempotencyKey: transferIdempotencyKeyRef.current || undefined,
      });
      setTransferRecord(null);
      setTransferReceiptMedia(null);
      onNotify?.(
        bi('تم إرسال بيانات الحوالة للمراجعة الإدارية بنجاح', 'Transfer confirmation submitted for admin review')
      );
      await onRefreshData?.();
    } catch (err: any) {
      setTransferError(err?.message || bi('تعذر إرسال بيانات الحوالة', 'Failed to submit transfer confirmation'));
    } finally {
      setTransferBusy(false);
    }
  };

  const handleCopyBankIban = async () => {
    if (!commissionSettings?.iban) return;
    const ok = await copyTextWithFallback(commissionSettings.iban);
    if (ok) {
      setCopiedIban(true);
      onNotify?.(bi('تم نسخ رقم الآيبان بنجاح', 'IBAN copied successfully'));
      window.setTimeout(() => setCopiedIban(false), 2200);
    }
  };

  const handleOpenDeclareSale = () => {
    setDeclError('');
    if (!declIdempotencyKeyRef.current) {
      declIdempotencyKeyRef.current = makeClientIdempotencyKey('decl');
    }
    setDeclOpen((prev) => !prev);
  };

  const handleDeclareSaleListingChange = (val: string) => {
    setDeclListingId(val);
    setDeclError('');
    declIdempotencyKeyRef.current = makeClientIdempotencyKey('decl');
    const selected = myListings.find((l) => l.id === val);
    if (selected) {
      setDeclSoldQuantity(String(Math.max(1, selected.quantity || 1)));
      const suggested = selected.priceAmount * Math.max(1, selected.quantity || 1);
      setDeclSaleAmount(suggested > 0 ? String(suggested) : '');
    } else {
      setDeclSoldQuantity('1');
    }
  };

  const handleSubmitHistoricalSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (declBusy) return;
    setDeclError('');

    const isCustom = !declListingId || declListingId === 'custom';
    const selectedListing = !isCustom ? myListings.find((l) => l.id === declListingId) || null : null;
    if (isCustom && declCustomTitle.trim().length < 3) {
      setDeclError(
        bi('يرجى كتابة وصف أو عنوان البيع (3 أحرف على الأقل)', 'Please enter a sale title/description (at least 3 characters)')
      );
      return;
    }

    const parsedSaleAmount = Number(declSaleAmount);
    if (declSoldViaPlatform && (!Number.isFinite(parsedSaleAmount) || parsedSaleAmount <= 0)) {
      setDeclError(
        bi('يرجى إدخال قيمة البيع النهائية بالريال السعودي', 'Please enter the final sale amount in SAR')
      );
      return;
    }
    if (!declSoldViaPlatform && declSaleAmount.trim() && (!Number.isFinite(parsedSaleAmount) || parsedSaleAmount < 0)) {
      setDeclError(bi('قيمة البيع غير صالحة', 'Invalid sale amount'));
      return;
    }

    const parsedQty = selectedListing ? Math.floor(Number(declSoldQuantity) || 0) : undefined;
    if (selectedListing) {
      if (!parsedQty || parsedQty < 1 || parsedQty > selectedListing.quantity) {
        setDeclError(
          bi(
            `الكمية المباعة يجب أن تكون بين 1 و ${selectedListing.quantity}`,
            `Sold quantity must be between 1 and ${selectedListing.quantity}`
          )
        );
        return;
      }
    }

    const effectiveRate =
      declSoldViaPlatform && commissionEligibility && !commissionEligibility.isExempt
        ? commissionEligibility.effectiveRatePercent
        : 0;
    const expectedDue = declSoldViaPlatform
      ? calculateCommissionAmount(Math.max(0, parsedSaleAmount || 0), effectiveRate)
      : 0;

    if (declTransferRef.trim() && expectedDue > 0 && declPayerName.trim().length < 2) {
      setDeclError(
        bi('يرجى إدخال اسم المحوّل لإرسال تأكيد الحوالة', 'Please enter the payer name to submit transfer details')
      );
      return;
    }

    if (!declIdempotencyKeyRef.current) {
      declIdempotencyKeyRef.current = makeClientIdempotencyKey('decl');
    }

    setDeclBusy(true);
    try {
      const res = await api.declareCommissionSale({
        listingId: selectedListing ? selectedListing.id : undefined,
        customTitle: isCustom ? declCustomTitle.trim() : undefined,
        soldViaPlatform: declSoldViaPlatform,
        saleAmountSar: Number.isFinite(parsedSaleAmount) && parsedSaleAmount > 0 ? parsedSaleAmount : 0,
        soldQuantity: parsedQty,
        transferReference: declTransferRef.trim() || undefined,
        payerName: declPayerName.trim() || undefined,
        transferNote: declTransferNote.trim() || undefined,
        receiptMediaId: declReceiptMedia?.id,
        idempotencyKey: declIdempotencyKeyRef.current,
      });

      declIdempotencyKeyRef.current = makeClientIdempotencyKey('decl');
      setDeclListingId('');
      setDeclCustomTitle('');
      setDeclSaleAmount('');
      setDeclSoldQuantity('1');
      setDeclTransferRef('');
      setDeclTransferNote('');
      setDeclReceiptMedia(null);
      setDeclOpen(false);

      if (res.commissionRecord.status === 'exempt') {
        onNotify?.(bi('تم تسجيل البيع وتطبيق الإعفاء الترويجي (0 ريال)', 'Sale recorded with launch promo exemption (0 SAR)'));
      } else if (res.commissionRecord.status === 'pending_review') {
        onNotify?.(bi('تم تسجيل البيع وإرسال الحوالة للمراجعة الإدارية', 'Sale recorded and transfer submitted for admin review'));
      } else if (res.commissionRecord.status === 'pending_payment') {
        onNotify?.(
          bi(
            `تم تسجيل البيع واحتساب عمولة ${formatPriceSar(res.commissionRecord.commissionAmountSar)}`,
            `Sale recorded with ${formatPriceSar(res.commissionRecord.commissionAmountSar)} commission due`
          )
        );
      } else {
        onNotify?.(bi('تم تسجيل البيع خارج المنصة بدون عمولة', 'Outside-platform sale recorded without commission'));
      }
      await onRefreshData?.();
    } catch (err: any) {
      setDeclError(err?.message || bi('تعذر تسجيل عملية البيع', 'Failed to declare sale'));
    } finally {
      setDeclBusy(false);
    }
  };

  useEffect(() => {
    setCompletionName(currentUser.name);
    setSettingsName(currentUser.name);
    setSettingsPhone(currentUser.phone || '');
  }, [currentUser.name, currentUser.phone]);

  const submitGoogleLinkCredential = useCallback(
    async (credential: string) => {
      setLinkGoogleError('');
      setLinkGoogleBusy(true);
      try {
        await api.linkGoogleIdentity({
          credential,
          ...(currentUser.hasPassword !== false ? { password: linkCurrentPassword } : {}),
        });
        setLinkGoogleOpen(false);
        setShowLinkGisButton(false);
        setLinkCurrentPassword('');
        onNotify?.('تم ربط حسابك بـ Google بنجاح');
        await onRefreshData?.();
      } catch (err: any) {
        setLinkGoogleError(err?.message || 'تعذر ربط الحساب بـ Google');
      } finally {
        setLinkGoogleBusy(false);
      }
    },
    [currentUser.hasPassword, linkCurrentPassword, onNotify, onRefreshData]
  );

  useEffect(() => {
    if (
      !showLinkGisButton ||
      !linkGisContainerRef.current ||
      !googleAuth?.enabled ||
      !googleAuth.clientId
    ) {
      return;
    }
    const isDark =
      typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
    renderGoogleOfficialButton({
      container: linkGisContainerRef.current,
      clientId: googleAuth.clientId,
      mode: 'login',
      isDark,
      onCredential: (credential) => {
        void submitGoogleLinkCredential(credential);
      },
    }).catch((err: any) => {
      setLinkGoogleError(err?.message || 'تعذر تحميل زر Google الرسمي');
    });
  }, [showLinkGisButton, googleAuth, submitGoogleLinkCredential]);

  const handleCompleteProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (completionBusy) return;
    setCompletionError('');

    const normalized = normalizeSaudiMobileClient(completionPhone, completionPhoneCountry);
    if (!normalized) {
      setCompletionError('أدخل رقم جوال صحيحاً مع رمز الدولة المناسب');
      return;
    }
    const trimmedName = completionName.trim();
    if (trimmedName.length < 2 || trimmedName.length > 80) {
      setCompletionError('الاسم الكامل يجب أن يكون بين حرفين و 80 حرفاً');
      return;
    }

    setCompletionBusy(true);
    try {
      await api.completeProfile({
        phone: completionPhone.trim(),
        phoneCountry: completionPhoneCountry,
        name: trimmedName,
      });
      setCompletionPhone('');
      onNotify?.('تم إكمال بيانات الحساب وحفظ رقم الجوال بنجاح');
      await onRefreshData?.();
    } catch (err: any) {
      setCompletionError(err?.message || 'تعذر حفظ بيانات الحساب');
    } finally {
      setCompletionBusy(false);
    }
  };

  const handleStartAuthenticatedGoogleLink = async () => {
    if (!googleAuth?.enabled || !googleAuth.clientId || linkGoogleBusy) return;
    setLinkGoogleError('');
    if (currentUser.hasPassword !== false && !linkCurrentPassword) {
      setLinkGoogleError('أدخل كلمة المرور الحالية أولاً لإثبات ملكية الحساب قبل ربط Google');
      return;
    }

    setLinkGoogleBusy(true);
    try {
      const outcome = await promptGoogleOneTap(googleAuth.clientId);
      if (outcome.kind === 'credential') {
        await submitGoogleLinkCredential(outcome.credential);
        return;
      }
      if (outcome.kind === 'canceled') {
        setLinkGoogleError(outcome.message);
        return;
      }
      setShowLinkGisButton(true);
    } catch (err: any) {
      setLinkGoogleError(err?.message || 'تعذر بدء ربط حساب Google');
    } finally {
      setLinkGoogleBusy(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordBusy) return;
    setPasswordError('');
    setPasswordSuccess('');
    if (!currentPassword || !newPassword) {
      setPasswordError('أدخل كلمة المرور الحالية والجديدة');
      return;
    }
    const phoneHint = currentUser.phone ?? undefined;
    const pwClientError =
      currentUser.role === 'admin'
        ? validateAdminPasswordClient(newPassword, phoneHint)
        : validatePasswordClient(newPassword, phoneHint);
    if (pwClientError) {
      setPasswordError(pwClientError);
      return;
    }
    setPasswordBusy(true);
    try {
      const res = await api.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setPasswordSuccess(
        res.revokedOtherSessions > 0
          ? 'تم تحديث كلمة المرور وإنهاء الجلسات الأخرى على هذا الحساب'
          : 'تم تحديث كلمة المرور بنجاح'
      );
      onNotify?.('تم تحديث كلمة المرور');
      await onRefreshData?.();
    } catch (err: any) {
      setPasswordError(err?.message || 'تعذر تحديث كلمة المرور');
    } finally {
      setPasswordBusy(false);
    }
  };

  const handleSaveAccountSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (settingsBusy) return;
    setSettingsError('');
    const normalizedPhone = normalizeSaudiMobileClient(settingsPhone, settingsPhoneCountry);
    if (!normalizedPhone) {
      setSettingsError('أدخل رقم جوال صحيحاً مع رمز الدولة المناسب');
      return;
    }
    const cleanName = settingsName.trim();
    if (cleanName.length < 2 || cleanName.length > 80) {
      setSettingsError('يجب أن يكون الاسم بين حرفين و 80 حرفاً');
      return;
    }
    setSettingsBusy(true);
    try {
      await api.completeProfile({
        phone: settingsPhone.trim(),
        phoneCountry: settingsPhoneCountry,
        name: cleanName,
      });
      onNotify?.('تم تحديث إعدادات الحساب بنجاح');
      await onRefreshData?.();
    } catch (err: any) {
      setSettingsError(err?.message || 'تعذر تحديث بيانات الحساب');
    } finally {
      setSettingsBusy(false);
    }
  };

  const handleStartAuthenticatedFacebookLink = async () => {
    if (!facebookAuth?.enabled || fbLinkBusy) return;
    setFbLinkError('');
    if (currentUser.hasPassword !== false && !fbLinkPassword) {
      setFbLinkError('أدخل كلمة المرور الحالية أولاً لإثبات ملكية الحساب قبل ربط Facebook');
      return;
    }
    setFbLinkBusy(true);
    try {
      const { url } = await api.getFacebookOAuthUrl({ intent: 'link' });
      const popupResult = await openFacebookOAuthPopup(url);
      if (!popupResult.ok) {
        if (popupResult.code !== 'facebook_canceled') {
          setFbLinkError(popupResult.error);
        }
        return;
      }
      if (popupResult.intent !== 'link') {
        setFbLinkError('تعذر التحقق من رمز ربط Facebook');
        return;
      }
      await api.linkFacebookIdentity({
        linkToken: popupResult.linkToken,
        ...(currentUser.hasPassword !== false ? { password: fbLinkPassword } : {}),
      });
      setFbLinkPassword('');
      onNotify?.('تم ربط حسابك بـ Facebook بنجاح');
      await onRefreshData?.();
    } catch (err: any) {
      setFbLinkError(err?.message || 'تعذر ربط الحساب بـ Facebook');
    } finally {
      setFbLinkBusy(false);
    }
  };

  const handleLogoutAllDevices = async () => {
    if (logoutAllBusy) return;
    setLogoutAllBusy(true);
    try {
      await api.logoutAll();
      onNotify?.('تم تسجيل الخروج من جميع الأجهزة بنجاح');
      await onLogout();
    } catch (err: any) {
      onNotify?.(err?.message || 'تعذر إنهاء الجلسات الأخرى');
    } finally {
      setLogoutAllBusy(false);
    }
  };

  useEffect(() => {
    if (requestedTab || requestedConvId) {
      if (requestedTab) {
        const resolved = resolveAllowedTab(requestedTab);
        setActiveTab(resolved);
        if (resolved !== requestedTab) {
          onTabChange?.(resolved, { replace: true });
        }
      } else if (requestedConvId) {
        setActiveTab('messages');
      }
      if (requestedConvId) {
        setSelectedConvId(requestedConvId);
        setMobileThreadOpen(true);
      }
      onClearNavigationHint?.();
    }
  }, [requestedTab, requestedConvId, onClearNavigationHint, resolveAllowedTab, onTabChange]);

  const handleSelectTab = (tab: DashboardTab) => {
    const allowed = resolveAllowedTab(tab);
    setActiveTab(allowed);
    if (allowed !== 'messages') {
      setMobileThreadOpen(false);
    }
    onTabChange?.(allowed);
  };

  const myListings = useMemo(
    () => allListings.filter((l) => l.sellerId === currentUser.id),
    [allListings, currentUser.id]
  );

  const sellerFinancialSummary = useMemo(
    () => buildSellerFinancialSummary(myCommissionRecords),
    [myCommissionRecords]
  );

  const filteredFinancialRecords = useMemo(
    () =>
      finStatusFilter === 'all'
        ? myCommissionRecords
        : myCommissionRecords.filter((rec) => rec.status === finStatusFilter),
    [myCommissionRecords, finStatusFilter]
  );

  const favoriteListings = useMemo(
    () => allListings.filter((l) => favoriteIds.includes(l.id) && l.status === 'Published'),
    [allListings, favoriteIds]
  );

  const likedListings = useMemo(
    () => allListings.filter((l) => likedListingIds.includes(l.id) && l.status === 'Published'),
    [allListings, likedListingIds]
  );

  const scopedAnalytics = useMemo(
    () =>
      scopeAnalyticsDataset({
        userId: currentUser.id,
        isAdmin: currentUser.role === 'admin',
        allListings,
        conversations,
      }),
    [currentUser.id, currentUser.role, allListings, conversations]
  );

  const totalUnreadMessages = useMemo(
    () => conversations.reduce((sum, c) => sum + (Number(c.unreadCount) || 0), 0),
    [conversations]
  );

  const activeConv =
    conversations.find((c) => c.id === selectedConvId) || conversations[0] || null;

  // Keep selectedConvId synced if current selection disappears
  useEffect(() => {
    if (!activeConv && selectedConvId) {
      setSelectedConvId('');
      setMobileThreadOpen(false);
    } else if (activeConv && !selectedConvId) {
      setSelectedConvId(activeConv.id);
    }
  }, [activeConv, selectedConvId]);

  // Auto-scroll chat container to latest message whenever active conversation or message count changes
  useEffect(() => {
    if (activeTab !== 'messages' || !activeConv) return;
    if (!isDesktopViewport && !mobileThreadOpen) return;

    const rafId = window.requestAnimationFrame(() => {
      const container = messagesContainerRef.current;
      if (container) {
        container.scrollTop = container.scrollHeight;
      }
      if (typeof messagesEndRef.current?.scrollIntoView === 'function') {
        messagesEndRef.current.scrollIntoView({ block: 'nearest' });
      }
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [activeTab, activeConv?.id, activeConv?.messages.length, mobileThreadOpen, isDesktopViewport]);

  // Mark active conversation read when opened and visible to the user
  useEffect(() => {
    if (activeTab !== 'messages' || !activeConv || !onMarkConversationRead) return;
    if (!isDesktopViewport && !mobileThreadOpen) return;
    if ((activeConv.unreadCount ?? 0) <= 0) return;

    const lastMsgId = activeConv.messages[activeConv.messages.length - 1]?.id || 'empty';
    const key = `${activeConv.id}:${lastMsgId}`;
    if (lastMarkedReadKeyRef.current === key) return;
    lastMarkedReadKeyRef.current = key;

    Promise.resolve(onMarkConversationRead(activeConv.id)).catch(() => {
      lastMarkedReadKeyRef.current = '';
    });
  }, [activeTab, activeConv, mobileThreadOpen, isDesktopViewport, onMarkConversationRead]);

  const resolveConversationMeta = useCallback(
    (conv: Conversation) => {
      const listing = allListings.find((l) => l.id === conv.listingId);
      const otherId =
        conv.otherParticipantId ||
        (conv.buyerId === currentUser.id ? conv.sellerId : conv.buyerId);
      const otherSeller = sellers.find((s) => s.userId === otherId);
      const otherParticipantName =
        conv.otherParticipantName || otherSeller?.displayName || 'مستخدم';
      const listingTitle = listing?.title || conv.listingTitle || 'استفسار عن إعلان';
      const unreadCount = Number(conv.unreadCount) || 0;
      return {
        listing,
        listingTitle,
        otherId,
        otherParticipantName,
        unreadCount,
      };
    },
    [allListings, currentUser.id, sellers]
  );

  const handleSelectConversation = (conv: Conversation) => {
    setSelectedConvId(conv.id);
    setMobileThreadOpen(true);
    onTabChange?.('messages', { replace: true, conversationId: conv.id });
  };

  const handleReplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConv || !replyText.trim() || sendingReply) return;
    setSendingReply(true);
    try {
      await onSendMessage(activeConv.id, replyText.trim());
      setReplyText('');
      window.requestAnimationFrame(() => {
        const container = messagesContainerRef.current;
        if (container) {
          container.scrollTop = container.scrollHeight;
        }
      });
    } catch {
      // The app already showed the error toast; keep the typed reply so the user can retry.
    } finally {
      setSendingReply(false);
    }
  };

  const roleLabel =
    currentUser.role === 'admin'
      ? t.roleAdmin
      : t.roleMemberShort;

  const shellItems: Array<{
    id: DashboardTab;
    label: string;
    meta?: string;
    iconColorClass?: string;
  }> = [
    {
      id: 'profile',
      label: t.menuProfile,
      iconColorClass: 'text-[#6E6254] dark:text-[#C9BFB0]',
    },
    {
      id: 'command',
      label: t.menuCommandCenter,
      iconColorClass: 'text-[#B0883E] dark:text-[#E2B866]',
    },
    {
      id: 'my-listings',
      label: t.menuSellerDashboard,
      meta: String(myListings.length),
      iconColorClass: 'text-[#16A34A] dark:text-emerald-400',
    },
    {
      id: 'analytics',
      label: t.menuReports,
      iconColorClass: 'text-[#0284C7] dark:text-sky-400',
    },
    {
      id: 'subscription',
      label: `${t.menuSubscriptionShort} (${t.tierBaseLabel})`,
      iconColorClass: 'text-[#B0883E] dark:text-[#E2B866]',
    },
    {
      id: 'messages',
      label: bi('المحادثات', 'Messages'),
      meta: totalUnreadMessages > 0 ? String(totalUnreadMessages) : undefined,
      iconColorClass: 'text-[var(--color-green-ink)]',
    },
    {
      id: 'favorites',
      label: t.menuFavorites,
      meta: favoriteListings.length > 0 ? String(favoriteListings.length) : undefined,
      iconColorClass: 'text-rose-500 dark:text-rose-400',
    },
    {
      id: 'likes',
      label: bi('إعجاباتي', 'Likes'),
      meta: likedListings.length > 0 ? String(likedListings.length) : undefined,
      iconColorClass: 'text-[#B0883E] dark:text-[#E2B866]',
    },
    {
      id: 'financials',
      label: t.menuFinancials,
      meta:
        sellerFinancialSummary.outstandingCount > 0
          ? String(sellerFinancialSummary.outstandingCount)
          : undefined,
      iconColorClass: 'text-[var(--color-green-ink)]',
    },
    {
      id: 'notifications',
      label: t.menuNotifications,
      meta: unreadNotificationsCount > 0 ? String(unreadNotificationsCount) : undefined,
      iconColorClass: 'text-[#0284C7] dark:text-sky-400',
    },
    {
      id: 'settings',
      label: t.menuSettings,
      iconColorClass: 'text-[#6E6254] dark:text-[#C9BFB0]',
    },
  ];
  const accountInitial = (currentUser.name || 'م').trim().slice(0, 1);

  return (
    <section className="min-h-[calc(100vh-140px)] bg-[var(--color-canvas)] text-[var(--color-ink)] py-6 sm:py-9">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Editorial Munaqiya-aligned Account Header + Tab Navigation Bar */}
        <header className="bg-[var(--color-surface)] rounded-2xl border border-[#EAE3D5] dark:border-[var(--color-border)] shadow-xs overflow-hidden">
          <div className="bg-[#FAF7F2] dark:bg-[var(--color-cream)]/40 border-b border-[#EFEAE0] dark:border-[var(--color-border)] px-5 py-5 sm:px-7">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex items-start sm:items-center gap-3.5 sm:gap-4 min-w-0">
                <div
                  aria-hidden="true"
                  className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-[#F7F1DF] dark:bg-[var(--color-gold-soft)] border border-[#E6D6AE] dark:border-[var(--color-border)] text-[#9A7426] dark:text-[var(--color-gold)] font-display font-extrabold text-xl sm:text-2xl flex items-center justify-center shrink-0"
                >
                  {accountInitial}
                </div>
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[var(--color-ink)] truncate">
                      {currentUser.name}
                    </h1>
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#E0F2FE] dark:bg-sky-950/60 border border-[#BAE6FD] dark:border-sky-800/70 text-[#0284C7] dark:text-sky-300 text-xs font-bold">
                      {roleLabel}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F7F1DF] dark:bg-amber-950/40 border border-[#E6D6AE] dark:border-amber-800/60 text-[#9A7426] dark:text-amber-300 text-xs font-bold">
                      <Crown size={12} aria-hidden="true" />
                      <span>{t.tierBaseLabel}</span>
                    </span>
                    {myVerification?.verificationStatus === 'Verified' && (
                      <VerifiedSellerBadge variant="compact" />
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--color-muted)]">
                    {currentUser.phone && (
                      <span dir="ltr" className="tabular-nums font-semibold">
                        {currentUser.phone}
                      </span>
                    )}
                    {currentUser.email && (
                      <span dir="ltr" className="truncate">
                        {currentUser.email}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {onAddListing && (
                  <button
                    type="button"
                    onClick={onAddListing}
                    className="min-h-10 px-4 py-2 rounded-xl bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Plus size={15} aria-hidden="true" />
                    <span>{t.addListing}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setNotificationsOpen((prev) => !prev)}
                  aria-expanded={notificationsOpen}
                  aria-label="الإشعارات"
                  className={`min-h-10 px-3 rounded-xl text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 border ${
                    notificationsOpen
                      ? 'bg-[#FAF7F2] dark:bg-[var(--color-gold-soft)] border-[#E6D6AE] dark:border-[var(--color-border)] text-[var(--color-ink)]'
                      : 'bg-[var(--color-surface)] border-[#EAE3D5] dark:border-[var(--color-border)] text-[var(--color-ink)] hover:bg-[#FAF7F2] dark:hover:bg-[var(--color-cream)]'
                  }`}
                >
                  <Bell size={15} aria-hidden="true" />
                  <span>{t.menuNotifications}</span>
                  {unreadNotificationsCount > 0 && (
                    <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[var(--color-gold)] text-[#1A140D] text-[11px] font-extrabold tabular-nums inline-flex items-center justify-center">
                      {unreadNotificationsCount > 99 ? '+99' : unreadNotificationsCount}
                    </span>
                  )}
                </button>
                {!currentUser.googleLinked && googleAuth?.enabled && googleAuth.clientId && (
                  <button
                    type="button"
                    onClick={() => {
                      setLinkGoogleOpen((prev) => !prev);
                      setLinkGoogleError('');
                      setShowLinkGisButton(false);
                    }}
                    aria-expanded={linkGoogleOpen}
                    className="min-h-10 px-3 rounded-xl text-xs font-semibold transition-colors cursor-pointer bg-[var(--color-surface)] border border-[#EAE3D5] dark:border-[var(--color-border)] text-[var(--color-ink)] hover:bg-[#FAF7F2] dark:hover:bg-[var(--color-cream)] inline-flex items-center gap-1.5"
                  >
                    <Link2 size={14} aria-hidden="true" />
                    <span>{bi('ربط بـ Google', 'Link Google')}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleSelectTab('settings')}
                  className="min-h-10 px-3 rounded-xl text-xs font-semibold transition-colors cursor-pointer bg-[var(--color-surface)] border border-[#EAE3D5] dark:border-[var(--color-border)] text-[var(--color-ink)] hover:bg-[#FAF7F2] dark:hover:bg-[var(--color-cream)] inline-flex items-center gap-1.5"
                >
                  <Settings size={14} aria-hidden="true" />
                  <span>{bi('تعديل البيانات', 'Edit Profile')}</span>
                </button>
                {currentUser.role === 'admin' && onOpenStandaloneAdmin && (
                  <button
                    type="button"
                    onClick={onOpenStandaloneAdmin}
                    className="min-h-10 px-3.5 rounded-xl bg-[#F7F1DF] dark:bg-amber-950/50 border border-[#E6D6AE] dark:border-amber-700/60 text-[#9A7426] dark:text-amber-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#EFE5C6] dark:hover:bg-amber-950/70 transition-colors"
                  >
                    <ShieldCheck size={14} aria-hidden="true" />
                    <span>{bi('لوحة الإدارة', 'Admin Portal')}</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          <nav
            aria-label={bi('أقسام الحساب', 'Account sections')}
            className="px-3 py-2.5 sm:px-5 flex items-center gap-1.5 overflow-x-auto no-scrollbar bg-[var(--color-surface)]"
          >
            {shellItems.map((item) => {
              const selected = item.id === activeTab;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={selected ? 'page' : undefined}
                  onClick={() => handleSelectTab(item.id)}
                  className={`min-h-10 px-3.5 py-2 rounded-xl flex items-center gap-2 text-xs sm:text-sm whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    selected
                      ? 'bg-[#FAF7F2] dark:bg-[var(--color-cream)] border border-[#E6D6AE] dark:border-[var(--color-border)] font-extrabold text-[var(--color-ink)]'
                      : 'border border-transparent text-[#6E6254] dark:text-[var(--color-muted)] hover:bg-[#FAF7F2]/80 dark:hover:bg-[var(--color-cream)]/60 hover:text-[var(--color-ink)] font-semibold'
                  }`}
                >
                  <DashboardShellIcon id={item.id} className={item.iconColorClass} />
                  <span>{item.label}</span>
                  {item.meta && (
                    <span className="px-1.5 py-0.5 rounded-full bg-[var(--color-cream)] dark:bg-white/10 text-[11px] font-bold tabular-nums text-[var(--color-ink)]">
                      {item.meta}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </header>

        <div className="space-y-6">

        {/* Contextual Account Completion / Linking / Notifications Panels */}
      {(!currentUser.phone || linkGoogleOpen || notificationsOpen) && (
      <div className="bg-[var(--color-surface)] rounded-2xl border border-[var(--color-border)] p-4 sm:p-5 shadow-xs space-y-4">

        {/* Profile Completion Card for Google accounts missing a Saudi mobile number */}
        {!currentUser.phone && (
          <form
            onSubmit={handleCompleteProfileSubmit}
            className="rounded-xl border border-[var(--color-border)] bg-[var(--color-cream)] p-4 sm:p-5 space-y-3"
            noValidate
          >
            <div className="flex items-start gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-green-ink)] flex items-center justify-center shrink-0">
                <Phone size={16} aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <h2 className="font-display text-sm sm:text-base font-bold text-[var(--color-ink)]">
                  إكمال بيانات الحساب
                </h2>
                <p className="text-xs text-[var(--color-muted)] leading-relaxed">
                  يمكنك تصفح السوق بحرية الآن. ولنشر الإعلانات أو طلب شارة التوثيق، أضف رقم الجوال. لن يتم تعليم الرقم كموثق تلقائياً بدون إجراءات التحقق المعتمدة.
                </p>
              </div>
            </div>

            {completionError && (
              <p
                role="alert"
                className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300"
              >
                {completionError}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label
                  htmlFor="dash-complete-phone"
                  className="block text-xs font-semibold text-[var(--color-ink)] mb-1"
                >
                  رقم الجوال
                </label>
                <IntlPhoneField
                  id="dash-complete-phone"
                  value={completionPhone}
                  onChange={setCompletionPhone}
                  country={completionPhoneCountry}
                  onCountryChange={setCompletionPhoneCountry}
                  autoComplete="tel"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="dash-complete-name"
                  className="block text-xs font-semibold text-[var(--color-ink)] mb-1"
                >
                  الاسم المعروض
                </label>
                <input
                  id="dash-complete-name"
                  type="text"
                  value={completionName}
                  onChange={(e) => setCompletionName(e.target.value)}
                  required
                  className="w-full h-11 px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-green-ink)]"
                />
              </div>

            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={completionBusy}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] disabled:opacity-60 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                {completionBusy && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
                <span>{completionBusy ? 'جاري الحفظ...' : 'حفظ وإكمال البيانات'}</span>
              </button>
            </div>
          </form>
        )}

        {/* Authenticated Google Account Linking Box */}
        {linkGoogleOpen && !currentUser.googleLinked && googleAuth?.enabled && (
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-cream)]/60 p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-sm font-bold text-[var(--color-ink)]">
                  ربط حسابك الحالي بحساب Google
                </h2>
                <p className="text-xs text-[var(--color-muted)] mt-0.5">
                  لتأمين حسابك، أدخل كلمة المرور الحالية ثم اختر حساب Google المراد ربطه.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLinkGoogleOpen(false)}
                className="text-xs font-semibold text-[var(--color-muted)] hover:text-[var(--color-ink)] cursor-pointer"
              >
                إغلاق
              </button>
            </div>

            {linkGoogleError && (
              <p
                role="alert"
                className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300"
              >
                {linkGoogleError}
              </p>
            )}

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              {currentUser.hasPassword !== false && (
                <input
                  type="password"
                  value={linkCurrentPassword}
                  onChange={(e) => setLinkCurrentPassword(e.target.value)}
                  placeholder="كلمة المرور الحالية"
                  aria-label="كلمة المرور الحالية لتأكيد ربط Google"
                  className="flex-1 h-11 px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-green-ink)]"
                />
              )}
              <button
                type="button"
                disabled={linkGoogleBusy}
                onClick={handleStartAuthenticatedGoogleLink}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] disabled:opacity-60 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors shrink-0"
              >
                {linkGoogleBusy && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
                <span>{linkGoogleBusy ? 'جاري التحقق...' : 'المتابعة باستخدام Google'}</span>
              </button>
            </div>

            {showLinkGisButton && googleAuth.clientId && (
              <div className="pt-2 flex flex-col items-center gap-1.5">
                <div
                  ref={linkGisContainerRef}
                  className="min-h-[44px] flex items-center justify-center w-full"
                />
              </div>
            )}
          </div>
        )}

        {/* Account Summary Strip moved into PageBanner above */}

        {/* Collapsible Dashboard Notifications Feed */}
        {notificationsOpen && (
          <div
            aria-label="إشعارات الحساب"
            className="rounded-xl border border-[var(--color-border)] bg-[var(--color-cream)]/35 overflow-hidden"
          >
            <div className="px-4 py-3 bg-[var(--color-cream)] border-b border-[var(--color-border)] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Bell size={15} className="text-[var(--color-green-ink)]" aria-hidden="true" />
                <span className="font-display text-sm font-bold text-[var(--color-ink)]">
                  مركز الإشعارات ({notifications.length})
                </span>
              </div>
              {unreadNotificationsCount > 0 && onMarkAllNotificationsRead && (
                <button
                  type="button"
                  onClick={onMarkAllNotificationsRead}
                  className="text-xs font-semibold text-[var(--color-green-ink)] hover:underline cursor-pointer"
                >
                  تحديد الكل كمقروء
                </button>
              )}
            </div>

            {notifications.length === 0 ? (
              <div className="p-6 text-center text-xs text-[var(--color-muted)]">
                لا توجد إشعارات في سجل حسابك حالياً. ستصلك التنبيهات فور تلقي رسالة أو سؤال أو رد أو تحديث على إعلاناتك.
              </div>
            ) : (
              <div className="divide-y divide-[var(--color-border)] max-h-72 overflow-y-auto bg-[var(--color-surface)]">
                {notifications.slice(0, 15).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onOpenNotification?.(item);
                      setNotificationsOpen(false);
                    }}
                    className={`w-full text-right p-3.5 transition-colors flex items-start gap-3 cursor-pointer ${
                      item.read
                        ? 'bg-[var(--color-surface)] hover:bg-[var(--color-cream)]/40'
                        : 'bg-[var(--color-cream)]/80 hover:bg-[var(--color-cream)]'
                    }`}
                  >
                    <div className="w-8 h-8 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] flex items-center justify-center shrink-0 mt-0.5">
                      {item.type === 'listing_approved' ||
                      item.type === 'commission_approved' ? (
                        <CheckCircle2 size={15} className="text-[var(--color-green-ink)]" aria-hidden="true" />
                      ) : item.type === 'featured_approved' ? (
                        <Sparkles size={15} className="text-[var(--color-gold)]" aria-hidden="true" />
                      ) : item.type === 'commission_due' || item.type === 'commission_submitted' ? (
                        <BadgePercent size={15} className="text-[var(--color-green-ink)]" aria-hidden="true" />
                      ) : item.type === 'listing_rejected' ||
                        item.type === 'commission_rejected' ? (
                        <XCircle size={15} className="text-red-700 dark:text-red-400" aria-hidden="true" />
                      ) : item.type === 'seller_verified' ? (
                        <ShieldCheck size={15} className="text-[var(--color-green-ink)]" aria-hidden="true" />
                      ) : item.type === 'seller_verification_rejected' ? (
                        <ShieldAlert size={15} className="text-red-700 dark:text-red-400" aria-hidden="true" />
                      ) : item.type === 'new_comment' || item.type === 'comment_reply' ? (
                        <MessageCircle size={15} className="text-[var(--color-green-ink)]" aria-hidden="true" />
                      ) : item.type === 'listing_liked' ? (
                        <ThumbsUp size={15} className="text-[var(--color-gold)]" aria-hidden="true" />
                      ) : (
                        <MessageSquare size={15} className="text-[var(--color-gold)]" aria-hidden="true" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-[var(--color-ink)] truncate">
                          {item.title}
                        </p>
                        {!item.read && (
                          <span className="px-1.5 py-0.5 rounded bg-[var(--color-gold-soft)] text-[var(--color-ink)] text-[10px] font-bold shrink-0">
                            جديد
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[var(--color-muted)] mt-0.5 line-clamp-2 leading-relaxed">
                        {item.body}
                      </p>
                      <p className="text-[11px] text-[var(--color-muted)]/80 mt-1 tabular-nums">
                        {formatRelativeArabicTime(item.createdAt)}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
      )}

      {/* Profile Overview Tab (munaqiya.com/profile editorial card layout) */}
      {activeTab === 'profile' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-6">
            <div className="bg-[var(--color-surface)] rounded-2xl border border-[#EAE3D5] dark:border-[var(--color-border)] p-5 sm:p-7 space-y-6 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#EFEAE0] dark:border-[var(--color-border)]">
                <div className="flex items-center gap-3">
                  <span className="w-11 h-11 rounded-xl bg-[#FAF7F2] dark:bg-[var(--color-cream)] border border-[#EAE3D5] dark:border-[var(--color-border)] text-[#6E6254] dark:text-[var(--color-ink)] flex items-center justify-center shrink-0">
                    <UserCircle size={22} aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="font-display text-lg font-extrabold text-[var(--color-ink)]">
                      {t.profileTabTitle}
                    </h2>
                    <p className="text-xs text-[var(--color-muted)] mt-0.5">
                      {bi('بيانات الحساب والعضوية والربط المرتبطة بملفك في رِفاد', 'Account credentials, membership tier, and linked social accounts')}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleSelectTab('settings')}
                  className="min-h-9 px-3.5 py-1.5 rounded-xl border border-[#EAE3D5] dark:border-[var(--color-border)] bg-[#FAF7F2] dark:bg-[var(--color-cream)] hover:bg-[#F3ECE0] dark:hover:bg-[var(--color-cream-hover)] text-xs font-bold text-[var(--color-ink)] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Pencil size={13} aria-hidden="true" />
                  <span>{bi('تعديل البيانات', 'Edit Details')}</span>
                </button>
              </div>

              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-4 list-none p-0 m-0">
                <li className="rounded-xl border border-[#EFEAE0] dark:border-[var(--color-border)] bg-[#FAF7F2]/70 dark:bg-[var(--color-canvas)] p-4 space-y-1">
                  <span className="block text-xs text-[var(--color-muted)]">{t.profileNameLabel}</span>
                  <span className="block text-sm font-bold text-[var(--color-ink)]">{currentUser.name}</span>
                </li>
                <li className="rounded-xl border border-[#EFEAE0] dark:border-[var(--color-border)] bg-[#FAF7F2]/70 dark:bg-[var(--color-canvas)] p-4 space-y-1">
                  <span className="block text-xs text-[var(--color-muted)]">{t.profilePhoneLabel}</span>
                  <span className="block text-sm font-bold text-[var(--color-ink)] tabular-nums" dir="ltr">
                    {currentUser.phone || t.profileNotSet}
                  </span>
                </li>
                <li className="rounded-xl border border-[#EFEAE0] dark:border-[var(--color-border)] bg-[#FAF7F2]/70 dark:bg-[var(--color-canvas)] p-4 space-y-1">
                  <span className="block text-xs text-[var(--color-muted)]">{t.profileEmailLabel}</span>
                  <span className="block text-sm font-bold text-[var(--color-ink)] truncate" dir="ltr">
                    {currentUser.email || t.profileNotSet}
                  </span>
                </li>
                <li className="rounded-xl border border-[#EFEAE0] dark:border-[var(--color-border)] bg-[#FAF7F2]/70 dark:bg-[var(--color-canvas)] p-4 space-y-1">
                  <span className="block text-xs text-[var(--color-muted)]">{t.profileRoleLabel}</span>
                  <span className="block text-sm font-bold text-[#0284C7] dark:text-sky-300">
                    {currentUser.role === 'admin' ? t.roleAdmin : t.roleMemberShort}
                  </span>
                </li>
                <li className="rounded-xl border border-[#EFEAE0] dark:border-[var(--color-border)] bg-[#FAF7F2]/70 dark:bg-[var(--color-canvas)] p-4 space-y-1">
                  <span className="block text-xs text-[var(--color-muted)]">{t.profileGoogleLabel}</span>
                  <span className="block text-sm font-bold text-[var(--color-ink)]">
                    {currentUser.googleLinked ? t.profileConnected : t.profileNotConnected}
                  </span>
                </li>
                <li className="rounded-xl border border-[#EFEAE0] dark:border-[var(--color-border)] bg-[#FAF7F2]/70 dark:bg-[var(--color-canvas)] p-4 space-y-1">
                  <span className="block text-xs text-[var(--color-muted)]">{bi('الربط بحساب Facebook', 'Facebook Link')}</span>
                  <span className="block text-sm font-bold text-[var(--color-ink)]">
                    {currentUser.facebookLinked ? bi('مرتبط بحساب Facebook', 'Connected') : t.profileNotConnected}
                  </span>
                </li>
              </ul>
            </div>

            {/* Breeder Verification Card */}
            <div className="bg-[var(--color-surface)] rounded-2xl border border-[#EAE3D5] dark:border-[var(--color-border)] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-[var(--color-muted)]">
                    {t.profileVerificationLabel}:
                  </span>
                  {myVerification?.verificationStatus === 'Verified' ? (
                    <VerifiedSellerBadge variant="badge" label={bi('حساب مربي موثق ومعتمد', 'Verified Breeder Account')} />
                  ) : myVerification?.verificationStatus === 'Rejected' ? (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-red-700 dark:text-red-400">
                      <ShieldAlert size={14} aria-hidden="true" />
                      <span>{bi('لم يُعتمد طلب التوثيق', 'Verification Not Approved')}</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#9A7426] dark:text-[var(--color-gold)]">
                      <ShieldCheck size={14} aria-hidden="true" />
                      <span>
                        {myVerification
                          ? bi('طلب التوثيق قيد مراجعة الإدارة', 'Verification Under Admin Review')
                          : bi('غير موثق بعد — يمكنك تقديم طلب توثيق', 'Not Verified Yet — Request Verification')}
                      </span>
                    </span>
                  )}
                </div>
                {myVerification?.verificationNote && (
                  <p className="text-xs text-[var(--color-muted)]">
                    {bi(`ملاحظة الإدارة: ${myVerification.verificationNote}`, `Admin note: ${myVerification.verificationNote}`)}
                  </p>
                )}
              </div>

              {(!myVerification || myVerification.verificationStatus === 'Rejected') && (
                <button
                  type="button"
                  disabled={requestingVerification}
                  onClick={handleRequestVerification}
                  className="min-h-10 px-4 py-2 rounded-xl bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] text-white text-xs font-bold shrink-0 cursor-pointer disabled:opacity-60 transition-colors"
                >
                  {requestingVerification
                    ? bi('جاري الإرسال...', 'Submitting...')
                    : myVerification?.verificationStatus === 'Rejected'
                    ? bi('إعادة إرسال طلب التوثيق', 'Resubmit Verification')
                    : bi('تقديم طلب توثيق مربي', 'Request Verification')}
                </button>
              )}
            </div>
          </div>

          <aside className="lg:col-span-4 space-y-6">
            {/* Active Membership Tier Summary Card */}
            <div className="bg-[#FAF7F2] dark:bg-[var(--color-surface)] rounded-2xl border border-[#E6D6AE] dark:border-[var(--color-border)] p-5 sm:p-6 space-y-4 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="w-10 h-10 rounded-xl bg-[#F7F1DF] dark:bg-amber-950/50 border border-[#E6D6AE] dark:border-amber-700/60 text-[#B0883E] dark:text-amber-300 flex items-center justify-center shrink-0">
                    <Crown size={18} aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-xs text-[var(--color-muted)]">{bi('العضوية الحالية', 'Current Plan')}</p>
                    <p className="font-display text-base font-extrabold text-[var(--color-ink)]">
                      {t.tierBaseLabel}
                    </p>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-[var(--color-green)]/10 text-[var(--color-green-ink)] text-xs font-extrabold">
                  {bi('نشطة', 'Active')}
                </span>
              </div>

              <div className="rounded-xl bg-[var(--color-surface)] border border-[#EAE3D5] dark:border-[var(--color-border)] p-3.5 space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--color-muted)]">{bi('عمولة المبيعات', 'Sales Commission')}</span>
                  <strong className="text-[var(--color-green-ink)] tabular-nums">
                    {commissionEligibility?.isExempt
                      ? bi('0% (إعفاء نشط)', '0% (Exempt)')
                      : `${commissionEligibility?.effectiveRatePercent ?? 1}%`}
                  </strong>
                </div>
                <p className="text-[11px] text-[var(--color-muted)] leading-relaxed">
                  {commissionEligibility?.reasonLabel || bi('النشر متاح مجاناً للمربين في رِفاد', 'Free listing publishing for breeders on RIFAD')}
                </p>
              </div>

              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => handleSelectTab('subscription')}
                  className="min-h-10 w-full px-4 py-2 rounded-xl bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] text-white text-xs font-bold cursor-pointer transition-colors"
                >
                  {bi(`إدارة ${t.menuSubscriptionShort}`, 'Manage My Subscription')}
                </button>
                {onOpenPricing && (
                  <button
                    type="button"
                    onClick={onOpenPricing}
                    className="min-h-10 w-full px-4 py-2 rounded-xl border border-[#EAE3D5] dark:border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[#F3ECE0] dark:hover:bg-[var(--color-cream)] text-xs font-semibold text-[var(--color-ink)] cursor-pointer transition-colors"
                  >
                    {bi('استعراض باقات الترقية', 'Compare Plans')}
                  </button>
                )}
              </div>
            </div>

            {/* Quick Account Activity Summary */}
            <div className="bg-[var(--color-surface)] rounded-2xl border border-[#EAE3D5] dark:border-[var(--color-border)] p-5 space-y-3 shadow-xs">
              <h3 className="font-display text-sm font-extrabold text-[var(--color-ink)]">
                {bi('ملخص النشاط السريع', 'Quick Activity')}
              </h3>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => handleSelectTab('my-listings')}
                  className="rounded-xl border border-[#EFEAE0] dark:border-[var(--color-border)] bg-[#FAF7F2]/70 dark:bg-[var(--color-canvas)] p-3 text-start hover:border-[#E6D6AE] transition-colors cursor-pointer"
                >
                  <span className="block text-[11px] text-[var(--color-muted)]">{t.menuSellerDashboard}</span>
                  <span className="mt-1 block text-lg font-extrabold text-[var(--color-ink)] tabular-nums">
                    {myListings.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectTab('messages')}
                  className="rounded-xl border border-[#EFEAE0] dark:border-[var(--color-border)] bg-[#FAF7F2]/70 dark:bg-[var(--color-canvas)] p-3 text-start hover:border-[#E6D6AE] transition-colors cursor-pointer"
                >
                  <span className="block text-[11px] text-[var(--color-muted)]">{bi('المحادثات', 'Messages')}</span>
                  <span className="mt-1 block text-lg font-extrabold text-[var(--color-ink)] tabular-nums">
                    {conversations.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectTab('favorites')}
                  className="rounded-xl border border-[#EFEAE0] dark:border-[var(--color-border)] bg-[#FAF7F2]/70 dark:bg-[var(--color-canvas)] p-3 text-start hover:border-[#E6D6AE] transition-colors cursor-pointer"
                >
                  <span className="block text-[11px] text-[var(--color-muted)]">{t.menuFavorites}</span>
                  <span className="mt-1 block text-lg font-extrabold text-[var(--color-ink)] tabular-nums">
                    {favoriteListings.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectTab('notifications')}
                  className="rounded-xl border border-[#EFEAE0] dark:border-[var(--color-border)] bg-[#FAF7F2]/70 dark:bg-[var(--color-canvas)] p-3 text-start hover:border-[#E6D6AE] transition-colors cursor-pointer"
                >
                  <span className="block text-[11px] text-[var(--color-muted)]">{t.menuNotifications}</span>
                  <span className="mt-1 block text-lg font-extrabold text-[var(--color-ink)] tabular-nums">
                    {unreadNotificationsCount}
                  </span>
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Herd Command Center Tab (مركز قيادة حلالي) */}
      {activeTab === 'command' && (
        <div className="space-y-6">
          <div className="bg-[var(--color-surface)] rounded-2xl border border-[#EAE3D5] dark:border-[var(--color-border)] p-5 sm:p-7 space-y-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#EFEAE0] dark:border-[var(--color-border)]">
              <div className="flex items-center gap-3">
                <span className="w-11 h-11 rounded-xl bg-[#F7F1DF] dark:bg-amber-950/40 border border-[#E6D6AE] dark:border-amber-800/60 text-[#B0883E] dark:text-amber-300 flex items-center justify-center shrink-0">
                  <Crown size={20} aria-hidden="true" />
                </span>
                <div>
                  <h2 className="font-display text-lg font-extrabold text-[var(--color-ink)]">
                    {t.menuCommandCenter}
                  </h2>
                  <p className="text-xs text-[var(--color-muted)] mt-0.5">
                    {bi(
                      'إدارة إعلانات القطيع، الرسائل، التقارير المالية، ومتابعة أداء مراحك من نقطة واحدة.',
                      'Manage your herd listings, buyer messages, financial commissions, and ranch metrics in one place.'
                    )}
                  </p>
                </div>
              </div>
              {onAddListing && (
                <button
                  type="button"
                  onClick={onAddListing}
                  className="min-h-10 px-4 py-2 rounded-xl bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus size={15} aria-hidden="true" />
                  <span>{t.addListing}</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-xl border border-[#EFEAE0] dark:border-[var(--color-border)] bg-[#FAF7F2]/80 dark:bg-[var(--color-canvas)] p-4 space-y-1">
                <p className="text-xs text-[var(--color-muted)]">{bi('إجمالي الإعلانات', 'Total Listings')}</p>
                <p className="text-2xl font-extrabold text-[var(--color-ink)] tabular-nums">
                  {myListings.length}
                </p>
                <p className="text-[11px] text-[var(--color-green-ink)] font-semibold tabular-nums">
                  {bi(
                    `${myListings.filter((l) => l.status === 'Published').length} منشور حالياً`,
                    `${myListings.filter((l) => l.status === 'Published').length} published`
                  )}
                </p>
              </div>
              <div className="rounded-xl border border-[#EFEAE0] dark:border-[var(--color-border)] bg-[#FAF7F2]/80 dark:bg-[var(--color-canvas)] p-4 space-y-1">
                <p className="text-xs text-[var(--color-muted)]">{bi('رسائل المشترين', 'Buyer Messages')}</p>
                <p className="text-2xl font-extrabold text-[var(--color-ink)] tabular-nums">
                  {conversations.length}
                </p>
                <p className="text-[11px] text-[var(--color-muted)] tabular-nums">
                  {bi(`${totalUnreadMessages} غير مقروءة`, `${totalUnreadMessages} unread`)}
                </p>
              </div>
              <div className="rounded-xl border border-[#EFEAE0] dark:border-[var(--color-border)] bg-[#FAF7F2]/80 dark:bg-[var(--color-canvas)] p-4 space-y-1">
                <p className="text-xs text-[var(--color-muted)]">{bi('المستحق من العمولات', 'Commission Due')}</p>
                <p className="text-2xl font-extrabold text-[var(--color-ink)] tabular-nums">
                  {formatPriceSar(sellerFinancialSummary.outstandingSar)}
                </p>
                <p className="text-[11px] text-[var(--color-muted)] tabular-nums">
                  {bi(
                    `${sellerFinancialSummary.outstandingCount} حوالة بانتظار السداد`,
                    `${sellerFinancialSummary.outstandingCount} awaiting payment`
                  )}
                </p>
              </div>
              <div className="rounded-xl border border-[#EFEAE0] dark:border-[var(--color-border)] bg-[#FAF7F2]/80 dark:bg-[var(--color-canvas)] p-4 space-y-1">
                <p className="text-xs text-[var(--color-muted)]">{bi('التوثيق والباقة', 'Tier & Verification')}</p>
                <p className="text-2xl font-extrabold text-[#9A7426] dark:text-amber-300">
                  {t.tierBaseLabel}
                </p>
                <p className="text-[11px] text-[var(--color-muted)]">
                  {myVerification?.verificationStatus === 'Verified'
                    ? bi('حساب مربي موثق', 'Verified Breeder')
                    : bi('عضوية نشطة مجانية', 'Active Free Membership')}
                </p>
              </div>
            </div>
          </div>

          {/* Command Shortcuts Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <button
              type="button"
              onClick={() => handleSelectTab('my-listings')}
              className="bg-[var(--color-surface)] rounded-2xl border border-[#EAE3D5] dark:border-[var(--color-border)] p-5 text-start hover:border-[#B0883E] transition-colors cursor-pointer space-y-2.5 shadow-xs"
            >
              <span className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-[#16A34A] dark:text-emerald-400 flex items-center justify-center">
                <Store size={19} aria-hidden="true" />
              </span>
              <h3 className="font-display text-base font-extrabold text-[var(--color-ink)]">
                {t.menuSellerDashboard}
              </h3>
              <p className="text-xs text-[var(--color-muted)] leading-relaxed">
                {bi('إدارة إعلاناتك المنشورة، التعديل، طلب التمييز، وتحديد المبيعات.', 'Manage active listings, edits, featured boosts, and mark sold.')}
              </p>
            </button>

            <button
              type="button"
              onClick={() => handleSelectTab('analytics')}
              className="bg-[var(--color-surface)] rounded-2xl border border-[#EAE3D5] dark:border-[var(--color-border)] p-5 text-start hover:border-[#0284C7] transition-colors cursor-pointer space-y-2.5 shadow-xs"
            >
              <span className="w-10 h-10 rounded-xl bg-[#E0F2FE] dark:bg-sky-950/40 text-[#0284C7] dark:text-sky-400 flex items-center justify-center">
                <TrendingUp size={19} aria-hidden="true" />
              </span>
              <h3 className="font-display text-base font-extrabold text-[var(--color-ink)]">
                {t.menuReports}
              </h3>
              <p className="text-xs text-[var(--color-muted)] leading-relaxed">
                {bi('مؤشرات الإعلانات، تفاعل المشترين، وتوزيع العروض حسب المناطق.', 'View listing KPIs, buyer inquiries, and regional breakdowns.')}
              </p>
            </button>

            <button
              type="button"
              onClick={() => handleSelectTab('financials')}
              className="bg-[var(--color-surface)] rounded-2xl border border-[#EAE3D5] dark:border-[var(--color-border)] p-5 text-start hover:border-[var(--color-green-ink)] transition-colors cursor-pointer space-y-2.5 shadow-xs"
            >
              <span className="w-10 h-10 rounded-xl bg-[#FAF7F2] dark:bg-[var(--color-cream)] text-[var(--color-green-ink)] flex items-center justify-center">
                <Wallet size={19} aria-hidden="true" />
              </span>
              <h3 className="font-display text-base font-extrabold text-[var(--color-ink)]">
                {t.menuFinancials}
              </h3>
              <p className="text-xs text-[var(--color-muted)] leading-relaxed">
                {bi('سداد عمولة المنصة، تأكيد الحوالات البنكية، وتسجيل المبيعات.', 'Pay commissions, upload transfer receipts, and declare sales.')}
              </p>
            </button>
          </div>
        </div>
      )}

      {/* Financials & Commissions Tab */}
      {activeTab === 'financials' && (
        <div className="space-y-6">
          <div className="bg-[var(--color-surface)] rounded-2xl border border-[var(--color-border)] p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--color-border)]">
              <div className="flex items-center gap-3">
                <span className="w-11 h-11 rounded-xl bg-[var(--color-cream)] border border-[var(--color-border)] text-[var(--color-green-ink)] flex items-center justify-center shrink-0">
                  <Wallet size={20} aria-hidden="true" />
                </span>
                <div>
                  <h2 className="font-display text-lg font-extrabold text-[var(--color-ink)]">
                    {bi('المالية والعمولات والحوالات', 'Seller Financials & Commissions')}
                  </h2>
                  <p className="text-xs text-[var(--color-muted)] mt-0.5">
                    {bi(
                      'متابعة العمولات المستحقة وسجل المبيعات وتأكيد الحوالات البنكية للمبيعات الحالية أو السابقة.',
                      'Track due commissions, review payment statuses, declare historical sales, and submit bank transfer receipts.'
                    )}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleOpenDeclareSale}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <PlusCircle size={15} aria-hidden="true" />
                  <span>{bi('تسجيل بيع / عمولة سابقة', 'Declare Sale / Historical Fee')}</span>
                </button>
                {onOpenCommissionPage && (
                  <button
                    type="button"
                    onClick={onOpenCommissionPage}
                    className="min-h-[42px] px-4 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-cream)] hover:bg-[var(--color-cream-hover)] text-[var(--color-ink)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <BadgePercent size={15} className="text-[var(--color-green-ink)]" aria-hidden="true" />
                    <span>{bi('حاسبة وسداد رسوم المنصة', 'Fee Calculator & Payment')}</span>
                  </button>
                )}
              </div>
            </div>

            {/* 4 Financial KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
              <div className="rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/60 dark:bg-amber-950/20 p-4 space-y-1">
                <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                  {bi('المستحق للدفع', 'Outstanding Due')}
                </p>
                <p className="text-xl font-extrabold text-[var(--color-ink)] tabular-nums">
                  {formatPriceSar(sellerFinancialSummary.outstandingSar)}
                </p>
                <p className="text-[11px] text-[var(--color-muted)] tabular-nums">
                  {bi(
                    `${sellerFinancialSummary.outstandingCount} سجل بانتظار السداد`,
                    `${sellerFinancialSummary.outstandingCount} record(s) awaiting payment`
                  )}
                </p>
              </div>

              <div className="rounded-xl border border-[var(--color-border)]/45 bg-[var(--color-gold-soft)]/35 p-4 space-y-1">
                <p className="text-xs font-semibold text-[var(--color-ink)]">
                  {bi('بانتظار مراجعة الإدارة', 'Pending Admin Review')}
                </p>
                <p className="text-xl font-extrabold text-[var(--color-ink)] tabular-nums">
                  {formatPriceSar(sellerFinancialSummary.pendingReviewSar)}
                </p>
                <p className="text-[11px] text-[var(--color-muted)] tabular-nums">
                  {bi(
                    `${sellerFinancialSummary.pendingReviewCount} حوالة قيد التحقق`,
                    `${sellerFinancialSummary.pendingReviewCount} transfer(s) under review`
                  )}
                </p>
              </div>

              <div className="rounded-xl border border-[var(--color-green-ink)]/25 bg-[var(--color-green)]/5 p-4 space-y-1">
                <p className="text-xs font-semibold text-[var(--color-green-ink)]">
                  {bi('المعتمد والمدفوع', 'Approved & Paid')}
                </p>
                <p className="text-xl font-extrabold text-[var(--color-green-ink)] tabular-nums">
                  {formatPriceSar(sellerFinancialSummary.paidSar)}
                </p>
                <p className="text-[11px] text-[var(--color-muted)] tabular-nums">
                  {bi(
                    `${sellerFinancialSummary.paidCount} عملية معتمدة`,
                    `${sellerFinancialSummary.paidCount} approved record(s)`
                  )}
                </p>
              </div>

              <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] p-4 space-y-1">
                <p className="text-xs font-semibold text-[var(--color-muted)]">
                  {bi('مبيعات المنصة / الإعفاءات', 'Platform Sales / Exempt')}
                </p>
                <p className="text-xl font-extrabold text-[var(--color-ink)] tabular-nums">
                  {formatPriceSar(sellerFinancialSummary.platformSalesSar)}
                </p>
                <p className="text-[11px] text-[var(--color-muted)] tabular-nums">
                  {bi(
                    `${sellerFinancialSummary.platformSalesCount} بيعات (${sellerFinancialSummary.exemptCount} معفاة)`,
                    `${sellerFinancialSummary.platformSalesCount} sales (${sellerFinancialSummary.exemptCount} exempt)`
                  )}
                </p>
              </div>
            </div>

            {/* Policy & Official Bank Details */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-cream)]/45 p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[var(--color-ink)]">
                    {bi('سياسة العمولة وحالة الإعفاء', 'Commission Policy & Exemption Status')}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-md bg-[var(--color-surface)] border border-[var(--color-border)] text-xs font-bold text-[var(--color-green-ink)] tabular-nums">
                    {commissionEligibility?.isExempt
                      ? bi('0% (إعفاء نشط)', '0% (Exempt)')
                      : `${commissionEligibility?.effectiveRatePercent ?? commissionSettings?.commissionRatePercent ?? 1}%`}
                  </span>
                </div>
                <p className="text-xs text-[var(--color-muted)] leading-relaxed">
                  {commissionEligibility?.reasonLabel ||
                    bi(
                      `عمولة المنصة القياسية ${commissionSettings?.commissionRatePercent ?? 1}% من قيمة البيع وتُدفع بعد إتمام البيع بنجاح.`,
                      `Standard platform commission is ${commissionSettings?.commissionRatePercent ?? 1}% of the final sale amount, paid after completing the sale.`
                    )}
                </p>
              </div>

              <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-cream)]/45 p-4 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--color-ink)]">
                  <Building2 size={14} className="text-[var(--color-green-ink)]" aria-hidden="true" />
                  <span>{commissionSettings?.bankName || bi('الحساب البنكي الرسمي للمنصة', 'Official Platform Bank Account')}</span>
                </div>
                {commissionSettings?.iban ? (
                  <>
                    {commissionSettings.accountHolderName && (
                      <p className="text-xs text-[var(--color-muted)]">
                        {bi('اسم المستفيد:', 'Account Holder:')}{' '}
                        <strong className="text-[var(--color-ink)]">{commissionSettings.accountHolderName}</strong>
                      </p>
                    )}
                    <div className="flex items-center justify-between gap-2 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] px-3 py-2">
                      <span dir="ltr" className="font-mono text-xs font-bold text-[var(--color-ink)] tabular-nums truncate">
                        {formatIbanSpaced(commissionSettings.iban)}
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyBankIban}
                        className="min-h-[32px] px-2.5 rounded-lg border border-[var(--color-border)] text-xs font-semibold text-[var(--color-green-ink)] inline-flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        {copiedIban ? <Check size={12} aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
                        <span>{copiedIban ? bi('تم النسخ', 'Copied') : bi('نسخ', 'Copy')}</span>
                      </button>
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-[var(--color-muted)]">
                    {bi(
                      'لم يتم نشر رقم الآيبان البنكي من إدارة المنصة بعد. سيظهر هنا فور إضافته من المشرف.',
                      'Official bank IBAN has not been published by platform administrators yet.'
                    )}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Standalone / Historical Sale Declaration Form */}
          {declOpen && (
            <form
              onSubmit={handleSubmitHistoricalSale}
              className="bg-[var(--color-surface)] rounded-2xl border border-[var(--color-green-ink)]/35 p-5 sm:p-6 space-y-4 shadow-xs"
            >
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-[var(--color-border)]">
                <div>
                  <h3 className="font-display text-base font-bold text-[var(--color-ink)]">
                    {bi('تسجيل بيع مكتمل أو سجل عمولة تاريخي', 'Declare Completed or Historical Sale')}
                  </h3>
                  <p className="text-xs text-[var(--color-muted)] mt-0.5">
                    {bi(
                      'يمكنك الإبلاغ عن بيع إعلان منتهي/مغلق سابقاً أو عملية بيع مباشرة عبر المنصة وحساب العمولة بدقة.',
                      'Declare a sale from an inactive/closed listing or a direct sale through the platform and submit payment details.'
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDeclOpen(false)}
                  className="w-9 h-9 rounded-lg border border-[var(--color-border)] text-[var(--color-muted)] hover:text-[var(--color-ink)] inline-flex items-center justify-center cursor-pointer"
                  aria-label={bi('إغلاق النموذج', 'Close form')}
                >
                  <X size={16} aria-hidden="true" />
                </button>
              </div>

              {declError && (
                <p
                  role="alert"
                  className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300"
                >
                  {declError}
                </p>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="decl-listing-select" className="block text-xs font-semibold text-[var(--color-ink)] mb-1">
                    {bi('اختر الإعلان المرتبط بالبيع (أو بيع مباشر)', 'Select Related Listing (or Direct Sale)')}
                  </label>
                  <select
                    id="decl-listing-select"
                    value={declListingId}
                    onChange={(e) => handleDeclareSaleListingChange(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-green-ink)]"
                  >
                    <option value="">{bi('بيع مباشر / سجل تاريخي بدون إعلان نشط', 'Direct / Historical Sale (No Active Listing)')}</option>
                    {myListings.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.title} ({formatStatusLabel(item.status)} · {item.quantity} {bi('رأس', 'head')})
                      </option>
                    ))}
                  </select>
                </div>

                {!declListingId ? (
                  <div>
                    <label htmlFor="decl-custom-title" className="block text-xs font-semibold text-[var(--color-ink)] mb-1">
                      {bi('وصف البيع', 'Sale Description')}
                    </label>
                    <input
                      id="decl-custom-title"
                      type="text"
                      value={declCustomTitle}
                      onChange={(e) => setDeclCustomTitle(e.target.value)}
                      placeholder={bi('مثال: بيع 5 رؤوس نعيمي عبر المنصة', 'Example: Sale of 5 Naimi sheep')}
                      className="w-full h-11 px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-green-ink)]"
                    />
                  </div>
                ) : (
                  (() => {
                    const sel = myListings.find((l) => l.id === declListingId);
                    return sel && sel.quantity > 1 ? (
                      <div>
                        <label htmlFor="decl-sold-qty" className="block text-xs font-semibold text-[var(--color-ink)] mb-1">
                          {bi(`الكمية المباعة (المتاح: ${sel.quantity})`, `Sold Quantity (Available: ${sel.quantity})`)}
                        </label>
                        <input
                          id="decl-sold-qty"
                          type="number"
                          min={1}
                          max={sel.quantity}
                          value={declSoldQuantity}
                          onChange={(e) => setDeclSoldQuantity(e.target.value)}
                          className="w-full h-11 px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm font-bold text-[var(--color-ink)] tabular-nums focus:outline-none focus:border-[var(--color-green-ink)]"
                        />
                      </div>
                    ) : null;
                  })()
                )}

                <div>
                  <label className="block text-xs font-semibold text-[var(--color-ink)] mb-1">
                    {bi('هل تم البيع عبر المنصة؟', 'Was the sale completed via the platform?')}
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setDeclSoldViaPlatform(true)}
                      className={`h-11 px-3 rounded-xl border text-xs font-bold cursor-pointer ${
                        declSoldViaPlatform
                          ? 'border-[var(--color-green-ink)] bg-[var(--color-green)]/10 text-[var(--color-green-ink)]'
                          : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-muted)]'
                      }`}
                    >
                      {bi('نعم، عبر المنصة', 'Yes, via platform')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeclSoldViaPlatform(false)}
                      className={`h-11 px-3 rounded-xl border text-xs font-bold cursor-pointer ${
                        !declSoldViaPlatform
                          ? 'border-[var(--color-green-ink)] bg-[var(--color-cream)] text-[var(--color-ink)]'
                          : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-muted)]'
                      }`}
                    >
                      {bi('لا، خارج المنصة', 'No, outside platform')}
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="decl-sale-amount" className="block text-xs font-semibold text-[var(--color-ink)] mb-1">
                    {bi(
                      declSoldViaPlatform ? 'مبلغ البيع النهائي (ريال سعودي)' : 'مبلغ البيع (اختياري)',
                      declSoldViaPlatform ? 'Final Sale Amount (SAR)' : 'Sale Amount (Optional)'
                    )}
                  </label>
                  <input
                    id="decl-sale-amount"
                    type="number"
                    min={declSoldViaPlatform ? 1 : 0}
                    step="any"
                    value={declSaleAmount}
                    onChange={(e) => setDeclSaleAmount(e.target.value)}
                    placeholder="5000"
                    className="w-full h-11 px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm font-bold text-[var(--color-ink)] tabular-nums focus:outline-none focus:border-[var(--color-green-ink)]"
                  />
                </div>
              </div>

              {(() => {
                const parsedSale = Math.max(0, Number(declSaleAmount) || 0);
                const effRate =
                  declSoldViaPlatform && commissionEligibility && !commissionEligibility.isExempt
                    ? commissionEligibility.effectiveRatePercent
                    : declSoldViaPlatform && !commissionEligibility
                    ? commissionSettings?.commissionRatePercent ?? 1
                    : 0;
                const estFee = declSoldViaPlatform ? calculateCommissionAmount(parsedSale, effRate) : 0;
                return (
                  <div className="space-y-4">
                    <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-cream)]/60 p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-[var(--color-muted)]">
                        {declSoldViaPlatform
                          ? commissionEligibility?.isExempt
                            ? bi('مشمول بالإعفاء الترويجي (0%)', 'Launch promo exemption applies (0%)')
                            : bi(`العمولة المقدرة (${effRate}%)`, `Estimated commission (${effRate}%)`)
                          : bi('البيع خارج المنصة بدون عمولة', 'Outside platform sale — 0 SAR fee')}
                      </span>
                      <strong className="text-sm font-extrabold text-[var(--color-green-ink)] tabular-nums">
                        {formatPriceSar(estFee)}
                      </strong>
                    </div>

                    {estFee > 0 && (
                      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] p-4 space-y-3">
                        <p className="text-xs font-bold text-[var(--color-ink)]">
                          {bi('إرفاق بيانات الحوالة الآن (اختياري — يمكن السداد لاحقاً من السجل)', 'Submit Bank Transfer Now (Optional — you can also pay later)')}
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <input
                            type="text"
                            value={declTransferRef}
                            onChange={(e) => setDeclTransferRef(e.target.value)}
                            placeholder={bi('رقم مرجع الحوالة (اختياري)', 'Transfer Ref (Optional)')}
                            className="h-10 px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-xs text-[var(--color-ink)]"
                          />
                          <input
                            type="text"
                            value={declPayerName}
                            onChange={(e) => setDeclPayerName(e.target.value)}
                            placeholder={bi('اسم المحوّل', 'Payer Name')}
                            className="h-10 px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-xs text-[var(--color-ink)]"
                          />
                          <input
                            type="text"
                            value={declTransferNote}
                            onChange={(e) => setDeclTransferNote(e.target.value)}
                            placeholder={bi('ملاحظة (اختياري)', 'Note (Optional)')}
                            className="h-10 px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-xs text-[var(--color-ink)]"
                          />
                        </div>
                        <ReceiptUploader
                          value={declReceiptMedia}
                          onChange={setDeclReceiptMedia}
                          disabled={declBusy}
                        />
                      </div>
                    )}
                  </div>
                );
              })()}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--color-border)]">
                <button
                  type="button"
                  onClick={() => setDeclOpen(false)}
                  className="min-h-[42px] px-4 py-2 rounded-xl border border-[var(--color-border)] text-xs font-semibold text-[var(--color-muted)] cursor-pointer"
                >
                  {bi('إلغاء', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={declBusy}
                  className="min-h-[42px] px-5 py-2 rounded-xl bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {declBusy && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
                  <span>{declBusy ? bi('جاري الحفظ...', 'Saving...') : bi('تسجيل العملية', 'Save Declaration')}</span>
                </button>
              </div>
            </form>
          )}

          {/* Complete Financial Records History */}
          <div className="bg-[var(--color-surface)] rounded-2xl border border-[var(--color-border)] p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h3 className="font-display text-base font-bold text-[var(--color-ink)]">
                {bi(`سجل العمولات والحوالات (${filteredFinancialRecords.length})`, `Commissions & Transfers (${filteredFinancialRecords.length})`)}
              </h3>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ['all', bi('الكل', 'All')],
                    ['pending_payment', bi('مستحق الدفع', 'Payment Due')],
                    ['pending_review', bi('قيد المراجعة', 'Pending Review')],
                    ['approved', bi('معتمد', 'Approved')],
                    ['rejected', bi('مرفوض', 'Rejected')],
                    ['exempt', bi('معفى', 'Exempt')],
                    ['not_applicable', bi('خارج المنصة', 'Outside')],
                  ] as const
                ).map(([statusKey, label]) => (
                  <button
                    key={statusKey}
                    type="button"
                    onClick={() => setFinStatusFilter(statusKey)}
                    className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                      finStatusFilter === statusKey
                        ? 'border-[var(--color-green-ink)] bg-[var(--color-green)]/10 text-[var(--color-green-ink)]'
                        : 'border-[var(--color-border)] bg-[var(--color-cream)]/40 text-[var(--color-muted)] hover:text-[var(--color-ink)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {filteredFinancialRecords.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--color-border)] p-8 text-center text-sm text-[var(--color-muted)]">
                {myCommissionRecords.length === 0
                  ? bi(
                      'لا توجد سجلات عمولات أو حوالات لهذا الحساب حتى الآن.',
                      'No commission or transfer records found for your account yet.'
                    )
                  : bi('لا توجد سجلات تطابق حالة التصفية المختارة.', 'No records match the selected status filter.')}
              </div>
            ) : (
              <div className="space-y-3">
                {filteredFinancialRecords.map((rec) => {
                  const statusMeta = getCommissionStatusMeta(rec.status, lang);
                  const canSubmitTransfer =
                    rec.status === 'pending_payment' || rec.status === 'rejected';
                  const hasPartial = Boolean(rec.isPartialSale || (rec.soldQuantity && rec.listingTotalQuantity));
                  return (
                    <div
                      key={rec.id}
                      className="rounded-xl border border-[var(--color-border)] bg-[var(--color-cream)]/25 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-display text-sm font-bold text-[var(--color-ink)]">
                            {rec.listingTitle}
                          </span>
                          <span className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${statusMeta.cls}`}>
                            {statusMeta.label}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-[var(--color-surface)] border border-[var(--color-border)] text-[11px] text-[var(--color-muted)]">
                            {rec.kind === 'featured_listing'
                              ? bi('رسوم تمييز إعلان', 'Featured Listing Fee')
                              : bi('عمولة بيع', 'Sale Commission')}
                          </span>
                          {hasPartial && rec.soldQuantity && rec.listingTotalQuantity && (
                            <span className="px-2 py-0.5 rounded-md bg-[var(--color-surface)] border border-[var(--color-border)] text-[11px] font-semibold text-[var(--color-ink)] tabular-nums">
                              {bi(
                                `بيع ${rec.soldQuantity} من ${rec.listingTotalQuantity}`,
                                `Sold ${rec.soldQuantity} of ${rec.listingTotalQuantity}`
                              )}
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-[var(--color-muted)] tabular-nums">
                          {rec.kind === 'sale_commission' && rec.soldViaPlatform
                            ? bi(
                                `مبلغ البيع: ${formatPriceSar(rec.saleAmountSar)} · نسبة ${rec.ratePercent}%`,
                                `Sale Amount: ${formatPriceSar(rec.saleAmountSar)} · Rate ${rec.ratePercent}%`
                              )
                            : rec.kind === 'featured_listing'
                            ? bi('تمييز أسبوعي للإعلان', 'Weekly featured listing')
                            : bi('بيع خارج المنصة', 'Sold outside platform')}
                          {' · '}
                          {bi('المبلغ المستحق:', 'Amount Due:')}{' '}
                          <strong className="text-[var(--color-green-ink)]">
                            {formatPriceSar(rec.commissionAmountSar)}
                          </strong>
                        </p>

                        {(rec.transferReference || rec.receiptUrl) && (
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--color-muted)]">
                            {rec.transferReference && (
                              <span>
                                {bi('مرجع الحوالة:', 'Ref:')}{' '}
                                <strong className="text-[var(--color-ink)]">{rec.transferReference}</strong>
                                {rec.payerName ? ` · ${rec.payerName}` : ''}
                                {rec.transferAmountSar ? ` · ${formatPriceSar(rec.transferAmountSar)}` : ''}
                              </span>
                            )}
                            {rec.receiptUrl && (
                              <a
                                href={rec.receiptUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-green-ink)] font-semibold hover:underline"
                              >
                                <FileText size={11} aria-hidden="true" />
                                <span>{bi('معاينة الإيصال', 'View Receipt')}</span>
                                <ExternalLink size={10} aria-hidden="true" />
                              </a>
                            )}
                          </div>
                        )}

                        {rec.reviewNote && (
                          <p
                            className={`text-xs rounded-lg px-2.5 py-1.5 inline-block border ${
                              rec.status === 'rejected'
                                ? 'bg-red-50 dark:bg-red-950/35 border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300 font-semibold'
                                : 'bg-[var(--color-surface)] border-[var(--color-border)] text-[var(--color-ink)]'
                            }`}
                          >
                            {rec.status === 'rejected'
                              ? bi(`سبب الرفض: ${rec.reviewNote}`, `Rejection reason: ${rec.reviewNote}`)
                              : bi(`ملاحظة الإدارة: ${rec.reviewNote}`, `Admin note: ${rec.reviewNote}`)}
                          </p>
                        )}
                      </div>

                      {canSubmitTransfer && (
                        <button
                          type="button"
                          onClick={() => openTransferModal(rec)}
                          className="min-h-[42px] px-4 py-2 rounded-xl bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                        >
                          <CreditCard size={14} aria-hidden="true" />
                          <span>
                            {rec.status === 'rejected'
                              ? bi('إعادة إرسال الحوالة', 'Resubmit Transfer')
                              : bi('تأكيد الحوالة', 'Confirm Transfer')}
                          </span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Subscription & Plan Overview Tab */}
      {activeTab === 'subscription' && (
        <div className="space-y-6">
          <div className="bg-[var(--color-surface)] rounded-2xl border border-[var(--color-border)] p-5 sm:p-7 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#EFEAE0] dark:border-[var(--color-border)]">
              <div className="flex items-center gap-3">
                <span className="w-11 h-11 rounded-xl bg-[#F7F1DF] dark:bg-amber-950/40 border border-[#E6D6AE] dark:border-amber-800/60 text-[#B0883E] dark:text-amber-300 flex items-center justify-center shrink-0">
                  <Crown size={20} aria-hidden="true" />
                </span>
                <div>
                  <h2 className="font-display text-lg font-extrabold text-[var(--color-ink)]">
                    {`${t.menuSubscriptionShort} (${t.tierBaseLabel})`}
                  </h2>
                  <p className="text-xs text-[var(--color-muted)] mt-0.5">
                    ملخص خطة العضوية الحالية وامتيازات النشر والتوثيق في رِفاد
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F7F1DF] dark:bg-amber-950/40 border border-[#E6D6AE] dark:border-amber-800/60 text-[#9A7426] dark:text-amber-300 text-xs font-extrabold">
                <Crown size={13} aria-hidden="true" />
                <span>
                  {myVerification?.verificationStatus === 'Verified'
                    ? `${t.tierBaseLabel} · باقة المربي الموثق`
                    : `${t.tierBaseLabel} · العضوية المجانية النشطة`}
                </span>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] p-4 space-y-1">
                <p className="text-xs text-[var(--color-muted)]">الإعلانات المسجلة</p>
                <p className="text-xl font-extrabold text-[var(--color-ink)] tabular-nums">
                  {myListings.length}
                </p>
                <p className="text-[11px] text-[var(--color-muted)]">النشر متاح مجاناً للمربين</p>
              </div>
              <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] p-4 space-y-1">
                <p className="text-xs text-[var(--color-muted)]">الإعلانات المميزة</p>
                <p className="text-xl font-extrabold text-[var(--color-gold)] tabular-nums">
                  {myListings.filter((l) => l.isFeatured).length}
                </p>
                <p className="text-[11px] text-[var(--color-muted)]">أولوية ظهور في الرئيسية والدليل</p>
              </div>
              <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] p-4 space-y-1">
                <p className="text-xs text-[var(--color-muted)]">عمولة السوق للمبيعات</p>
                <p className="text-xl font-extrabold text-[var(--color-green-ink)] tabular-nums">
                  {commissionEligibility?.isExempt
                    ? '0% (إعفاء نشط)'
                    : `${commissionEligibility?.effectiveRatePercent ?? 1}%`}
                </p>
                <p className="text-[11px] text-[var(--color-muted)]">
                  {commissionEligibility?.reasonLabel || 'تُدفع بعد إتمام البيع بنجاح'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              {onOpenPricing && (
                <button
                  type="button"
                  onClick={onOpenPricing}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <Sparkles size={16} aria-hidden="true" />
                  <span>استعراض الباقات والترقية</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => handleSelectTab('my-listings')}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-cream)] hover:bg-[var(--color-cream-hover)] text-[var(--color-ink)] text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
              >
                تمييز إعلان من إعلاناتي
              </button>
            </div>
          </div>

          {myCommissionRecords.length > 0 && (
            <div className="bg-[var(--color-surface)] rounded-2xl border border-[var(--color-border)] p-5 sm:p-6 space-y-4">
              <h3 className="font-display text-base font-bold text-[var(--color-ink)]">
                سجل الحوالات والعمولات والتمييز ({myCommissionRecords.length})
              </h3>
              <div className="divide-y divide-[var(--color-border)]">
                {myCommissionRecords.map((rec) => {
                  const meta = getCommissionStatusMeta(rec.status);
                  return (
                    <div
                      key={rec.id}
                      className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <p className="font-bold text-[var(--color-ink)] truncate">
                          {rec.listingTitle}
                        </p>
                        <p className="text-xs text-[var(--color-muted)] tabular-nums">
                          المبلغ المستحق: {formatPriceSar(rec.commissionAmountSar)} · الحالة: {meta.label}
                        </p>
                      </div>
                      {rec.status === 'pending_payment' && (
                        <button
                          type="button"
                          onClick={() => openTransferModal(rec)}
                          className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[var(--color-green)] text-white text-xs font-bold cursor-pointer"
                        >
                          تأكيد الحوالة
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Account Settings Tab */}
      {activeTab === 'settings' && (
        <div className="space-y-6">
          <form
            onSubmit={handleSaveAccountSettings}
            className="bg-[var(--color-surface)] rounded-2xl border border-[var(--color-border)] p-5 sm:p-7 space-y-5"
            noValidate
          >
            <div className="flex items-center gap-3 pb-4 border-b border-[var(--color-border)]">
              <span className="w-11 h-11 rounded-xl bg-[var(--color-cream)] border border-[var(--color-border)] text-[var(--color-green-ink)] flex items-center justify-center shrink-0">
                <Settings size={20} aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-display text-lg font-extrabold text-[var(--color-ink)]">
                  إعدادات الحساب والبيانات الشخصية
                </h2>
                <p className="text-xs text-[var(--color-muted)] mt-0.5">
                  حدّث الاسم المعروض ورقم الجوال السعودي ونوع نشاطك في المنصة.
                </p>
              </div>
            </div>

            {settingsError && (
              <p
                role="alert"
                className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300"
              >
                {settingsError}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label
                  htmlFor="settings-name"
                  className="block text-xs font-semibold text-[var(--color-ink)] mb-1.5"
                >
                  الاسم الكامل
                </label>
                <input
                  id="settings-name"
                  type="text"
                  value={settingsName}
                  onChange={(e) => setSettingsName(e.target.value)}
                  required
                  className="w-full h-11 px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-green-ink)]"
                />
              </div>

              <div>
                <label
                  htmlFor="settings-phone"
                  className="block text-xs font-semibold text-[var(--color-ink)] mb-1.5"
                >
                  رقم الجوال
                </label>
                <IntlPhoneField
                  id="settings-phone"
                  value={settingsPhone}
                  onChange={setSettingsPhone}
                  country={settingsPhoneCountry}
                  onCountryChange={setSettingsPhoneCountry}
                  autoComplete="tel"
                  required
                />
              </div>

            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={settingsBusy}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] disabled:opacity-60 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                {settingsBusy && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
                <span>{settingsBusy ? 'جاري الحفظ...' : 'حفظ التغييرات'}</span>
              </button>
            </div>
          </form>

          <form
            onSubmit={handleChangePassword}
            className="bg-[var(--color-surface)] rounded-2xl border border-[var(--color-border)] p-5 sm:p-7 space-y-5"
            noValidate
          >
            <div className="flex items-center gap-3 pb-4 border-b border-[var(--color-border)]">
              <span className="w-11 h-11 rounded-xl bg-[var(--color-cream)] border border-[var(--color-border)] text-[var(--color-green-ink)] flex items-center justify-center shrink-0">
                <Lock size={20} aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-display text-lg font-extrabold text-[var(--color-ink)]">
                  كلمة المرور
                </h2>
                <p className="text-xs text-[var(--color-muted)] mt-0.5">
                  غيّر كلمة المرور؛ تُنهى الجلسات الأخرى على هذا الحساب تلقائياً.
                </p>
              </div>
            </div>
            {passwordError && (
              <p role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                {passwordError}
              </p>
            )}
            {passwordSuccess && (
              <p className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                {passwordSuccess}
              </p>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="settings-current-password" className="block text-xs font-semibold mb-1.5">
                  كلمة المرور الحالية
                </label>
                <input
                  id="settings-current-password"
                  type="password"
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] text-sm"
                />
              </div>
              <div>
                <label htmlFor="settings-new-password" className="block text-xs font-semibold mb-1.5">
                  كلمة المرور الجديدة
                </label>
                <input
                  id="settings-new-password"
                  type="password"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={passwordBusy}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[var(--color-green)] text-white text-sm font-bold disabled:opacity-60 inline-flex items-center gap-2"
              >
                {passwordBusy && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
                <span>{passwordBusy ? 'جاري التحديث...' : 'تحديث كلمة المرور'}</span>
              </button>
            </div>
          </form>

          {/* Connected Social Accounts */}
          <div className="bg-[var(--color-surface)] rounded-2xl border border-[var(--color-border)] p-5 sm:p-7 space-y-4">
            <div>
              <h3 className="font-display text-base font-extrabold text-[var(--color-ink)]">
                الحسابات الاجتماعية المرتبطة
              </h3>
              <p className="text-xs text-[var(--color-muted)] mt-0.5">
                اربط حسابك بـ Google أو Facebook للدخول السريع مع حماية ملكية الحساب.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Google Link Card */}
              <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[var(--color-ink)]">Google</span>
                  <span
                    className={`text-xs font-bold ${
                      currentUser.googleLinked
                        ? 'text-[var(--color-green-ink)]'
                        : 'text-[var(--color-muted)]'
                    }`}
                  >
                    {currentUser.googleLinked ? 'مرتبط' : 'غير مرتبط'}
                  </span>
                </div>
                {!currentUser.googleLinked && googleAuth?.enabled && googleAuth.clientId && (
                  <button
                    type="button"
                    onClick={() => {
                      setLinkGoogleOpen(true);
                      setLinkGoogleError('');
                      if (typeof window !== 'undefined') {
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }
                    }}
                    className="min-h-[40px] w-full px-3 py-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-green-ink)] text-xs font-bold text-[var(--color-ink)] cursor-pointer transition-colors"
                  >
                    ربط حساب Google الآن
                  </button>
                )}
              </div>

              {/* Facebook Link Card */}
              <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[var(--color-ink)]">Facebook</span>
                  <span
                    className={`text-xs font-bold ${
                      currentUser.facebookLinked
                        ? 'text-[var(--color-green-ink)]'
                        : 'text-[var(--color-muted)]'
                    }`}
                  >
                    {currentUser.facebookLinked ? 'مرتبط' : 'غير مرتبط'}
                  </span>
                </div>
                {!currentUser.facebookLinked && (
                  <div className="space-y-2">
                    {fbLinkError && (
                      <p role="alert" className="text-xs text-red-600 dark:text-red-400">
                        {fbLinkError}
                      </p>
                    )}
                    {facebookAuth?.enabled ? (
                      <>
                        {currentUser.hasPassword !== false && (
                          <input
                            type="password"
                            value={fbLinkPassword}
                            onChange={(e) => setFbLinkPassword(e.target.value)}
                            placeholder="كلمة المرور الحالية للتحقق"
                            aria-label="كلمة المرور الحالية لربط Facebook"
                            className="w-full h-10 px-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-xs text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-green-ink)]"
                          />
                        )}
                        <button
                          type="button"
                          disabled={fbLinkBusy}
                          onClick={handleStartAuthenticatedFacebookLink}
                          className="min-h-[40px] w-full px-3 py-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-green-ink)] text-xs font-bold text-[var(--color-ink)] cursor-pointer transition-colors disabled:opacity-60"
                        >
                          {fbLinkBusy ? 'جاري التحقق من Facebook...' : 'ربط حساب Facebook الآن'}
                        </button>
                      </>
                    ) : (
                      <p className="text-[11px] text-[var(--color-muted)]">
                        يتاح الربط عند تفعيل إعدادات Facebook في الخادم.
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Session Security */}
          <div className="bg-[var(--color-surface)] rounded-2xl border border-[var(--color-border)] p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-bold text-[var(--color-ink)]">
                <Lock size={15} className="text-[var(--color-green-ink)]" aria-hidden="true" />
                <span>أمان الجلسات النشطة</span>
              </div>
              <p className="text-xs text-[var(--color-muted)]">
                أنهِ جميع جلسات تسجيل الدخول المفتوحة على أجهزتك الأخرى فوراً.
              </p>
            </div>
            <button
              type="button"
              disabled={logoutAllBusy}
              onClick={handleLogoutAllDevices}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-950/50 text-red-700 dark:text-red-300 text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <LogOut size={14} aria-hidden="true" />
              <span>{logoutAllBusy ? 'جاري الإنهاء...' : 'تسجيل الخروج من جميع الأجهزة'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Full Notifications Center Tab (linked from Header Notification Bell Footer) */}
      {activeTab === 'notifications' && (
        <div className="bg-[var(--color-surface)] rounded-2xl border border-[var(--color-border)] overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-[var(--color-border)] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="w-10 h-10 rounded-xl bg-[var(--color-cream)] border border-[var(--color-border)] text-[var(--color-green-ink)] flex items-center justify-center shrink-0">
                <Bell size={18} aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-display text-base sm:text-lg font-extrabold text-[var(--color-ink)]">
                  سجل الإشعارات ({notifications.length})
                </h2>
                <p className="text-xs text-[var(--color-muted)]">
                  جميع تنبيهات الرسائل، التعليقات، وحالة الإعلانات.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] p-1">
                <button
                  type="button"
                  onClick={() => setNotifFilter('all')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    notifFilter === 'all'
                      ? 'bg-[var(--color-green)] text-white'
                      : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]'
                  }`}
                >
                  الكل ({notifications.length})
                </button>
                <button
                  type="button"
                  onClick={() => setNotifFilter('unread')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    notifFilter === 'unread'
                      ? 'bg-[var(--color-green)] text-white'
                      : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]'
                  }`}
                >
                  غير مقروءة ({unreadNotificationsCount})
                </button>
              </div>

              {unreadNotificationsCount > 0 && onMarkAllNotificationsRead && (
                <button
                  type="button"
                  onClick={onMarkAllNotificationsRead}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-cream)] hover:bg-[var(--color-cream-hover)] text-xs font-bold text-[var(--color-green-ink)] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCheck size={14} aria-hidden="true" />
                  <span>تحديد الكل كمقروء</span>
                </button>
              )}
            </div>
          </div>

          {(() => {
            const visibleNotifications =
              notifFilter === 'unread'
                ? notifications.filter((n) => !n.read)
                : notifications;
            if (visibleNotifications.length === 0) {
              return (
                <div className="p-10 text-center space-y-2">
                  <Bell size={28} className="mx-auto text-[var(--color-muted)]/60" aria-hidden="true" />
                  <p className="text-sm font-semibold text-[var(--color-muted)]">
                    {notifFilter === 'unread'
                      ? 'لا توجد إشعارات غير مقروءة حالياً'
                      : 'لا توجد إشعارات في سجل حسابك حالياً'}
                  </p>
                </div>
              );
            }
            return (
              <div className="divide-y divide-[var(--color-border)]">
                {visibleNotifications.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onOpenNotification?.(item)}
                    className={`w-full text-start p-4 sm:px-6 transition-colors flex items-start gap-3.5 cursor-pointer ${
                      item.read
                        ? 'bg-[var(--color-surface)] hover:bg-[var(--color-cream)]/40'
                        : 'bg-[var(--color-cream)]/75 hover:bg-[var(--color-cream)]'
                    }`}
                  >
                    <div className="w-9 h-9 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] flex items-center justify-center shrink-0 mt-0.5">
                      {item.type === 'listing_approved' ||
                      item.type === 'commission_approved' ? (
                        <CheckCircle2 size={16} className="text-[var(--color-green-ink)]" aria-hidden="true" />
                      ) : item.type === 'featured_approved' ? (
                        <Sparkles size={16} className="text-[var(--color-gold)]" aria-hidden="true" />
                      ) : item.type === 'commission_due' || item.type === 'commission_submitted' ? (
                        <BadgePercent size={16} className="text-[var(--color-green-ink)]" aria-hidden="true" />
                      ) : item.type === 'listing_rejected' ||
                        item.type === 'commission_rejected' ? (
                        <XCircle size={16} className="text-red-700 dark:text-red-400" aria-hidden="true" />
                      ) : item.type === 'seller_verified' ? (
                        <ShieldCheck size={16} className="text-[var(--color-green-ink)]" aria-hidden="true" />
                      ) : item.type === 'seller_verification_rejected' ? (
                        <ShieldAlert size={16} className="text-red-700 dark:text-red-400" aria-hidden="true" />
                      ) : item.type === 'new_comment' || item.type === 'comment_reply' ? (
                        <MessageCircle size={16} className="text-[var(--color-green-ink)]" aria-hidden="true" />
                      ) : item.type === 'listing_liked' ? (
                        <ThumbsUp size={16} className="text-[var(--color-gold)]" aria-hidden="true" />
                      ) : (
                        <MessageSquare size={16} className="text-[var(--color-gold)]" aria-hidden="true" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-bold text-[var(--color-ink)] truncate">
                          {item.title}
                        </p>
                        {!item.read && (
                          <span className="px-2 py-0.5 rounded bg-[var(--color-gold-soft)] text-[var(--color-ink)] text-[10px] font-bold shrink-0">
                            جديد
                          </span>
                        )}
                      </div>
                      <p className="text-xs sm:text-sm text-[var(--color-muted)] mt-1 leading-relaxed">
                        {item.body}
                      </p>
                      <p className="text-[11px] text-[var(--color-muted)]/80 mt-1.5 tabular-nums">
                        {formatRelativeArabicTime(item.createdAt)}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            );
          })()}
        </div>
      )}

      {/* Tab 1: My Listings */}
      {activeTab === 'my-listings' && (
        <div className="space-y-8">
          {(currentUser.role !== 'admin' || myListings.length > 0 || myVerification) && (
            <div className="bg-[var(--color-surface)] rounded-xl border border-[var(--color-border)] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-[var(--color-muted)]">
                    حالة توثيق المربي:
                  </span>
                  {myVerification?.verificationStatus === 'Verified' ? (
                    <VerifiedSellerBadge variant="badge" label="حساب مربي موثق ومعتمد" />
                  ) : myVerification?.verificationStatus === 'Rejected' ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 dark:text-red-400">
                      <ShieldAlert size={14} aria-hidden="true" />
                      <span>لم يُعتمد طلب التوثيق</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-gold)]">
                      <ShieldCheck size={14} aria-hidden="true" />
                      <span>
                        {myVerification
                          ? 'طلب التوثيق قيد مراجعة الإدارة'
                          : 'غير موثق بعد — يمكنك تقديم طلب توثيق'}
                      </span>
                    </span>
                  )}
                </div>
                {myVerification?.verificationNote && (
                  <p className="text-xs text-[var(--color-muted)]">
                    ملاحظة الإدارة: {myVerification.verificationNote}
                  </p>
                )}
              </div>

              {(!myVerification || myVerification.verificationStatus === 'Rejected') && (
                <button
                  type="button"
                  disabled={requestingVerification}
                  onClick={handleRequestVerification}
                  className="min-h-[44px] sm:min-h-[38px] px-4 py-2 rounded-lg bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] text-white text-xs font-semibold shrink-0 cursor-pointer disabled:opacity-60"
                >
                  {requestingVerification
                    ? 'جاري الإرسال...'
                    : myVerification?.verificationStatus === 'Rejected'
                    ? 'إعادة إرسال طلب التوثيق'
                    : 'تقديم طلب توثيق مربي'}
                </button>
              )}
            </div>
          )}

          {myListings.length === 0 ? (
            <div className="bg-[var(--color-surface)] rounded-xl border border-[var(--color-border)] p-8 sm:p-10 text-center space-y-4">
              <div className="w-12 h-12 rounded-xl bg-[var(--color-cream)] border border-[var(--color-border)] text-[var(--color-green-ink)] flex items-center justify-center mx-auto">
                <PackageOpen size={22} aria-hidden="true" />
              </div>
              <div className="space-y-1.5 max-w-md mx-auto">
                <p className="font-display text-lg font-bold text-[var(--color-ink)]">
                  لا توجد إعلانات مسجلة في حسابك بعد
                </p>
                <p className="text-sm text-[var(--color-muted)] leading-relaxed">
                  أضف إعلانك الأول مع صور واضحة ومواصفات السلالة والوزن والعمر ليظهر للمشترين بعد المراجعة، أو تصفح إعلانات السوق الحالية.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                {onAddListing && (
                  <button
                    type="button"
                    onClick={onAddListing}
                    className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Plus size={16} aria-hidden="true" />
                    <span>أضف إعلانك الأول</span>
                  </button>
                )}
                {onBrowseListings && (
                  <button
                    type="button"
                    onClick={onBrowseListings}
                    className="min-h-[44px] px-5 py-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-cream)] hover:bg-[var(--color-cream-hover)] text-[var(--color-ink)] text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Search size={15} aria-hidden="true" />
                    <span>تصفح الإعلانات</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Mobile card layout (320px - 767px): prevents horizontal clipping */}
              <div className="md:hidden space-y-3">
                {myListings.map((item) => {
                  const statusMeta = getListingStatusBadge(item.status);
                  const StatusIcon = statusMeta.Icon;
                  const breed = breeds.find((b) => b.id === item.breedId);
                  const thumbUrl = item.images[0]?.url || breed?.imageUrl;

                  return (
                    <article
                      key={item.id}
                      className="bg-[var(--color-surface)] rounded-xl border border-[var(--color-border)] p-4 space-y-3"
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-16 h-14 rounded-lg overflow-hidden border border-[var(--color-border)] bg-[var(--color-cream)] shrink-0">
                          <SafeImage
                            src={thumbUrl}
                            alt={item.title}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => onSelectListing(item)}
                              className="font-display font-bold text-sm text-[var(--color-ink)] hover:text-[var(--color-green-ink)] text-right cursor-pointer break-words min-w-0 flex-1"
                            >
                              {item.title}
                            </button>
                            <span
                              className={`shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-semibold whitespace-nowrap ${statusMeta.cls}`}
                            >
                              <StatusIcon size={12} aria-hidden="true" />
                              <span>{statusMeta.label}</span>
                            </span>
                          </div>
                          <p className="text-[11px] text-[var(--color-muted)] tabular-nums">
                            {breed?.name || 'حلال'} · {item.city} · {item.quantity} رأس
                          </p>
                        </div>
                      </div>

                      {item.rejectionReason && (
                        <p className="text-xs text-red-700 dark:text-red-400 break-words bg-red-50/70 dark:bg-red-950/30 rounded-lg px-2.5 py-1.5 border border-red-200/70 dark:border-red-900/50">
                          سبب الرفض: {item.rejectionReason}
                        </p>
                      )}

                      <div className="flex flex-wrap items-baseline justify-between gap-2 pt-2 border-t border-[var(--color-border)]">
                        <div className="font-bold text-sm text-[var(--color-green-ink)] tabular-nums">
                          {formatPriceSar(item.priceAmount)}
                          {item.quantity > 1 && (
                            <span className="text-[11px] font-medium text-[var(--color-muted)] mr-1.5">
                              (الإجمالي: {formatPriceSar(item.priceAmount * item.quantity)})
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => onEditListing(item)}
                          className="flex-1 min-w-[110px] min-h-[44px] px-3 py-2 rounded-lg border border-[var(--color-border)] text-xs font-medium text-[var(--color-green-ink)] hover:bg-[var(--color-cream)] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Pencil size={13} aria-hidden="true" />
                          <span>
                            {item.status === 'Rejected' ||
                            item.status === 'Draft' ||
                            item.status === 'Expired'
                              ? 'تعديل وإعادة إرسال'
                              : 'تعديل'}
                          </span>
                        </button>
                        {item.status === 'Published' && (
                          <button
                            type="button"
                            onClick={() => setMarkSoldListing(item)}
                            className="flex-1 min-w-[110px] min-h-[44px] px-3 py-2 rounded-lg border border-[var(--color-border)] text-xs font-medium text-[var(--color-ink)] hover:bg-[var(--color-cream)] inline-flex items-center justify-center cursor-pointer"
                          >
                            تحديد كمباع
                          </button>
                        )}
                        {!item.isFeatured &&
                          !item.featuredRequested &&
                          (item.status === 'Published' || item.status === 'Pending') && (
                            <button
                              type="button"
                              disabled={featuringListingId === item.id}
                              onClick={() => handleRequestFeaturedListing(item)}
                              className="min-h-[44px] px-3 py-2 rounded-lg border border-[var(--color-border)]/70 text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-gold-soft)]/30 inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
                            >
                              <Sparkles size={13} className="text-[var(--color-gold)]" aria-hidden="true" />
                              <span>{featuringListingId === item.id ? 'جاري الطلب...' : 'تمييز'}</span>
                            </button>
                          )}
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Tablet & Desktop table (768px+) with horizontal scroll protection */}
              <div className="hidden md:block bg-[var(--color-surface)] rounded-xl border border-[var(--color-border)] overflow-x-auto no-scrollbar">
                <table className="w-full min-w-[640px] text-right border-collapse">
                  <thead>
                    <tr className="bg-[var(--color-cream)] border-b border-[var(--color-border)] text-xs font-semibold text-[var(--color-muted)]">
                      <th className="py-3 px-4">الإعلان</th>
                      <th className="py-3 px-4 whitespace-nowrap">السعر</th>
                      <th className="py-3 px-4 whitespace-nowrap">الحالة</th>
                      <th className="py-3 px-4 whitespace-nowrap">الإجراء</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)] text-sm">
                    {myListings.map((item) => {
                      const statusMeta = getListingStatusBadge(item.status);
                      const StatusIcon = statusMeta.Icon;
                      const breed = breeds.find((b) => b.id === item.breedId);
                      const thumbUrl = item.images[0]?.url || breed?.imageUrl;

                      return (
                        <tr key={item.id} className="hover:bg-[var(--color-cream)]/30">
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-3">
                              <div className="w-14 h-12 rounded-lg overflow-hidden border border-[var(--color-border)] bg-[var(--color-cream)] shrink-0">
                                <SafeImage
                                  src={thumbUrl}
                                  alt={item.title}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <div className="min-w-0">
                                <button
                                  type="button"
                                  onClick={() => onSelectListing(item)}
                                  className="font-semibold text-[var(--color-ink)] hover:text-[var(--color-green-ink)] text-right cursor-pointer"
                                >
                                  {item.title}
                                </button>
                                <p className="text-[11px] text-[var(--color-muted)] tabular-nums mt-0.5">
                                  {breed?.name || 'حلال'} · {item.city} · {item.quantity} رأس
                                </p>
                                {item.rejectionReason && (
                                  <p className="text-xs text-red-700 dark:text-red-400 mt-1">
                                    سبب الرفض: {item.rejectionReason}
                                  </p>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 font-bold text-[var(--color-green-ink)] tabular-nums whitespace-nowrap">
                            <div>{formatPriceSar(item.priceAmount)}</div>
                            {item.quantity > 1 && (
                              <p className="text-[11px] font-medium text-[var(--color-muted)] mt-0.5">
                                الإجمالي: {formatPriceSar(item.priceAmount * item.quantity)}
                              </p>
                            )}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-xs font-semibold ${statusMeta.cls}`}
                            >
                              <StatusIcon size={13} aria-hidden="true" />
                              <span>{statusMeta.label}</span>
                            </span>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => onEditListing(item)}
                                className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[var(--color-border)] text-xs font-medium text-[var(--color-green-ink)] hover:bg-[var(--color-cream)] inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Pencil size={13} aria-hidden="true" />
                                <span>
                                  {item.status === 'Rejected' ||
                                  item.status === 'Draft' ||
                                  item.status === 'Expired'
                                    ? 'تعديل وإعادة إرسال'
                                    : 'تعديل'}
                                </span>
                              </button>
                              {item.status === 'Published' && (
                                <button
                                  type="button"
                                  onClick={() => setMarkSoldListing(item)}
                                  className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[var(--color-border)] text-xs font-medium text-[var(--color-ink)] hover:bg-[var(--color-cream)] cursor-pointer"
                                >
                                  تحديد كمباع
                                </button>
                              )}
                              {!item.isFeatured &&
                                !item.featuredRequested &&
                                (item.status === 'Published' || item.status === 'Pending') && (
                                  <button
                                    type="button"
                                    disabled={featuringListingId === item.id}
                                    onClick={() => handleRequestFeaturedListing(item)}
                                    className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[var(--color-border)]/70 text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-gold-soft)]/30 inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                                  >
                                    <Sparkles size={13} className="text-[var(--color-gold)]" aria-hidden="true" />
                                    <span>{featuringListingId === item.id ? 'جاري...' : 'تمييز'}</span>
                                  </button>
                                )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Commission & Bank Transfer History Panel */}
          <div className="bg-[var(--color-surface)] rounded-xl border border-[var(--color-border)] p-4 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[var(--color-ink)] inline-flex items-center gap-2">
                  <BadgePercent size={18} className="text-[var(--color-green-ink)]" aria-hidden="true" />
                  <span>{bi(`سجل العمولة والحوالات (${myCommissionRecords.length})`, `Commissions & Transfers (${myCommissionRecords.length})`)}</span>
                </h2>
                <p className="text-xs text-[var(--color-muted)] mt-0.5">
                  {bi(
                    `متابعة عمولة المبيعات عبر المنصة (${commissionSettings?.commissionRatePercent ?? 1}%) وطلبات تمييز الإعلانات وتأكيد الحوالات`,
                    `Track platform sales commissions (${commissionSettings?.commissionRatePercent ?? 1}%), featured listing fees, and transfer confirmations`
                  )}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {commissionEligibility && (
                  <span className="px-3 py-1 rounded-lg bg-[var(--color-cream)] border border-[var(--color-border)] text-xs font-bold text-[var(--color-green-ink)]">
                    {commissionEligibility.isExempt
                      ? bi('إعفاء الإطلاق مفعّل حالياً (0%)', 'Launch promo active (0%)')
                      : bi(`النسبة المفعّلة: ${commissionEligibility.effectiveRatePercent}%`, `Active Rate: ${commissionEligibility.effectiveRatePercent}%`)}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => handleSelectTab('financials')}
                  className="min-h-[34px] px-3 py-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-cream)] text-xs font-semibold text-[var(--color-green-ink)] cursor-pointer"
                >
                  {bi('لوحة المالية الكاملة', 'Full Financials Tab')}
                </button>
              </div>
            </div>

            {commissionEligibility && (
              <p className="text-xs text-[var(--color-muted)] bg-[var(--color-cream)]/60 border border-[var(--color-border)] rounded-xl px-3.5 py-2.5">
                {commissionEligibility.reasonLabel}
              </p>
            )}

            {myCommissionRecords.length === 0 ? (
              <p className="text-sm text-[var(--color-muted)]">
                {bi(
                  'لا توجد عمليات عمولة أو طلبات تمييز مسجلة لهذا الحساب حتى الآن.',
                  'No commission or featured fee records for this account yet.'
                )}
              </p>
            ) : (
              <div className="space-y-3">
                {myCommissionRecords.map((rec) => {
                  const statusMeta = getCommissionStatusMeta(rec.status, lang);
                  const canSubmitTransfer =
                    rec.status === 'pending_payment' || rec.status === 'rejected';
                  const hasPartial = Boolean(rec.isPartialSale || (rec.soldQuantity && rec.listingTotalQuantity));
                  return (
                    <div
                      key={rec.id}
                      className="rounded-xl border border-[var(--color-border)] bg-[var(--color-cream)]/30 p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-display text-sm font-bold text-[var(--color-ink)]">
                            {rec.listingTitle}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${statusMeta.cls}`}
                          >
                            {statusMeta.label}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-[var(--color-surface)] border border-[var(--color-border)] text-[11px] text-[var(--color-muted)]">
                            {rec.kind === 'featured_listing'
                              ? bi('رسوم تمييز إعلان', 'Featured Fee')
                              : bi('عمولة بيع', 'Sale Commission')}
                          </span>
                          {hasPartial && rec.soldQuantity && rec.listingTotalQuantity && (
                            <span className="px-2 py-0.5 rounded-md bg-[var(--color-surface)] border border-[var(--color-border)] text-[11px] font-semibold text-[var(--color-ink)] tabular-nums">
                              {bi(`بيع ${rec.soldQuantity}/${rec.listingTotalQuantity}`, `Sold ${rec.soldQuantity}/${rec.listingTotalQuantity}`)}
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-[var(--color-muted)] tabular-nums">
                          {rec.kind === 'sale_commission' && rec.soldViaPlatform
                            ? bi(
                                `مبلغ البيع: ${formatPriceSar(rec.saleAmountSar)} · نسبة ${rec.ratePercent}%`,
                                `Sale: ${formatPriceSar(rec.saleAmountSar)} · ${rec.ratePercent}%`
                              )
                            : rec.kind === 'featured_listing'
                            ? bi('تمييز أسبوعي للإعلان في الرئيسية', 'Weekly featured listing')
                            : bi('بيع خارج المنصة', 'Sold outside platform')}
                          {' · '}
                          {bi('المبلغ المستحق:', 'Amount Due:')}{' '}
                          <strong className="text-[var(--color-green-ink)]">
                            {formatPriceSar(rec.commissionAmountSar)}
                          </strong>
                        </p>

                        {(rec.transferReference || rec.receiptUrl) && (
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--color-muted)]">
                            {rec.transferReference && (
                              <span>
                                {bi('مرجع الحوالة:', 'Ref:')}{' '}
                                <span className="font-semibold text-[var(--color-ink)]">{rec.transferReference}</span>
                                {rec.payerName ? ` · ${rec.payerName}` : ''}
                              </span>
                            )}
                            {rec.receiptUrl && (
                              <a
                                href={rec.receiptUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[var(--color-green-ink)] font-semibold hover:underline"
                              >
                                <FileText size={11} aria-hidden="true" />
                                <span>{bi('معاينة الإيصال', 'View Receipt')}</span>
                              </a>
                            )}
                          </div>
                        )}
                        {rec.reviewNote && (
                          <p className="text-xs text-[var(--color-ink)] bg-[var(--color-surface)] border border-[var(--color-border)] rounded-lg px-2.5 py-1 inline-block">
                            {bi(`ملاحظة الإدارة: ${rec.reviewNote}`, `Admin note: ${rec.reviewNote}`)}
                          </p>
                        )}
                      </div>

                      {canSubmitTransfer && (
                        <button
                          type="button"
                          onClick={() => openTransferModal(rec)}
                          className="min-h-[44px] sm:min-h-[38px] px-4 py-2 rounded-lg bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                        >
                          <CreditCard size={14} aria-hidden="true" />
                          <span>
                            {rec.status === 'rejected'
                              ? bi('إعادة تأكيد الحوالة', 'Resubmit Transfer')
                              : bi('تأكيد الحوالة', 'Confirm Transfer')}
                          </span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Favorites */}
      {activeTab === 'favorites' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[var(--color-border)]">
            <div>
              <h2 className="font-display text-lg font-bold text-[var(--color-ink)]">
                الإعلانات المحفوظة في المفضلة ({favoriteListings.length})
              </h2>
              <p className="text-xs text-[var(--color-muted)] mt-0.5">
                قائمة خاصة بالإعلانات التي حفظتها للمقارنة والمتابعة السريعة.
              </p>
            </div>
          </div>

          {favoriteListings.length === 0 ? (
            <div className="bg-[var(--color-surface)] rounded-xl border border-[var(--color-border)] p-8 sm:p-10 text-center space-y-4">
              <div className="w-12 h-12 rounded-xl bg-[var(--color-cream)] border border-[var(--color-border)] text-[var(--color-green-ink)] flex items-center justify-center mx-auto">
                <Heart size={22} aria-hidden="true" />
              </div>
              <div className="space-y-1.5 max-w-md mx-auto">
                <p className="font-display text-lg font-bold text-[var(--color-ink)]">
                  قائمة المفضلة فارغة حالياً
                </p>
                <p className="text-sm text-[var(--color-muted)] leading-relaxed">
                  احفظ الإعلانات التي تهمك بالضغط على أيقونة القلب لتتمكن من مقارنتها والرجوع إليها بسهولة في أي وقت.
                </p>
              </div>
              {onBrowseListings && (
                <button
                  type="button"
                  onClick={onBrowseListings}
                  className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <Search size={15} aria-hidden="true" />
                  <span>تصفح الإعلانات المتاحة</span>
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5">
              {favoriteListings.map((listing) => (
                <ListingCard
                  key={listing.id}
                  listing={listing}
                  category={categories.find((c) => c.id === listing.categoryId)}
                  breed={breeds.find((b) => b.id === listing.breedId)}
                  subCategory={categories.find((c) => c.id === listing.subCategoryId)}
                  region={regions.find((r) => r.id === listing.regionId)}
                  seller={sellers.find((s) => s.userId === listing.sellerId)}
                  isFavorite={true}
                  isLiked={likedListingIds.includes(listing.id)}
                  onSelect={onSelectListing}
                  onSelectSeller={onSelectSeller}
                  onToggleFavorite={onToggleFavorite}
                  onToggleLike={onToggleLike}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 2b: Liked Listings (Separate from Saved Favorites) */}
      {activeTab === 'likes' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[var(--color-border)]">
            <div>
              <h2 className="font-display text-lg font-bold text-[var(--color-ink)]">
                الإعلانات التي أعجبتك ({likedListings.length})
              </h2>
              <p className="text-xs text-[var(--color-muted)] mt-0.5">
                سجل تفاعلات الإعجاب العامة على الإعلانات المنشورة، بشكل منفصل عن قائمة المفضلة الخاصة بك.
              </p>
            </div>
          </div>

          {likedListings.length === 0 ? (
            <div className="bg-[var(--color-surface)] rounded-xl border border-[var(--color-border)] p-8 sm:p-10 text-center space-y-4">
              <div className="w-12 h-12 rounded-xl bg-[var(--color-cream)] border border-[var(--color-border)] text-[var(--color-gold)] flex items-center justify-center mx-auto">
                <ThumbsUp size={22} aria-hidden="true" />
              </div>
              <div className="space-y-1.5 max-w-md mx-auto">
                <p className="font-display text-lg font-bold text-[var(--color-ink)]">
                  لم تسجل إعجاباً بأي إعلان بعد
                </p>
                <p className="text-sm text-[var(--color-muted)] leading-relaxed">
                  اضغط على زر «إعجاب» في أي إعلان منشور لدعم المربي وإضافة الإعلان إلى قائمتك هنا.
                </p>
              </div>
              {onBrowseListings && (
                <button
                  type="button"
                  onClick={onBrowseListings}
                  className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <Search size={15} aria-hidden="true" />
                  <span>استعراض الإعلانات</span>
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5">
              {likedListings.map((listing) => (
                <ListingCard
                  key={listing.id}
                  listing={listing}
                  category={categories.find((c) => c.id === listing.categoryId)}
                  breed={breeds.find((b) => b.id === listing.breedId)}
                  subCategory={categories.find((c) => c.id === listing.subCategoryId)}
                  region={regions.find((r) => r.id === listing.regionId)}
                  seller={sellers.find((s) => s.userId === listing.sellerId)}
                  isFavorite={favoriteIds.includes(listing.id)}
                  isLiked={true}
                  onSelect={onSelectListing}
                  onSelectSeller={onSelectSeller}
                  onToggleFavorite={onToggleFavorite}
                  onToggleLike={onToggleLike}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Conversations (Responsive Switcher, Participant Previews, Unread Badges, Auto-Scroll) */}
      {activeTab === 'messages' && (
        conversations.length === 0 ? (
          <div className="bg-[var(--color-surface)] rounded-xl border border-[var(--color-border)] p-8 sm:p-10 text-center space-y-4">
            <div className="w-12 h-12 rounded-xl bg-[var(--color-cream)] border border-[var(--color-border)] text-[var(--color-green-ink)] flex items-center justify-center mx-auto">
              <MessageSquare size={22} aria-hidden="true" />
            </div>
            <div className="space-y-1.5 max-w-md mx-auto">
              <p className="font-display text-lg font-bold text-[var(--color-ink)]">
                لا توجد محادثات في بريدك حتى الآن
              </p>
              <p className="text-sm text-[var(--color-muted)] leading-relaxed">
                يمكنك بدء محادثة مباشرة وخاصة مع أي مربي من صفحة تفاصيل الإعلان للاستفسار عن الحلال والاتفاق على التفاصيل.
              </p>
            </div>
            {onBrowseListings && (
              <button
                type="button"
                onClick={onBrowseListings}
                className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <Search size={15} aria-hidden="true" />
                <span>تصفح الإعلانات والتواصل مع المربين</span>
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 bg-[var(--color-surface)] rounded-xl border border-[var(--color-border)] overflow-hidden min-h-[460px]">
            {/* Conversation List Pane (Hidden on mobile when a thread is open) */}
            <div
              aria-label="قائمة المحادثات"
              className={`lg:col-span-4 lg:border-l border-[var(--color-border)] bg-[var(--color-cream)]/35 divide-y divide-[var(--color-border)] flex-col max-h-[560px] overflow-y-auto ${
                mobileThreadOpen ? 'hidden lg:flex' : 'flex'
              }`}
            >
              <div className="px-4 py-3 bg-[var(--color-cream)] border-b border-[var(--color-border)] flex items-center justify-between gap-2">
                <span className="font-display text-xs font-bold text-[var(--color-ink)]">
                  المحادثات النشطة ({conversations.length})
                </span>
                {totalUnreadMessages > 0 && (
                  <span className="px-2 py-0.5 rounded-md bg-[var(--color-gold-soft)] text-[var(--color-ink)] text-[11px] font-bold tabular-nums">
                    {totalUnreadMessages} غير مقروء
                  </span>
                )}
              </div>

              {conversations.map((conv) => {
                const meta = resolveConversationMeta(conv);
                const selected = activeConv?.id === conv.id;
                const lastMessage = conv.messages[conv.messages.length - 1];
                const initialChar = meta.otherParticipantName.trim().charAt(0) || 'م';

                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => handleSelectConversation(conv)}
                    aria-current={selected ? 'true' : undefined}
                    className={`w-full text-right p-3.5 sm:p-4 transition-colors cursor-pointer flex items-start gap-3 min-h-[76px] ${
                      selected
                        ? 'bg-[var(--color-surface)] ring-1 ring-inset ring-[var(--color-green-ink)]/35'
                        : 'hover:bg-[var(--color-surface)]/75'
                    }`}
                  >
                    <div
                      aria-hidden="true"
                      className={`w-10 h-10 rounded-xl flex items-center justify-center font-display font-bold text-sm shrink-0 border ${
                        selected
                          ? 'bg-[var(--color-green)] text-white border-[var(--color-green)]'
                          : 'bg-[var(--color-surface)] text-[var(--color-green-ink)] border-[var(--color-border)]'
                      }`}
                    >
                      {initialChar}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-bold text-[var(--color-ink)] truncate">
                          {meta.otherParticipantName}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {meta.unreadCount > 0 && (
                            <span
                              aria-label={`${meta.unreadCount} رسائل غير مقروءة`}
                              className="min-w-[20px] h-5 px-1.5 rounded-md bg-[var(--color-gold)] text-[#1A140D] text-[11px] font-extrabold tabular-nums inline-flex items-center justify-center"
                            >
                              {meta.unreadCount}
                            </span>
                          )}
                          <span className="text-[11px] text-[var(--color-muted)] whitespace-nowrap tabular-nums">
                            {formatRelativeArabicTime(conv.updatedAt)}
                          </span>
                        </div>
                      </div>

                      <p className="text-xs font-semibold text-[var(--color-green-ink)] truncate">
                        {meta.listingTitle}
                      </p>

                      <p className="text-xs text-[var(--color-muted)] truncate">
                        {lastMessage?.body || 'بدء المحادثة'}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active Chat Thread Pane (On mobile, shown only when mobileThreadOpen is true) */}
            <div
              className={`lg:col-span-8 flex-col justify-between min-w-0 ${
                mobileThreadOpen ? 'flex' : 'hidden lg:flex'
              }`}
            >
              {activeConv ? (
                (() => {
                  const activeMeta = resolveConversationMeta(activeConv);
                  const activeInitial = activeMeta.otherParticipantName.trim().charAt(0) || 'م';

                  return (
                    <>
                      <div className="p-3.5 sm:p-4 border-b border-[var(--color-border)] bg-[var(--color-cream)]/40 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => setMobileThreadOpen(false)}
                            aria-label="العودة إلى قائمة المحادثات"
                            className="lg:hidden min-w-[44px] min-h-[44px] px-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-cream)] text-xs font-semibold text-[var(--color-ink)] inline-flex items-center justify-center gap-1 shrink-0 cursor-pointer"
                          >
                            <ArrowRight size={15} aria-hidden="true" />
                            <span>المحادثات</span>
                          </button>

                          <div
                            aria-hidden="true"
                            className="hidden sm:flex w-10 h-10 rounded-xl bg-[var(--color-green)] text-white items-center justify-center font-display font-bold text-sm shrink-0"
                          >
                            {activeInitial}
                          </div>

                          <div className="min-w-0 flex-1">
                            <p className="font-display text-sm sm:text-base font-bold text-[var(--color-ink)] truncate">
                              {activeMeta.otherParticipantName}
                            </p>
                            <p className="text-xs text-[var(--color-muted)] truncate">
                              {activeMeta.listing ? (
                                <button
                                  type="button"
                                  onClick={() => onSelectListing(activeMeta.listing!)}
                                  className="text-[var(--color-green-ink)] hover:underline font-semibold text-right truncate max-w-full cursor-pointer"
                                >
                                  {activeMeta.listingTitle}
                                </button>
                              ) : (
                                activeMeta.listingTitle
                              )}
                            </p>
                          </div>
                        </div>

                        <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] text-[11px] font-medium text-[var(--color-muted)] shrink-0">
                          <Lock size={12} className="text-[var(--color-green-ink)]" aria-hidden="true" />
                          <span>مراسلة آمنة داخل المنصة</span>
                        </span>
                      </div>

                      <div
                        ref={messagesContainerRef}
                        className="p-3.5 sm:p-5 space-y-3.5 flex-1 overflow-y-auto max-h-[380px] min-h-[280px] bg-[var(--color-canvas)]/40"
                      >
                        {activeConv.messages.map((msg) => {
                          const isMine = msg.senderId === currentUser.id;
                          return (
                            <div
                              key={msg.id}
                              className={`flex flex-col ${isMine ? 'items-start' : 'items-end'}`}
                            >
                              <div
                                className={`max-w-[85%] sm:max-w-md rounded-2xl px-4 py-2.5 text-sm leading-relaxed break-words shadow-xs ${
                                  isMine
                                    ? 'bg-[var(--color-green)] text-white rounded-tr-sm'
                                    : 'bg-[var(--color-surface)] text-[var(--color-ink)] border border-[var(--color-border)] rounded-tl-sm'
                                }`}
                              >
                                <p>{msg.body}</p>
                              </div>
                              <span className="text-[11px] text-[var(--color-muted)] mt-1 tabular-nums">
                                {formatRelativeArabicTime(msg.createdAt)}
                              </span>
                            </div>
                          );
                        })}
                        <div ref={messagesEndRef} aria-hidden="true" />
                      </div>

                      <form
                        onSubmit={handleReplySubmit}
                        className="p-3 sm:p-4 border-t border-[var(--color-border)] flex items-center gap-2 bg-[var(--color-surface)]"
                      >
                        <label htmlFor="chat-reply-input" className="sr-only">
                          نص الرسالة
                        </label>
                        <input
                          id="chat-reply-input"
                          type="text"
                          value={replyText}
                          onChange={(e) => setReplyText(e.target.value)}
                          placeholder="اكتب رسالتك هنا..."
                          className="flex-1 min-w-0 h-11 px-3.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-cream)]/30 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-muted)]/75 focus:outline-none focus:border-[var(--color-green-ink)] focus:bg-[var(--color-surface)] transition-colors"
                        />
                        <button
                          type="submit"
                          disabled={sendingReply || !replyText.trim()}
                          className="min-h-[44px] h-11 px-4 sm:px-5 rounded-xl bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] text-white text-sm font-semibold inline-flex items-center gap-2 shrink-0 cursor-pointer disabled:opacity-60"
                        >
                          <Send size={15} aria-hidden="true" />
                          <span>{sendingReply ? 'جاري الإرسال...' : 'إرسال'}</span>
                        </button>
                      </form>
                    </>
                  );
                })()
              ) : (
                <div className="p-8 text-center text-sm text-[var(--color-muted)]">
                  اختر محادثة لعرض الرسائل أو أرسل استفساراً من أي صفحة إعلان.
                </div>
              )}
            </div>
          </div>
        )
      )}

      {/* Tab 4: Dashboard Analytics (Strictly scoped to authenticated user's own listings & activity unless Admin) */}
      {activeTab === 'analytics' && (
        <Suspense fallback={<AnalyticsFallback />}>
          <DashboardAnalytics
            listings={scopedAnalytics.listings}
            conversations={scopedAnalytics.conversations}
            regions={regions}
            isAdmin={currentUser.role === 'admin'}
            onAddListing={onAddListing}
          />
        </Suspense>
      )}

      <MarkSoldModal
        open={Boolean(markSoldListing)}
        onClose={() => setMarkSoldListing(null)}
        listing={markSoldListing}
        commissionSettings={commissionSettings}
        commissionEligibility={commissionEligibility}
        onSoldComplete={async () => {
          await onRefreshData?.();
        }}
        onTransferSubmitted={async () => {
          await onRefreshData?.();
        }}
        onNotify={onNotify}
      />

      <Modal
        open={Boolean(transferRecord)}
        onClose={() => {
          setTransferRecord(null);
          setTransferReceiptMedia(null);
        }}
        title={bi('تأكيد الحوالة البنكية', 'Confirm Bank Transfer')}
        subtitle={transferRecord ? `${transferRecord.listingTitle} — ${formatPriceSar(transferRecord.commissionAmountSar)}` : undefined}
        size="md"
      >
        {transferRecord && (
          <form onSubmit={handleConfirmTransferSubmit} className="space-y-4">
            {commissionSettings?.iban ? (
              <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-cream)]/60 p-3.5 space-y-2 text-xs">
                <div className="flex items-center gap-1.5 font-bold text-[var(--color-ink)]">
                  <Building2 size={14} className="text-[var(--color-green-ink)]" aria-hidden="true" />
                  <span>{commissionSettings.bankName || bi('الحساب البنكي للمنصة', 'Platform Bank Account')}</span>
                </div>
                {commissionSettings.accountHolderName && (
                  <p className="text-[var(--color-muted)]">
                    {bi('باسم:', 'Account Holder:')}{' '}
                    <strong className="text-[var(--color-ink)]">{commissionSettings.accountHolderName}</strong>
                  </p>
                )}
                <div className="flex items-center justify-between gap-2 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] px-3 py-2">
                  <span dir="ltr" className="font-mono font-bold text-[var(--color-ink)] tabular-nums">
                    {formatIbanSpaced(commissionSettings.iban)}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyBankIban}
                    className="min-h-[32px] px-2.5 rounded-lg border border-[var(--color-border)] text-[var(--color-green-ink)] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedIban ? <Check size={12} aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
                    <span>{copiedIban ? bi('تم النسخ', 'Copied') : bi('نسخ', 'Copy')}</span>
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[var(--color-muted)] bg-[var(--color-cream)]/50 border border-[var(--color-border)] rounded-xl p-3">
                {bi('سيظهر الآيبان هنا بمجرد اعتماده من مالك المنصة.', 'Official IBAN will appear here once configured by platform admins.')}
              </p>
            )}

            {transferError && (
              <p
                role="alert"
                className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300"
              >
                {transferError}
              </p>
            )}

            <div className="space-y-3">
              <div>
                <label
                  htmlFor="dash-transfer-ref"
                  className="block text-xs font-semibold text-[var(--color-ink)] mb-1"
                >
                  {bi('رقم مرجع الحوالة', 'Transfer Reference Number')}
                </label>
                <input
                  id="dash-transfer-ref"
                  type="text"
                  value={transferReference}
                  onChange={(e) => setTransferReference(e.target.value)}
                  placeholder="TRF-77821"
                  className="w-full h-11 px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-green-ink)]"
                />
              </div>

              <div>
                <label
                  htmlFor="dash-transfer-payer"
                  className="block text-xs font-semibold text-[var(--color-ink)] mb-1"
                >
                  {bi('اسم المحوّل', 'Payer Name')}
                </label>
                <input
                  id="dash-transfer-payer"
                  type="text"
                  value={transferPayerName}
                  onChange={(e) => setTransferPayerName(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-green-ink)]"
                />
              </div>

              <div>
                <label
                  htmlFor="dash-transfer-amount"
                  className="block text-xs font-semibold text-[var(--color-ink)] mb-1"
                >
                  {bi('مبلغ الحوالة (ريال سعودي)', 'Transfer Amount (SAR)')}
                </label>
                <input
                  id="dash-transfer-amount"
                  type="number"
                  min={Math.max(1, transferRecord.commissionAmountSar || 1)}
                  step="any"
                  required
                  value={transferAmountInput}
                  onChange={(e) => setTransferAmountInput(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm font-bold text-[var(--color-ink)] tabular-nums focus:outline-none focus:border-[var(--color-green-ink)]"
                />
              </div>

              <ReceiptUploader
                value={transferReceiptMedia}
                onChange={setTransferReceiptMedia}
                disabled={transferBusy}
              />

              <div>
                <label
                  htmlFor="dash-transfer-note"
                  className="block text-xs font-semibold text-[var(--color-ink)] mb-1"
                >
                  {bi('ملاحظة إضافية (اختياري)', 'Additional Note (Optional)')}
                </label>
                <input
                  id="dash-transfer-note"
                  type="text"
                  value={transferNote}
                  onChange={(e) => setTransferNote(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-green-ink)]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--color-border)]">
              <button
                type="button"
                onClick={() => {
                  setTransferRecord(null);
                  setTransferReceiptMedia(null);
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--color-border)] text-xs font-semibold text-[var(--color-muted)] hover:bg-[var(--color-cream)] cursor-pointer"
              >
                {bi('إلغاء', 'Cancel')}
              </button>
              <button
                type="submit"
                disabled={transferBusy}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {transferBusy && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
                <span>{transferBusy ? bi('جاري الإرسال...', 'Submitting...') : bi('إرسال تأكيد الحوالة', 'Submit Transfer')}</span>
              </button>
            </div>
          </form>
        )}
      </Modal>
        </div>
      </div>
    </section>
  );
}

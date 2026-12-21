import { useCallback, useEffect, useMemo, useState } from 'react';
import { BrandLogo } from '../../BrandLogo';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Crown,
  FileText,
  GitFork,
  Globe,
  HelpCircle,
  History,
  LayoutGrid,
  LogOut,
  Mail,
  Menu,
  MessageSquare,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Store,
  User as UserIcon,
  UserCog,
  Users,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import type {
  AdminCommentItem,
  AdminInquiryItem,
  AdminOverviewStats,
  AdminReportItem,
  AdminSection,
  AdminUserSummary,
  AuditLog,
  Breed,
  Category,
  FAQ,
  IndicativePrice,
  InquiryStatus,
  Listing,
  Region,
  SellerProfile,
  SellerVerificationStatus,
  User,
  UserRole,
} from '../../../types/marketplace';
import type { CommissionAdminSummary, CommissionRecord } from '../../../lib/commission';
import { api } from '../../../lib/api';
import { formatPriceSar, formatRelativeArabicTime } from '../../../lib/format';
import { Modal } from '../../Modal';
import {
  AdminKpiCard,
  AdminPaginationFooter,
  useDebouncedValue,
  userRoleLabel,
} from '../AdminShared';
import { AdminOverviewAnalytics } from './AdminOverviewAnalytics';
import { AdminDailyPriorities } from './AdminDailyPriorities';
import { AdminNotificationBell, type AdminNotificationItem } from './AdminNotificationBell';
import { AdminAuditSection } from '../AdminAuditSection';
import { AdminCatalogSection } from '../AdminCatalogSection';
import { AdminCommissionsSection } from '../AdminCommissionsSection';
import { AdminSubscriptionPlansSection } from '../AdminSubscriptionPlansSection';
import { AdminContentSection } from '../AdminContentSection';
import { CmsAdminHub } from '../cms/CmsAdminHub';
import { AdminInquiriesSection } from '../AdminInquiriesSection';
import { NewsletterCampaignsSection } from './NewsletterCampaignsSection';
import { AdminEnterpriseHub } from '../enterprise/AdminEnterpriseHub';
import { AdminListingsSection } from '../AdminListingsSection';
import { AdminAiCommandCenterSection } from '../AdminAiCommandCenterSection';
import { AdminIntelligentReportsSection } from '../AdminIntelligentReportsSection';
import { AdminMonitoringSection } from '../AdminMonitoringSection';
import { AdminDecisionIntelligenceSection } from '../AdminDecisionIntelligenceSection';

interface MaraiAdminShellProps {
  activeSection: AdminSection;
  onSectionChange: (section: AdminSection) => void;
  currentUser: User;
  allListings: Listing[];
  categories: Category[];
  breeds: Breed[];
  regions: Region[];
  sellers: SellerProfile[];
  adminSellers: AdminUserSummary[];
  auditLogs: AuditLog[];
  overview: AdminOverviewStats | null;
  adminUsers: AdminUserSummary[];
  adminReports: AdminReportItem[];
  adminInquiries: AdminInquiryItem[];
  commissions: CommissionRecord[];
  commissionSummary: CommissionAdminSummary | null;
  faqs: FAQ[];
  indicativePrices: IndicativePrice[];
  locale?: 'ar' | 'en';
  onLocaleChange?: (next: 'ar' | 'en') => void;
  onRefreshData?: () => Promise<void>;
  onNavigateAccount?: () => void;
  onNavigateMarketplace?: () => void;
  onLogout?: () => void;
  onSelectListing: (listing: Listing) => void;
  onApproveListing: (listingId: string) => Promise<void>;
  onRejectListing: (listingId: string, reason: string) => Promise<void>;
  onNotify?: (message: string) => void;
  onCreateBreed: (payload: {
    name: string;
    categoryId: string;
    origin: string;
    summary: string;
    avgWeightKg: string;
    priceRangeSar: string;
  }) => Promise<void>;
}

const NAV_ITEMS: Array<{
  id: AdminSection;
  labelAr: string;
  labelEn: string;
  groupAr: string;
  groupEn: string;
  icon: typeof LayoutGrid;
}> = [
  { id: 'overview', labelAr: 'النظرة العامة', labelEn: 'Overview', groupAr: 'العمليات الرئيسية', groupEn: 'CORE', icon: LayoutGrid },
  { id: 'listings', labelAr: 'الإعلانات والمراجعة', labelEn: 'Listings', groupAr: 'العمليات الرئيسية', groupEn: 'CORE', icon: ClipboardCheck },
  { id: 'catalog', labelAr: 'التصنيفات والسلالات', labelEn: 'Catalog', groupAr: 'العمليات الرئيسية', groupEn: 'CORE', icon: GitFork },
  { id: 'users', labelAr: 'المستخدمون والصلاحيات', labelEn: 'Users', groupAr: 'العمليات الرئيسية', groupEn: 'CORE', icon: Users },
  { id: 'verification', labelAr: 'توثيق المربين', labelEn: 'Verification', groupAr: 'الثقة والرقابة', groupEn: 'TRUST & SAFETY', icon: ShieldCheck },
  { id: 'moderation', labelAr: 'البلاغات والتعليقات', labelEn: 'Moderation', groupAr: 'الثقة والرقابة', groupEn: 'TRUST & SAFETY', icon: AlertTriangle },
  { id: 'commissions', labelAr: 'العمولات والحوالات', labelEn: 'Commissions', groupAr: 'المالية والمحتوى', groupEn: 'FINANCE & CONTENT', icon: Wallet },
  {
    id: 'subscription-plans',
    labelAr: 'باقات الاشتراك',
    labelEn: 'Subscription plans',
    groupAr: 'المالية والمحتوى',
    groupEn: 'FINANCE & CONTENT',
    icon: Crown,
  },
  { id: 'inquiries', labelAr: 'الرسائل والطلبات', labelEn: 'Inquiries', groupAr: 'المالية والمحتوى', groupEn: 'FINANCE & CONTENT', icon: Mail },
  {
    id: 'newsletter-campaigns',
    labelAr: 'النشرة البريدية والحملات',
    labelEn: 'Newsletter & Campaigns',
    groupAr: 'المالية والمحتوى',
    groupEn: 'FINANCE & CONTENT',
    icon: Mail,
  },
  { id: 'content', labelAr: 'الأسئلة الشائعة', labelEn: 'Content', groupAr: 'المالية والمحتوى', groupEn: 'FINANCE & CONTENT', icon: HelpCircle },
  {
    id: 'admin-access',
    labelAr: 'إدارة المشرفين والصلاحيات',
    labelEn: 'Administrators, Roles & Permissions',
    groupAr: 'النظام والهوية',
    groupEn: 'SYSTEM & IDENTITY',
    icon: UserCog,
  },
  { id: 'design', labelAr: 'التصميم وإدارة المحتوى', labelEn: 'Design & Content Management', groupAr: 'النظام والهوية', groupEn: 'SYSTEM & IDENTITY', icon: Palette },
  { id: 'audit', labelAr: 'سجل التدقيق والرقابة', labelEn: 'Audit logs', groupAr: 'النظام والهوية', groupEn: 'INTELLIGENCE & SYSTEM', icon: History },
  { id: 'ai-command', labelAr: 'مركز الذكاء الإداري', labelEn: 'AI Command', groupAr: 'النظام والهوية', groupEn: 'INTELLIGENCE & SYSTEM', icon: Sparkles },
  { id: 'intelligent-reports', labelAr: 'مركز التقارير الذكية', labelEn: 'Reports', groupAr: 'النظام والهوية', groupEn: 'INTELLIGENCE & SYSTEM', icon: FileText },
  { id: 'monitoring-risk', labelAr: 'مركز المراقبة والتنبيهات', labelEn: 'Monitoring', groupAr: 'النظام والهوية', groupEn: 'INTELLIGENCE & SYSTEM', icon: AlertTriangle },
  { id: 'decision-intelligence', labelAr: 'مركز دعم القرارات', labelEn: 'Decision intelligence', groupAr: 'النظام والهوية', groupEn: 'INTELLIGENCE & SYSTEM', icon: BarChart3 },
];

export function MaraiAdminShell({
  activeSection,
  onSectionChange,
  currentUser,
  allListings,
  categories,
  breeds,
  regions,
  sellers,
  adminSellers: propAdminSellers,
  auditLogs: propAuditLogs,
  overview,
  adminUsers: propAdminUsers,
  adminReports: propAdminReports,
  adminInquiries: propAdminInquiries,
  commissions: propCommissions,
  commissionSummary: propCommissionSummary,
  faqs,
  indicativePrices,
  locale: propLocale,
  onLocaleChange,
  onRefreshData,
  onNavigateAccount,
  onNavigateMarketplace,
  onLogout,
  onSelectListing,
  onApproveListing,
  onRejectListing,
  onNotify,
  onCreateBreed,
}: MaraiAdminShellProps) {
  const [internalLocale, setInternalLocale] = useState<'ar' | 'en'>(() => {
    if (typeof document !== 'undefined' && document.documentElement.lang === 'en') return 'en';
    return 'ar';
  });
  const activeLocale = propLocale ?? internalLocale;
  const isEn = activeLocale === 'en';
  const dir = isEn ? 'ltr' : 'rtl';
  const t = (ar: string, en: string) => (isEn ? en : ar);

  const toggleLocale = () => {
    const next = isEn ? 'ar' : 'en';
    if (onLocaleChange) {
      onLocaleChange(next);
    } else {
      setInternalLocale(next);
      document.documentElement.lang = next;
      document.documentElement.dir = next === 'en' ? 'ltr' : 'rtl';
    }
  };

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return typeof window !== 'undefined' && localStorage.getItem('mirbah_admin_sidebar_collapsed') === '1';
    } catch {
      return false;
    }
  });
  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('mirbah_admin_sidebar_collapsed', next ? '1' : '0');
      } catch {}
      return next;
    });
  };
  const [refreshing, setRefreshing] = useState(false);
  const [listingBusyId, setListingBusyId] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<Listing | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [overviewTab, setOverviewTab] = useState<'overview' | 'categories' | 'regions'>('overview');
  const [overviewPeriod, setOverviewPeriod] = useState<'7d' | '30d' | '90d' | 'all'>('all');

  // Users local management state
  const [users, setUsers] = useState<AdminUserSummary[]>(propAdminUsers);
  const [usersTotal, setUsersTotal] = useState(propAdminUsers.length);
  const [usersHasMore, setUsersHasMore] = useState(false);
  const [usersNextOffset, setUsersNextOffset] = useState<number | null>(null);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [loadingMoreUsers, setLoadingMoreUsers] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const debouncedUserSearch = useDebouncedValue(userSearch, 250);
  const [userRoleFilter, setUserRoleFilter] = useState('all');
  const [userStatusFilter, setUserStatusFilter] = useState('all');
  const [userBusyId, setUserBusyId] = useState<string | null>(null);

  // Seller verifications local management state
  const [verifSellers, setVerifSellers] = useState<AdminUserSummary[]>(propAdminSellers);
  const [verifTotal, setVerifTotal] = useState(propAdminSellers.length);
  const [verifHasMore, setVerifHasMore] = useState(false);
  const [verifNextOffset, setVerifNextOffset] = useState<number | null>(null);
  const [loadingVerifs, setLoadingVerifs] = useState(false);
  const [loadingMoreVerifs, setLoadingMoreVerifs] = useState(false);
  const [verifStatusFilter, setVerifStatusFilter] = useState<'all' | SellerVerificationStatus>('Pending');
  const [verifSearch, setVerifSearch] = useState('');
  const debouncedVerifSearch = useDebouncedValue(verifSearch, 250);
  const [verifBusyId, setVerifBusyId] = useState<string | null>(null);

  // Reports & comments state
  const [reports, setReports] = useState<AdminReportItem[]>(propAdminReports);
  const [reportsTotal, setReportsTotal] = useState(propAdminReports.length);
  const [reportsHasMore, setReportsHasMore] = useState(false);
  const [reportsNextOffset, setReportsNextOffset] = useState<number | null>(null);
  const [loadingReports, setLoadingReports] = useState(false);
  const [loadingMoreReports, setLoadingMoreReports] = useState(false);
  const [reportStatusFilter, setReportStatusFilter] = useState<'open' | 'resolved' | 'dismissed' | 'all'>('open');
  const [reportBusyId, setReportBusyId] = useState<string | null>(null);

  const [comments, setComments] = useState<AdminCommentItem[]>([]);
  const [commentsTotal, setCommentsTotal] = useState(0);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentSearch, setCommentSearch] = useState('');
  const debouncedCommentSearch = useDebouncedValue(commentSearch, 250);

  // Commissions state
  const [commSummary, setCommSummary] = useState<CommissionAdminSummary | null>(propCommissionSummary);
  const [commRecords, setCommRecords] = useState<CommissionRecord[]>(propCommissions);
  const [commTotal, setCommTotal] = useState(propCommissions.length);
  const [commHasMore, setCommHasMore] = useState(false);
  const [commNextOffset, setCommNextOffset] = useState<number | null>(null);
  const [loadingComm, setLoadingComm] = useState(false);
  const [loadingMoreComm, setLoadingMoreComm] = useState(false);
  const [commError, setCommError] = useState('');
  const [commStatusFilter, setCommStatusFilter] = useState('all');
  const [commKindFilter, setCommKindFilter] = useState('all');
  const [commSearch, setCommSearch] = useState('');
  const debouncedCommSearch = useDebouncedValue(commSearch, 250);
  const [rateInput, setRateInput] = useState('1');
  const [promoEnabledInput, setPromoEnabledInput] = useState(true);
  const [promoDaysInput, setPromoDaysInput] = useState('30');
  const [promoCountInput, setPromoCountInput] = useState('2');
  const [featuredPriceInput, setFeaturedPriceInput] = useState('35');
  const [bankNameInput, setBankNameInput] = useState('');
  const [accountHolderInput, setAccountHolderInput] = useState('');
  const [ibanInput, setIbanInput] = useState('');

  // Inquiries state
  const [inquiries, setInquiries] = useState<AdminInquiryItem[]>(propAdminInquiries);
  const [inquirySummary, setInquirySummary] = useState<{
    total: number;
    newCount: number;
    inProgressCount: number;
    resolvedCount: number;
  } | null>(null);
  const [inquiriesTotal, setInquiriesTotal] = useState(propAdminInquiries.length);
  const [inquiriesHasMore, setInquiriesHasMore] = useState(false);
  const [inquiriesNextOffset, setInquiriesNextOffset] = useState<number | null>(null);
  const [loadingInquiries, setLoadingInquiries] = useState(false);
  const [loadingMoreInquiries, setLoadingMoreInquiries] = useState(false);
  const [inquiriesError, setInquiriesError] = useState('');
  const [inquiryStatusFilter, setInquiryStatusFilter] = useState<'all' | InquiryStatus>('all');
  const [inquiryKindFilter, setInquiryKindFilter] = useState<'all' | 'contact' | 'service_request'>('all');
  const [inquirySearch, setInquirySearch] = useState('');
  const debouncedInquirySearch = useDebouncedValue(inquirySearch, 250);
  const [inquiryBusyRefId, setInquiryBusyRefId] = useState<string | null>(null);
  const [inquiryNoteDrafts, setInquiryNoteDrafts] = useState<Record<string, string>>({});

  // Audit state
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(propAuditLogs);
  const [auditTotal, setAuditTotal] = useState(propAuditLogs.length);
  const [auditHasMore, setAuditHasMore] = useState(false);
  const [auditNextOffset, setAuditNextOffset] = useState<number | null>(null);
  const [loadingAudit, setLoadingAudit] = useState(false);
  const [loadingMoreAudit, setLoadingMoreAudit] = useState(false);
  const [auditError, setAuditError] = useState('');
  const [auditTypeFilter, setAuditTypeFilter] = useState('all');
  const [auditSearch, setAuditSearch] = useState('');
  const debouncedAuditSearch = useDebouncedValue(auditSearch, 250);

  // Sync incoming initial props when parent refreshes
  useEffect(() => {
    if (propAdminUsers.length > 0 && users.length === 0) {
      setUsers(propAdminUsers);
      setUsersTotal(propAdminUsers.length);
    }
  }, [propAdminUsers, users.length]);

  useEffect(() => {
    if (propAdminSellers.length > 0 && verifSellers.length === 0) {
      setVerifSellers(propAdminSellers);
      setVerifTotal(propAdminSellers.length);
    }
  }, [propAdminSellers, verifSellers.length]);

  useEffect(() => {
    if (propAdminReports.length > 0 && reports.length === 0) {
      setReports(propAdminReports);
      setReportsTotal(propAdminReports.length);
    }
  }, [propAdminReports, reports.length]);

  useEffect(() => {
    if (propCommissions.length > 0 && commRecords.length === 0) {
      setCommRecords(propCommissions);
      setCommTotal(propCommissions.length);
    }
    if (propCommissionSummary && !commSummary) {
      setCommSummary(propCommissionSummary);
    }
  }, [propCommissions, propCommissionSummary, commRecords.length, commSummary]);

  useEffect(() => {
    if (propAdminInquiries.length > 0 && inquiries.length === 0) {
      setInquiries(propAdminInquiries);
      setInquiriesTotal(propAdminInquiries.length);
    }
  }, [propAdminInquiries, inquiries.length]);

  useEffect(() => {
    if (propAuditLogs.length > 0 && auditLogs.length === 0) {
      setAuditLogs(propAuditLogs);
      setAuditTotal(propAuditLogs.length);
    }
  }, [propAuditLogs, auditLogs.length]);

  const loadUsers = useCallback(
    async (offset = 0, append = false) => {
      if (append) setLoadingMoreUsers(true);
      else setLoadingUsers(true);
      try {
        const res = await api.getAdminUsers({
          q: debouncedUserSearch,
          role: userRoleFilter,
          status: userStatusFilter,
          limit: 20,
          offset,
        });
        setUsers((prev) =>
          append
            ? [...prev, ...res.users.filter((u) => !prev.some((p) => p.id === u.id))]
            : res.users
        );
        setUsersTotal(res.totalCount ?? res.users.length);
        setUsersHasMore(Boolean(res.hasMore));
        setUsersNextOffset(res.nextOffset ?? null);
      } catch (err: any) {
        onNotify?.(err?.message || t('تعذر تحميل المستخدمين', 'Failed to load users'));
      } finally {
        setLoadingUsers(false);
        setLoadingMoreUsers(false);
      }
    },
    [debouncedUserSearch, userRoleFilter, userStatusFilter, onNotify]
  );

  const loadVerifs = useCallback(
    async (offset = 0, append = false) => {
      if (append) setLoadingMoreVerifs(true);
      else setLoadingVerifs(true);
      try {
        const res = await api.getAdminSellers({
          status: verifStatusFilter,
          q: debouncedVerifSearch,
          limit: 20,
          offset,
        });
        setVerifSellers((prev) =>
          append
            ? [...prev, ...res.sellers.filter((s) => !prev.some((p) => p.id === s.id))]
            : res.sellers
        );
        setVerifTotal(res.totalCount ?? res.sellers.length);
        setVerifHasMore(Boolean(res.hasMore));
        setVerifNextOffset(res.nextOffset ?? null);
      } catch (err: any) {
        onNotify?.(err?.message || t('تعذر تحميل طلبات التوثيق', 'Failed to load verifications'));
      } finally {
        setLoadingVerifs(false);
        setLoadingMoreVerifs(false);
      }
    },
    [verifStatusFilter, debouncedVerifSearch, onNotify]
  );

  const loadReports = useCallback(
    async (offset = 0, append = false) => {
      if (append) setLoadingMoreReports(true);
      else setLoadingReports(true);
      try {
        const res = await api.getAdminReports({
          status: reportStatusFilter,
          q: '',
          limit: 20,
          offset,
        });
        setReports((prev) =>
          append
            ? [...prev, ...res.reports.filter((r) => !prev.some((p) => p.id === r.id))]
            : res.reports
        );
        setReportsTotal(res.totalCount ?? res.reports.length);
        setReportsHasMore(Boolean(res.hasMore));
        setReportsNextOffset(res.nextOffset ?? null);
      } catch (err: any) {
        onNotify?.(err?.message || t('تعذر تحميل البلاغات', 'Failed to load reports'));
      } finally {
        setLoadingReports(false);
        setLoadingMoreReports(false);
      }
    },
    [reportStatusFilter, onNotify]
  );

  const loadComments = useCallback(async () => {
    setLoadingComments(true);
    try {
      const res = await api.getAdminComments({ q: debouncedCommentSearch, limit: 25, offset: 0 });
      setComments(res.comments);
      setCommentsTotal(res.totalCount ?? res.comments.length);
    } catch {
      // ignore silent failure
    } finally {
      setLoadingComments(false);
    }
  }, [debouncedCommentSearch]);

  const loadCommissions = useCallback(
    async (offset = 0, append = false, syncSettings = false) => {
      if (append) setLoadingMoreComm(true);
      else setLoadingComm(true);
      setCommError('');
      try {
        const res = await api.getAdminCommissions({
          status: commStatusFilter,
          kind: commKindFilter,
          q: debouncedCommSearch,
          limit: 20,
          offset,
        });
        setCommSummary(res.summary);
        if (syncSettings && res.settings) {
          setRateInput(String(res.settings.commissionRatePercent ?? 1));
          setPromoEnabledInput(Boolean(res.settings.promoEnabled));
          setPromoDaysInput(String(res.settings.promoFreeDays ?? 30));
          setPromoCountInput(String(res.settings.promoFreeListingsCount ?? 2));
          setFeaturedPriceInput(String(res.settings.featuredWeeklyPriceSar ?? 35));
          setBankNameInput(res.settings.bankName || '');
          setAccountHolderInput(res.settings.accountHolderName || '');
          setIbanInput(res.settings.iban || '');
        }
        setCommRecords((prev) =>
          append
            ? [...prev, ...res.records.filter((r) => !prev.some((p) => p.id === r.id))]
            : res.records
        );
        setCommTotal(res.totalCount ?? res.records.length);
        setCommHasMore(Boolean(res.hasMore));
        setCommNextOffset(res.nextOffset ?? null);
      } catch (err: any) {
        setCommError(err?.message || t('تعذر تحميل العمولات', 'Failed to load commissions'));
      } finally {
        setLoadingComm(false);
        setLoadingMoreComm(false);
      }
    },
    [commStatusFilter, commKindFilter, debouncedCommSearch]
  );

  const loadInquiries = useCallback(
    async (offset = 0, append = false) => {
      if (append) setLoadingMoreInquiries(true);
      else setLoadingInquiries(true);
      setInquiriesError('');
      try {
        const res = await api.getAdminInquiries({
          status: inquiryStatusFilter,
          kind: inquiryKindFilter,
          q: debouncedInquirySearch,
          limit: 25,
          offset,
        });
        setInquirySummary(res.summary);
        setInquiries((prev) =>
          append
            ? [
                ...prev,
                ...res.inquiries.filter((i) => !prev.some((p) => p.referenceId === i.referenceId)),
              ]
            : res.inquiries
        );
        setInquiriesTotal(res.totalCount ?? res.inquiries.length);
        setInquiriesHasMore(Boolean(res.hasMore));
        setInquiriesNextOffset(res.nextOffset ?? null);
      } catch (err: any) {
        setInquiriesError(err?.message || t('تعذر تحميل رسائل التواصل', 'Failed to load inquiries'));
      } finally {
        setLoadingInquiries(false);
        setLoadingMoreInquiries(false);
      }
    },
    [inquiryStatusFilter, inquiryKindFilter, debouncedInquirySearch]
  );

  const loadAuditLogs = useCallback(
    async (offset = 0, append = false) => {
      if (append) setLoadingMoreAudit(true);
      else setLoadingAudit(true);
      setAuditError('');
      try {
        const res = await api.getAdminAuditLogs({
          targetType: auditTypeFilter,
          q: debouncedAuditSearch,
          limit: 25,
          offset,
        });
        setAuditLogs((prev) =>
          append
            ? [...prev, ...res.auditLogs.filter((a) => !prev.some((p) => p.id === a.id))]
            : res.auditLogs
        );
        setAuditTotal(res.totalCount ?? res.auditLogs.length);
        setAuditHasMore(Boolean(res.hasMore));
        setAuditNextOffset(res.nextOffset ?? null);
      } catch (err: any) {
        setAuditError(err?.message || t('تعذر تحميل سجل التدقيق', 'Failed to load audit logs'));
      } finally {
        setLoadingAudit(false);
        setLoadingMoreAudit(false);
      }
    },
    [auditTypeFilter, debouncedAuditSearch]
  );

  useEffect(() => {
    if (activeSection === 'users') void loadUsers(0, false);
    if (activeSection === 'verification') void loadVerifs(0, false);
    if (activeSection === 'moderation') {
      void loadReports(0, false);
      void loadComments();
    }
    if (activeSection === 'commissions') void loadCommissions(0, false, true);
    if (activeSection === 'inquiries') void loadInquiries(0, false);
    if (activeSection === 'audit') void loadAuditLogs(0, false);
  }, [
    activeSection,
    loadUsers,
    loadVerifs,
    loadReports,
    loadComments,
    loadCommissions,
    loadInquiries,
    loadAuditLogs,
  ]);

  const handleGlobalRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      await Promise.all([
        onRefreshData?.(),
        loadUsers(0, false),
        loadVerifs(0, false),
        loadReports(0, false),
        loadCommissions(0, false, true),
        loadInquiries(0, false),
        loadAuditLogs(0, false),
      ]);
    } finally {
      setRefreshing(false);
    }
  };

  const handleApproveInline = async (listingId: string) => {
    setListingBusyId(listingId);
    try {
      await onApproveListing(listingId);
    } finally {
      setListingBusyId(null);
    }
  };

  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget || rejectReason.trim().length < 5) return;
    setListingBusyId(rejectTarget.id);
    try {
      await onRejectListing(rejectTarget.id, rejectReason.trim());
      setRejectTarget(null);
      setRejectReason('');
    } finally {
      setListingBusyId(null);
    }
  };

  const handleCreateSubCategory = async (payload: {
    name: string;
    parentId: string;
    description: string;
    keywords: string;
  }) => {
    await api.createSubCategory(payload);
    await onRefreshData?.();
    onNotify?.(`تمت إضافة الفئة الفرعية «${payload.name}»`);
  };

  const handleUpdateSubCategory = async (
    id: string,
    payload: { name: string; parentId: string; description: string; keywords: string }
  ) => {
    await api.updateSubCategory(id, payload);
    await onRefreshData?.();
    onNotify?.(`تم تحديث الفئة الفرعية «${payload.name}»`);
  };

  const handleDeleteSubCategory = async (id: string) => {
    await api.deleteSubCategory(id);
    await onRefreshData?.();
    onNotify?.('تم حذف الفئة الفرعية');
  };

  const handleAutoCategorize = async (payload?: { listingId?: string; subCategoryId?: string }) => {
    const res = await api.autoCategorizeListings(payload);
    await onRefreshData?.();
    onNotify?.(`تم تصنيف ${res.updatedCount} إعلان تلقائياً`);
  };

  const handleSuspendOrReactivate = async (user: AdminUserSummary) => {
    if (userBusyId) return;
    setUserBusyId(user.id);
    try {
      if (user.status === 'active') {
        await api.suspendUser(user.id, 'إيقاف إداري من لوحة التحكم');
        onNotify?.(t(`Account suspended: ${user.name}`, `تم إيقاف حساب ${user.name}`));
      } else {
        await api.reactivateUser(user.id, 'إعادة تفعيل من لوحة التحكم');
        onNotify?.(t(`Account reactivated: ${user.name}`, `تم إعادة تفعيل حساب ${user.name}`));
      }
      await loadUsers(0, false);
      await onRefreshData?.();
    } catch (err: any) {
      onNotify?.(err?.message || t('Failed to update account status', 'تعذر تحديث حالة الحساب'));
    } finally {
      setUserBusyId(null);
    }
  };

  const handleRoleChange = async (userId: string, role: UserRole) => {
    if (userBusyId) return;
    setUserBusyId(userId);
    try {
      await api.changeUserRole(userId, role);
      onNotify?.(t('User role updated.', 'تم تحديث صلاحية المستخدم بنجاح'));
      await loadUsers(0, false);
      await onRefreshData?.();
    } catch (err: any) {
      onNotify?.(err?.message || t('Failed to update role', 'تعذر تغيير الصلاحية'));
    } finally {
      setUserBusyId(null);
    }
  };

  const handleReviewSellerVerif = async (
    userId: string,
    status: SellerVerificationStatus,
    reason?: string
  ) => {
    if (verifBusyId) return;
    setVerifBusyId(userId);
    try {
      await api.reviewSellerVerification(userId, status, reason);
      onNotify?.(
        status === 'Verified'
          ? t('Breeder verified successfully.', 'تم توثيق حساب المربي بنجاح')
          : t('Verification status updated.', 'تم تحديث حالة التوثيق')
      );
      await loadVerifs(0, false);
      await onRefreshData?.();
    } catch (err: any) {
      onNotify?.(err?.message || t('Failed to update verification', 'تعذر تحديث حالة التوثيق'));
    } finally {
      setVerifBusyId(null);
    }
  };

  const handleResolveReport = async (reportId: string, status: 'resolved' | 'dismissed') => {
    if (reportBusyId) return;
    setReportBusyId(reportId);
    try {
      await api.resolveReport(
        reportId,
        status,
        status === 'resolved' ? 'تمت المعالجة الإدارية' : 'تم رفض البلاغ بعد المراجعة'
      );
      onNotify?.(
        status === 'resolved'
          ? t('Report marked as resolved.', 'تم إغلاق البلاغ كـ معالج')
          : t('Report dismissed.', 'تم تجاهل البلاغ')
      );
      await loadReports(0, false);
      await onRefreshData?.();
    } catch (err: any) {
      onNotify?.(err?.message || t('Failed to resolve report', 'تعذر تحديث البلاغ'));
    } finally {
      setReportBusyId(null);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    try {
      await api.deleteListingComment(commentId, 'حذف إداري للمخالفة');
      onNotify?.(t('Comment removed.', 'تم حذف التعليق بنجاح'));
      await loadComments();
    } catch (err: any) {
      onNotify?.(err?.message || t('Failed to delete comment', 'تعذر حذف التعليق'));
    }
  };

  const pendingListings = useMemo(
    () => allListings.filter((l) => l.status === 'Pending'),
    [allListings]
  );

  // Real timestamp filtering for Overview reporting-period selector (no fabricated figures)
  const periodCutoffMs = useMemo(() => {
    if (overviewPeriod === 'all') return null;
    const days = overviewPeriod === '7d' ? 7 : overviewPeriod === '30d' ? 30 : 90;
    return Date.now() - days * 24 * 60 * 60 * 1000;
  }, [overviewPeriod]);

  const isWithinPeriod = useCallback(
    (iso?: string | null) => {
      if (periodCutoffMs === null) return true;
      if (!iso) return false;
      const ms = new Date(iso).getTime();
      return !Number.isNaN(ms) && ms >= periodCutoffMs;
    },
    [periodCutoffMs]
  );

  const periodListings = useMemo(
    () => (periodCutoffMs === null ? allListings : allListings.filter((l) => isWithinPeriod(l.createdAt))),
    [allListings, periodCutoffMs, isWithinPeriod]
  );

  const periodCommissions = useMemo(
    () => (periodCutoffMs === null ? commRecords : commRecords.filter((c) => isWithinPeriod(c.createdAt))),
    [commRecords, periodCutoffMs, isWithinPeriod]
  );

  const periodApprovedCommSar = useMemo(
    () =>
      periodCutoffMs === null
        ? commSummary?.totalApprovedSar ??
          commRecords.filter((r) => r.status === 'approved').reduce((s, r) => s + (Number(r.commissionAmountSar) || 0), 0)
        : periodCommissions
            .filter((r) => r.status === 'approved')
            .reduce((s, r) => s + (Number(r.commissionAmountSar) || 0), 0),
    [periodCutoffMs, commSummary?.totalApprovedSar, commRecords, periodCommissions]
  );

  const periodPendingCommCount = useMemo(
    () => periodCommissions.filter((r) => r.status === 'pending_review').length,
    [periodCommissions]
  );

  const periodPublishedListings = useMemo(
    () => periodListings.filter((l) => l.status === 'Published').length,
    [periodListings]
  );

  const periodPublishedShare =
    periodListings.length > 0 ? Math.round((periodPublishedListings / periodListings.length) * 100) : undefined;

  const verifiedSellerCount =
    overview?.verifiedSellers ?? sellers.filter((s) => s.verificationStatus === 'Verified').length;

  // Real sparkline arrays built ONLY when >= 2 real date buckets exist
  const realCommSparkline = useMemo(() => {
    const byDay = new Map<string, number>();
    for (const c of periodCommissions) {
      if (!c.createdAt) continue;
      const key = c.createdAt.slice(0, 10);
      byDay.set(key, (byDay.get(key) || 0) + (Number(c.commissionAmountSar) || 0));
    }
    const vals = Array.from(byDay.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map((e) => e[1]);
    return vals.length >= 2 ? vals : undefined;
  }, [periodCommissions]);

  const realListingsSparkline = useMemo(() => {
    const byDay = new Map<string, number>();
    for (const l of periodListings) {
      if (!l.createdAt) continue;
      const key = l.createdAt.slice(0, 10);
      byDay.set(key, (byDay.get(key) || 0) + 1);
    }
    const vals = Array.from(byDay.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map((e) => e[1]);
    return vals.length >= 2 ? vals : undefined;
  }, [periodListings]);

  const periodLabelText =
    overviewPeriod === '7d'
      ? t('آخر 7 أيام', 'Last 7 days')
      : overviewPeriod === '30d'
      ? t('آخر 30 يوماً', 'Last 30 days')
      : overviewPeriod === '90d'
      ? t('آخر 90 يوماً', 'Last 90 days')
      : t('كامل السجل', 'All time');

  const pendingVerifCount =
    overview?.pendingSellers ??
    verifSellers.filter((s) => s.verificationStatus === 'Pending').length;
  const openReportsCount =
    overview?.openReports ?? reports.filter((r) => r.status === 'open').length;
  const pendingCommTotalCount =
    commSummary?.pendingReviewCount ??
    commRecords.filter((r) => r.status === 'pending_review').length;

  const notificationItems: AdminNotificationItem[] = useMemo(
    () => [
      {
        id: 'pending-listings',
        section: 'listings',
        titleAr: 'إعلانات بانتظار الاعتماد',
        titleEn: 'Listings awaiting review',
        metaAr: 'مراجعة ونشر',
        metaEn: 'Review queue',
        count: pendingListings.length,
        tone: 'green',
      },
      {
        id: 'pending-verifications',
        section: 'verification',
        titleAr: 'طلبات توثيق المربين',
        titleEn: 'Breeder verifications',
        metaAr: 'بانتظار القرار',
        metaEn: 'Pending decision',
        count: pendingVerifCount,
        tone: 'gold',
      },
      {
        id: 'pending-commissions',
        section: 'commissions',
        titleAr: 'حوالات عمولة قيد المطابقة',
        titleEn: 'Transfers to reconcile',
        metaAr: 'التحقق البنكي (1%)',
        metaEn: '1% bank confirmation',
        count: pendingCommTotalCount,
        tone: 'warn',
      },
      {
        id: 'open-reports',
        section: 'moderation',
        titleAr: 'بلاغات الرقابة المفتوحة',
        titleEn: 'Open moderation reports',
        metaAr: 'تتطلب متابعة',
        metaEn: 'Needs review',
        count: openReportsCount,
        tone: 'neg',
      },
    ],
    [pendingListings.length, pendingVerifCount, pendingCommTotalCount, openReportsCount]
  );

  const adminInitials = useMemo(() => {
    const parts = (currentUser.name || 'M').trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return (parts[0] || 'M').slice(0, 2).toUpperCase();
  }, [currentUser.name]);

  const badgeCount = (id: AdminSection): number => {
    if (id === 'listings') return pendingListings.length;
    if (id === 'verification') return pendingVerifCount;
    if (id === 'moderation') return openReportsCount;
    if (id === 'inquiries') return inquirySummary?.newCount ?? 0;
    return 0;
  };

  const activeNavMeta = NAV_ITEMS.find((item) => item.id === activeSection) || NAV_ITEMS[0];
  const groups = Array.from(new Set(NAV_ITEMS.map((i) => (isEn ? i.groupEn : i.groupAr))));
  const BreadcrumbArrow = isEn ? ChevronRight : ChevronLeft;
  const CollapseIcon = sidebarCollapsed ? PanelLeftOpen : PanelLeftClose;

  const drawerSlideClosed = isEn ? '-translate-x-full' : 'translate-x-full';
  const drawerSide = isEn ? 'left-0 border-r' : 'right-0 border-l';

  return (
    <div
      dir={dir}
      data-mirbah-admin="true"
      className="flex h-full min-h-0 w-full flex-1 overflow-hidden bg-[var(--color-canvas)] text-[var(--color-ink)]"
    >
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[1px] lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Collapsible Compact Enterprise Sidebar (252px expanded / 64px collapsed) */}
      <aside
        data-collapsed={sidebarCollapsed ? 'true' : 'false'}
        className={`fixed inset-y-0 ${drawerSide} z-50 flex h-dvh max-h-dvh shrink-0 flex-col justify-between bg-[var(--color-sidebar)] border-[var(--color-sidebar-border)] transition-all duration-200 lg:static lg:z-auto lg:h-full lg:max-h-full lg:translate-x-0 ${
          sidebarCollapsed ? 'w-[252px] lg:w-[64px]' : 'w-[252px]'
        } ${mobileMenuOpen ? 'translate-x-0' : drawerSlideClosed}`}
        aria-label={t('قائمة لوحة الإدارة', 'Admin navigation')}
      >
        <div className="flex min-h-0 flex-1 flex-col pt-3">
          {/* Brand row — logo only (single collapse control lives below) */}
          <div
            className={`mb-1 flex shrink-0 items-center ${
              sidebarCollapsed ? 'lg:justify-center px-2.5 justify-between px-3.5' : 'justify-between px-3.5'
            }`}
          >
            <button
              type="button"
              onClick={() => {
                onSectionChange('overview');
                setMobileMenuOpen(false);
              }}
              className={`flex items-center cursor-pointer min-w-0 ${sidebarCollapsed ? 'lg:mx-auto' : ''}`}
              title={t('رِفاد — النظرة العامة', 'RIFAD — Overview')}
              aria-label={t('رِفاد — النظرة العامة', 'RIFAD — Overview')}
            >
              <span
                className={`inline-flex shrink-0 items-center justify-center ${
                  sidebarCollapsed ? 'h-8 w-8 lg:h-8 lg:w-8' : 'h-8 w-[min(100%,132px)]'
                }`}
              >
                <BrandLogo
                  variant={sidebarCollapsed ? 'icon' : 'footer'}
                  surface="auto"
                  loading="eager"
                  decorative={false}
                  className={
                    sidebarCollapsed
                      ? 'h-full w-full object-contain'
                      : 'h-auto w-full max-h-8 object-contain'
                  }
                />
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label={t('إغلاق القائمة', 'Close navigation')}
              className="lg:hidden h-10 w-10 rounded-lg flex items-center justify-center text-[var(--color-muted)] hover:bg-[var(--color-cream)] cursor-pointer shrink-0"
            >
              <X size={15} />
            </button>
          </div>

          <div className={`hidden lg:flex justify-center mb-2 shrink-0 px-2 ${sidebarCollapsed ? '' : 'px-3'}`}>
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label={sidebarCollapsed ? t('توسيع القائمة الجانبية', 'Expand sidebar') : t('طي القائمة الجانبية', 'Collapse sidebar')}
              title={sidebarCollapsed ? t('توسيع القائمة', 'Expand') : t('طي القائمة', 'Collapse')}
              data-testid="admin-sidebar-collapse-toggle"
              className="h-7 w-7 rounded-md flex items-center justify-center text-[var(--color-subtle)] hover:text-[var(--color-ink)] hover:bg-[var(--color-cream)] cursor-pointer border border-transparent hover:border-[var(--color-brand-gold,#C79A54)]/35"
            >
              <CollapseIcon size={14} aria-hidden="true" />
            </button>
          </div>

          {/* Subtle Workspace Label */}
          <div
            className={`mx-2.5 mb-2.5 rounded-md border border-[var(--color-border)] bg-[var(--color-canvas)] px-2.5 py-1.5 shrink-0 ${
              sidebarCollapsed ? 'lg:hidden' : ''
            }`}
          >
            <p className="text-[11.5px] font-semibold text-[var(--color-ink)] truncate leading-tight">
              {t('إدارة سوق رِفاد', 'RIFAD Admin')}
            </p>
            <p className="text-[10px] text-[var(--color-subtle)] truncate">
              {t('13 وحدة تشغيلية · عمولة 1%', '13 modules · 1% fee ledger')}
            </p>
          </div>

          {/* Compact Grouped Navigation (slightly tighter rhythm) */}
          <nav className={`flex-1 overflow-y-auto pb-2.5 souq-thin-scrollbar ${sidebarCollapsed ? 'px-2 space-y-2' : 'px-2.5 space-y-2'}`}>
            {groups.map((group) => {
              const items = NAV_ITEMS.filter((item) => (isEn ? item.groupEn : item.groupAr) === group);
              return (
                <div key={group} className="space-y-px">
                  <p
                    className={`px-2 pb-0.5 text-[9.5px] font-bold tracking-[0.06em] uppercase text-[var(--color-subtle)] ${
                      sidebarCollapsed ? 'lg:hidden' : ''
                    }`}
                  >
                    {group}
                  </p>
                  {items.map((item) => {
                    const Icon = item.icon;
                    const active = activeSection === item.id;
                    const badge = badgeCount(item.id);
                    const label = isEn ? item.labelEn : item.labelAr;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        title={label}
                        onClick={() => {
                          onSectionChange(item.id);
                          setMobileMenuOpen(false);
                        }}
                        className={`relative w-full flex items-center rounded-md text-[12px] cursor-pointer whitespace-nowrap ${
                          sidebarCollapsed ? 'lg:justify-center lg:px-0 lg:py-[6px] justify-between gap-2 px-2 py-[5px]' : 'justify-between gap-2 px-2 py-[5px]'
                        } ${
                          active
                            ? 'bg-[var(--color-sidebar-active)] text-[var(--color-green)] font-semibold'
                            : 'text-[var(--color-muted)] hover:bg-[var(--color-cream)] hover:text-[var(--color-ink)] font-medium'
                        }`}
                      >
                        <span className={`flex items-center gap-2 min-w-0 ${sidebarCollapsed ? 'lg:gap-0' : ''}`}>
                          <Icon
                            size={14}
                            className={`shrink-0 ${active ? 'text-[var(--color-green)]' : 'text-[var(--color-subtle)]'}`}
                            aria-hidden="true"
                          />
                          <span className={`truncate ${sidebarCollapsed ? 'lg:hidden' : ''}`}>{label}</span>
                        </span>
                        {badge > 0 && (
                          <span
                            className={`shrink-0 min-w-[18px] h-[16px] px-1 rounded-full text-[10px] font-semibold inline-flex items-center justify-center tabular-nums ${
                              active
                                ? 'bg-[var(--color-green)]/12 text-[var(--color-green)]'
                                : 'bg-[var(--color-cream)] text-[var(--color-muted)]'
                            } ${sidebarCollapsed ? 'lg:hidden' : ''}`}
                          >
                            {badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </nav>
        </div>

        {/* Elegant Administrator Profile Area + Compact Workspace Actions */}
        <div className="border-t border-[var(--color-sidebar-border)] p-2 space-y-1.5 shrink-0">
          <div
            className={`flex items-center gap-2 rounded-md bg-[var(--color-canvas)] border border-[var(--color-border)] ${
              sidebarCollapsed ? 'lg:justify-center lg:p-1.5 px-2 py-1.5' : 'px-2 py-1.5'
            }`}
            title={`${currentUser.name} · ${userRoleLabel(currentUser.role, isEn)}`}
          >
            <span
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[var(--color-green)] text-[10.5px] font-bold text-white ring-1 ring-[var(--color-gold)]/45"
              aria-hidden="true"
            >
              {adminInitials}
            </span>
            <div className={`min-w-0 flex-1 ${sidebarCollapsed ? 'lg:hidden' : ''}`}>
              <p className="text-[11.5px] font-semibold text-[var(--color-ink)] truncate leading-tight">
                {currentUser.name}
              </p>
              <p className="text-[10px] text-[var(--color-muted)] truncate leading-tight mt-0.5">
                {userRoleLabel(currentUser.role, isEn)}
              </p>
            </div>
          </div>

          <div className={`space-y-px ${sidebarCollapsed ? 'lg:flex lg:flex-col lg:items-center' : ''}`}>
            {onNavigateMarketplace && (
              <button
                type="button"
                onClick={onNavigateMarketplace}
                title={t('العودة إلى السوق', 'Back to marketplace')}
                className={`w-full flex items-center gap-2 px-2 py-1 rounded-md text-[11.5px] font-medium text-[var(--color-muted)] hover:bg-[var(--color-cream)] hover:text-[var(--color-ink)] cursor-pointer ${
                  sidebarCollapsed ? 'lg:justify-center lg:px-0' : ''
                }`}
              >
                <Store size={13.5} aria-hidden="true" className="shrink-0" />
                <span className={`truncate ${sidebarCollapsed ? 'lg:hidden' : ''}`}>{t('العودة إلى السوق', 'Storefront')}</span>
              </button>
            )}
            {onNavigateAccount && (
              <button
                type="button"
                onClick={onNavigateAccount}
                title={t('حسابي الشخصي', 'My account')}
                className={`w-full flex items-center gap-2 px-2 py-1 rounded-md text-[11.5px] font-medium text-[var(--color-muted)] hover:bg-[var(--color-cream)] hover:text-[var(--color-ink)] cursor-pointer ${
                  sidebarCollapsed ? 'lg:justify-center lg:px-0' : ''
                }`}
              >
                <UserIcon size={13.5} aria-hidden="true" className="shrink-0" />
                <span className={`truncate ${sidebarCollapsed ? 'lg:hidden' : ''}`}>{t('حسابي الشخصي', 'My account')}</span>
              </button>
            )}
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                title={t('تسجيل الخروج', 'Sign out')}
                className={`w-full flex items-center gap-2 px-2 py-1 rounded-md text-[11.5px] font-medium text-[var(--admin-neg)] hover:bg-[var(--admin-neg-bg)] cursor-pointer ${
                  sidebarCollapsed ? 'lg:justify-center lg:px-0' : ''
                }`}
              >
                <LogOut size={13.5} aria-hidden="true" className="shrink-0" />
                <span className={`truncate ${sidebarCollapsed ? 'lg:hidden' : ''}`}>{t('تسجيل الخروج', 'Sign out')}</span>
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        {/* Crisp Compact 48px Top Bar */}
        <header className="z-30 h-12 shrink-0 bg-[var(--color-surface)] border-b border-[var(--color-border)] px-3.5 sm:px-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label={t('فتح قائمة الإدارة', 'Open navigation')}
              className="lg:hidden h-10 w-10 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] flex items-center justify-center cursor-pointer shrink-0"
            >
              <Menu size={15} />
            </button>
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[12px] min-w-0">
              <button
                type="button"
                onClick={() => onSectionChange('overview')}
                className="text-[var(--color-muted)] hover:text-[var(--color-ink)] whitespace-nowrap shrink-0 cursor-pointer hidden sm:inline"
              >
                {t('سوق رِفاد', 'RIFAD')}
              </button>
              <BreadcrumbArrow size={12} className="text-[var(--color-subtle)] shrink-0 hidden sm:inline" aria-hidden="true" />
              <span className="text-[var(--color-subtle)] whitespace-nowrap shrink-0 hidden md:inline">
                {isEn ? activeNavMeta.groupEn : activeNavMeta.groupAr}
              </span>
              <BreadcrumbArrow size={12} className="text-[var(--color-subtle)] shrink-0 hidden md:inline" aria-hidden="true" />
              <span className="font-semibold text-[var(--color-ink)] truncate">
                {isEn ? activeNavMeta.labelEn : activeNavMeta.labelAr}
              </span>
            </nav>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={toggleLocale}
              className="h-7 px-2 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-cream)] text-[11px] font-semibold text-[var(--color-ink)] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
              aria-label={t('تبديل اللغة إلى الإنجليزية', 'Switch language to Arabic')}
            >
              <Globe size={12} className="text-[var(--color-muted)]" aria-hidden="true" />
              <span>{isEn ? 'AR' : 'EN'}</span>
            </button>

            <AdminNotificationBell
              items={notificationItems}
              isEn={isEn}
              onSelectSection={(sec) => {
                onSectionChange(sec);
                setMobileMenuOpen(false);
              }}
            />

            <button
              type="button"
              onClick={handleGlobalRefresh}
              disabled={refreshing}
              title={t('تحديث البيانات', 'Refresh data')}
              aria-label={t('تحديث البيانات', 'Refresh data')}
              className="h-7 w-7 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-cream)] inline-flex items-center justify-center text-[var(--color-muted)] hover:text-[var(--color-ink)] cursor-pointer disabled:opacity-50 shrink-0"
            >
              <RefreshCw size={12} className={refreshing ? 'animate-spin' : ''} aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => onSectionChange('ai-command')}
              className="hidden sm:inline-flex h-7 px-2.5 rounded-md border border-[var(--color-gold)]/55 bg-[var(--color-gold-soft)] hover:bg-[#F3ECE0] text-[11.5px] font-semibold text-[var(--color-ink)] items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Sparkles size={12} className="text-[var(--color-gold-ink)]" aria-hidden="true" />
              <span>{t('اسأل رِفاد', 'Ask RIFAD')}</span>
            </button>

            <button
              type="button"
              onClick={() => onSectionChange('intelligent-reports')}
              className="h-7 px-2.5 rounded-md bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] text-white text-[11.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileText size={12} aria-hidden="true" />
              <span className="hidden xs:inline">{t('التقارير', 'Reports')}</span>
            </button>
          </div>
        </header>

        <div
          data-testid="marai-admin-main-scroll"
          className="marai-admin-main-scroll souq-thin-scrollbar min-h-0 w-full flex-1 overflow-x-hidden overflow-y-auto"
        >
          <div className="mx-auto w-full max-w-[1440px] p-3.5 sm:p-5 space-y-4">
            {/* Compact Overview Heading + Functional Period Selector + Tight Underline Tabs */}
            {activeSection === 'overview' && (
              <div className="space-y-3">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h1 className="text-[19px] sm:text-[21px] font-bold tracking-[-0.02em] text-[var(--color-ink)] leading-tight">
                        {t('النظرة العامة', 'Overview')}
                      </h1>
                      <p className="text-[11px] text-[var(--color-muted)] mt-0.5">
                        {t(
                          `إشراف ${currentUser.name} · الفترة: ${periodLabelText} · عمولات معتمدة إدارياً (1%)`,
                          `${currentUser.name} · Period: ${periodLabelText} · Admin-approved 1% commissions`
                        )}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {/* Functional Period Filter (filters real records by createdAt) */}
                      <div
                        className="inline-flex items-center rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] p-0.5"
                        role="group"
                        aria-label={t('الفترة الزمنية للتقارير', 'Reporting period')}
                      >
                        {(
                          [
                            { id: '7d', ar: '7 أيام', en: '7D' },
                            { id: '30d', ar: '30 يوماً', en: '30D' },
                            { id: '90d', ar: '90 يوماً', en: '90D' },
                            { id: 'all', ar: 'الكل', en: 'All' },
                          ] as const
                        ).map((p) => {
                          const active = overviewPeriod === p.id;
                          return (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => setOverviewPeriod(p.id)}
                              className={`h-6 px-2 rounded text-[11px] font-medium cursor-pointer whitespace-nowrap ${
                                active
                                  ? 'bg-[var(--color-green)] text-white'
                                  : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]'
                              }`}
                            >
                              {isEn ? p.en : p.ar}
                            </button>
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        onClick={() => onSectionChange('commissions')}
                        className="h-7 px-2.5 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-cream)] text-[11.5px] font-medium text-[var(--color-ink)] cursor-pointer whitespace-nowrap"
                      >
                        {t('العمولات (1%)', 'Commissions')}
                      </button>
                    </div>
                  </div>

                  {/* Tight Underline Sub-Navigation Tabs */}
                  <div className="flex items-center gap-4 border-b border-[var(--color-border)] overflow-x-auto no-scrollbar">
                    {(
                      [
                        { id: 'overview', ar: 'نظرة عامة', en: 'Overview' },
                        { id: 'categories', ar: 'التصنيفات والسلالات', en: 'Breeds & Categories' },
                        { id: 'regions', ar: 'المناطق والطوابير', en: 'Regions & Queues' },
                      ] as const
                    ).map((tab) => {
                      const active = overviewTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setOverviewTab(tab.id)}
                          className={`pb-1.5 text-[12px] whitespace-nowrap shrink-0 cursor-pointer border-b-2 transition-colors ${
                            active
                              ? 'border-[var(--color-green)] text-[var(--color-ink)] font-semibold'
                              : 'border-transparent text-[var(--color-muted)] hover:text-[var(--color-ink)] font-medium'
                          }`}
                        >
                          {isEn ? tab.en : tab.ar}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Compact 4-Column Enterprise KPI Strip (Real Data Only, Consistent Period Labels) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5 items-stretch">
                  <AdminKpiCard
                    label={t('عمولات معتمدة إدارياً (1%)', 'Approved commissions (1%)')}
                    value={formatPriceSar(periodApprovedCommSar, activeLocale)}
                    icon={Wallet}
                    iconTone="gold"
                    delta={
                      periodPendingCommCount > 0
                        ? t(`${periodPendingCommCount} للمطابقة`, `${periodPendingCommCount} to verify`)
                        : t('مطابقة مكتملة', 'Reconciled')
                    }
                    deltaDirection={periodPendingCommCount > 0 ? 'neutral' : 'up'}
                    sourceLabel={periodLabelText}
                    sparkline={realCommSparkline}
                  />
                  <AdminKpiCard
                    label={t('إجمالي الإعلانات', 'Total listings')}
                    value={overviewPeriod === 'all' ? overview?.totalListings ?? allListings.length : periodListings.length}
                    icon={ClipboardCheck}
                    iconTone="green"
                    delta={t(`${periodPublishedListings} منشور`, `${periodPublishedListings} published`)}
                    deltaDirection={periodPublishedListings > 0 ? 'up' : 'neutral'}
                    progressPct={periodPublishedShare}
                    progressCaption={periodPublishedShare !== undefined ? `${periodPublishedShare}%` : undefined}
                    sourceLabel={periodLabelText}
                    sparkline={realListingsSparkline}
                  />
                  <AdminKpiCard
                    label={t('إجمالي المستخدمين (الحالي)', 'Total users (current)')}
                    value={overview?.totalUsers ?? users.length}
                    icon={Users}
                    iconTone="green"
                    delta={t(`${verifiedSellerCount} مربي موثق`, `${verifiedSellerCount} verified`)}
                    deltaDirection={verifiedSellerCount > 0 ? 'up' : 'neutral'}
                    sourceLabel={t(
                      `${pendingVerifCount} قيد التوثيق`,
                      `${pendingVerifCount} awaiting`
                    )}
                  />
                  <AdminKpiCard
                    label={t('البلاغات المفتوحة (الحالي)', 'Open reports (current)')}
                    value={openReportsCount}
                    icon={AlertTriangle}
                    iconTone={openReportsCount > 0 ? 'warn' : 'neutral'}
                    delta={
                      openReportsCount > 0
                        ? t('يتطلب متابعة', 'Needs review')
                        : t('لا توجد بلاغات', 'All clear')
                    }
                    deltaDirection={openReportsCount > 0 ? 'down' : 'neutral'}
                    sourceLabel={t(
                      `${overview?.totalComments ?? 0} تعليق`,
                      `${overview?.totalComments ?? 0} comments`
                    )}
                  />
                </div>

                {/* Compact Modular Administrative Priorities Today */}
                <AdminDailyPriorities
                  isEn={isEn}
                  pendingListingsCount={pendingListings.length}
                  pendingVerificationsCount={pendingVerifCount}
                  pendingFinancialReviewsCount={pendingCommTotalCount}
                  openReportsCount={openReportsCount}
                  onNavigateSection={onSectionChange}
                />

                {/* Refined Analytics Charts + Category Breakdown + Regional Table */}
                <AdminOverviewAnalytics
                  isEn={isEn}
                  allListings={periodListings}
                  categories={categories}
                  breeds={breeds}
                  regions={regions}
                  sellers={sellers}
                  commissions={periodCommissions}
                  commissionSummary={commSummary}
                  overview={overview}
                  activeTab={overviewTab}
                  periodLabel={periodLabelText}
                />

                {/* Operational Queues: Pending Listings + Recent Audit Log */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                  <section className="mirbah-card p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--color-border)]">
                      <h2 className="text-[13px] font-semibold text-[var(--color-ink)]">
                        {t(
                          `إعلانات بانتظار الاعتماد (${pendingListings.length})`,
                          `Listings pending approval (${pendingListings.length})`
                        )}
                      </h2>
                      <button
                        type="button"
                        onClick={() => onSectionChange('listings')}
                        className="text-[12px] font-medium text-[var(--color-green)] hover:underline cursor-pointer whitespace-nowrap"
                      >
                        {t('عرض الكل', 'View all')}
                      </button>
                    </div>
                    {pendingListings.length === 0 ? (
                      <p className="text-[12px] text-[var(--color-subtle)] py-8 text-center">
                        {t('لا توجد إعلانات معلقة حالياً.', 'No pending listings in queue.')}
                      </p>
                    ) : (
                      <div className="divide-y divide-[var(--color-border)]">
                        {pendingListings.slice(0, 5).map((item) => (
                          <div
                            key={item.id}
                            className="py-2.5 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <p className="font-medium text-[13px] text-[var(--color-ink)] truncate">
                                {item.title}
                              </p>
                              <p className="text-[11.5px] text-[var(--color-subtle)] truncate tabular-nums mt-0.5">
                                {item.city} · {formatPriceSar(item.priceAmount, activeLocale)}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => onSelectListing(item)}
                                className="h-7 px-2.5 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-cream)] text-[11.5px] font-medium text-[var(--color-ink)] cursor-pointer whitespace-nowrap"
                              >
                                {t('معاينة', 'View')}
                              </button>
                              <button
                                type="button"
                                disabled={listingBusyId === item.id}
                                onClick={() => handleApproveInline(item.id)}
                                className="h-7 px-2.5 rounded-md bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] text-white text-[11.5px] font-medium disabled:opacity-50 cursor-pointer whitespace-nowrap"
                              >
                                {t('اعتماد', 'Approve')}
                              </button>
                              <button
                                type="button"
                                disabled={listingBusyId === item.id}
                                onClick={() => {
                                  setRejectTarget(item);
                                  setRejectReason('');
                                }}
                                className="h-7 px-2.5 rounded-md border border-[var(--admin-neg)]/30 bg-[var(--admin-neg-bg)] hover:opacity-90 text-[var(--admin-neg)] text-[11.5px] font-medium disabled:opacity-50 cursor-pointer whitespace-nowrap"
                              >
                                {t('رفض', 'Reject')}
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  <section className="mirbah-card p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--color-border)]">
                      <h2 className="text-[13px] font-semibold text-[var(--color-ink)]">
                        {t('أحدث إجراءات الرقابة', 'Recent audit activity')}
                      </h2>
                      <button
                        type="button"
                        onClick={() => onSectionChange('audit')}
                        className="text-[12px] font-medium text-[var(--color-green)] hover:underline cursor-pointer whitespace-nowrap"
                      >
                        {t('السجل الكامل', 'Full log')}
                      </button>
                    </div>
                    {auditLogs.length === 0 ? (
                      <p className="text-[12px] text-[var(--color-subtle)] py-8 text-center">
                        {t('لا توجد أحداث مسجلة بعد.', 'No audit events recorded yet.')}
                      </p>
                    ) : (
                      <div className="divide-y divide-[var(--color-border)]">
                        {auditLogs.slice(0, 5).map((entry) => (
                          <div
                            key={entry.id}
                            className="py-2.5 flex items-start justify-between gap-3 text-[12px]"
                          >
                            <div className="min-w-0">
                              <p className="font-medium text-[var(--color-ink)] truncate">
                                {entry.actorName}{' '}
                                <span className="text-[var(--color-subtle)] font-mono text-[11px]">
                                  · {entry.action}
                                </span>
                              </p>
                              {entry.note && (
                                <p className="text-[var(--color-muted)] text-[11.5px] mt-0.5 truncate">
                                  {entry.note}
                                </p>
                              )}
                            </div>
                            <span className="shrink-0 text-[11px] text-[var(--color-subtle)] tabular-nums">
                              {formatRelativeArabicTime(entry.createdAt, activeLocale)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                </div>
              </div>
            )}

            {/* Compact Non-Overview Section Title Strip */}
            {activeSection !== 'overview' &&
              activeSection !== 'ai-command' &&
              activeSection !== 'intelligent-reports' &&
              activeSection !== 'newsletter-campaigns' &&
              activeSection !== 'admin-access' && (
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h1 className="text-[18px] sm:text-[20px] font-bold tracking-[-0.02em] text-[var(--color-ink)] leading-tight">
                    {isEn ? activeNavMeta.labelEn : activeNavMeta.labelAr}
                  </h1>
                  <p className="text-[11.5px] text-[var(--color-muted)] mt-0.5">
                    {isEn ? activeNavMeta.groupEn : activeNavMeta.groupAr} · {t('إدارة رِفاد', 'RIFAD Admin')}
                  </p>
                </div>
              </div>
            )}

            {activeSection === 'listings' && (
              <AdminListingsSection
                allListings={allListings}
                categories={categories}
                breeds={breeds}
                regions={regions}
                sellers={sellers}
                listingBusyId={listingBusyId}
                isEn={isEn}
                onSelectListing={onSelectListing}
                onApproveListing={handleApproveInline}
                onOpenRejectListing={(item) => {
                  setRejectTarget(item);
                  setRejectReason('');
                }}
                onRefreshData={onRefreshData}
                onNotify={onNotify}
              />
            )}

            {activeSection === 'catalog' && (
              <div className="admin-surface-scope">
                <AdminCatalogSection
                  categories={categories}
                  breeds={breeds}
                  indicativePrices={indicativePrices}
                  onCreateBreed={onCreateBreed}
                  onCreateSubCategory={handleCreateSubCategory}
                  onUpdateSubCategory={handleUpdateSubCategory}
                  onDeleteSubCategory={handleDeleteSubCategory}
                  onAutoCategorizeListings={handleAutoCategorize}
                  onRefreshData={onRefreshData}
                  onNotify={onNotify}
                />
              </div>
            )}

            {activeSection === 'users' && (
              <div className="space-y-4">
                <div className="mirbah-card p-3.5 grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
                  <div className="md:col-span-6 relative">
                    <Search
                      size={14}
                      className="absolute start-3 top-1/2 -translate-y-1/2 text-[var(--color-subtle)] pointer-events-none"
                    />
                    <input
                      type="search"
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder={t('بحث بالاسم، رقم الجوال، أو البريد الإلكتروني...', 'Search by name, phone, or email...')}
                      className="w-full h-9 ps-9 pe-3 rounded-md border border-[var(--color-border)] bg-[var(--color-canvas)] text-[13px]"
                    />
                  </div>
                  <div className="md:col-span-3">
                    <select
                      value={userRoleFilter}
                      onChange={(e) => setUserRoleFilter(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-md border border-[var(--color-border)] bg-[var(--color-canvas)] text-[12.5px] font-medium"
                    >
                      <option value="all">{t('كل الأدوار', 'All roles')}</option>
                      <option value="seller">{t('البائعون والمربون', 'Breeders & Sellers')}</option>
                      <option value="buyer">{t('المشترون', 'Buyers')}</option>
                      <option value="admin">{t('المشرفون', 'Administrators')}</option>
                    </select>
                  </div>
                  <div className="md:col-span-3">
                    <select
                      value={userStatusFilter}
                      onChange={(e) => setUserStatusFilter(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-md border border-[var(--color-border)] bg-[var(--color-canvas)] text-[12.5px] font-medium"
                    >
                      <option value="all">{t('كل الحالات', 'All statuses')}</option>
                      <option value="active">{t('نشط', 'Active')}</option>
                      <option value="suspended">{t('موقوف', 'Suspended')}</option>
                    </select>
                  </div>
                </div>

                <div className="mirbah-card overflow-hidden">
                  {loadingUsers && users.length === 0 ? (
                    <p className="py-10 text-center text-[12.5px] text-[var(--color-muted)]">
                      {t('جاري تحميل المستخدمين...', 'Loading users...')}
                    </p>
                  ) : users.length === 0 ? (
                    <p className="py-10 text-center text-[12.5px] text-[var(--color-muted)]">
                      {t('لا توجد حسابات مطابقة.', 'No matching accounts found.')}
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="admin-table">
                        <thead>
                          <tr>
                            <th className="text-start">{t('المستخدم', 'USER')}</th>
                            <th className="text-start">{t('الدور', 'ROLE')}</th>
                            <th className="text-end">{t('الإعلانات', 'LISTINGS')}</th>
                            <th className="text-start">{t('الحالة', 'STATUS')}</th>
                            <th className="text-end">{t('إجراءات', 'ACTIONS')}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {users.map((u) => (
                            <tr key={u.id}>
                              <td>
                                <p className="font-semibold text-[var(--color-ink)]">{u.name}</p>
                                <p className="text-[11.5px] text-[var(--color-subtle)] tabular-nums">
                                  {u.phone || t('بدون جوال', 'No phone')} · {u.email || t('بدون بريد', 'No email')}
                                </p>
                              </td>
                              <td className="text-[var(--color-muted)] whitespace-nowrap">
                                {userRoleLabel(u.role, isEn)}
                              </td>
                              <td className="text-end tabular-nums text-[var(--color-muted)]">
                                {u.listingsCount}
                              </td>
                              <td className="whitespace-nowrap">
                                <span
                                  className={`text-[12px] font-medium ${
                                    u.status === 'active'
                                      ? 'text-[var(--admin-pos)]'
                                      : 'text-[var(--admin-neg)]'
                                  }`}
                                >
                                  {u.status === 'active' ? t('نشط', 'Active') : t('موقوف', 'Suspended')}
                                </span>
                              </td>
                              <td className="text-end whitespace-nowrap">
                                {u.id !== currentUser.id ? (
                                  <div className="inline-flex items-center gap-2">
                                    <select
                                      value={u.role}
                                      disabled={userBusyId === u.id}
                                      onChange={(e) => handleRoleChange(u.id, e.target.value as UserRole)}
                                      className="h-7 px-2 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] text-[11.5px] font-medium"
                                    >
                                      <option value="buyer">{t('مشتري', 'Buyer')}</option>
                                      <option value="seller">{t('بائع ومربي', 'Seller')}</option>
                                      <option value="admin">{t('مشرف', 'Admin')}</option>
                                    </select>
                                    <button
                                      type="button"
                                      disabled={userBusyId === u.id}
                                      onClick={() => handleSuspendOrReactivate(u)}
                                      className={`h-7 px-2.5 rounded-md text-[11.5px] font-medium cursor-pointer disabled:opacity-50 ${
                                        u.status === 'active'
                                          ? 'border border-[var(--admin-neg)]/30 bg-[var(--admin-neg-bg)] text-[var(--admin-neg)]'
                                          : 'bg-[var(--color-green)] text-white'
                                      }`}
                                    >
                                      {u.status === 'active' ? t('إيقاف', 'Suspend') : t('تفعيل', 'Reactivate')}
                                    </button>
                                  </div>
                                ) : (
                                  <span className="text-[11px] text-[var(--color-subtle)]">
                                    {t('أنت', 'Current')}
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  <div className="px-4 pb-3.5">
                    <AdminPaginationFooter
                      shownCount={users.length}
                      totalCount={usersTotal}
                      hasMore={usersHasMore}
                      loadingMore={loadingMoreUsers}
                      isEn={isEn}
                      onLoadMore={() => {
                        if (usersNextOffset !== null) void loadUsers(usersNextOffset, true);
                      }}
                      itemLabel={t('حساب', 'accounts')}
                    />
                  </div>
                </div>
              </div>
            )}

            {activeSection === 'verification' && (
              <div className="space-y-4">
                <div className="mirbah-card p-3.5 grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
                  <div className="md:col-span-8 relative">
                    <Search
                      size={14}
                      className="absolute start-3 top-1/2 -translate-y-1/2 text-[var(--color-subtle)] pointer-events-none"
                    />
                    <input
                      type="search"
                      value={verifSearch}
                      onChange={(e) => setVerifSearch(e.target.value)}
                      placeholder={t('بحث باسم المربي أو الجوال...', 'Search breeder name or phone...')}
                      className="w-full h-9 ps-9 pe-3 rounded-md border border-[var(--color-border)] bg-[var(--color-canvas)] text-[13px]"
                    />
                  </div>
                  <div className="md:col-span-4">
                    <select
                      value={verifStatusFilter}
                      onChange={(e) =>
                        setVerifStatusFilter(e.target.value as 'all' | SellerVerificationStatus)
                      }
                      className="w-full h-9 px-2.5 rounded-md border border-[var(--color-border)] bg-[var(--color-canvas)] text-[12.5px] font-medium"
                    >
                      <option value="Pending">{t('قيد المراجعة', 'Pending')}</option>
                      <option value="Verified">{t('موثق', 'Verified')}</option>
                      <option value="Rejected">{t('مرفوض', 'Rejected')}</option>
                      <option value="all">{t('الكل', 'All')}</option>
                    </select>
                  </div>
                </div>

                <div className="mirbah-card overflow-hidden">
                  {loadingVerifs && verifSellers.length === 0 ? (
                    <p className="py-10 text-center text-[12.5px] text-[var(--color-muted)]">
                      {t('جاري تحميل طلبات التوثيق...', 'Loading verification requests...')}
                    </p>
                  ) : verifSellers.length === 0 ? (
                    <p className="py-10 text-center text-[12.5px] text-[var(--color-muted)]">
                      {t('لا توجد طلبات توثيق مطابقة.', 'No matching verification requests.')}
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="admin-table">
                        <thead>
                          <tr>
                            <th className="text-start">{t('المربي', 'BREEDER')}</th>
                            <th className="text-start">{t('الجوال', 'PHONE')}</th>
                            <th className="text-end">{t('الإعلانات', 'LISTINGS')}</th>
                            <th className="text-start">{t('الحالة', 'STATUS')}</th>
                            <th className="text-end">{t('قرار التوثيق', 'DECISION')}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {verifSellers.map((s) => (
                            <tr key={s.id}>
                              <td className="font-semibold text-[var(--color-ink)]">{s.name}</td>
                              <td className="tabular-nums text-[var(--color-muted)]">{s.phone || '—'}</td>
                              <td className="text-end tabular-nums text-[var(--color-muted)]">{s.listingsCount}</td>
                              <td>
                                <span
                                  className={`text-[12px] font-medium ${
                                    s.verificationStatus === 'Verified'
                                      ? 'text-[var(--admin-pos)]'
                                      : s.verificationStatus === 'Rejected'
                                      ? 'text-[var(--admin-neg)]'
                                      : 'text-[var(--admin-warn)]'
                                  }`}
                                >
                                  {s.verificationStatus || 'Pending'}
                                </span>
                              </td>
                              <td className="text-end whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={verifBusyId === s.id}
                                    onClick={() => handleReviewSellerVerif(s.id, 'Verified')}
                                    className="h-7 px-2.5 rounded-md bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] text-white text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                  >
                                    <CheckCircle2 size={12} aria-hidden="true" />
                                    <span>{t('اعتماد التوثيق', 'Approve')}</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={verifBusyId === s.id}
                                    onClick={() =>
                                      handleReviewSellerVerif(
                                        s.id,
                                        'Rejected',
                                        'يرجى استكمال بيانات المربي قبل التوثيق'
                                      )
                                    }
                                    className="h-7 px-2.5 rounded-md border border-[var(--admin-neg)]/30 bg-[var(--admin-neg-bg)] text-[var(--admin-neg)] text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                  >
                                    <XCircle size={12} aria-hidden="true" />
                                    <span>{t('رفض', 'Reject')}</span>
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  <div className="px-4 pb-3.5">
                    <AdminPaginationFooter
                      shownCount={verifSellers.length}
                      totalCount={verifTotal}
                      hasMore={verifHasMore}
                      loadingMore={loadingMoreVerifs}
                      isEn={isEn}
                      onLoadMore={() => {
                        if (verifNextOffset !== null) void loadVerifs(verifNextOffset, true);
                      }}
                      itemLabel={t('طلب توثيق', 'requests')}
                    />
                  </div>
                </div>
              </div>
            )}

            {activeSection === 'moderation' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
                <section className="mirbah-card p-5 space-y-3 flex flex-col">
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[var(--color-border)]">
                    <h2 className="text-[14px] font-semibold text-[var(--color-ink)]">
                      {t('البلاغات المفتوحة', 'Reports queue')}
                    </h2>
                    <select
                      value={reportStatusFilter}
                      onChange={(e) => setReportStatusFilter(e.target.value as any)}
                      className="h-8 px-2.5 rounded-md border border-[var(--color-border)] bg-[var(--color-canvas)] text-[12px] font-medium"
                    >
                      <option value="open">{t('مفتوح', 'Open')}</option>
                      <option value="resolved">{t('تمت المعالجة', 'Resolved')}</option>
                      <option value="dismissed">{t('مرفوض', 'Dismissed')}</option>
                      <option value="all">{t('الكل', 'All')}</option>
                    </select>
                  </div>

                  {loadingReports && reports.length === 0 ? (
                    <p className="py-8 text-center text-[12px] text-[var(--color-muted)]">
                      {t('جاري التحميل...', 'Loading...')}
                    </p>
                  ) : reports.length === 0 ? (
                    <p className="py-8 text-center text-[12px] text-[var(--color-muted)]">
                      {t('لا توجد بلاغات مطابقة.', 'No matching reports.')}
                    </p>
                  ) : (
                    <div className="divide-y divide-[var(--color-border)] flex-1">
                      {reports.map((rep) => (
                        <div key={rep.id} className="py-3 space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-[12.5px]">
                            <span className="font-semibold text-[var(--color-ink)] truncate">
                              {rep.listingTitle}
                            </span>
                            <span className="text-[11px] text-[var(--color-subtle)] shrink-0 tabular-nums">
                              {formatRelativeArabicTime(rep.createdAt, activeLocale)}
                            </span>
                          </div>
                          <p className="text-[12px] font-medium text-[var(--admin-neg)]">
                            {t('السبب:', 'Reason:')} {rep.reason}
                          </p>
                          {rep.details && (
                            <p className="text-[12px] text-[var(--color-muted)] leading-relaxed">
                              {rep.details}
                            </p>
                          )}
                          {rep.status === 'open' && (
                            <div className="flex items-center gap-1.5 pt-1.5">
                              <button
                                type="button"
                                disabled={reportBusyId === rep.id}
                                onClick={() => handleResolveReport(rep.id, 'resolved')}
                                className="h-7 px-2.5 rounded-md bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] text-white text-[11.5px] font-medium cursor-pointer disabled:opacity-50"
                              >
                                {t('تمت المعالجة', 'Resolve')}
                              </button>
                              <button
                                type="button"
                                disabled={reportBusyId === rep.id}
                                onClick={() => handleResolveReport(rep.id, 'dismissed')}
                                className="h-7 px-2.5 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-cream)] text-[11.5px] font-medium cursor-pointer disabled:opacity-50"
                              >
                                {t('تجاهل', 'Dismiss')}
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  <AdminPaginationFooter
                    shownCount={reports.length}
                    totalCount={reportsTotal}
                    hasMore={reportsHasMore}
                    loadingMore={loadingMoreReports}
                    isEn={isEn}
                    onLoadMore={() => {
                      if (reportsNextOffset !== null) void loadReports(reportsNextOffset, true);
                    }}
                    itemLabel={t('بلاغ', 'reports')}
                  />
                </section>

                <section className="mirbah-card p-5 space-y-3 flex flex-col">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[var(--color-border)]">
                    <h2 className="text-[14px] font-semibold text-[var(--color-ink)] inline-flex items-center gap-1.5">
                      <MessageSquare size={15} className="text-[var(--color-subtle)]" aria-hidden="true" />
                      <span>
                        {t(`مراقبة التعليقات (${commentsTotal})`, `Comments feed (${commentsTotal})`)}
                      </span>
                    </h2>
                    <input
                      type="search"
                      value={commentSearch}
                      onChange={(e) => setCommentSearch(e.target.value)}
                      placeholder={t('بحث في التعليقات...', 'Search comments...')}
                      className="h-8 px-2.5 rounded-md border border-[var(--color-border)] bg-[var(--color-canvas)] text-[12px]"
                    />
                  </div>
                  {loadingComments && comments.length === 0 ? (
                    <p className="py-8 text-center text-[12px] text-[var(--color-muted)]">
                      {t('جاري التحميل...', 'Loading...')}
                    </p>
                  ) : comments.length === 0 ? (
                    <p className="py-8 text-center text-[12px] text-[var(--color-muted)]">
                      {t('لا توجد تعليقات مطابقة.', 'No matching comments.')}
                    </p>
                  ) : (
                    <div className="divide-y divide-[var(--color-border)] max-h-[520px] overflow-y-auto souq-thin-scrollbar flex-1">
                      {comments.map((c) => (
                        <div key={c.id} className="py-3 space-y-1">
                          <div className="flex items-center justify-between gap-2 text-[12px]">
                            <span className="font-semibold text-[var(--color-ink)] truncate">
                              {c.authorName}{' '}
                              <span className="font-normal text-[var(--color-subtle)]">
                                · {c.listingTitle}
                              </span>
                            </span>
                            <button
                              type="button"
                              onClick={() => handleDeleteComment(c.id)}
                              className="text-[11.5px] font-medium text-[var(--admin-neg)] hover:underline cursor-pointer shrink-0"
                            >
                              {t('حذف', 'Delete')}
                            </button>
                          </div>
                          <p className="text-[12.5px] text-[var(--color-muted)] leading-relaxed">
                            {c.body}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            )}

            {activeSection === 'commissions' && (
              <AdminCommissionsSection
                summary={commSummary}
                records={commRecords}
                commTotal={commTotal}
                commHasMore={commHasMore}
                loadingComm={loadingComm}
                loadingMoreComm={loadingMoreComm}
                commError={commError}
                commStatusFilter={commStatusFilter}
                commKindFilter={commKindFilter}
                commSearch={commSearch}
                isEn={isEn}
                onStatusFilterChange={setCommStatusFilter}
                onKindFilterChange={setCommKindFilter}
                onSearchChange={setCommSearch}
                onLoadMore={() => {
                  if (commNextOffset !== null) void loadCommissions(commNextOffset, true, false);
                }}
                rateInput={rateInput}
                promoEnabledInput={promoEnabledInput}
                promoDaysInput={promoDaysInput}
                promoCountInput={promoCountInput}
                featuredPriceInput={featuredPriceInput}
                bankNameInput={bankNameInput}
                accountHolderInput={accountHolderInput}
                ibanInput={ibanInput}
                onRateChange={setRateInput}
                onPromoEnabledChange={setPromoEnabledInput}
                onPromoDaysChange={setPromoDaysInput}
                onPromoCountChange={setPromoCountInput}
                onFeaturedPriceChange={setFeaturedPriceInput}
                onBankNameChange={setBankNameInput}
                onAccountHolderChange={setAccountHolderInput}
                onIbanChange={setIbanInput}
                onReloadCommissions={loadCommissions}
                onRefreshData={onRefreshData}
                onNotify={onNotify}
              />
            )}

            {activeSection === 'subscription-plans' && (
              <AdminSubscriptionPlansSection isEn={isEn} onNotify={onNotify} />
            )}

            {activeSection === 'newsletter-campaigns' && <NewsletterCampaignsSection />}

            {activeSection === 'admin-access' && (
              <AdminEnterpriseHub adminUsers={users.filter((u) => u.role === 'admin')} />
            )}

            {activeSection === 'inquiries' && (
              <AdminInquiriesSection
                inquiries={inquiries}
                summary={inquirySummary}
                inquiriesTotal={inquiriesTotal}
                inquiriesHasMore={inquiriesHasMore}
                loadingInquiries={loadingInquiries}
                loadingMoreInquiries={loadingMoreInquiries}
                inquiriesError={inquiriesError}
                statusFilter={inquiryStatusFilter}
                kindFilter={inquiryKindFilter}
                search={inquirySearch}
                noteDrafts={inquiryNoteDrafts}
                busyRefId={inquiryBusyRefId}
                isEn={isEn}
                onStatusFilterChange={setInquiryStatusFilter}
                onKindFilterChange={setInquiryKindFilter}
                onSearchChange={setInquirySearch}
                onNoteDraftChange={(refId, note) =>
                  setInquiryNoteDrafts((prev) => ({ ...prev, [refId]: note }))
                }
                onBusyChange={setInquiryBusyRefId}
                onLoadMore={() => {
                  if (inquiriesNextOffset !== null) void loadInquiries(inquiriesNextOffset, true);
                }}
                onReload={() => loadInquiries(0, false)}
                onNotify={onNotify}
              />
            )}

            {activeSection === 'content' && (
              <AdminContentSection
                faqs={faqs}
                isEn={isEn}
                onRefreshData={onRefreshData}
                onNotify={onNotify}
              />
            )}

            {activeSection === 'design' && (
              <div className="admin-surface-scope">
                <CmsAdminHub
                  isEn={isEn}
                  categories={categories}
                  breeds={breeds}
                  listings={allListings}
                  sellers={sellers}
                  onNotify={onNotify}
                  onOpenAdminSection={(section) => onSectionChange(section as AdminSection)}
                />
              </div>
            )}

            {activeSection === 'ai-command' && (
              <AdminAiCommandCenterSection
                isEn={isEn}
                onNotify={onNotify}
                onOpenReports={() => onSectionChange('intelligent-reports')}
              />
            )}

            {activeSection === 'intelligent-reports' && (
              <AdminIntelligentReportsSection
                isEn={isEn}
                onNotify={onNotify}
                onOpenAiCommand={() => onSectionChange('ai-command')}
              />
            )}

            {activeSection === 'monitoring-risk' && (
              <AdminMonitoringSection
                isEn={isEn}
                onNotify={onNotify}
                onOpenReports={() => onSectionChange('intelligent-reports')}
              />
            )}

            {activeSection === 'decision-intelligence' && (
              <AdminDecisionIntelligenceSection
                isEn={isEn}
                onNotify={onNotify}
                onOpenMonitoring={() => onSectionChange('monitoring-risk')}
              />
            )}

            {activeSection === 'audit' && (
              <AdminAuditSection
                auditLogs={auditLogs}
                auditTotal={auditTotal}
                auditHasMore={auditHasMore}
                loadingAudit={loadingAudit}
                loadingMoreAudit={loadingMoreAudit}
                auditError={auditError}
                auditTypeFilter={auditTypeFilter}
                auditSearch={auditSearch}
                isEn={isEn}
                onTypeFilterChange={setAuditTypeFilter}
                onSearchChange={setAuditSearch}
                onLoadMore={() => {
                  if (auditNextOffset !== null) void loadAuditLogs(auditNextOffset, true);
                }}
                onNotify={onNotify}
              />
            )}
          </div>
        </div>
      </div>

      {/* Reject Listing Reason Modal */}
      {rejectTarget && (
        <Modal
          open={Boolean(rejectTarget)}
          onClose={() => setRejectTarget(null)}
          title={t('رفض الإعلان وتوثيق السبب', 'Reject listing')}
          size="md"
        >
          <form onSubmit={handleRejectSubmit} className="space-y-4">
            <p className="text-[12.5px] text-[var(--color-muted)]">
              {t('الإعلان:', 'Listing:')}{' '}
              <strong className="text-[var(--color-ink)]">{rejectTarget.title}</strong>
            </p>
            <div>
              <label className="block text-[12px] font-semibold mb-1.5">
                {t('سبب الرفض للمعلن', 'Rejection reason')}
              </label>
              <textarea
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder={t('اكتب السبب بوضوح (5 أحرف على الأقل)...', 'Provide a clear reason (min 5 characters)...')}
                className="w-full p-2.5 rounded-md border border-[var(--color-border)] bg-[var(--color-canvas)] text-[13px]"
                required
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="h-9 px-3.5 rounded-md border border-[var(--color-border)] text-[12px] font-medium cursor-pointer"
              >
                {t('إلغاء', 'Cancel')}
              </button>
              <button
                type="submit"
                disabled={rejectReason.trim().length < 5 || listingBusyId === rejectTarget.id}
                className="h-9 px-3.5 rounded-md bg-[var(--admin-neg)] hover:opacity-90 disabled:opacity-50 text-white text-[12px] font-medium cursor-pointer"
              >
                {t('تأكيد الرفض', 'Confirm reject')}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

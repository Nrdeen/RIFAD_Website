import { useCallback, useEffect, useMemo, useState } from 'react';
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
} from '../types/marketplace';
import type { CommissionAdminSummary, CommissionRecord } from '../lib/commission';
import { api } from '../lib/api';
import {
  useDebouncedValue,
} from './admin/AdminShared';
import { MaraiAdminShell } from './admin/marai/MaraiAdminShell';

interface AdminDashboardPanelProps {
  activeSection?: AdminSection | null;
  onSectionChange?: (section: AdminSection) => void;
  currentUser: User;
  allListings: Listing[];
  categories: Category[];
  breeds: Breed[];
  regions: Region[];
  sellers: SellerProfile[];
  auditLogs: AuditLog[];
  indicativePrices?: IndicativePrice[];
  faqs?: FAQ[];
  theme?: 'light' | 'dark';
  onToggleTheme?: () => void;
  onNavigateMarketplace?: () => void;
  onNavigateAccount?: () => void;
  onLogout?: () => void;
  onSelectListing: (listing: Listing) => void;
  onApproveListing: (listingId: string) => Promise<void>;
  onRejectListing: (listingId: string, reason: string) => Promise<void>;
  onCreateBreed: (payload: {
    name: string;
    categoryId: string;
    origin: string;
    summary: string;
    avgWeightKg: string;
    priceRangeSar: string;
  }) => Promise<void>;
  onCreateSubCategory: (payload: {
    name: string;
    parentId: string;
    description: string;
    keywords: string;
  }) => Promise<void>;
  onUpdateSubCategory: (
    id: string,
    payload: {
      name: string;
      parentId: string;
      description: string;
      keywords: string;
    }
  ) => Promise<void>;
  onDeleteSubCategory: (id: string) => Promise<void>;
  onAutoCategorizeListings: (payload?: {
    listingId?: string;
    subCategoryId?: string;
  }) => Promise<void>;
  onRefreshData?: () => Promise<void>;
  onNotify?: (message: string) => void;
}

export function AdminDashboardPanel({
  activeSection,
  onSectionChange,
  currentUser,
  allListings,
  categories,
  breeds,
  regions,
  sellers,
  auditLogs: bootstrapAuditLogs,
  indicativePrices = [],
  faqs = [],
  theme = 'light',
  onToggleTheme: _onToggleTheme,
  onNavigateMarketplace,
  onNavigateAccount,
  onLogout,
  onSelectListing,
  onApproveListing,
  onRejectListing,
  onCreateBreed,
  onCreateSubCategory,
  onUpdateSubCategory,
  onDeleteSubCategory,
  onAutoCategorizeListings,
  onRefreshData,
  onNotify,
}: AdminDashboardPanelProps) {
  const [internalSection, setInternalSection] = useState<AdminSection>(
    activeSection || 'overview'
  );
  const currentSection = activeSection || internalSection;
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const selectSection = useCallback(
    (section: AdminSection) => {
      setInternalSection(section);
      onSectionChange?.(section);
      setMobileNavOpen(false);
    },
    [onSectionChange]
  );

  // Overview
  const [overview, setOverview] = useState<AdminOverviewStats | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(false);

  // Listing moderation busy & reject modal
  const [rejectTargetListing, setRejectTargetListing] = useState<Listing | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [listingBusyId, setListingBusyId] = useState<string | null>(null);

  // Users (server-side paginated)
  const [adminUsers, setAdminUsers] = useState<AdminUserSummary[]>([]);
  const [usersTotal, setUsersTotal] = useState(0);
  const [usersHasMore, setUsersHasMore] = useState(false);
  const [usersNextOffset, setUsersNextOffset] = useState<number | null>(null);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [loadingMoreUsers, setLoadingMoreUsers] = useState(false);
  const [usersError, setUsersError] = useState('');
  const [userSearch, setUserSearch] = useState('');
  const debouncedUserSearch = useDebouncedValue(userSearch, 250);
  const [userRoleFilter, setUserRoleFilter] = useState('all');
  const [userStatusFilter, setUserStatusFilter] = useState('all');
  const [userVerifFilter, setUserVerifFilter] = useState('all');

  // Seller verifications (server-side paginated)
  const [adminSellers, setAdminSellers] = useState<AdminUserSummary[]>([]);
  const [sellersTotal, setSellersTotal] = useState(0);
  const [sellersHasMore, setSellersHasMore] = useState(false);
  const [sellersNextOffset, setSellersNextOffset] = useState<number | null>(null);
  const [loadingSellers, setLoadingSellers] = useState(false);
  const [loadingMoreSellers, setLoadingMoreSellers] = useState(false);
  const [sellersError, setSellersError] = useState('');
  const [sellerStatusFilter, setSellerStatusFilter] = useState<'all' | SellerVerificationStatus>('Pending');
  const [sellerSearch, setSellerSearch] = useState('');
  const debouncedSellerSearch = useDebouncedValue(sellerSearch, 250);

  // Reports & comments (server-side paginated)
  const [adminReports, setAdminReports] = useState<AdminReportItem[]>([]);
  const [reportsTotal, setReportsTotal] = useState(0);
  const [reportsHasMore, setReportsHasMore] = useState(false);
  const [reportsNextOffset, setReportsNextOffset] = useState<number | null>(null);
  const [loadingReports, setLoadingReports] = useState(false);
  const [loadingMoreReports, setLoadingMoreReports] = useState(false);
  const [reportsError, setReportsError] = useState('');
  const [reportStatusFilter, setReportStatusFilter] = useState<'open' | 'resolved' | 'dismissed' | 'all'>('open');
  const [reportTypeFilter, setReportTypeFilter] = useState<'all' | 'listing' | 'comment'>('all');
  const [reportSearch, setReportSearch] = useState('');
  const debouncedReportSearch = useDebouncedValue(reportSearch, 250);

  const [adminComments, setAdminComments] = useState<AdminCommentItem[]>([]);
  const [commentsTotal, setCommentsTotal] = useState(0);
  const [commentsHasMore, setCommentsHasMore] = useState(false);
  const [commentsNextOffset, setCommentsNextOffset] = useState<number | null>(null);
  const [loadingAdminComments, setLoadingAdminComments] = useState(false);
  const [loadingMoreComments, setLoadingMoreComments] = useState(false);
  const [adminCommentsError, setAdminCommentsError] = useState('');
  const [commentSearch, setCommentSearch] = useState('');
  const debouncedCommentSearch = useDebouncedValue(commentSearch, 250);

  // Commissions
  const [commissionSummary, setCommissionSummary] = useState<CommissionAdminSummary | null>(null);
  const [commissionRecords, setCommissionRecords] = useState<CommissionRecord[]>([]);
  const [commTotal, setCommTotal] = useState(0);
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

  // Inquiries
  const [inquiries, setInquiries] = useState<AdminInquiryItem[]>([]);
  const [inquirySummary, setInquirySummary] = useState<{
    total: number;
    newCount: number;
    inProgressCount: number;
    resolvedCount: number;
  } | null>(null);
  const [inquiriesTotal, setInquiriesTotal] = useState(0);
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

  // Audit logs
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(bootstrapAuditLogs);
  const [auditTotal, setAuditTotal] = useState(bootstrapAuditLogs.length);
  const [auditHasMore, setAuditHasMore] = useState(false);
  const [auditNextOffset, setAuditNextOffset] = useState<number | null>(null);
  const [loadingAudit, setLoadingAudit] = useState(false);
  const [loadingMoreAudit, setLoadingMoreAudit] = useState(false);
  const [auditError, setAuditError] = useState('');
  const [auditTypeFilter, setAuditTypeFilter] = useState('all');
  const [auditSearch, setAuditSearch] = useState('');
  const debouncedAuditSearch = useDebouncedValue(auditSearch, 250);

  const [refreshingAll, setRefreshingAll] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoadingOverview(true);
    try {
      const [overviewRes, commRes, inqRes] = await Promise.all([
        api.getAdminOverview(),
        api.getAdminCommissions({ limit: 1 }).catch(() => null),
        api.getAdminInquiries({ limit: 1 }).catch(() => null),
      ]);
      setOverview(overviewRes.overview);
      if (commRes?.summary) setCommissionSummary(commRes.summary);
      if (inqRes?.summary) setInquirySummary(inqRes.summary);
    } catch (err: any) {
      onNotify?.(err?.message || 'تعذر تحميل ملخص لوحة الإدارة');
    } finally {
      setLoadingOverview(false);
    }
  }, [onNotify]);

  const loadUsers = useCallback(
    async (offset = 0, append = false) => {
      if (append) setLoadingMoreUsers(true);
      else setLoadingUsers(true);
      setUsersError('');
      try {
        const res = await api.getAdminUsers({
          q: debouncedUserSearch,
          role: userRoleFilter,
          status: userStatusFilter,
          verificationStatus: userVerifFilter,
          limit: 20,
          offset,
        });
        setAdminUsers((prev) => {
          if (!append) return res.users;
          const seen = new Set(prev.map((u) => u.id));
          return [...prev, ...res.users.filter((u) => !seen.has(u.id))];
        });
        setUsersTotal(res.totalCount ?? res.total ?? res.users.length);
        setUsersHasMore(Boolean(res.hasMore));
        setUsersNextOffset(res.nextOffset ?? null);
      } catch (err: any) {
        setUsersError(err?.message || 'تعذر تحميل قائمة المستخدمين');
      } finally {
        setLoadingUsers(false);
        setLoadingMoreUsers(false);
      }
    },
    [debouncedUserSearch, userRoleFilter, userStatusFilter, userVerifFilter]
  );

  const loadSellers = useCallback(
    async (offset = 0, append = false) => {
      if (append) setLoadingMoreSellers(true);
      else setLoadingSellers(true);
      setSellersError('');
      try {
        const res = await api.getAdminSellers({
          status: sellerStatusFilter,
          q: debouncedSellerSearch,
          limit: 20,
          offset,
        });
        setAdminSellers((prev) => {
          if (!append) return res.sellers;
          const seen = new Set(prev.map((s) => s.id));
          return [...prev, ...res.sellers.filter((s) => !seen.has(s.id))];
        });
        setSellersTotal(res.totalCount ?? res.sellers.length);
        setSellersHasMore(Boolean(res.hasMore));
        setSellersNextOffset(res.nextOffset ?? null);
      } catch (err: any) {
        setSellersError(err?.message || 'تعذر تحميل طلبات التوثيق');
      } finally {
        setLoadingSellers(false);
        setLoadingMoreSellers(false);
      }
    },
    [sellerStatusFilter, debouncedSellerSearch]
  );

  const loadReports = useCallback(
    async (offset = 0, append = false) => {
      if (append) setLoadingMoreReports(true);
      else setLoadingReports(true);
      setReportsError('');
      try {
        const res = await api.getAdminReports({
          status: reportStatusFilter,
          targetType: reportTypeFilter,
          q: debouncedReportSearch,
          limit: 20,
          offset,
        });
        setAdminReports((prev) => {
          if (!append) return res.reports;
          const seen = new Set(prev.map((r) => r.id));
          return [...prev, ...res.reports.filter((r) => !seen.has(r.id))];
        });
        setReportsTotal(res.totalCount ?? res.reports.length);
        setReportsHasMore(Boolean(res.hasMore));
        setReportsNextOffset(res.nextOffset ?? null);
      } catch (err: any) {
        setReportsError(err?.message || 'تعذر تحميل البلاغات');
      } finally {
        setLoadingReports(false);
        setLoadingMoreReports(false);
      }
    },
    [reportStatusFilter, reportTypeFilter, debouncedReportSearch]
  );

  const loadAdminComments = useCallback(
    async (offset = 0, append = false) => {
      if (append) setLoadingMoreComments(true);
      else setLoadingAdminComments(true);
      setAdminCommentsError('');
      try {
        const res = await api.getAdminComments({
          q: debouncedCommentSearch,
          limit: 20,
          offset,
        });
        setAdminComments((prev) => {
          if (!append) return res.comments;
          const seen = new Set(prev.map((c) => c.id));
          return [...prev, ...res.comments.filter((c) => !seen.has(c.id))];
        });
        setCommentsTotal(res.totalCount ?? res.comments.length);
        setCommentsHasMore(Boolean(res.hasMore));
        setCommentsNextOffset(res.nextOffset ?? null);
      } catch (err: any) {
        setAdminCommentsError(err?.message || 'تعذر تحميل التعليقات');
      } finally {
        setLoadingAdminComments(false);
        setLoadingMoreComments(false);
      }
    },
    [debouncedCommentSearch]
  );

  const loadCommissions = useCallback(
    async (offset = 0, append = false, syncSettingsForm = false) => {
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
        setCommissionSummary(res.summary);
        if (syncSettingsForm && res.settings) {
          setRateInput(String(res.settings.commissionRatePercent ?? 1));
          setPromoEnabledInput(Boolean(res.settings.promoEnabled));
          setPromoDaysInput(String(res.settings.promoFreeDays ?? 30));
          setPromoCountInput(String(res.settings.promoFreeListingsCount ?? 2));
          setFeaturedPriceInput(String(res.settings.featuredWeeklyPriceSar ?? 35));
          setBankNameInput(res.settings.bankName || '');
          setAccountHolderInput(res.settings.accountHolderName || '');
          setIbanInput(res.settings.iban || '');
        }
        setCommissionRecords((prev) => {
          if (!append) return res.records;
          const seen = new Set(prev.map((r) => r.id));
          return [...prev, ...res.records.filter((r) => !seen.has(r.id))];
        });
        setCommTotal(res.totalCount ?? res.records.length);
        setCommHasMore(Boolean(res.hasMore));
        setCommNextOffset(res.nextOffset ?? null);
      } catch (err: any) {
        setCommError(err?.message || 'تعذر تحميل بيانات العمولات');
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
        setInquiries((prev) => {
          if (!append) return res.inquiries;
          const seen = new Set(prev.map((i) => i.referenceId));
          return [...prev, ...res.inquiries.filter((i) => !seen.has(i.referenceId))];
        });
        setInquiriesTotal(res.totalCount ?? res.inquiries.length);
        setInquiriesHasMore(Boolean(res.hasMore));
        setInquiriesNextOffset(res.nextOffset ?? null);
      } catch (err: any) {
        setInquiriesError(err?.message || 'تعذر تحميل رسائل التواصل');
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
        setAuditLogs((prev) => {
          if (!append) return res.auditLogs;
          const seen = new Set(prev.map((a) => a.id));
          return [...prev, ...res.auditLogs.filter((a) => !seen.has(a.id))];
        });
        setAuditTotal(res.totalCount ?? res.auditLogs.length);
        setAuditHasMore(Boolean(res.hasMore));
        setAuditNextOffset(res.nextOffset ?? null);
      } catch (err: any) {
        setAuditError(err?.message || 'تعذر تحميل سجل التدقيق');
      } finally {
        setLoadingAudit(false);
        setLoadingMoreAudit(false);
      }
    },
    [auditTypeFilter, debouncedAuditSearch]
  );

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (currentSection === 'users') loadUsers(0, false);
  }, [currentSection, loadUsers]);

  useEffect(() => {
    if (currentSection === 'verification') loadSellers(0, false);
  }, [currentSection, loadSellers]);

  useEffect(() => {
    if (currentSection === 'moderation') {
      loadReports(0, false);
      loadAdminComments(0, false);
    }
  }, [currentSection, loadReports, loadAdminComments]);

  useEffect(() => {
    if (currentSection === 'commissions') {
      loadCommissions(0, false, true);
    }
  }, [currentSection, loadCommissions]);

  useEffect(() => {
    if (currentSection === 'inquiries') {
      loadInquiries(0, false);
    }
  }, [currentSection, loadInquiries]);

  useEffect(() => {
    if (currentSection === 'audit') {
      loadAuditLogs(0, false);
    }
  }, [currentSection, loadAuditLogs]);

  const handleGlobalRefresh = async () => {
    if (refreshingAll) return;
    setRefreshingAll(true);
    try {
      await Promise.all([
        onRefreshData?.(),
        loadOverview(),
        loadUsers(0, false),
        loadSellers(0, false),
        loadReports(0, false),
        loadAdminComments(0, false),
        loadCommissions(0, false, true),
        loadInquiries(0, false),
        loadAuditLogs(0, false),
      ]);
      onNotify?.('تم تحديث جميع بيانات الإدارة');
    } finally {
      setRefreshingAll(false);
    }
  };

  const handleApproveInline = async (listingId: string) => {
    setListingBusyId(listingId);
    try {
      await onApproveListing(listingId);
      await loadOverview();
    } finally {
      setListingBusyId(null);
    }
  };

  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTargetListing || rejectReason.trim().length < 5) return;
    setListingBusyId(rejectTargetListing.id);
    try {
      await onRejectListing(rejectTargetListing.id, rejectReason.trim());
      await loadOverview();
      setRejectTargetListing(null);
      setRejectReason('');
    } finally {
      setListingBusyId(null);
    }
  };

  const pendingListingCount = useMemo(
    () => allListings.filter((l) => l.status === 'Pending').length,
    [allListings]
  );

  // Eager-load secondary admin datasets so Marai views have live data
  useEffect(() => {
    void loadUsers(0, false);
    void loadReports(0, false);
    void loadInquiries(0, false);
    void loadCommissions(0, false, true);
    void loadAuditLogs(0, false);
    void loadSellers(0, false);
  }, [loadUsers, loadReports, loadInquiries, loadCommissions, loadAuditLogs, loadSellers]);

  const handleMaraiRefresh = async () => {
    await handleGlobalRefresh();
  };

  // Standalone full-screen admin portal shell (/admin & /nasl-secure-admin)
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
    <MaraiAdminShell
      activeSection={currentSection}
      onSectionChange={selectSection}
      currentUser={currentUser}
      allListings={allListings}
      categories={categories}
      breeds={breeds}
      regions={regions}
      sellers={sellers}
      adminSellers={adminSellers}
      auditLogs={auditLogs}
      overview={overview}
      adminUsers={adminUsers}
      adminReports={adminReports}
      adminInquiries={inquiries}
      commissions={commissionRecords}
      commissionSummary={commissionSummary}
      faqs={faqs}
      indicativePrices={indicativePrices}
      onRefreshData={handleMaraiRefresh}
      onNavigateAccount={onNavigateAccount}
      onNavigateMarketplace={onNavigateMarketplace}
      onLogout={onLogout}
      onSelectListing={onSelectListing}
      onApproveListing={onApproveListing}
      onRejectListing={onRejectListing}
      onNotify={onNotify}
      onCreateBreed={onCreateBreed}
    />
    </div>
  );
}

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { CommissionEligibility, CommissionRecord, CommissionSettings } from '../lib/commission';
import { api } from '../lib/api';
import { useI18n } from '../lib/i18n';
import {
  accountRouteToDashboardTab,
  dashboardTabToAccountRoute,
} from '../lib/account-routes';
import type { DashboardTab } from '../lib/router';
import type {
  AppNotification,
  Breed,
  Category,
  Conversation as ProdConversation,
  Listing,
  Region,
  SellerProfile,
  User,
} from '../types/marketplace';
import type { FacebookAuthConfig, GoogleAuthConfig } from '../types/marketplace';
import { AccountLayout } from './accountCenter/layout/AccountLayout';
import { AccountListingBridgeProvider } from './accountCenter/adapters/listingBridge';
import type { MarketplaceListingBundle } from './accountCenter/adapters/listingBridge';
import { DuesPage } from './accountCenter/pages/DuesPage';
import { FavoritesPage } from './accountCenter/pages/FavoritesPage';
import { HalaliPage } from './accountCenter/pages/HalaliPage';
import { MessagesPage } from './accountCenter/pages/MessagesPage';
import { NotificationsPage } from './accountCenter/pages/NotificationsPage';
import { OverviewPage } from './accountCenter/pages/OverviewPage';
import { ProfilePage } from './accountCenter/pages/ProfilePage';
import { ReportsPage } from './accountCenter/pages/ReportsPage';
import { SellerPage } from './accountCenter/pages/SellerPage';
import { SettingsPage } from './accountCenter/pages/SettingsPage';
import { SubscriptionPage } from './accountCenter/pages/SubscriptionPage';
import { buildAnalyticsSeriesFromListings } from './accountCenter/lib/analyticsFromListings';
import {
  buildCurrentSession,
  mapAppNotification,
  mapCommissionToDue,
  mapConversation,
  mapListingToLivestock,
  mapUserRole,
  mapUserToProfile,
} from './accountCenter/lib/mapProduction';
import type { AccountRoute, Language, ListingStatus, UserProfile } from './accountCenter/types/account';

export interface AccountCenterViewProps {
  requestedTab?: DashboardTab | null;
  requestedConvId?: string | null;
  onClearNavigationHint?: () => void;
  onTabChange?: (
    tab: DashboardTab | null,
    options?: { replace?: boolean; conversationId?: string | null },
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
  conversations: ProdConversation[];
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

export function AccountCenterView(props: AccountCenterViewProps) {
  const {
    requestedTab,
    requestedConvId,
    onClearNavigationHint,
    onTabChange,
    currentUser,
    allListings,
    categories,
    breeds,
    regions,
    sellers,
    favoriteIds,
    likedListingIds,
    conversations,
    onSelectListing,
    onAddListing,
    onEditListing,
    onToggleFavorite,
    onMarkSold,
    onSendMessage,
    onMarkConversationRead,
    onRefreshData,
    onNotify,
    notifications = [],
    onOpenNotification,
    onMarkAllNotificationsRead,
    myCommissionRecords = [],
    onOpenPricing,
    onOpenStandaloneAdmin,
    onOpenCommissionPage,
  } = props;

  const { lang, setLanguage } = useI18n();
  const uiLang: Language = lang === 'en' ? 'en' : 'ar';

  const activeRoute = useMemo(
    () => dashboardTabToAccountRoute(requestedTab ?? null),
    [requestedTab],
  );

  const sellerProfile = useMemo(
    () => sellers.find((s) => s.userId === currentUser.id) ?? null,
    [sellers, currentUser.id],
  );

  const role = useMemo(
    () => mapUserRole(currentUser, sellerProfile),
    [currentUser, sellerProfile],
  );

  const [profile, setProfile] = useState<UserProfile>(() =>
    mapUserToProfile(currentUser, sellerProfile, uiLang),
  );

  useEffect(() => {
    setProfile(mapUserToProfile(currentUser, sellerProfile, uiLang));
  }, [currentUser, sellerProfile, uiLang]);

  const myListings = useMemo(
    () => allListings.filter((l) => l.sellerId === currentUser.id),
    [allListings, currentUser.id],
  );

  const mapOpts = useMemo(
    () => ({ categories, breeds, regions, sellers, lang: uiLang }),
    [categories, breeds, regions, sellers, uiLang],
  );

  const myLivestock = useMemo(
    () => myListings.map((l) => mapListingToLivestock(l, mapOpts)),
    [myListings, mapOpts],
  );

  const favoriteLivestock = useMemo(() => {
    return favoriteIds
      .map((id) => allListings.find((l) => l.id === id))
      .filter((l): l is Listing => Boolean(l))
      .map((l) => mapListingToLivestock(l, mapOpts));
  }, [allListings, favoriteIds, mapOpts]);

  const mappedConversations = useMemo(
    () => conversations.map((c) => mapConversation(c, currentUser.id, uiLang)),
    [conversations, currentUser.id, uiLang],
  );

  const dues = useMemo(
    () => myCommissionRecords.map(mapCommissionToDue),
    [myCommissionRecords],
  );

  const mappedNotifications = useMemo(
    () => notifications.map((n) => mapAppNotification(n, uiLang)),
    [notifications, uiLang],
  );

  const emptyAnalyticsSeries = useMemo(
    () => buildAnalyticsSeriesFromListings([]),
    [],
  );
  const [halaliReportSeries, setHalaliReportSeries] = useState<
    ReturnType<typeof buildAnalyticsSeriesFromListings> | null
  >(null);
  const [analyticsReport, setAnalyticsReport] = useState<{
    series: Record<'30d' | '90d' | '12m', import('./accountCenter/types/account').AnalyticsPoint[]>;
    categoryBreakdown: {
      nameAr: string;
      nameEn: string;
      share: number;
      revenueSar: number;
    }[];
  } | null>(null);

  useEffect(() => {
    if (activeRoute !== 'halali' && activeRoute !== 'reports') return;
    let cancelled = false;
    void (async () => {
      try {
        if (activeRoute === 'halali') {
          const res = await api.getSellerHalaliReport();
          if (!cancelled) setHalaliReportSeries(res.series);
        } else {
          const res = await api.getSellerAnalyticsReport();
          if (!cancelled) {
            setAnalyticsReport({
              series: res.series,
              categoryBreakdown: res.categoryBreakdown,
            });
          }
        }
      } catch (err: unknown) {
        if (!cancelled) {
          onNotify?.(err instanceof Error ? err.message : 'Report unavailable');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeRoute, currentUser.id, onNotify]);

  const analyticsSeries = halaliReportSeries ?? emptyAnalyticsSeries;

  const categoryBreakdown = analyticsReport?.categoryBreakdown ?? [];

  const listingById = useMemo(() => {
    const map = new Map<string, Listing>();
    for (const l of allListings) map.set(l.id, l);
    return map;
  }, [allListings]);

  const listingBridge = useMemo(
    () => ({
      resolveLivestockId: (id: string): MarketplaceListingBundle | null => {
        const listing = listingById.get(id);
        if (!listing) return null;
        return {
          listing,
          category: categories.find((c) => c.id === listing.categoryId),
          breed: breeds.find((b) => b.id === listing.breedId),
          region: regions.find((r) => r.id === listing.regionId),
          seller: sellers.find((s) => s.userId === listing.sellerId),
          isFavorite: favoriteIds.includes(listing.id),
          isLiked: likedListingIds.includes(listing.id),
        };
      },
      openListing: (listingId: string) => {
        const listing = listingById.get(listingId);
        if (listing) onSelectListing(listing);
      },
      toggleFavorite: onToggleFavorite,
      currentUserId: currentUser.id,
    }),
    [
      listingById,
      categories,
      breeds,
      regions,
      sellers,
      favoriteIds,
      likedListingIds,
      onSelectListing,
      onToggleFavorite,
      currentUser.id,
    ],
  );

  const navigate = useCallback(
    (route: AccountRoute) => {
      const tab = accountRouteToDashboardTab(route);
      onTabChange?.(tab, { replace: false });
      onClearNavigationHint?.();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [onTabChange, onClearNavigationHint],
  );

  const unreadNotifications = mappedNotifications.filter((n) => !n.read).length;
  const unreadMessages = mappedConversations.reduce((s, c) => s + c.unreadCount, 0);

  const currentPlanId = ((): 'basic' | 'breeder_plus' | 'enterprise' => {
    const id = currentUser.subscriptionPlanId?.trim();
    if (id === 'breeder_plus' || id === 'enterprise') return id;
    return 'basic';
  })();

  const handleUpdateProfile = async (next: UserProfile) => {
    const fullName =
      uiLang === 'ar'
        ? `${next.firstNameAr} ${next.lastNameAr}`.trim()
        : `${next.firstNameEn} ${next.lastNameEn}`.trim();
    try {
      await api.completeProfile({
        phone: currentUser.phone || next.phone || '',
        name: fullName || currentUser.name,
      });
      setProfile(next);
      await onRefreshData?.();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Save failed';
      onNotify?.(message);
    }
  };

  const handleSellerStatus = async (id: string, status: ListingStatus) => {
    if (status === 'sold') {
      await onMarkSold(id);
      await onRefreshData?.();
    }
  };

  const handleChangePassword = async (currentPassword: string, newPassword: string) => {
    await api.changePassword({ currentPassword, newPassword });
    await onRefreshData?.();
  };

  const reportAnalytics = useMemo(
    () =>
      analyticsReport?.series ?? {
        '30d': emptyAnalyticsSeries['30d'],
        '90d': emptyAnalyticsSeries['90d'],
        '12m': emptyAnalyticsSeries['12m'],
      },
    [analyticsReport, emptyAnalyticsSeries],
  );

  useEffect(() => {
    if (requestedConvId && activeRoute === 'messages') {
      void onMarkConversationRead?.(requestedConvId);
    }
  }, [requestedConvId, activeRoute, onMarkConversationRead]);

  const page = (() => {
    switch (activeRoute) {
      case 'overview':
        return (
          <OverviewPage
            lang={uiLang}
            role={role}
            profile={profile}
            listings={myLivestock}
            favorites={favoriteLivestock}
            conversations={mappedConversations}
            dues={dues}
            unreadNotifications={unreadNotifications}
            onNavigate={navigate}
            onCreateListing={() => onAddListing?.()}
          />
        );
      case 'profile':
        return (
          <ProfilePage
            lang={uiLang}
            profile={profile}
            onUpdateProfile={(next) => void handleUpdateProfile(next)}
            onNotify={(msg) => onNotify?.(msg)}
          />
        );
      case 'messages':
        return (
          <MessagesPage
            lang={uiLang}
            conversations={mappedConversations}
            listings={myLivestock}
            onSendMessage={(id, text) => void onSendMessage(id, text)}
            onMarkRead={(id) => void onMarkConversationRead?.(id)}
          />
        );
      case 'favorites':
        return (
          <FavoritesPage
            lang={uiLang}
            favorites={favoriteLivestock}
            onRemove={(id) => onToggleFavorite(id)}
            onMessageSeller={() => navigate('messages')}
          />
        );
      case 'halali':
        return (
          <HalaliPage
            lang={uiLang}
            listings={myLivestock}
            analyticsSeries={analyticsSeries}
            categoryBreakdown={categoryBreakdown}
            onNavigate={navigate}
          />
        );
      case 'seller':
        return (
          <SellerPage
            lang={uiLang}
            listings={myLivestock}
            onCreate={() => onAddListing?.()}
            onEdit={(item) => {
              const listing = listingById.get(item.id);
              if (listing) onEditListing(listing);
            }}
            onChangeStatus={(id, status) => void handleSellerStatus(id, status)}
          />
        );
      case 'reports':
        return (
          <ReportsPage
            lang={uiLang}
            analyticsSeries={reportAnalytics}
            categoryBreakdown={categoryBreakdown}
            onNotify={(msg) => onNotify?.(msg)}
          />
        );
      case 'subscription':
        return (
          <SubscriptionPage
            lang={uiLang}
            currentPlanId={currentPlanId}
            onRequestPlan={() => onOpenPricing?.()}
          />
        );
      case 'dues':
        return (
          <DuesPage
            lang={uiLang}
            dues={dues}
            onNotify={(msg) => {
              onNotify?.(msg);
              onOpenCommissionPage?.();
            }}
          />
        );
      case 'notifications':
        return (
          <NotificationsPage
            lang={uiLang}
            notifications={mappedNotifications}
            onOpenRoute={navigate}
            onToggleRead={(id) => {
              const original = notifications.find((n) => n.id === id);
              if (original) onOpenNotification?.(original);
            }}
            onDelete={() => undefined}
            onMarkAllRead={() => onMarkAllNotificationsRead?.()}
          />
        );
      case 'settings':
        return (
          <SettingsPage
            lang={uiLang}
            sessions={buildCurrentSession(uiLang)}
            onLanguageChange={(next) => setLanguage(next)}
            onNotify={(msg) => onNotify?.(msg)}
            onChangePassword={handleChangePassword}
          />
        );
      default:
        return null;
    }
  })();

  return (
    <AccountListingBridgeProvider value={listingBridge}>
      <div className="account-center-root min-h-[60vh]">
        <AccountLayout
          lang={uiLang}
          role={role}
          activeRoute={activeRoute}
          profile={profile}
          unreadMessages={unreadMessages}
          unreadNotifications={unreadNotifications}
          onNavigate={navigate}
          onEditAvatar={() => navigate('profile')}
        >
          {page}
        </AccountLayout>
      </div>
    </AccountListingBridgeProvider>
  );
}
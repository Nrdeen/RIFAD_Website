import type { ReactNode } from 'react';
import { Home, LayoutGrid, MessageSquare, Plus, User as UserIcon } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { useCms } from '../lib/cms/context';
import type { BottomNavKey } from '../lib/cms/types';
import type { AuthMode, DashboardTab, PageView } from '../lib/router';
import type { User } from '../types/marketplace';

interface MobileBottomNavProps {
  currentPage: PageView;
  activeDashboardTab?: DashboardTab | null;
  currentUser: User | null;
  unreadMessagesCount?: number;
  unreadNotificationsCount?: number;
  hidden?: boolean;
  onNavigate: (
    page: PageView,
    options?: {
      authMode?: AuthMode;
      dashboardTab?: DashboardTab;
    }
  ) => void;
}

const GRID_COLUMNS: Record<number, string> = {
  3: 'grid-cols-3',
  4: 'grid-cols-4',
  5: 'grid-cols-5',
};

export function MobileBottomNav({
  currentPage,
  activeDashboardTab,
  currentUser,
  unreadMessagesCount = 0,
  unreadNotificationsCount = 0,
  hidden = false,
  onNavigate,
}: MobileBottomNavProps) {
  const { dir, isEn, t } = useI18n();
  const { docs } = useCms();

  if (hidden) return null;

  const hideLabels = docs.responsive.bottomNavLabels === 'hide';
  const cmsLabel = (key: BottomNavKey, fallback: string) => {
    const item = docs.navigation.bottomNav.find((entry) => entry.key === key);
    return (item && (isEn ? item.label.en : item.label.ar)) || fallback;
  };

  const isHomeActive = currentPage === 'home';
  const isExploreActive =
    currentPage === 'listings' ||
    currentPage === 'detail' ||
    currentPage === 'services' ||
    currentPage === 'breeds' ||
    currentPage === 'breeders' ||
    currentPage === 'pricing' ||
    currentPage === 'commission' ||
    currentPage === 'weights' ||
    currentPage === 'gestation' ||
    currentPage === 'feast' ||
    currentPage === 'transport' ||
    currentPage === 'feed' ||
    currentPage === 'occasions' ||
    currentPage === 'how' ||
    currentPage === 'help' ||
    currentPage === 'about' ||
    currentPage === 'rules' ||
    currentPage === 'privacy' ||
    currentPage === 'terms' ||
    currentPage === 'seller';
  const isAddActive = currentPage === 'add';
  const isMessagesActive =
    currentPage === 'messages' ||
    (currentPage === 'dashboard' && activeDashboardTab === 'messages');
  const isAccountActive =
    currentPage === 'login' ||
    (currentPage === 'dashboard' && activeDashboardTab !== 'messages');

  const itemClass = (active: boolean) =>
    `relative flex min-h-[50px] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C79A54] ${
      active
        ? 'text-[#4E3B29] dark:text-[#C79A54]'
        : 'text-[#6E5F51] hover:text-[#4E3B29] dark:text-[#B8A99A] dark:hover:text-[#FAF7F0]'
    }`;

  const labelClass = (active: boolean) =>
    hideLabels
      ? 'sr-only'
      : `whitespace-nowrap text-[10.5px] leading-none ${active ? 'font-bold' : 'font-medium'}`;

  const homeLabel = cmsLabel('home', t.bottomNavHome);
  const listingsLabel = cmsLabel('listings', t.bottomNavListings);
  const addLabel = cmsLabel('add', t.bottomNavAdd);
  const messagesLabel = cmsLabel('messages', t.bottomNavMessages);
  const accountLabel = currentUser ? cmsLabel('account', t.bottomNavAccount) : t.bottomNavLogin;

  const renderers: Record<BottomNavKey, () => ReactNode> = {
    home: () => (
      <button
        key="home"
        type="button"
        onClick={() => onNavigate('home')}
        aria-current={isHomeActive ? 'page' : undefined}
        className={itemClass(isHomeActive)}
      >
        <Home
          size={20}
          strokeWidth={isHomeActive ? 2.25 : 1.75}
          aria-hidden="true"
        />
        <span className={labelClass(isHomeActive)}>{homeLabel}</span>
      </button>
    ),
    listings: () => (
      <button
        key="listings"
        type="button"
        onClick={() => onNavigate('listings')}
        aria-current={isExploreActive ? 'page' : undefined}
        className={itemClass(isExploreActive)}
      >
        <LayoutGrid
          size={20}
          strokeWidth={isExploreActive ? 2.25 : 1.75}
          aria-hidden="true"
        />
        <span className={labelClass(isExploreActive)}>{listingsLabel}</span>
      </button>
    ),
    add: () => (
      <button
        key="add"
        type="button"
        onClick={() => onNavigate('add')}
        aria-current={isAddActive ? 'page' : undefined}
        aria-label={t.addListing}
        className="group flex min-h-[50px] cursor-pointer flex-col items-center justify-center gap-0.5 px-1 py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C79A54]"
      >
        <span
          className={`flex h-9 w-9 items-center justify-center rounded-xl transition-transform duration-150 group-active:scale-95 ${
            isAddActive
              ? 'bg-[#C79A54] text-[#1E160F]'
              : 'bg-[#4E3B29] text-white dark:bg-[#C79A54] dark:text-[#1E160F]'
          }`}
        >
          <Plus size={19} strokeWidth={2.4} aria-hidden="true" />
        </span>
        <span
          className={
            hideLabels
              ? 'sr-only'
              : `whitespace-nowrap text-[10px] leading-none ${
                  isAddActive
                    ? 'font-bold text-[#4E3B29] dark:text-[#C79A54]'
                    : 'font-semibold text-[#4E3B29] dark:text-[#FAF7F0]'
                }`
          }
        >
          {addLabel}
        </span>
      </button>
    ),
    messages: () => (
      <button
        key="messages"
        type="button"
        onClick={() =>
          currentUser
            ? onNavigate('messages')
            : onNavigate('login', { authMode: 'login' })
        }
        aria-current={isMessagesActive ? 'page' : undefined}
        aria-label={
          unreadMessagesCount > 0
            ? `${messagesLabel} (${unreadMessagesCount})`
            : messagesLabel
        }
        className={itemClass(isMessagesActive)}
      >
        <span className="relative inline-flex items-center justify-center">
          <MessageSquare
            size={20}
            strokeWidth={isMessagesActive ? 2.25 : 1.75}
            aria-hidden="true"
          />
          {unreadMessagesCount > 0 && (
            <span className="absolute -end-2.5 -top-1.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full border border-white bg-[#C79A54] px-1 text-[9.5px] font-bold tabular-nums text-[#1A140D] dark:border-[#1E1711]">
              {unreadMessagesCount > 99 ? '+99' : unreadMessagesCount}
            </span>
          )}
        </span>
        <span className={labelClass(isMessagesActive)}>{messagesLabel}</span>
      </button>
    ),
    account: () => (
      <button
        key="account"
        type="button"
        onClick={() =>
          currentUser
            ? onNavigate('dashboard', { dashboardTab: 'profile' })
            : onNavigate('login', { authMode: 'login' })
        }
        aria-current={isAccountActive ? 'page' : undefined}
        className={itemClass(isAccountActive)}
      >
        <span className="relative inline-flex items-center justify-center">
          <UserIcon
            size={20}
            strokeWidth={isAccountActive ? 2.25 : 1.75}
            aria-hidden="true"
          />
          {currentUser && unreadNotificationsCount > 0 && (
            <span
              aria-hidden="true"
              className="absolute -end-1 -top-0.5 h-2 w-2 rounded-full bg-[#C79A54] ring-1 ring-white dark:ring-[#1E1711]"
            />
          )}
        </span>
        <span className={labelClass(isAccountActive)}>{accountLabel}</span>
      </button>
    ),
  };

  const visibleItems = docs.navigation.bottomNav.filter((item) => item.visible);
  const columns = GRID_COLUMNS[visibleItems.length] || 'grid-cols-5';

  return (
    <nav
      aria-label={isEn ? 'Mobile Quick Navigation' : 'التنقل السريع للجوال'}
      data-testid="mobile-bottom-nav"
      dir={dir}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[#4E3B29]/12 bg-white/95 pb-[max(0.4rem,env(safe-area-inset-bottom))] backdrop-blur-md dark:border-white/10 dark:bg-[#1E1711]/95 md:hidden"
    >
      <div className={`mx-auto grid max-w-lg ${columns} items-center gap-0.5 px-1.5 pt-1`}>
        {visibleItems.map((item) => renderers[item.key]())}
      </div>
    </nav>
  );
}

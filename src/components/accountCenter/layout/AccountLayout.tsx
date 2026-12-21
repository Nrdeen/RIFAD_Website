import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Menu, X } from 'lucide-react';
import { ACCOUNT_ROUTES, getNavGroups, getRouteMeta } from '../config/routes';
import { ROLE_LABELS } from '../catalog/labels';
import type { AccountRoute, Language, UserProfile, UserRole } from '../types/account';
import { Avatar } from '../ui/Primitives';

interface AccountLayoutProps {
  lang: Language;
  role: UserRole;
  activeRoute: AccountRoute;
  profile: UserProfile;
  unreadMessages: number;
  unreadNotifications: number;
  onNavigate: (route: AccountRoute) => void;
  onEditAvatar: () => void;
  /** Optional isolated dev/preview slot (never pass role switchers in production) */
  previewControls?: React.ReactNode;
  children: React.ReactNode;
}

export function AccountLayout({
  lang,
  role,
  activeRoute,
  profile,
  unreadMessages,
  unreadNotifications,
  onNavigate,
  onEditAvatar,
  previewControls,
  children,
}: AccountLayoutProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const currentMeta = getRouteMeta(activeRoute);
  const groups = getNavGroups(lang);

  useEffect(() => {
    setDrawerOpen(false);
  }, [activeRoute]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [drawerOpen]);

  const visibleRoutes = ACCOUNT_ROUTES.filter((r) => r.allowedRoles.includes(role));
  const groupedRoutes: Array<{ key: 'main' | 'selling' | 'account'; items: typeof visibleRoutes }> = [
    { key: 'main' as const, items: visibleRoutes.filter((r) => r.group === 'main') },
    { key: 'selling' as const, items: visibleRoutes.filter((r) => r.group === 'selling') },
    { key: 'account' as const, items: visibleRoutes.filter((r) => r.group === 'account') },
  ].filter((g) => g.items.length > 0);

  const displayName =
    lang === 'ar'
      ? `${profile.firstNameAr} ${profile.lastNameAr}`
      : `${profile.firstNameEn} ${profile.lastNameEn}`;

  const locationText = lang === 'ar' ? profile.cityAr : profile.cityEn;
  const BreadcrumbSep = lang === 'ar' ? ChevronLeft : ChevronRight;

  const renderSidebarNav = (onSelectExtra?: () => void) => (
    <div className="space-y-4">
      {/* Compact Horizontal Profile Section */}
      <div className="flex items-center gap-3 pb-3.5 border-b border-[#E5E0D6] dark:border-[var(--color-border)]">
        <Avatar
          src={profile.avatarUrl}
          name={displayName}
          size="md"
          editable
          onEditClick={onEditAvatar}
          editLabel={lang === 'ar' ? 'تغيير الصورة الشخصية' : 'Change avatar'}
        />
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-semibold text-[#29251F] dark:text-[var(--color-ink)] truncate">
            {displayName}
          </p>
          <p className="text-xs text-[#6E675C] dark:text-[var(--color-muted)] mt-0.5 truncate">
            {ROLE_LABELS[role][lang]} · {locationText}
          </p>
        </div>
      </div>

      {/* Grouped Vertical Navigation */}
      <nav
        aria-label={lang === 'ar' ? 'قائمة مركز الحساب' : 'Account navigation'}
        className="space-y-3.5"
      >
        {groupedRoutes.map((group) => (
          <div key={group.key} className="space-y-0.5">
            <p className="px-3 pb-1 text-[11.5px] font-semibold text-[#6E675C] dark:text-[var(--color-muted)]">
              {groups[group.key]}
            </p>
            {group.items.map((item) => {
              const Icon = item.icon;
              const isActive = item.id === activeRoute;
              const badgeCount =
                item.id === 'messages'
                  ? unreadMessages
                  : item.id === 'notifications'
                  ? unreadNotifications
                  : 0;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onNavigate(item.id);
                    onSelectExtra?.();
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  className={`w-full min-h-[44px] lg:min-h-[38px] lg:h-[38px] px-3 rounded-lg text-[13.5px] flex items-center justify-between gap-2 transition-colors duration-150 cursor-pointer ${
                    isActive
                      ? 'bg-[#F3EBDD]/75 dark:bg-[#382B1E] text-[#29251F] dark:text-[#F5EFE4] font-semibold border border-[#E0D2B8] dark:border-[#C79A54]/45'
                      : 'text-[#4F4940] dark:text-[#CBBCA4] hover:text-[#29251F] dark:hover:text-[#F5EFE4] hover:bg-white dark:hover:bg-[#33271C] border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-[17px] h-[17px] shrink-0 ${
                        isActive ? 'text-[#4E3B29] dark:text-[#E6C891]' : 'text-[#787166] dark:text-[#A89A85]'
                      }`}
                      strokeWidth={isActive ? 2 : 1.75}
                    />
                    <span className="truncate whitespace-nowrap">
                      {lang === 'ar' ? item.labelAr : item.labelEn}
                    </span>
                  </span>
                  {badgeCount > 0 && (
                    <span
                      className={`text-[11px] font-semibold tabular-nums px-1.5 py-0.5 rounded-md leading-none ${
                        isActive
                          ? 'bg-[#4E3B29] text-white dark:bg-[#C79A54] dark:text-[#1A140D]'
                          : 'bg-[#EDE6D8] text-[#4E3B29] dark:bg-[#33271C] dark:text-[#E6C891]'
                      }`}
                    >
                      {badgeCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>
    </div>
  );

  return (
    <div className="flex-1">
      {/* Compact Page Title & Breadcrumb Band */}
      <div className="bg-[#FAF9F6] dark:bg-[#231B14] border-b border-[#E8E4DC] dark:border-[var(--color-border)]">
        <div className="max-w-[1320px] mx-auto px-3.5 sm:px-6 lg:px-8 py-3.5 sm:py-5">
          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-3.5">
            <div className="min-w-0">
              <nav
                aria-label={lang === 'ar' ? 'مسار التصفح' : 'Breadcrumb'}
                className="flex items-center gap-1.5 text-xs text-[#6E675C] dark:text-[var(--color-muted)] mb-1.5"
              >
                <button
                  type="button"
                  onClick={() => onNavigate('overview')}
                  className="hover:text-[#29251F] dark:hover:text-[#F5EFE4] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {lang === 'ar' ? 'رِفاد' : 'RIFAD'}
                </button>
                <BreadcrumbSep className="w-3.5 h-3.5 shrink-0 text-[#9B9387] dark:text-[#8E7F6B]" />
                <button
                  type="button"
                  onClick={() => onNavigate('overview')}
                  className="hover:text-[#29251F] dark:hover:text-[#F5EFE4] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {lang === 'ar' ? 'حسابي' : 'My Account'}
                </button>
                {activeRoute !== 'overview' && (
                  <>
                    <BreadcrumbSep className="w-3.5 h-3.5 shrink-0 text-[#9B9387] dark:text-[#8E7F6B]" />
                    <span className="text-[#29251F] dark:text-[var(--color-ink)] font-medium truncate">
                      {lang === 'ar' ? currentMeta.labelAr : currentMeta.labelEn}
                    </span>
                  </>
                )}
              </nav>
              <h1 className="text-xl sm:text-[22px] font-semibold text-[#29251F] dark:text-[var(--color-ink)] tracking-tight leading-snug">
                {lang === 'ar' ? currentMeta.titleAr : currentMeta.titleEn}
              </h1>
              <p className="text-[13px] text-[#6E675C] dark:text-[var(--color-muted)] mt-0.5 max-w-2xl leading-relaxed">
                {lang === 'ar' ? currentMeta.subtitleAr : currentMeta.subtitleEn}
              </p>
            </div>

            {previewControls}
          </div>
        </div>
      </div>

      {/* Main Container: Sidebar (Right in RTL / Left in LTR) + Content */}
      <div className="max-w-[1320px] mx-auto px-3.5 sm:px-6 lg:px-8 py-4 sm:py-7 lg:py-8">
        {/* Mobile Compact Profile Header + Drawer Trigger */}
        <div className="lg:hidden mb-4 flex items-center justify-between gap-3 bg-[#FAF9F6] dark:bg-[var(--color-surface)] border border-[#E5E0D6] dark:border-[var(--color-border)] rounded-xl px-3 py-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <Avatar src={profile.avatarUrl} name={displayName} size="sm" />
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-[#29251F] dark:text-[var(--color-ink)] truncate">
                {displayName}
              </p>
              <p className="text-[11px] text-[#6E675C] dark:text-[var(--color-muted)] truncate">
                {ROLE_LABELS[role][lang]} · {lang === 'ar' ? currentMeta.labelAr : currentMeta.labelEn}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="min-h-[44px] px-3.5 rounded-lg bg-white dark:bg-[#231B14] border border-[#DED8CD] dark:border-[var(--color-border)] text-xs font-medium text-[#29251F] dark:text-[var(--color-ink)] inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
            aria-label={lang === 'ar' ? 'فتح قائمة الحساب' : 'Open account menu'}
          >
            <Menu className="w-4 h-4 text-[#4E3B29] dark:text-[#E6C891]" strokeWidth={1.75} />
            <span>{lang === 'ar' ? 'القائمة' : 'Menu'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[264px_minmax(0,1fr)] gap-6 lg:gap-8 items-start">
          {/* Desktop Account Sidebar — naturally on Right in RTL, Left in LTR */}
          <aside className="hidden lg:block bg-[#FAF9F6] dark:bg-[var(--color-surface)] border border-[#E5E0D6] dark:border-[var(--color-border)] rounded-xl p-4 sticky top-20">
            {renderSidebarNav()}
          </aside>

          {/* Primary account panel (nested inside app shell main landmark) */}
          <div className="min-w-0" id="account-center-panel">
            {children}
          </div>
        </div>
      </div>

      {/* Mobile Slide-Over Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label={lang === 'ar' ? 'قائمة مركز الحساب' : 'Account Center menu'}
        >
          <div
            className="fixed inset-0 bg-[#29251F]/45 backdrop-blur-[1px]"
            onClick={() => setDrawerOpen(false)}
          />
          <div
            className={`relative z-10 w-[85vw] max-w-[310px] h-full bg-[#FAF9F6] dark:bg-[#241C14] shadow-xl flex flex-col ${
              lang === 'ar' ? 'ms-auto border-s border-[#E5E0D6] dark:border-[var(--color-border)]' : 'me-auto border-e border-[#E5E0D6] dark:border-[var(--color-border)]'
            }`}
          >
            <div className="flex items-center justify-between px-4 pt-[max(0.875rem,env(safe-area-inset-top))] pb-3.5 border-b border-[#E5E0D6] dark:border-[var(--color-border)] bg-white dark:bg-[#281F17]">
              <span className="text-sm font-semibold text-[#29251F] dark:text-[var(--color-ink)]">
                {lang === 'ar' ? 'قائمة الحساب' : 'Account Menu'}
              </span>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label={lang === 'ar' ? 'إغلاق القائمة' : 'Close menu'}
                className="w-11 h-11 rounded-lg flex items-center justify-center text-[#575148] hover:bg-[#FAF9F6] dark:text-[#CBBCA4] dark:hover:bg-[#33271C] cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] rifad-scroll">
              {renderSidebarNav(() => setDrawerOpen(false))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

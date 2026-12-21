import { AlertTriangle, ChevronLeft, ChevronRight, ClipboardCheck, ShieldCheck, Wallet } from 'lucide-react';
import type { AdminSection } from '../../../types/marketplace';

export interface AdminDailyPrioritiesProps {
  isEn?: boolean;
  pendingListingsCount: number;
  pendingVerificationsCount: number;
  pendingFinancialReviewsCount: number;
  openReportsCount: number;
  onNavigateSection: (section: AdminSection) => void;
}

/**
 * Compact, modular "Administrative Priorities Today" strip displaying
 * live operational backlog counts derived directly from supported state.
 * Ready for future integration with automated monitoring / decision intelligence.
 */
export function AdminDailyPriorities({
  isEn = false,
  pendingListingsCount,
  pendingVerificationsCount,
  pendingFinancialReviewsCount,
  openReportsCount,
  onNavigateSection,
}: AdminDailyPrioritiesProps) {
  const t = (ar: string, en: string) => (isEn ? en : ar);
  const ArrowIcon = isEn ? ChevronRight : ChevronLeft;

  const items: Array<{
    id: AdminSection;
    labelAr: string;
    labelEn: string;
    hintAr: string;
    hintEn: string;
    count: number;
    icon: typeof ClipboardCheck;
    toneClass: string;
    countClass: string;
  }> = [
    {
      id: 'listings',
      labelAr: 'مراجعة الإعلانات',
      labelEn: 'Listing reviews',
      hintAr: 'إعلانات بانتظار الاعتماد',
      hintEn: 'Awaiting approval',
      count: pendingListingsCount,
      icon: ClipboardCheck,
      toneClass: 'bg-[var(--color-green-soft)] text-[var(--color-green-ink)]',
      countClass: pendingListingsCount > 0 ? 'text-[var(--color-green)]' : 'text-[var(--color-muted)]',
    },
    {
      id: 'verification',
      labelAr: 'توثيق المربين',
      labelEn: 'Breeder verification',
      hintAr: 'طلبات توثيق مفتوحة',
      hintEn: 'Pending requests',
      count: pendingVerificationsCount,
      icon: ShieldCheck,
      toneClass: 'bg-[var(--color-gold-soft)] text-[var(--color-gold-ink)]',
      countClass: pendingVerificationsCount > 0 ? 'text-[var(--color-gold-ink)]' : 'text-[var(--color-muted)]',
    },
    {
      id: 'commissions',
      labelAr: 'مراجعة الحوالات',
      labelEn: 'Financial reviews',
      hintAr: 'حوالات عمولة 1% قيد المطابقة',
      hintEn: '1% transfers to reconcile',
      count: pendingFinancialReviewsCount,
      icon: Wallet,
      toneClass: 'bg-[var(--color-gold-soft)] text-[var(--color-gold-ink)]',
      countClass: pendingFinancialReviewsCount > 0 ? 'text-[var(--admin-warn)]' : 'text-[var(--color-muted)]',
    },
    {
      id: 'moderation',
      labelAr: 'البلاغات المفتوحة',
      labelEn: 'Open reports',
      hintAr: 'بلاغات تتطلب قراراً',
      hintEn: 'Awaiting moderation',
      count: openReportsCount,
      icon: AlertTriangle,
      toneClass: openReportsCount > 0 ? 'bg-[var(--admin-neg-bg)] text-[var(--admin-neg)]' : 'bg-[var(--admin-neutral-bg)] text-[var(--admin-neutral)]',
      countClass: openReportsCount > 0 ? 'text-[var(--admin-neg)]' : 'text-[var(--color-muted)]',
    },
  ];

  const totalOpen = items.reduce((s, x) => s + x.count, 0);

  return (
    <section
      className="mirbah-card p-3"
      data-testid="admin-daily-priorities"
      aria-label={t('أولويات الإدارة اليوم', 'Administrative priorities today')}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2 px-0.5">
        <div className="flex items-center gap-2">
          <h2 className="text-[12.5px] font-semibold text-[var(--color-ink)]">
            {t('أولويات الإدارة اليوم', 'Administrative priorities today')}
          </h2>
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-gold)]" aria-hidden="true" />
        </div>
        <span className="text-[11px] font-medium text-[var(--color-muted)] tabular-nums">
          {totalOpen > 0
            ? t(`${totalOpen} مهمة مفتوحة`, `${totalOpen} open items`)
            : t('لا توجد مهام عاجلة', 'All clear')}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigateSection(item.id)}
              className="group flex items-center justify-between gap-2.5 rounded-md border border-[var(--color-border)] bg-[var(--color-canvas)] hover:bg-[var(--color-surface)] hover:border-[var(--color-border-strong)] px-2.5 py-2 text-start cursor-pointer"
            >
              <span className="flex items-center gap-2 min-w-0">
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${item.toneClass}`}
                  aria-hidden="true"
                >
                  <Icon size={12.5} aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[12px] font-semibold text-[var(--color-ink)] truncate leading-tight">
                    {isEn ? item.labelEn : item.labelAr}
                  </span>
                  <span className="block text-[10.5px] text-[var(--color-subtle)] truncate leading-tight mt-0.5">
                    {isEn ? item.hintEn : item.hintAr}
                  </span>
                </span>
              </span>

              <span className="flex items-center gap-1 shrink-0">
                <span className={`text-[15px] font-bold tabular-nums leading-none ${item.countClass}`}>
                  {item.count}
                </span>
                <ArrowIcon
                  size={12}
                  className="text-[var(--color-subtle)] group-hover:text-[var(--color-ink)]"
                  aria-hidden="true"
                />
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

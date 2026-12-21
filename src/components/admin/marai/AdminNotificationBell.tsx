import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Bell, ChevronLeft, ChevronRight, ClipboardCheck, ShieldCheck, Wallet } from 'lucide-react';
import type { AdminSection } from '../../../types/marketplace';

export interface AdminNotificationItem {
  id: string;
  section: AdminSection;
  titleAr: string;
  titleEn: string;
  count: number;
  tone: 'green' | 'gold' | 'warn' | 'neg';
  metaAr?: string;
  metaEn?: string;
}

export interface AdminNotificationBellProps {
  items: AdminNotificationItem[];
  isEn?: boolean;
  onSelectSection: (section: AdminSection) => void;
  /** Optional hook for future integration with RIFAD real-time notifications store */
  onMarkAllRead?: () => void;
}

const TONE_ICON_MAP: Record<AdminNotificationItem['tone'], typeof ClipboardCheck> = {
  green: ClipboardCheck,
  gold: Wallet,
  warn: ShieldCheck,
  neg: AlertTriangle,
};

const TONE_CLASS_MAP: Record<AdminNotificationItem['tone'], string> = {
  green: 'bg-[var(--color-green-soft)] text-[var(--color-green-ink)]',
  gold: 'bg-[var(--color-gold-soft)] text-[var(--color-gold-ink)]',
  warn: 'bg-[var(--admin-warn-bg)] text-[var(--admin-warn)]',
  neg: 'bg-[var(--admin-neg-bg)] text-[var(--admin-neg)]',
};

/**
 * Modular header notification bell designed for seamless integration
 * with the live RIFAD notification feed. Currently surfaces real
 * pending operational counts passed from parent state (no fake alerts).
 */
export function AdminNotificationBell({
  items,
  isEn = false,
  onSelectSection,
  onMarkAllRead,
}: AdminNotificationBellProps) {
  const t = (ar: string, en: string) => (isEn ? en : ar);
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const activeItems = items.filter((item) => item.count > 0);
  const totalUnread = activeItems.reduce((sum, item) => sum + item.count, 0);
  const ArrowIcon = isEn ? ChevronRight : ChevronLeft;

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  return (
    <div className="relative shrink-0" ref={containerRef} data-testid="admin-notification-bell">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={t(
          `الإشعارات التشغيلية (${totalUnread})`,
          `Operational notifications (${totalUnread})`
        )}
        title={t('الإشعارات والمهام المعلقة', 'Pending notifications')}
        className="relative h-7 w-7 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-cream)] inline-flex items-center justify-center text-[var(--color-muted)] hover:text-[var(--color-ink)] cursor-pointer"
      >
        <Bell size={12.5} aria-hidden="true" />
        {totalUnread > 0 && (
          <span
            className="absolute -top-1 -end-1 min-w-[14px] h-[14px] px-1 rounded-full bg-[var(--color-green)] text-white text-[9px] font-bold leading-none inline-flex items-center justify-center tabular-nums ring-2 ring-[var(--color-surface)]"
            aria-hidden="true"
          >
            {totalUnread > 99 ? '99+' : totalUnread}
          </span>
        )}
      </button>

      {open && (
        <div
          role="menu"
          className="absolute end-0 top-9 z-50 w-72 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] shadow-md overflow-hidden"
        >
          <div className="px-3 py-2 border-b border-[var(--color-border)] flex items-center justify-between gap-2 bg-[#FAFBF9] dark:bg-[var(--color-cream)]">
            <span className="text-[12px] font-semibold text-[var(--color-ink)]">
              {t('التنبيهات التشغيلية', 'Operational queue')}
            </span>
            <span className="text-[10.5px] font-semibold text-[var(--color-muted)] tabular-nums">
              {totalUnread} {t('معلق', 'pending')}
            </span>
          </div>

          {activeItems.length === 0 ? (
            <p className="px-3 py-6 text-center text-[12px] text-[var(--color-muted)]">
              {t('لا توجد مهام معلقة حالياً.', 'All operational queues are clear.')}
            </p>
          ) : (
            <ul className="divide-y divide-[var(--color-border)] max-h-72 overflow-y-auto souq-thin-scrollbar">
              {activeItems.map((item) => {
                const Icon = TONE_ICON_MAP[item.tone];
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onSelectSection(item.section);
                        setOpen(false);
                      }}
                      className="w-full px-3 py-2.5 flex items-center justify-between gap-2.5 text-start hover:bg-[var(--color-canvas)] cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${TONE_CLASS_MAP[item.tone]}`}
                          aria-hidden="true"
                        >
                          <Icon size={13} aria-hidden="true" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-[12px] font-semibold text-[var(--color-ink)] truncate">
                            {isEn ? item.titleEn : item.titleAr}
                          </span>
                          {(item.metaAr || item.metaEn) && (
                            <span className="block text-[10.5px] text-[var(--color-subtle)] truncate">
                              {isEn ? item.metaEn : item.metaAr}
                            </span>
                          )}
                        </span>
                      </span>
                      <span className="flex items-center gap-1 shrink-0">
                        <span className="text-[11px] font-bold tabular-nums text-[var(--color-ink)]">
                          {item.count}
                        </span>
                        <ArrowIcon size={12} className="text-[var(--color-subtle)]" aria-hidden="true" />
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {onMarkAllRead && totalUnread > 0 && (
            <div className="px-3 py-2 border-t border-[var(--color-border)] bg-[#FAFBF9] dark:bg-[var(--color-cream)] flex justify-end">
              <button
                type="button"
                onClick={() => {
                  onMarkAllRead();
                  setOpen(false);
                }}
                className="text-[11px] font-semibold text-[var(--color-green)] hover:underline cursor-pointer"
              >
                {t('تحديد الكل كمقروء', 'Mark all as read')}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

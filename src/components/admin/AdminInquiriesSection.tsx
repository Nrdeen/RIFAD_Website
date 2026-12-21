import { CheckCircle2, Clock, Mail, Search } from 'lucide-react';
import type { AdminInquiryItem, InquiryStatus } from '../../types/marketplace';
import { api } from '../../lib/api';
import { formatRelativeArabicTime } from '../../lib/format';
import { AdminKpiCard, AdminPaginationFooter } from './AdminShared';

interface AdminInquiriesSectionProps {
  inquiries: AdminInquiryItem[];
  summary: {
    total: number;
    newCount: number;
    inProgressCount: number;
    resolvedCount: number;
  } | null;
  inquiriesTotal: number;
  inquiriesHasMore: boolean;
  loadingInquiries: boolean;
  loadingMoreInquiries: boolean;
  inquiriesError: string;
  statusFilter: 'all' | InquiryStatus;
  kindFilter: 'all' | 'contact' | 'service_request';
  search: string;
  noteDrafts: Record<string, string>;
  busyRefId: string | null;
  isEn?: boolean;
  onStatusFilterChange: (val: 'all' | InquiryStatus) => void;
  onKindFilterChange: (val: 'all' | 'contact' | 'service_request') => void;
  onSearchChange: (val: string) => void;
  onNoteDraftChange: (refId: string, note: string) => void;
  onBusyChange: (refId: string | null) => void;
  onLoadMore: () => void;
  onReload: () => Promise<void>;
  onNotify?: (message: string) => void;
}

const STATUS_LABEL_AR: Record<InquiryStatus, string> = {
  new: 'جديد',
  in_progress: 'قيد المتابعة',
  resolved: 'مكتمل',
};

const STATUS_LABEL_EN: Record<InquiryStatus, string> = {
  new: 'New',
  in_progress: 'In progress',
  resolved: 'Resolved',
};

const STATUS_TEXT_CLASS: Record<InquiryStatus, string> = {
  new: 'text-[var(--admin-warn)]',
  in_progress: 'text-[var(--color-green)]',
  resolved: 'text-[var(--admin-pos)]',
};

export function AdminInquiriesSection({
  inquiries,
  summary,
  inquiriesTotal,
  inquiriesHasMore,
  loadingInquiries,
  loadingMoreInquiries,
  inquiriesError,
  statusFilter,
  kindFilter,
  search,
  noteDrafts,
  busyRefId,
  isEn = false,
  onStatusFilterChange,
  onKindFilterChange,
  onSearchChange,
  onNoteDraftChange,
  onBusyChange,
  onLoadMore,
  onReload,
  onNotify,
}: AdminInquiriesSectionProps) {
  const t = (ar: string, en: string) => (isEn ? en : ar);
  const locale = isEn ? 'en' : 'ar';
  const statusLabel = isEn ? STATUS_LABEL_EN : STATUS_LABEL_AR;

  const handleStatusUpdate = async (item: AdminInquiryItem, status: InquiryStatus) => {
    onBusyChange(item.referenceId);
    try {
      const note =
        noteDrafts[item.referenceId] !== undefined
          ? noteDrafts[item.referenceId]
          : item.adminNote || '';
      await api.updateAdminInquiry(item.referenceId, { status, adminNote: note });
      await onReload();
      onNotify?.(
        t(
          `تم تحديث حالة الطلب ${item.referenceId} إلى «${statusLabel[status]}»`,
          `Updated ${item.referenceId} to "${statusLabel[status]}".`
        )
      );
    } catch (err: any) {
      onNotify?.(err?.message || t('تعذر تحديث حالة الاستفسار', 'Failed to update inquiry.'));
    } finally {
      onBusyChange(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 items-stretch">
        <AdminKpiCard label={t('إجمالي الطلبات', 'Total inquiries')} value={summary?.total ?? inquiriesTotal} icon={Mail} iconTone="neutral" />
        <AdminKpiCard label={t('طلبات جديدة', 'New')} value={summary?.newCount ?? 0} icon={Mail} iconTone="warn" accentClass="text-[var(--admin-warn)]" />
        <AdminKpiCard label={t('قيد المتابعة', 'In progress')} value={summary?.inProgressCount ?? 0} icon={Clock} iconTone="gold" />
        <AdminKpiCard label={t('مكتملة', 'Resolved')} value={summary?.resolvedCount ?? 0} icon={CheckCircle2} iconTone="green" accentClass="text-[var(--admin-pos)]" />
      </div>

      <div className="mirbah-card p-4 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          <div className="md:col-span-6 relative">
            <Search
              size={14}
              className="absolute start-3 top-1/2 -translate-y-1/2 text-[var(--color-subtle)] pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={t(
                'بحث برقم المرجع أو الاسم أو الجوال أو الرسالة...',
                'Search reference, name, phone, or message...'
              )}
              className="w-full h-9 ps-9 pe-3 rounded-md border border-[var(--color-border)] bg-[var(--color-canvas)] text-[13px]"
            />
          </div>
          <div className="md:col-span-3">
            <select
              value={statusFilter}
              onChange={(e) => onStatusFilterChange(e.target.value as any)}
              className="w-full h-9 px-2.5 rounded-md border border-[var(--color-border)] bg-[var(--color-canvas)] text-[12.5px] font-medium"
            >
              <option value="all">{t('كل الحالات', 'All statuses')}</option>
              <option value="new">{t('جديد', 'New')}</option>
              <option value="in_progress">{t('قيد المتابعة', 'In progress')}</option>
              <option value="resolved">{t('مكتمل', 'Resolved')}</option>
            </select>
          </div>
          <div className="md:col-span-3">
            <select
              value={kindFilter}
              onChange={(e) => onKindFilterChange(e.target.value as any)}
              className="w-full h-9 px-2.5 rounded-md border border-[var(--color-border)] bg-[var(--color-canvas)] text-[12.5px] font-medium"
            >
              <option value="all">{t('كل الأنواع', 'All types')}</option>
              <option value="contact">{t('رسائل التواصل', 'Contact messages')}</option>
              <option value="service_request">{t('طلبات الخدمات اللوجستية', 'Logistics requests')}</option>
            </select>
          </div>
        </div>

        {inquiriesError && <p className="text-[12px] text-[var(--admin-neg)]">{inquiriesError}</p>}

        {loadingInquiries && inquiries.length === 0 ? (
          <p className="py-10 text-center text-[12.5px] text-[var(--color-muted)]">{t('جاري التحميل...', 'Loading...')}</p>
        ) : inquiries.length === 0 ? (
          <p className="py-10 text-center text-[12.5px] text-[var(--color-muted)]">
            {t('لا توجد رسائل أو طلبات مطابقة.', 'No matching inquiries found.')}
          </p>
        ) : (
          <div className="divide-y divide-[var(--color-border)]">
            {inquiries.map((item) => {
              const draft =
                noteDrafts[item.referenceId] !== undefined
                  ? noteDrafts[item.referenceId]
                  : item.adminNote || '';
              const contactLine = item.phone || item.contact || item.email || '—';
              const bodyText = item.message || item.details || '';
              return (
                <div key={item.referenceId} className="py-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-[var(--color-ink)]">{item.name || t('زائر', 'Guest')}</span>
                      <span className="text-[var(--color-border-strong)]">·</span>
                      <span className="text-[var(--color-muted)]">
                        {item.kind === 'service_request'
                          ? item.serviceType || t('خدمة لوجستية', 'Logistics request')
                          : t('تواصل معنا', 'Contact')}
                      </span>
                      <span className="text-[var(--color-border-strong)]">·</span>
                      <span className={`font-medium ${STATUS_TEXT_CLASS[item.status]}`}>
                        {statusLabel[item.status]}
                      </span>
                    </div>
                    <span className="text-[11.5px] text-[var(--color-subtle)] tabular-nums">
                      {item.referenceId} · <span dir="ltr">{contactLine}</span> ·{' '}
                      {formatRelativeArabicTime(item.receivedAt, locale)}
                    </span>
                  </div>

                  <p className="text-[12.5px] text-[var(--color-ink)] bg-[var(--color-canvas)] rounded-md border border-[var(--color-border)] p-3 leading-relaxed">
                    {item.topic ? <strong className="block mb-1 font-semibold">{item.topic}</strong> : null}
                    {bodyText}
                  </p>

                  <div className="flex flex-col md:flex-row md:items-center gap-2">
                    <input
                      type="text"
                      value={draft}
                      onChange={(e) => onNoteDraftChange(item.referenceId, e.target.value)}
                      placeholder={t('ملاحظة إدارية داخلية...', 'Internal admin note...')}
                      className="flex-1 h-8 px-2.5 rounded-md border border-[var(--color-border)] bg-[var(--color-canvas)] text-[12px]"
                    />
                    <div className="flex flex-wrap gap-1.5 shrink-0">
                      {(['new', 'in_progress', 'resolved'] as const).map((nextStatus) => (
                        <button
                          key={nextStatus}
                          type="button"
                          disabled={busyRefId === item.referenceId}
                          onClick={() => handleStatusUpdate(item, nextStatus)}
                          className={`h-8 px-2.5 rounded-md text-[11.5px] font-medium cursor-pointer border ${
                            item.status === nextStatus
                              ? 'bg-[var(--color-green)] text-white border-[var(--color-green)]'
                              : 'bg-[var(--color-surface)] text-[var(--color-muted)] hover:text-[var(--color-ink)] border-[var(--color-border)]'
                          }`}
                        >
                          {statusLabel[nextStatus]}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <AdminPaginationFooter
          shownCount={inquiries.length}
          totalCount={inquiriesTotal}
          hasMore={inquiriesHasMore}
          loadingMore={loadingMoreInquiries}
          isEn={isEn}
          onLoadMore={onLoadMore}
          itemLabel={t('طلب', 'inquiries')}
        />
      </div>
    </div>
  );
}

import { Download, Search } from 'lucide-react';
import type { AuditLog } from '../../types/marketplace';
import { formatRelativeArabicTime } from '../../lib/format';
import {
  AdminPaginationFooter,
  AUDIT_TARGET_LABELS,
  AUDIT_TARGET_LABELS_EN,
  downloadCsv,
} from './AdminShared';

interface AdminAuditSectionProps {
  auditLogs: AuditLog[];
  auditTotal: number;
  auditHasMore: boolean;
  loadingAudit: boolean;
  loadingMoreAudit: boolean;
  auditError: string;
  auditTypeFilter: string;
  auditSearch: string;
  isEn?: boolean;
  onTypeFilterChange: (val: string) => void;
  onSearchChange: (val: string) => void;
  onLoadMore: () => void;
  onNotify?: (message: string) => void;
}

export function AdminAuditSection({
  auditLogs,
  auditTotal,
  auditHasMore,
  loadingAudit,
  loadingMoreAudit,
  auditError,
  auditTypeFilter,
  auditSearch,
  isEn = false,
  onTypeFilterChange,
  onSearchChange,
  onLoadMore,
  onNotify,
}: AdminAuditSectionProps) {
  const t = (ar: string, en: string) => (isEn ? en : ar);
  const locale = isEn ? 'en' : 'ar';
  const labels = isEn ? AUDIT_TARGET_LABELS_EN : AUDIT_TARGET_LABELS;

  const handleExport = () => {
    downloadCsv(
      `mirbah-audit-logs-${new Date().toISOString().slice(0, 10)}.csv`,
      isEn
        ? ['ID', 'Actor', 'Action', 'Type', 'Target ID', 'Details', 'Created At']
        : ['المعرف', 'المنفذ', 'الإجراء', 'النوع', 'معرف الهدف', 'التفاصيل', 'التاريخ'],
      auditLogs.map((a) => [
        a.id,
        a.actorName,
        a.action,
        labels[a.targetType] || a.targetType,
        a.targetId,
        a.note || '',
        a.createdAt,
      ])
    );
    onNotify?.(t('تم تصدير سجل الرقابة والتدقيق بصيغة CSV', 'Audit logs exported as CSV.'));
  };

  return (
    <div className="space-y-4">
      <div className="mirbah-card p-3.5 grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
        <div className="md:col-span-6 relative">
          <Search
            size={14}
            className="absolute start-3 top-1/2 -translate-y-1/2 text-[var(--color-subtle)] pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={auditSearch}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t(
              'بحث في تفاصيل الإجراء أو معرف الهدف...',
              'Search action details, actor, or target ID...'
            )}
            className="w-full h-9 ps-9 pe-3 rounded-md border border-[var(--color-border)] bg-[var(--color-canvas)] text-[13px]"
          />
        </div>
        <div className="md:col-span-4">
          <select
            value={auditTypeFilter}
            onChange={(e) => onTypeFilterChange(e.target.value)}
            aria-label={t('تصفية حسب نوع الهدف', 'Filter by target type')}
            className="w-full h-9 px-2.5 rounded-md border border-[var(--color-border)] bg-[var(--color-canvas)] text-[12.5px] font-medium"
          >
            <option value="all">{t('كل العمليات', 'All event types')}</option>
            {Object.entries(labels).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-2 flex justify-end">
          <button
            type="button"
            onClick={handleExport}
            className="w-full md:w-auto h-9 px-3 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-cream)] text-[12px] font-medium text-[var(--color-ink)] inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Download size={13} aria-hidden="true" />
            <span>{t('تصدير CSV', 'Export CSV')}</span>
          </button>
        </div>
      </div>

      {auditError && (
        <div className="p-3 rounded-md bg-[var(--admin-neg-bg)] border border-[var(--admin-neg)]/30 text-[12px] text-[var(--admin-neg)]">
          {auditError}
        </div>
      )}

      <div className="mirbah-card overflow-hidden">
        {loadingAudit && auditLogs.length === 0 ? (
          <p className="p-10 text-center text-[12.5px] text-[var(--color-muted)]">
            {t('جاري تحميل السجل...', 'Loading audit log...')}
          </p>
        ) : auditLogs.length === 0 ? (
          <p className="p-10 text-center text-[12.5px] text-[var(--color-muted)]">
            {t('لا توجد سجلات مطابقة.', 'No matching audit events.')}
          </p>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th className="text-start">{t('النوع', 'TYPE')}</th>
                    <th className="text-start">{t('المنفذ والإجراء', 'ACTOR & ACTION')}</th>
                    <th className="text-start">{t('التفاصيل', 'DETAILS')}</th>
                    <th className="text-end">{t('التوقيت', 'TIMESTAMP')}</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.map((entry) => (
                    <tr key={entry.id}>
                      <td className="font-medium text-[var(--color-green)] whitespace-nowrap">
                        {labels[entry.targetType] || entry.targetType}
                      </td>
                      <td>
                        <p className="font-semibold text-[var(--color-ink)]">{entry.actorName}</p>
                        <p className="font-mono text-[11px] text-[var(--color-subtle)]">
                          {entry.action} · {entry.targetId}
                        </p>
                      </td>
                      <td className="text-[var(--color-muted)]">{entry.note || '—'}</td>
                      <td className="text-end text-[var(--color-subtle)] tabular-nums whitespace-nowrap">
                        {formatRelativeArabicTime(entry.createdAt, locale)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="md:hidden divide-y divide-[var(--color-border)]">
              {auditLogs.map((entry) => (
                <div key={`mob-${entry.id}`} className="p-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[12px]">
                    <span className="font-semibold text-[var(--color-green)]">
                      {labels[entry.targetType] || entry.targetType}
                    </span>
                    <span className="text-[11px] text-[var(--color-subtle)] tabular-nums">
                      {formatRelativeArabicTime(entry.createdAt, locale)}
                    </span>
                  </div>
                  <p className="text-[12.5px] text-[var(--color-ink)] leading-relaxed">
                    {entry.note || entry.action}
                  </p>
                  <p className="text-[11px] font-mono text-[var(--color-subtle)]">
                    {entry.actorName} · {entry.action} · {entry.targetId}
                  </p>
                </div>
              ))}
            </div>
          </>
        )}

        <div className="px-4 pb-3.5">
          <AdminPaginationFooter
            shownCount={auditLogs.length}
            totalCount={auditTotal}
            hasMore={auditHasMore}
            loadingMore={loadingMoreAudit}
            isEn={isEn}
            onLoadMore={onLoadMore}
            itemLabel={t('عملية', 'events')}
          />
        </div>
      </div>
    </div>
  );
}

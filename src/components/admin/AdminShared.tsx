import { useEffect, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Loader2 } from 'lucide-react';
import type { UserRole } from '../../types/marketplace';

export function useDebouncedValue<T>(value: T, delayMs = 250): T {
  const [debounced, setDebounced] = useState<T>(value);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebounced(value);
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}

export function userRoleLabel(role: UserRole | string, isEn = false): string {
  if (isEn) {
    if (role === 'admin') return 'Administrator';
    if (role === 'seller') return 'Breeder / Seller';
    return 'Buyer';
  }
  if (role === 'admin') return 'مشرف الإدارة';
  if (role === 'seller') return 'بائع ومربي';
  return 'مشتري';
}

export const AUDIT_TARGET_LABELS: Record<string, string> = {
  listing: 'إعلان',
  seller: 'مربي / بائع',
  user: 'مستخدم',
  report: 'بلاغ',
  comment: 'تعليق',
  commission: 'عمولة / حوالة',
  category: 'تصنيف',
  breed: 'سلالة',
  price: 'سعر استرشادي',
  article: 'مقال',
  faq: 'سؤال شائع',
  inquiry: 'استفسار',
  review: 'تقييم',
  site_customization: 'تخصيص الموقع',
};

export const AUDIT_TARGET_LABELS_EN: Record<string, string> = {
  listing: 'Listing',
  seller: 'Breeder / Seller',
  user: 'User',
  report: 'Report',
  comment: 'Comment',
  commission: 'Commission',
  category: 'Category',
  breed: 'Breed',
  price: 'Indicative Price',
  article: 'Article',
  faq: 'FAQ',
  inquiry: 'Inquiry',
  review: 'Review',
  site_customization: 'Design Studio',
};

function escapeCsvCell(raw: string | number | null | undefined): string {
  if (raw === null || raw === undefined) return '""';
  const text = String(raw).replace(/"/g, '""');
  return `"${text}"`;
}

export function downloadCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>
): void {
  const csvLines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  const blob = new Blob([`\uFEFF${csvLines.join('\n')}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export interface AdminKpiCardProps {
  label: string;
  value: string | number;
  meta?: string;
  accentClass?: string;
  icon?: React.ComponentType<{ size?: number; className?: string; 'aria-hidden'?: boolean }>;
  iconTone?: 'green' | 'gold' | 'warn' | 'neg' | 'neutral';
  delta?: string;
  deltaDirection?: 'up' | 'down' | 'neutral';
  progressPct?: number;
  progressCaption?: string;
  sourceLabel?: string;
  sparkline?: number[];
}

function MiniSparkline({ data, tone }: { data: number[]; tone: 'green' | 'gold' | 'warn' | 'neg' | 'neutral' }) {
  if (!data || data.length < 2) return null;
  const max = Math.max(...data);
  const min = Math.min(...data);
  const range = max - min || 1;
  const w = 64;
  const h = 22;
  const pad = 2;
  const pts = data.map((v, i) => {
    const x = pad + (i / (data.length - 1)) * (w - pad * 2);
    const y = h - pad - ((v - min) / range) * (h - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const stroke =
    tone === 'neg'
      ? '#B23A32'
      : tone === 'warn'
      ? '#A8722B'
      : tone === 'gold'
      ? '#C4A16B'
      : tone === 'neutral'
      ? '#64716B'
      : '#176B53';
  const areaPts = `${pad},${h - pad} ${pts.join(' ')} ${w - pad},${h - pad}`;

  return (
    <svg
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      className="shrink-0 overflow-visible"
      aria-hidden="true"
    >
      <polygon points={areaPts} fill={stroke} opacity={0.1} />
      <polyline
        fill="none"
        stroke={stroke}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts.join(' ')}
      />
    </svg>
  );
}

const ICON_TONE_CLASS: Record<NonNullable<AdminKpiCardProps['iconTone']>, string> = {
  green: 'bg-[var(--color-green-soft)] text-[var(--color-green-ink)]',
  gold: 'bg-[var(--color-gold-soft)] text-[var(--color-gold-ink)]',
  warn: 'bg-[var(--admin-warn-bg)] text-[var(--admin-warn)]',
  neg: 'bg-[var(--admin-neg-bg)] text-[var(--admin-neg)]',
  neutral: 'bg-[var(--admin-neutral-bg)] text-[var(--admin-neutral)]',
};

export function AdminKpiCard({
  label,
  value,
  meta,
  accentClass = 'text-[var(--color-ink)]',
  icon: Icon,
  iconTone = 'green',
  delta,
  deltaDirection = 'neutral',
  progressPct,
  progressCaption,
  sourceLabel,
  sparkline,
}: AdminKpiCardProps) {
  const clampedPct =
    typeof progressPct === 'number' ? Math.max(0, Math.min(100, progressPct)) : null;

  const sparkTone: NonNullable<AdminKpiCardProps['iconTone']> =
    deltaDirection === 'down' ? 'neg' : deltaDirection === 'up' ? 'green' : iconTone;

  return (
    <div className="mirbah-card h-full px-3 py-2.5 flex flex-col justify-between gap-1.5 min-h-[74px]">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 space-y-0.5">
          <p className="text-[11px] font-medium text-[var(--color-muted)] leading-tight truncate">
            {label}
          </p>
          <p
            className={`text-[18.5px] sm:text-[19.5px] font-bold tracking-[-0.025em] leading-tight tabular-nums ${accentClass}`}
          >
            {typeof value === 'number' ? value.toLocaleString('en-US') : value}
          </p>
        </div>

        {Icon ? (
          <span
            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${ICON_TONE_CLASS[iconTone]}`}
            aria-hidden="true"
          >
            <Icon size={13} aria-hidden={true} />
          </span>
        ) : sparkline && sparkline.length >= 2 ? (
          <MiniSparkline data={sparkline} tone={sparkTone} />
        ) : null}
      </div>

      <div className="flex items-end justify-between gap-2 min-h-[14px]">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
            {delta && (
              <span
                className={`inline-flex items-center gap-0.5 text-[10.5px] font-semibold tabular-nums whitespace-nowrap ${
                  deltaDirection === 'up'
                    ? 'text-[var(--admin-pos)]'
                    : deltaDirection === 'down'
                    ? 'text-[var(--admin-neg)]'
                    : 'text-[var(--color-muted)]'
                }`}
              >
                {deltaDirection === 'up' && <ArrowUpRight size={10.5} aria-hidden="true" />}
                {deltaDirection === 'down' && <ArrowDownRight size={10.5} aria-hidden="true" />}
                <span>{delta}</span>
              </span>
            )}
            {(sourceLabel || meta) && (
              <span className="text-[10.5px] text-[var(--color-subtle)] truncate leading-tight">
                {sourceLabel || meta}
              </span>
            )}
          </div>

          {clampedPct !== null && (
            <div className="flex items-center gap-1.5">
              <div className="relative h-[2.5px] flex-1 rounded-full bg-[var(--color-border)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[var(--color-accent)]"
                  style={{ width: `${clampedPct}%` }}
                />
              </div>
              {progressCaption && (
                <span className="text-[10px] font-medium text-[var(--color-muted)] tabular-nums shrink-0">
                  {progressCaption}
                </span>
              )}
            </div>
          )}
        </div>

        {Icon && sparkline && sparkline.length >= 2 && (
          <MiniSparkline data={sparkline} tone={sparkTone} />
        )}
      </div>
    </div>
  );
}

interface AdminPaginationFooterProps {
  shownCount: number;
  totalCount: number;
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
  itemLabel?: string;
  isEn?: boolean;
}

export function AdminPaginationFooter({
  shownCount,
  totalCount,
  hasMore,
  loadingMore,
  onLoadMore,
  itemLabel = 'عنصر',
  isEn = false,
}: AdminPaginationFooterProps) {
  if (totalCount === 0 && shownCount === 0) return null;

  return (
    <div className="pt-3.5 mt-3.5 border-t border-[var(--color-border)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 text-[12px] text-[var(--color-muted)]">
      <p className="tabular-nums">
        {isEn ? (
          <>
            Showing <strong className="text-[var(--color-ink)] font-semibold">{shownCount}</strong> of{' '}
            <strong className="text-[var(--color-ink)] font-semibold">{totalCount}</strong> {itemLabel}
          </>
        ) : (
          <>
            عرض <strong className="text-[var(--color-ink)] font-semibold">{shownCount}</strong> من أصل{' '}
            <strong className="text-[var(--color-ink)] font-semibold">{totalCount}</strong> {itemLabel}
          </>
        )}
      </p>
      {hasMore && (
        <button
          type="button"
          onClick={onLoadMore}
          disabled={loadingMore}
          className="h-8 px-3.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-cream)] text-[12px] font-medium text-[var(--color-ink)] inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
        >
          {loadingMore && <Loader2 size={13} className="animate-spin" aria-hidden="true" />}
          <span>{loadingMore ? (isEn ? 'Loading...' : 'جاري التحميل...') : isEn ? 'Load more' : 'تحميل المزيد'}</span>
        </button>
      )}
    </div>
  );
}

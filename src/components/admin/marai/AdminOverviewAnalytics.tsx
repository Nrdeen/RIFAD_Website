import { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  AdminOverviewStats,
  Breed,
  Category,
  Listing,
  Region,
  SellerProfile,
} from '../../../types/marketplace';
import type { CommissionAdminSummary, CommissionRecord } from '../../../lib/commission';
import { formatPriceSar } from '../../../lib/format';

interface AdminOverviewAnalyticsProps {
  isEn: boolean;
  allListings: Listing[];
  categories: Category[];
  breeds: Breed[];
  regions: Region[];
  sellers: SellerProfile[];
  commissions: CommissionRecord[];
  commissionSummary: CommissionAdminSummary | null;
  overview: AdminOverviewStats | null;
  activeTab: 'overview' | 'categories' | 'regions';
  periodLabel?: string;
}

export function AdminOverviewAnalytics({
  isEn,
  allListings,
  categories,
  breeds,
  regions,
  sellers,
  commissions,
  commissionSummary,
  overview,
  activeTab,
  periodLabel,
}: AdminOverviewAnalyticsProps) {
  const t = (ar: string, en: string) => (isEn ? en : ar);

  // Build genuine time-series buckets directly from real commission / listing timestamps (no fabricated curves)
  const timelineSeries = useMemo(() => {
    const bucketMap = new Map<string, { sortKey: string; label: string; commissionsSar: number; listingCount: number }>();

    const formatBucket = (iso?: string | null) => {
      if (!iso) return null;
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return null;
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return {
        key: `${y}-${m}-${day}`,
        label: d.toLocaleDateString(isEn ? 'en-US' : 'ar-SA', { month: 'short', day: 'numeric' }),
      };
    };

    for (const c of commissions) {
      const b = formatBucket(c.createdAt);
      if (!b) continue;
      const entry = bucketMap.get(b.key) ?? {
        sortKey: b.key,
        label: b.label,
        commissionsSar: 0,
        listingCount: 0,
      };
      entry.commissionsSar += Number(c.commissionAmountSar) || 0;
      bucketMap.set(b.key, entry);
    }

    for (const l of allListings) {
      const b = formatBucket(l.createdAt);
      if (!b) continue;
      const entry = bucketMap.get(b.key) ?? {
        sortKey: b.key,
        label: b.label,
        commissionsSar: 0,
        listingCount: 0,
      };
      entry.listingCount += 1;
      bucketMap.set(b.key, entry);
    }

    return Array.from(bucketMap.values())
      .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
      .slice(-14);
  }, [commissions, allListings, isEn]);

  // Real listing status distribution for compact companion bar chart
  const statusMix = useMemo(() => {
    const counts = {
      Published: 0,
      Pending: 0,
      Sold: 0,
      Rejected: 0,
    };
    for (const item of allListings) {
      if (item.status in counts) {
        counts[item.status as keyof typeof counts] += 1;
      }
    }
    return [
      { label: t('منشور', 'Published'), value: counts.Published, color: '#103D35' },
      { label: t('مباع', 'Sold'), value: counts.Sold, color: '#176B53' },
      { label: t('قيد المراجعة', 'Pending'), value: counts.Pending, color: '#C4A16B' },
      { label: t('مرفوض', 'Rejected'), value: counts.Rejected, color: '#B23A32' },
    ];
  }, [allListings, isEn]);

  // Real category breakdown from filtered listings + categories
  const categoryBreakdown = useMemo(() => {
    const mainCats = categories.filter((c) => c.parentId === null);
    const totals = new Map<string, { amount: number; count: number }>();
    let grandTotal = 0;

    for (const item of allListings) {
      const val = Number(item.priceAmount) || 0;
      const catId = item.categoryId || 'other';
      const prev = totals.get(catId) ?? { amount: 0, count: 0 };
      totals.set(catId, { amount: prev.amount + val, count: prev.count + 1 });
      grandTotal += val;
    }

    const rows = mainCats.map((cat) => {
      const entry = totals.get(cat.id) ?? { amount: 0, count: 0 };
      const share = grandTotal > 0 ? Math.round((entry.amount / grandTotal) * 100) : 0;
      return { id: cat.id, name: cat.name, amount: entry.amount, count: entry.count, share };
    });

    if (commissions.some((c) => c.kind === 'featured_listing')) {
      const featSum = commissions
        .filter((c) => c.kind === 'featured_listing')
        .reduce((sum, r) => sum + (Number(r.commissionAmountSar) || 0), 0);
      if (featSum > 0) {
        rows.push({
          id: 'featured',
          name: isEn ? 'Featured upgrades' : 'تمييز الإعلانات',
          amount: featSum,
          count: commissions.filter((c) => c.kind === 'featured_listing').length,
          share: grandTotal > 0 ? Math.max(1, Math.round((featSum / grandTotal) * 100)) : 0,
        });
      }
    }

    return rows.sort((a, b) => b.amount - a.amount).slice(0, 5);
  }, [allListings, categories, commissions, isEn]);

  // Regional performance table from real listings, regions, sellers
  const regionalRows = useMemo(() => {
    return regions.slice(0, 5).map((reg) => {
      const regListings = allListings.filter((l) => l.regionId === reg.id);
      const soldCount = regListings.filter((l) => l.status === 'Sold').length;
      const activeCount = regListings.filter((l) => l.status === 'Published' || l.status === 'Sold').length;
      const sellerCount = new Set(regListings.map((l) => l.sellerId)).size;
      const rate = activeCount > 0 ? Math.round((soldCount / activeCount) * 100) : null;
      return {
        id: reg.id,
        name: reg.name,
        listings: regListings.length,
        sellers: sellerCount || (regListings.length > 0 && sellers.length > 0 ? 1 : 0),
        rate: rate !== null ? `${rate}%` : '—',
      };
    });
  }, [regions, allListings, sellers.length]);

  // Breed distribution for categories tab
  const breedRows = useMemo(() => {
    return breeds.slice(0, 6).map((b) => {
      const bListings = allListings.filter((l) => l.breedId === b.id);
      const totalVal = bListings.reduce((sum, item) => sum + (Number(item.priceAmount) || 0), 0);
      return {
        id: b.id,
        name: b.name,
        origin: b.origin || '—',
        count: bListings.length,
        valueSar: totalVal,
      };
    });
  }, [breeds, allListings]);

  const maxCatShare = Math.max(1, ...categoryBreakdown.map((r) => r.share || 1));
  const totalSeriesCommissions = timelineSeries.reduce((s, x) => s + x.commissionsSar, 0);
  const approvedInPeriod = useMemo(
    () =>
      commissions
        .filter((c) => c.status === 'approved')
        .reduce((s, c) => s + (Number(c.commissionAmountSar) || 0), 0),
    [commissions]
  );

  return (
    <div className="space-y-3.5">
      {/* Row 1: Compact Primary Chart + Listing Status Breakdown */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 items-stretch">
        <section className="mirbah-card p-3.5 xl:col-span-8 flex flex-col justify-between">
          <div className="flex flex-wrap items-start justify-between gap-2 mb-2.5">
            <div>
              <h2 className="text-[12.5px] font-semibold text-[var(--color-ink)]">
                {t('سجل العمولات المسجلة (1%)', 'Recorded 1% commission activity')}
              </h2>
              <p className="text-[10.5px] text-[var(--color-subtle)] mt-0.5">
                {periodLabel
                  ? t(
                      `حسب تاريخ التسجيل · ${periodLabel} · (يشمل المعلق والمعتمد)`,
                      `By record date · ${periodLabel} · (includes pending & approved)`
                    )
                  : t('توزيع فعلي حسب تاريخ التسجيل', 'Derived directly from recorded timestamps')}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[10.5px] text-[var(--color-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#176B53]" aria-hidden="true" />
                <span>
                  {t('المسجل:', 'Recorded:')}{' '}
                  <strong className="font-semibold text-[var(--color-ink)] tabular-nums">
                    {formatPriceSar(totalSeriesCommissions, isEn ? 'en' : 'ar')}
                  </strong>
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#C4A16B]" aria-hidden="true" />
                <span>
                  {t('المعتمد:', 'Approved:')}{' '}
                  <strong className="font-semibold text-[var(--color-ink)] tabular-nums">
                    {formatPriceSar(approvedInPeriod || (periodLabel ? 0 : commissionSummary?.totalApprovedSar || 0), isEn ? 'en' : 'ar')}
                  </strong>
                </span>
              </span>
            </div>
          </div>

          {timelineSeries.length === 0 ? (
            <div className="h-[184px] flex items-center justify-center rounded-md border border-dashed border-[var(--color-border)] bg-[var(--color-canvas)] text-[11.5px] text-[var(--color-subtle)]">
              {t('لا توجد سجلات زمنية في الفترة المختارة.', 'No dated records in the selected period.')}
            </div>
          ) : (
            <div className="h-[184px] w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={timelineSeries} margin={{ top: 6, right: 8, left: -4, bottom: 0 }}>
                  <defs>
                    <linearGradient id="mirbahCleanFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#176B53" stopOpacity={0.14} />
                      <stop offset="100%" stopColor="#176B53" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="var(--color-chart-grid)" strokeDasharray="3 3" />
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: 'var(--color-chart-tick)', fontSize: 10.5 }}
                    dy={6}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    width={46}
                    tick={{ fill: 'var(--color-chart-tick)', fontSize: 10.5 }}
                    tickFormatter={(v) => (v >= 1000 ? `${(v / 1000).toFixed(0)}k` : `${v}`)}
                  />
                  <Tooltip
                    cursor={{ stroke: '#C4A16B', strokeWidth: 1, strokeDasharray: '3 3' }}
                    contentStyle={{
                      backgroundColor: 'var(--color-surface)',
                      border: '1px solid var(--color-border)',
                      borderRadius: '6px',
                      fontSize: '11.5px',
                      padding: '6px 10px',
                      color: 'var(--color-ink)',
                      boxShadow: '0 2px 8px rgba(16, 61, 53, 0.06)',
                    }}
                    formatter={(val: unknown) => [
                      formatPriceSar(Number(val) || 0, isEn ? 'en' : 'ar'),
                      t('عمولات مسجلة', 'Recorded commissions'),
                    ]}
                  />
                  <Area
                    type="monotone"
                    dataKey="commissionsSar"
                    stroke="#176B53"
                    strokeWidth={1.75}
                    fill="url(#mirbahCleanFill)"
                    activeDot={{ r: 3.5, fill: '#103D35', stroke: '#FFFFFF', strokeWidth: 1.5 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* Right Compact Status Mix Bar Chart */}
        <section className="mirbah-card p-3.5 xl:col-span-4 flex flex-col justify-between">
          <div className="mb-2">
            <h2 className="text-[12.5px] font-semibold text-[var(--color-ink)]">
              {t('توزيع حالات الإعلانات', 'Listing status mix')}
            </h2>
            <p className="text-[10.5px] text-[var(--color-subtle)] mt-0.5 tabular-nums">
              {periodLabel
                ? t(
                    `${periodLabel} · ${allListings.length} إعلان (${allListings.filter((l) => l.status === 'Sold').length} مباع)`,
                    `${periodLabel} · ${allListings.length} listings (${allListings.filter((l) => l.status === 'Sold').length} sold)`
                  )
                : t(
                    `${allListings.length} إعلان · ${overview?.soldListings ?? allListings.filter((l) => l.status === 'Sold').length} مباع`,
                    `${allListings.length} listings · ${overview?.soldListings ?? allListings.filter((l) => l.status === 'Sold').length} sold`
                  )}
            </p>
          </div>

          <div className="h-[158px] w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusMix} layout="vertical" margin={{ top: 2, right: 16, left: 4, bottom: 2 }}>
                <CartesianGrid horizontal={false} stroke="var(--color-chart-grid)" strokeDasharray="3 3" />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: 'var(--color-chart-tick)', fontSize: 10.5 }}
                />
                <YAxis
                  type="category"
                  dataKey="label"
                  width={76}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: 'var(--color-ink)', fontSize: 11 }}
                />
                <Tooltip
                  cursor={{ fill: '#F1F4F2' }}
                  contentStyle={{
                    backgroundColor: 'var(--color-surface)',
                    border: '1px solid var(--color-border)',
                    borderRadius: '6px',
                    fontSize: '11.5px',
                    padding: '6px 10px',
                    color: 'var(--color-ink)',
                  }}
                />
                <Bar dataKey="value" radius={[0, 3, 3, 0]} barSize={14}>
                  {statusMix.map((entry) => (
                    <Cell key={entry.label} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-2 pt-2 border-t border-[var(--color-border)] flex items-center justify-between text-[11px] text-[var(--color-subtle)]">
            <span>{t('عمولة المنصة المعتمدة', 'Platform fee rate')}</span>
            <span className="font-semibold text-[var(--color-gold-ink)] tabular-nums">1%</span>
          </div>
        </section>
      </div>

      {/* Row 2: Two-Column Split (Category/Breed Value + Regional Performance Table) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 items-stretch">
        <section className="mirbah-card p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="text-[13px] font-semibold text-[var(--color-ink)]">
                {activeTab === 'categories'
                  ? t('توزيع القيمة حسب السلالة', 'Listing value by breed')
                  : t('توزيع قيمة العرض حسب التصنيف', 'Marketplace value by category')}
              </h2>
              <span className="text-[11px] text-[var(--color-subtle)] tabular-nums">
                {activeTab === 'categories' ? breedRows.length : categoryBreakdown.length} {t('فئات', 'groups')}
              </span>
            </div>

            {activeTab === 'categories' ? (
              <div className="divide-y divide-[var(--color-border)]">
                {breedRows.map((row) => (
                  <div
                    key={row.id}
                    className="flex items-center justify-between gap-3 py-2 text-[12px]"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-[var(--color-ink)] truncate">{row.name}</p>
                      <p className="text-[10.5px] text-[var(--color-subtle)] truncate">{row.origin}</p>
                    </div>
                    <div className="text-end shrink-0 tabular-nums">
                      <p className="font-semibold text-[var(--color-ink)]">
                        {formatPriceSar(row.valueSar, isEn ? 'en' : 'ar')}
                      </p>
                      <p className="text-[10.5px] text-[var(--color-subtle)]">
                        {row.count} {t('إعلان', 'listings')}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : categoryBreakdown.length === 0 ? (
              <p className="py-8 text-center text-[12px] text-[var(--color-subtle)]">
                {t('لا توجد بيانات تصنيفات كافية حالياً.', 'No category breakdown data available yet.')}
              </p>
            ) : (
              <div className="space-y-3">
                {categoryBreakdown.map((item, idx) => {
                  const pctWidth = Math.max(4, Math.round((item.share / maxCatShare) * 100));
                  const barColor = idx === 0 ? '#103D35' : idx === 1 ? '#176B53' : '#64716B';
                  const dotColor = idx === 0 ? '#C4A16B' : barColor;
                  return (
                    <div key={item.id} className="space-y-1">
                      <div className="flex items-baseline justify-between gap-2 text-[12px]">
                        <span className="font-medium text-[var(--color-ink)] truncate">
                          {item.name}
                          <span className="text-[10.5px] text-[var(--color-subtle)] font-normal ms-1.5 tabular-nums">
                            ({item.count})
                          </span>
                        </span>
                        <span className="shrink-0 tabular-nums text-[var(--color-ink)] font-semibold">
                          {formatPriceSar(item.amount, isEn ? 'en' : 'ar')}{' '}
                          <span className="text-[var(--color-subtle)] font-normal ms-1">
                            {item.share}%
                          </span>
                        </span>
                      </div>
                      <div className="relative h-[2px] w-full bg-[var(--color-border)] rounded-full">
                        <div
                          className="absolute top-1/2 -translate-y-1/2 h-[2.5px] rounded-full"
                          style={{ width: `${pctWidth}%`, insetInlineStart: 0, backgroundColor: barColor }}
                        />
                        <span
                          aria-hidden="true"
                          className="absolute top-1/2 -translate-y-1/2 h-2 w-2 rounded-full ring-2 ring-white"
                          style={{ insetInlineStart: `calc(${pctWidth}% - 4px)`, backgroundColor: dotColor }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        <section className="mirbah-card p-4 flex flex-col justify-between overflow-hidden">
          <div>
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <h2 className="text-[13px] font-semibold text-[var(--color-ink)]">
                {t('الأداء حسب المنطقة', 'Activity by region')}
              </h2>
              <span className="text-[11px] text-[var(--color-subtle)]">
                {t('أعلى 5 مناطق', 'Top 5 regions')}
              </span>
            </div>

            {regionalRows.length === 0 ? (
              <p className="py-8 text-center text-[12px] text-[var(--color-subtle)]">
                {t('لا توجد مناطق مسجلة بعد.', 'No regions available yet.')}
              </p>
            ) : (
              <div className="overflow-x-auto -mx-4 px-4">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th className="text-start">{t('المنطقة', 'REGION')}</th>
                      <th className="text-end">{t('الإعلانات', 'LISTINGS')}</th>
                      <th className="text-end">{t('البائعون', 'SELLERS')}</th>
                      <th className="text-end">{t('نسبة الإغلاق', 'SELL-THROUGH')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {regionalRows.map((r) => (
                      <tr key={r.id}>
                        <td className="font-medium text-[var(--color-ink)]">{r.name}</td>
                        <td className="text-end tabular-nums text-[var(--color-muted)]">{r.listings}</td>
                        <td className="text-end tabular-nums text-[var(--color-muted)]">{r.sellers}</td>
                        <td className="text-end tabular-nums font-semibold text-[var(--color-green)]">
                          {r.rate}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

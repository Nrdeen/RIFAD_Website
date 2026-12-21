import { useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowLeft, ArrowRight, BarChart3, Eye, MessageSquare, Receipt, TrendingUp } from 'lucide-react';
import { formatNumber, formatSar } from '../catalog/format';
import type {
  AccountRoute,
  AnalyticsPoint,
  Language,
  LivestockListing,
} from '../types/account';
import {
  Card,
  EmptyState,
  SectionHeader,
  SegmentedTabs,
  StatTile,
} from '../ui/Primitives';

interface HalaliPageProps {
  lang: Language;
  listings: LivestockListing[];
  analyticsSeries: Record<RangeKey, AnalyticsPoint[]>;
  categoryBreakdown: {
    nameAr: string;
    nameEn: string;
    share: number;
    revenueSar: number;
  }[];
  onNavigate: (route: AccountRoute) => void;
}

type RangeKey = '7d' | '30d' | '90d' | '12m';

function ChartTooltipBox({
  active,
  payload,
  label,
  unitSuffix,
}: {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number; color?: string }>;
  label?: string;
  unitSuffix?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="bg-white border border-[#DFD8CB] rounded-lg shadow-md px-3 py-2 text-xs">
      <p className="font-semibold text-[#29251F] mb-1">{label}</p>
      {payload.map((entry, idx) => (
        <p key={idx} className="text-[#5E584F] flex items-center justify-between gap-4">
          <span>{entry.name}</span>
          <span className="font-semibold text-[#34271D] tabular-nums">
            {formatNumber(Number(entry.value ?? 0))}
            {unitSuffix ? ` ${unitSuffix}` : ''}
          </span>
        </p>
      ))}
    </div>
  );
}

export function HalaliPage({
  lang,
  listings,
  analyticsSeries,
  categoryBreakdown,
  onNavigate,
}: HalaliPageProps) {
  const [range, setRange] = useState<RangeKey>('30d');
  const data = analyticsSeries[range].map((pt) => ({
    label: lang === 'ar' ? pt.periodAr : pt.periodEn,
    views: pt.views,
    inquiries: pt.inquiries,
    salesSar: pt.salesSar,
  }));

  const totalViews = data.reduce((sum, p) => sum + p.views, 0);
  const totalInquiries = data.reduce((sum, p) => sum + p.inquiries, 0);
  const totalSales = data.reduce((sum, p) => sum + p.salesSar, 0);
  const inquiryRate =
    totalViews > 0 ? ((totalInquiries / totalViews) * 100).toFixed(1) : '0.0';

  const topListings = [...listings].sort((a, b) => b.views - a.views).slice(0, 4);
  const ArrowIcon = lang === 'ar' ? ArrowLeft : ArrowRight;

  return (
    <div className="space-y-5">
      {/* Period Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-[13px] text-[#6E675C]">
          {lang === 'ar'
            ? 'ملخص أداء الإعلانات والتفاعل خلال الفترة المحددة.'
            : 'Aggregated listing reach, inquiry volume, and recorded sales for the selected range.'}
        </p>
        <SegmentedTabs<RangeKey>
          value={range}
          onChange={setRange}
          options={[
            { id: '7d', label: lang === 'ar' ? '7 أيام' : '7 Days' },
            { id: '30d', label: lang === 'ar' ? '30 يوماً' : '30 Days' },
            { id: '90d', label: lang === 'ar' ? '3 أشهر' : '90 Days' },
            { id: '12m', label: lang === 'ar' ? 'سنة' : '12 Months' },
          ]}
        />
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-3.5">
        <StatTile
          label={lang === 'ar' ? 'المشاهدات' : 'Total views'}
          value={formatNumber(totalViews)}
          meta={lang === 'ar' ? 'مشاهدات صفحات الإعلانات' : 'Listing detail views'}
          icon={<Eye className="w-4 h-4" strokeWidth={1.75} />}
        />
        <StatTile
          label={lang === 'ar' ? 'الاستفسارات' : 'Inquiries'}
          value={formatNumber(totalInquiries)}
          meta={lang === 'ar' ? 'رسائل مباشرة واردة' : 'Direct buyer messages'}
          icon={<MessageSquare className="w-4 h-4" strokeWidth={1.75} />}
        />
        <StatTile
          label={lang === 'ar' ? 'نسبة التفاعل' : 'Inquiry rate'}
          value={`${inquiryRate}%`}
          meta={lang === 'ar' ? 'لكل 100 مشاهدة' : 'Per 100 views'}
          icon={<TrendingUp className="w-4 h-4" strokeWidth={1.75} />}
        />
        <StatTile
          label={lang === 'ar' ? 'المبيعات المسجلة' : 'Recorded sales'}
          value={formatSar(totalSales, lang)}
          meta={lang === 'ar' ? 'إجمالي الفترة المحددة' : 'Selected timeframe total'}
          icon={<Receipt className="w-4 h-4" strokeWidth={1.75} />}
        />
      </div>

      {data.length === 0 ? (
        <Card>
          <EmptyState
            icon={<BarChart3 className="w-5 h-5" strokeWidth={1.75} />}
            title={lang === 'ar' ? 'لا توجد بيانات كافية بعد' : 'Not enough data yet'}
            description={
              lang === 'ar'
                ? 'ستظهر الرسوم البيانية تلقائياً بمجرد بدء تفاعل المشترين مع إعلاناتك.'
                : 'Charts will appear automatically once buyers begin engaging with your listings.'
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 sm:gap-5">
          <Card>
            <SectionHeader
              title={lang === 'ar' ? 'اتجاه المشاهدات' : 'Views trend'}
              description={
                lang === 'ar'
                  ? 'حركة الزيارات الدورية لإعلاناتك.'
                  : 'Traffic curve across active and pending listings.'
              }
            />
            <div className="h-[240px] sm:h-[260px] mt-4" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data} margin={{ top: 10, right: 12, left: -8, bottom: 2 }}>
                  <defs>
                    <linearGradient id="rifadViewsFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#B5945D" stopOpacity={0.26} />
                      <stop offset="95%" stopColor="#B5945D" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFECE5" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#5E584F', fontSize: 12 }}
                    axisLine={{ stroke: '#E5E0D6' }}
                    tickLine={false}
                    dy={6}
                  />
                  <YAxis
                    tick={{ fill: '#6E675C', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<ChartTooltipBox />} />
                  <Area
                    type="monotone"
                    dataKey="views"
                    name={lang === 'ar' ? 'المشاهدات' : 'Views'}
                    stroke="#4E3B29"
                    strokeWidth={2}
                    fill="url(#rifadViewsFill)"
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card>
            <SectionHeader
              title={lang === 'ar' ? 'الاستفسارات حسب الفترة' : 'Inquiries by period'}
              description={
                lang === 'ar'
                  ? 'قياس تفاعل المشترين عبر الرسائل المباشرة.'
                  : 'Buyer engagement converted into direct inquiries.'
              }
            />
            <div className="h-[240px] sm:h-[260px] mt-4" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data} margin={{ top: 10, right: 12, left: -8, bottom: 2 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFECE5" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#5E584F', fontSize: 12 }}
                    axisLine={{ stroke: '#E5E0D6' }}
                    tickLine={false}
                    dy={6}
                  />
                  <YAxis
                    tick={{ fill: '#6E675C', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<ChartTooltipBox />} />
                  <Bar
                    dataKey="inquiries"
                    name={lang === 'ar' ? 'الاستفسارات' : 'Inquiries'}
                    fill="#B5945D"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={38}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      )}

      {/* Category Share + Top Listings */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] gap-4 sm:gap-5">
        <Card>
          <SectionHeader
            title={lang === 'ar' ? 'توزيع الاهتمام حسب الفئة' : 'Demand by category'}
            description={
              lang === 'ar'
                ? 'نسبة التفاعل بين الأغنام والإبل والماعز.'
                : 'Share of buyer engagement across livestock types.'
            }
          />
          <div className="mt-5 space-y-4">
            {categoryBreakdown.map((cat) => (
              <div key={cat.nameEn} className="space-y-1.5">
                <div className="flex items-center justify-between gap-3 text-[13px]">
                  <span className="font-medium text-[#29251F]">
                    {lang === 'ar' ? cat.nameAr : cat.nameEn}
                  </span>
                  <span className="text-xs text-[#6E675C] tabular-nums whitespace-nowrap">
                    {cat.share}% · {formatSar(cat.revenueSar, lang)}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[#EFECE5] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#4E3B29] transition-all duration-300"
                    style={{ width: `${cat.share}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <SectionHeader
            title={lang === 'ar' ? 'أعلى الإعلانات أداءً' : 'Top performing listings'}
            action={
              <button
                type="button"
                onClick={() => onNavigate('seller')}
                className="text-xs font-medium text-[#4E3B29] hover:text-[#34271D] inline-flex items-center gap-1 cursor-pointer"
              >
                <span>{lang === 'ar' ? 'إدارة إعلاناتي' : 'My listings'}</span>
                <ArrowIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            }
          />
          {/* Mobile card layout — avoids horizontal table scrolling */}
          <div className="sm:hidden mt-3 space-y-2.5">
            {topListings.map((item) => (
              <div
                key={`mob-${item.id}`}
                className="rounded-xl border border-[#EFECE5] dark:border-[var(--color-border)] bg-[#FAF9F6]/70 dark:bg-[#241C14]/70 p-3 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-[#29251F] dark:text-[var(--color-ink)] truncate">
                      {lang === 'ar' ? item.titleAr : item.titleEn}
                    </p>
                    <p className="text-[11px] text-[#7D766A] dark:text-[var(--color-muted)] font-numeric mt-0.5">
                      {item.code}
                    </p>
                  </div>
                  <p className="text-[13px] font-semibold tabular-nums text-[#4E3B29] dark:text-[#E6C891] whitespace-nowrap shrink-0">
                    {formatSar(item.priceSar, lang)}
                  </p>
                </div>
                <div className="flex items-center gap-4 pt-2 border-t border-[#EFECE5] dark:border-[var(--color-border)] text-xs text-[#6E675C] dark:text-[var(--color-muted)] tabular-nums">
                  <span>
                    {lang === 'ar' ? 'المشاهدات:' : 'Views:'}{' '}
                    <strong className="text-[#29251F] dark:text-[var(--color-ink)]">
                      {formatNumber(item.views)}
                    </strong>
                  </span>
                  <span>
                    {lang === 'ar' ? 'الاستفسارات:' : 'Inquiries:'}{' '}
                    <strong className="text-[#29251F] dark:text-[var(--color-ink)]">
                      {formatNumber(item.inquiries)}
                    </strong>
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Tablet/Desktop table */}
          <div className="hidden sm:block mt-3 overflow-x-auto rifad-scroll">
            <table className="w-full text-[13px] min-w-[440px]">
              <thead>
                <tr className="border-b border-[#E5E0D6] dark:border-[var(--color-border)] text-xs text-[#6E675C] dark:text-[var(--color-muted)]">
                  <th className="py-2.5 text-start font-medium">
                    {lang === 'ar' ? 'الإعلان' : 'Listing'}
                  </th>
                  <th className="py-2.5 text-end font-medium">
                    {lang === 'ar' ? 'المشاهدات' : 'Views'}
                  </th>
                  <th className="py-2.5 text-end font-medium">
                    {lang === 'ar' ? 'الاستفسارات' : 'Inquiries'}
                  </th>
                  <th className="py-2.5 text-end font-medium">
                    {lang === 'ar' ? 'السعر' : 'Price'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE5] dark:divide-[var(--color-border)]">
                {topListings.map((item) => (
                  <tr key={item.id} className="hover:bg-[#FAF9F6] dark:hover:bg-[#2E241A]/60 transition-colors">
                    <td className="py-3 pe-3">
                      <p className="font-medium text-[#29251F] dark:text-[var(--color-ink)] truncate max-w-[220px]">
                        {lang === 'ar' ? item.titleAr : item.titleEn}
                      </p>
                      <p className="text-[11px] text-[#7D766A] dark:text-[var(--color-muted)] font-numeric">{item.code}</p>
                    </td>
                    <td className="py-3 text-end tabular-nums text-[#29251F] dark:text-[var(--color-ink)]">
                      {formatNumber(item.views)}
                    </td>
                    <td className="py-3 text-end tabular-nums text-[#6E675C] dark:text-[var(--color-muted)]">
                      {formatNumber(item.inquiries)}
                    </td>
                    <td className="py-3 text-end tabular-nums font-medium text-[#4E3B29] dark:text-[#E6C891] whitespace-nowrap">
                      {formatSar(item.priceSar, lang)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { BarChart3, Download, MessageSquare, Receipt, TrendingUp } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatNumber, formatSar } from '../catalog/format';
import type { AnalyticsPoint, Language } from '../types/account';
import {
  Button,
  Card,
  EmptyState,
  SectionHeader,
  SegmentedTabs,
  StatTile,
} from '../ui/Primitives';

interface ReportsPageProps {
  lang: Language;
  analyticsSeries: Record<ReportPeriod, AnalyticsPoint[]>;
  categoryBreakdown: {
    nameAr: string;
    nameEn: string;
    share: number;
    revenueSar: number;
  }[];
  onNotify: (msg: string) => void;
}

type ReportPeriod = '30d' | '90d' | '12m';

function SalesTooltipBox({
  active,
  payload,
  label,
  lang,
}: {
  active?: boolean;
  payload?: Array<{ value?: number }>;
  label?: string;
  lang: Language;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="bg-white border border-[#DFD8CB] rounded-lg shadow-md px-3 py-2 text-xs">
      <p className="font-semibold text-[#29251F] mb-1">{label}</p>
      <p className="text-[#4E3B29] font-semibold tabular-nums">
        {formatSar(Number(payload[0]?.value ?? 0), lang)}
      </p>
    </div>
  );
}

export function ReportsPage({
  lang,
  analyticsSeries,
  categoryBreakdown,
  onNotify,
}: ReportsPageProps) {
  const [period, setPeriod] = useState<ReportPeriod>('90d');

  const series = analyticsSeries[period].map((p) => ({
    label: lang === 'ar' ? p.periodAr : p.periodEn,
    salesSar: p.salesSar,
    views: p.views,
    inquiries: p.inquiries,
    listingsCount: p.listingsCount,
  }));

  const totalSales = series.reduce((sum, p) => sum + p.salesSar, 0);
  const totalInquiries = series.reduce((sum, p) => sum + p.inquiries, 0);
  const avgSalePerDeal =
    totalInquiries > 0
      ? Math.round(totalSales / Math.max(1, Math.round(totalInquiries / 28)))
      : 0;

  const handleExport = () => {
    const header = 'Period,Views,Inquiries,SalesSAR\n';
    const rows = series
      .map((r) => `${r.label},${r.views},${r.inquiries},${r.salesSar}`)
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `rifad-report-${period}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    onNotify(
      lang === 'ar'
        ? 'تم تنزيل تقرير CSV بنجاح'
        : 'Downloaded CSV report successfully'
    );
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <SegmentedTabs<ReportPeriod>
          value={period}
          onChange={setPeriod}
          options={[
            { id: '30d', label: lang === 'ar' ? 'آخر 30 يوماً' : 'Last 30 days' },
            { id: '90d', label: lang === 'ar' ? 'آخر 3 أشهر' : 'Last 90 days' },
            { id: '12m', label: lang === 'ar' ? 'السنة الماضية' : 'Past 12 months' },
          ]}
        />
        <Button variant="outline" size="sm" onClick={handleExport}>
          <Download className="w-4 h-4" strokeWidth={1.75} />
          <span>{lang === 'ar' ? 'تصدير CSV' : 'Export CSV'}</span>
        </Button>
      </div>

      {/* Report Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-3.5">
        <StatTile
          label={lang === 'ar' ? 'إجمالي المبيعات المسجلة' : 'Total recorded sales'}
          value={formatSar(totalSales, lang)}
          meta={lang === 'ar' ? 'ضمن النطاق المختار' : 'Within selected period'}
          icon={<Receipt className="w-4 h-4" strokeWidth={1.75} />}
        />
        <StatTile
          label={lang === 'ar' ? 'إجمالي الاستفسارات' : 'Total inquiries'}
          value={formatNumber(totalInquiries)}
          meta={lang === 'ar' ? 'مجموع الرسائل المباشرة' : 'Direct buyer requests'}
          icon={<MessageSquare className="w-4 h-4" strokeWidth={1.75} />}
        />
        <StatTile
          label={lang === 'ar' ? 'متوسط قيمة الصفقة' : 'Estimated avg. deal'}
          value={formatSar(avgSalePerDeal, lang)}
          meta={lang === 'ar' ? 'ضمن الفترة المحددة' : 'Across selected period'}
          icon={<TrendingUp className="w-4 h-4" strokeWidth={1.75} />}
        />
      </div>

      {/* Revenue Bar Chart */}
      <Card>
        <SectionHeader
          title={lang === 'ar' ? 'المبيعات حسب الفترة' : 'Sales volume by period'}
          description={
            lang === 'ar'
              ? 'مقارنة قيمة المبيعات المسجلة بالريال السعودي.'
              : 'Comparison of recorded sale totals in Saudi Riyals.'
          }
        />
        {series.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              icon={<BarChart3 className="w-5 h-5" strokeWidth={1.75} />}
              title={lang === 'ar' ? 'لا توجد تقارير لهذه الفترة' : 'No data for this period'}
              description={
                lang === 'ar'
                  ? 'اختر نطاقاً زمنياً آخر لعرض المبيعات المسجلة.'
                  : 'Select another timeframe to view recorded sales.'
              }
            />
          </div>
        ) : (
          <div className="h-[250px] sm:h-[280px] mt-4" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series} margin={{ top: 10, right: 12, left: 0, bottom: 2 }}>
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
                <Tooltip content={<SalesTooltipBox lang={lang} />} />
                <Bar
                  dataKey="salesSar"
                  name={lang === 'ar' ? 'المبيعات' : 'Sales'}
                  fill="#4E3B29"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={42}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

      {/* Period Breakdown — Desktop Table + Mobile Stack */}
      <Card>
        <SectionHeader
          title={lang === 'ar' ? 'تفاصيل الفترات الزمنية' : 'Period breakdown'}
          description={
            lang === 'ar'
              ? 'الأرقام المجمّعة المضمنة في ملف CSV.'
              : 'Aggregated period rows included in the CSV export.'
          }
        />
        <div className="hidden sm:block mt-4 overflow-x-auto rifad-scroll">
          <table className="w-full text-[13px] min-w-[520px]">
            <thead>
              <tr className="border-b border-[#E5E0D6] text-xs text-[#6E675C]">
                <th className="py-2.5 text-start font-medium">
                  {lang === 'ar' ? 'الفترة' : 'Period'}
                </th>
                <th className="py-2.5 text-end font-medium">
                  {lang === 'ar' ? 'عدد الإعلانات' : 'Listings'}
                </th>
                <th className="py-2.5 text-end font-medium">
                  {lang === 'ar' ? 'المشاهدات' : 'Views'}
                </th>
                <th className="py-2.5 text-end font-medium">
                  {lang === 'ar' ? 'الاستفسارات' : 'Inquiries'}
                </th>
                <th className="py-2.5 text-end font-medium">
                  {lang === 'ar' ? 'المبيعات' : 'Sales'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE5]">
              {series.map((row) => (
                <tr key={row.label} className="hover:bg-[#FAF9F6] transition-colors">
                  <td className="py-3 font-medium text-[#29251F]">{row.label}</td>
                  <td className="py-3 text-end tabular-nums text-[#6E675C]">
                    {formatNumber(row.listingsCount)}
                  </td>
                  <td className="py-3 text-end tabular-nums text-[#29251F]">
                    {formatNumber(row.views)}
                  </td>
                  <td className="py-3 text-end tabular-nums text-[#6E675C]">
                    {formatNumber(row.inquiries)}
                  </td>
                  <td className="py-3 text-end tabular-nums font-medium text-[#4E3B29] whitespace-nowrap">
                    {formatSar(row.salesSar, lang)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="sm:hidden mt-3 divide-y divide-[#ECE7DE] border border-[#ECE7DE] rounded-xl overflow-hidden">
          {series.map((row) => (
            <div key={row.label} className="p-3.5 bg-white space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-semibold text-[#29251F]">{row.label}</span>
                <span className="text-[13px] font-semibold text-[#4E3B29] tabular-nums">
                  {formatSar(row.salesSar, lang)}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs text-[#6E675C] tabular-nums">
                <span>
                  {lang === 'ar' ? `الإعلانات: ${row.listingsCount}` : `Listings: ${row.listingsCount}`}
                </span>
                <span>
                  {lang === 'ar' ? `المشاهدات: ${formatNumber(row.views)}` : `Views: ${formatNumber(row.views)}`}
                </span>
                <span>
                  {lang === 'ar' ? `استفسارات: ${row.inquiries}` : `Inquiries: ${row.inquiries}`}
                </span>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Category Summary */}
      <Card>
        <SectionHeader
          title={lang === 'ar' ? 'ملخص الأداء حسب نوع الحلال' : 'Performance by livestock type'}
        />
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          {categoryBreakdown.map((cat) => (
            <div
              key={cat.nameEn}
              className="rounded-xl bg-[#FAF9F6] border border-[#E8E4DC] p-4 space-y-1"
            >
              <p className="text-xs font-medium text-[#6E675C]">
                {lang === 'ar' ? cat.nameAr : cat.nameEn}
              </p>
              <p className="text-lg font-semibold text-[#29251F] tabular-nums">
                {formatSar(cat.revenueSar, lang)}
              </p>
              <p className="text-xs text-[#785926] tabular-nums font-medium">
                {lang === 'ar' ? `${cat.share}% من الإجمالي` : `${cat.share}% of total`}
              </p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

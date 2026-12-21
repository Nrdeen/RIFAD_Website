import { useMemo, useState } from 'react';
import { CheckCircle2, Clock, Receipt } from 'lucide-react';
import { formatSar } from '../catalog/format';
import type { FinancialDue, Language } from '../types/account';
import {
  Button,
  Card,
  EmptyState,
  InlineNotice,
  SectionHeader,
  SegmentedTabs,
  StatTile,
  StatusText,
} from '../ui/Primitives';
import type { StatusTone } from '../ui/Primitives';

interface DuesPageProps {
  lang: Language;
  dues: FinancialDue[];
  onNotify: (msg: string) => void;
}

type DueFilter = 'all' | FinancialDue['status'];

export function DuesPage({ lang, dues, onNotify }: DuesPageProps) {
  const [filter, setFilter] = useState<DueFilter>('all');

  const outstandingSar = dues
    .filter((d) => d.status === 'outstanding')
    .reduce((sum, d) => sum + d.commissionSar, 0);
  const underReviewSar = dues
    .filter((d) => d.status === 'under_review')
    .reduce((sum, d) => sum + d.commissionSar, 0);
  const paidSar = dues
    .filter((d) => d.status === 'paid')
    .reduce((sum, d) => sum + d.commissionSar, 0);

  const filtered = useMemo(() => {
    if (filter === 'all') return dues;
    return dues.filter((d) => d.status === filter);
  }, [dues, filter]);

  const statusMeta = (status: FinancialDue['status']): { tone: StatusTone; label: string } => {
    const map: Record<FinancialDue['status'], { tone: StatusTone; ar: string; en: string }> = {
      outstanding: { tone: 'danger', ar: 'مستحق السداد', en: 'Outstanding' },
      under_review: { tone: 'warning', ar: 'قيد المراجعة', en: 'Under review' },
      paid: { tone: 'success', ar: 'مدفوع', en: 'Paid' },
      waived: { tone: 'neutral', ar: 'معفى / تسوية', en: 'Waived' },
    };
    return { tone: map[status].tone, label: map[status][lang] };
  };

  const renderAction = (due: FinancialDue, fullWidth = false) =>
    due.status === 'outstanding' ? (
      <Button
        variant="outline"
        size="sm"
        fullWidth={fullWidth}
        onClick={() =>
          onNotify(
            lang === 'ar'
              ? `معاينة: تفاصيل سداد العملية ${due.reference} متاحة بعد تفعيل بوابة السداد`
              : `Preview: settlement for ${due.reference} is not active in this demo`
          )
        }
      >
        {lang === 'ar' ? 'تفاصيل السداد' : 'Payment details'}
      </Button>
    ) : (
      <Button
        variant="ghost"
        size="sm"
        fullWidth={fullWidth}
        onClick={() =>
          onNotify(
            lang === 'ar'
              ? `معاينة الإيصال ${due.reference}`
              : `Receipt preview for ${due.reference}`
          )
        }
        className="text-[#4E3B29]"
      >
        {lang === 'ar' ? 'عرض الإيصال' : 'View receipt'}
      </Button>
    );

  return (
    <div className="space-y-6">
      {/* Financial Summary Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 sm:gap-4">
        <StatTile
          label={lang === 'ar' ? 'المبلغ المستحق حالياً' : 'Outstanding balance'}
          value={formatSar(outstandingSar, lang)}
          meta={
            outstandingSar > 0
              ? lang === 'ar'
                ? 'عمولة بيع واجبة السداد'
                : 'Due marketplace commission'
              : lang === 'ar'
              ? 'لا توجد مبالغ متأخرة'
              : 'All caught up'
          }
          highlight={outstandingSar > 0}
          icon={<Receipt className="w-4 h-4" strokeWidth={1.75} />}
        />
        <StatTile
          label={lang === 'ar' ? 'مبالغ قيد المراجعة' : 'Under review'}
          value={formatSar(underReviewSar, lang)}
          meta={lang === 'ar' ? 'بانتظار تأكيد الإيصال' : 'Awaiting transfer confirmation'}
          icon={<Clock className="w-4 h-4" strokeWidth={1.75} />}
        />
        <StatTile
          label={lang === 'ar' ? 'إجمالي المسدد' : 'Settled total'}
          value={formatSar(paidSar, lang)}
          meta={lang === 'ar' ? 'خلال العام الحالي' : 'Year to date'}
          icon={<CheckCircle2 className="w-4 h-4" strokeWidth={1.75} />}
        />
      </div>

      {/* Commission Policy Note */}
      <InlineNotice
        title={lang === 'ar' ? 'آلية احتساب عمولة رِفاد' : 'Commission calculation policy'}
      >
        {lang === 'ar'
          ? 'تُحتسب العمولة بنسبة 1% من قيمة البيع المكتمل حسب سياسة المنصة المعتمدة. تُعرض السجلات هنا لأغراض المعاينة فقط دون أي عمليات تحصيل فعلي.'
          : 'Marketplace commission is calculated at 1% of completed sale value per platform policy. Records shown here are for preview only and do not initiate payments.'}
      </InlineNotice>

      {/* Ledger Card */}
      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <SectionHeader
            title={lang === 'ar' ? 'سجل العمليات والمستحقات' : 'Transaction history'}
          />
          <SegmentedTabs<DueFilter>
            value={filter}
            onChange={setFilter}
            options={[
              { id: 'all', label: lang === 'ar' ? 'الكل' : 'All', count: dues.length },
              { id: 'outstanding', label: lang === 'ar' ? 'مستحق' : 'Outstanding' },
              { id: 'under_review', label: lang === 'ar' ? 'مراجعة' : 'Review' },
              { id: 'paid', label: lang === 'ar' ? 'مدفوع' : 'Paid' },
              { id: 'waived', label: lang === 'ar' ? 'معفى' : 'Waived' },
            ]}
          />
        </div>

        <div className="mt-5">
          {filtered.length === 0 ? (
            <EmptyState
              icon={<Receipt className="w-5 h-5" strokeWidth={1.75} />}
              title={lang === 'ar' ? 'لا توجد قيود مطابقة' : 'No matching records'}
              description={
                lang === 'ar'
                  ? 'لا توجد فواتير أو عمولات ضمن هذا التصنيف حالياً.'
                  : 'There are no invoices or commissions matching this filter.'
              }
            />
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto rifad-scroll">
                <table className="w-full text-[13px] min-w-[680px]">
                  <thead>
                    <tr className="border-b border-[#E8E4DC] text-xs text-[#6E675C]">
                      <th className="py-2.5 text-start font-medium">
                        {lang === 'ar' ? 'المرجع والبيان' : 'Reference & description'}
                      </th>
                      <th className="py-2.5 text-end font-medium">
                        {lang === 'ar' ? 'قيمة البيع' : 'Sale value'}
                      </th>
                      <th className="py-2.5 text-end font-medium">
                        {lang === 'ar' ? 'العمولة (1%)' : 'Commission (1%)'}
                      </th>
                      <th className="py-2.5 text-start font-medium ps-4">
                        {lang === 'ar' ? 'الحالة' : 'Status'}
                      </th>
                      <th className="py-2.5 text-end font-medium">
                        {lang === 'ar' ? 'الاستحقاق' : 'Due date'}
                      </th>
                      <th className="py-2.5 text-end font-medium">
                        {lang === 'ar' ? 'إجراء' : 'Action'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE5]">
                    {filtered.map((due) => {
                      const meta = statusMeta(due.status);
                      return (
                        <tr key={due.id} className="hover:bg-[#FAF9F6] transition-colors">
                          <td className="py-3.5 pe-3">
                            <p className="font-medium text-[#29251F]">
                              {lang === 'ar' ? due.descriptionAr : due.descriptionEn}
                            </p>
                            <p className="text-[11px] text-[#6E675C] font-numeric mt-0.5">
                              {due.reference} · {due.listingCode}
                            </p>
                          </td>
                          <td className="py-3.5 text-end tabular-nums text-[#6E675C] whitespace-nowrap">
                            {formatSar(due.saleAmountSar, lang)}
                          </td>
                          <td className="py-3.5 text-end tabular-nums font-semibold text-[#29251F] whitespace-nowrap">
                            {formatSar(due.commissionSar, lang)}
                          </td>
                          <td className="py-3.5 ps-4">
                            <StatusText tone={meta.tone} label={meta.label} />
                          </td>
                          <td className="py-3.5 text-end font-numeric text-xs text-[#6E675C] whitespace-nowrap">
                            {due.dueDate}
                          </td>
                          <td className="py-3.5 text-end">{renderAction(due)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Card Stack */}
              <div className="md:hidden space-y-3">
                {filtered.map((due) => {
                  const meta = statusMeta(due.status);
                  return (
                    <div
                      key={due.id}
                      className="rounded-xl border border-[#E8E4DC] bg-white p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-[13.5px] font-medium text-[#29251F] leading-snug">
                            {lang === 'ar' ? due.descriptionAr : due.descriptionEn}
                          </p>
                          <p className="text-[11px] text-[#6E675C] font-numeric mt-0.5">
                            {due.reference} · {due.listingCode}
                          </p>
                        </div>
                        <StatusText tone={meta.tone} label={meta.label} />
                      </div>

                      <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-[#EFECE5] text-xs">
                        <div>
                          <span className="text-[#6E675C] block">
                            {lang === 'ar' ? 'قيمة البيع' : 'Sale'}
                          </span>
                          <span className="tabular-nums font-medium text-[#29251F] mt-0.5 block">
                            {formatSar(due.saleAmountSar, lang)}
                          </span>
                        </div>
                        <div>
                          <span className="text-[#6E675C] block">
                            {lang === 'ar' ? 'العمولة' : 'Fee (1%)'}
                          </span>
                          <span className="tabular-nums font-semibold text-[#4E3B29] mt-0.5 block">
                            {formatSar(due.commissionSar, lang)}
                          </span>
                        </div>
                        <div>
                          <span className="text-[#6E675C] block">
                            {lang === 'ar' ? 'التاريخ' : 'Date'}
                          </span>
                          <span className="font-numeric text-[#4F4940] mt-0.5 block">
                            {due.dueDate}
                          </span>
                        </div>
                      </div>

                      <div className="pt-1">{renderAction(due, true)}</div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </Card>
    </div>
  );
}

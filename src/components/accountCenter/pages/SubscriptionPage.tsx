import { useState } from 'react';
import { Check } from 'lucide-react';
import { SUBSCRIPTION_PLANS } from '../catalog/subscriptionCatalog';
import { formatSar } from '../catalog/format';
import type { Language, SubscriptionPlan } from '../types/account';
import {
  Button,
  Card,
  InlineNotice,
  SectionHeader,
  SegmentedTabs,
  StatusText,
} from '../ui/Primitives';

interface SubscriptionPageProps {
  lang: Language;
  currentPlanId: SubscriptionPlan['id'];
  onRequestPlan: (planId: SubscriptionPlan['id']) => void;
}

export function SubscriptionPage({
  lang,
  currentPlanId,
  onRequestPlan,
}: SubscriptionPageProps) {
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('yearly');
  const currentPlan =
    SUBSCRIPTION_PLANS.find((p) => p.id === currentPlanId) || SUBSCRIPTION_PLANS[1];

  const cycleUnit =
    billingCycle === 'monthly'
      ? lang === 'ar'
        ? 'شهرياً'
        : 'mo'
      : lang === 'ar'
      ? 'سنوياً'
      : 'yr';

  return (
    <div className="space-y-6">
      {/* Current Subscription Summary */}
      <Card className="bg-[#FBF8F1]/45 border-[#E2D4BC]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-medium text-[#6E675C]">
                {lang === 'ar' ? 'الباقة الحالية' : 'Current membership'}
              </p>
              <StatusText
                tone="success"
                label={lang === 'ar' ? 'عضوية نشطة' : 'Active'}
              />
            </div>
            <h2 className="text-lg font-semibold text-[#29251F]">
              {lang === 'ar' ? currentPlan.nameAr : currentPlan.nameEn}
            </h2>
            <p className="text-xs text-[#6E675C] leading-relaxed">
              {lang === 'ar' ? currentPlan.audienceAr : currentPlan.audienceEn} ·{' '}
              {lang === 'ar' ? 'تاريخ التجديد التالي: 15 يناير 2027' : 'Next renewal: Jan 15, 2027'}
            </p>
          </div>
          <div className="flex flex-row sm:flex-col items-baseline sm:items-end justify-between sm:justify-center gap-1 pt-3 sm:pt-0 border-t sm:border-t-0 border-[#EAE1D0] shrink-0">
            <span className="text-xs text-[#6E675C] sm:hidden">
              {lang === 'ar' ? 'قيمة الاشتراك' : 'Billing amount'}
            </span>
            <span className="text-base sm:text-lg font-semibold text-[#4E3B29] tabular-nums">
              {currentPlan.monthlySar === 0
                ? lang === 'ar'
                  ? 'مجانية'
                  : 'Free'
                : formatSar(
                    billingCycle === 'monthly'
                      ? currentPlan.monthlySar
                      : currentPlan.yearlySar,
                    lang
                  )}
            </span>
            {currentPlan.monthlySar > 0 && (
              <span className="text-[11px] text-[#6E675C]">
                {lang === 'ar' ? `تُحتسب ${cycleUnit}` : `Billed ${billingCycle}`}
              </span>
            )}
          </div>
        </div>
      </Card>

      {/* Plans Toggle & Cards */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-semibold text-[#29251F]">
              {lang === 'ar' ? 'الباقات المتاحة' : 'Available plans'}
            </h2>
            <p className="text-xs text-[#6E675C] mt-0.5">
              {lang === 'ar'
                ? 'اختر الخطة المناسبة لحجم عروضك واحتياجات المتابعة.'
                : 'Select the tier matching your listing volume and reporting needs.'}
            </p>
          </div>
          <SegmentedTabs<'monthly' | 'yearly'>
            value={billingCycle}
            onChange={setBillingCycle}
            options={[
              { id: 'monthly', label: lang === 'ar' ? 'شهري' : 'Monthly' },
              {
                id: 'yearly',
                label: lang === 'ar' ? 'سنوي (شهرين مجاناً)' : 'Yearly (2 mo free)',
              },
            ]}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
          {SUBSCRIPTION_PLANS.map((plan) => {
            const isCurrent = plan.id === currentPlanId;
            const price =
              billingCycle === 'monthly' ? plan.monthlySar : plan.yearlySar;
            return (
              <div
                key={plan.id}
                className={`rounded-xl border p-5 flex flex-col h-full transition-colors ${
                  isCurrent
                    ? 'border-[#4E3B29] bg-[#FBF8F1]/45 ring-1 ring-[#4E3B29]/15'
                    : 'border-[#E8E4DC] bg-white hover:border-[#D4CBB9]'
                }`}
              >
                <div className="space-y-1.5 min-h-[58px]">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-[15px] font-semibold text-[#29251F]">
                      {lang === 'ar' ? plan.nameAr : plan.nameEn}
                    </h3>
                    {isCurrent && (
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-[#F3EBDD] border border-[#E2D2B8] text-[#4E3B29] whitespace-nowrap shrink-0">
                        {lang === 'ar' ? 'باقتك الحالية' : 'Current'}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#6E675C] leading-relaxed">
                    {lang === 'ar' ? plan.audienceAr : plan.audienceEn}
                  </p>
                </div>

                <div className="my-4 pb-4 border-b border-[#EAE5DA] flex items-baseline gap-1.5 min-h-[52px]">
                  <span className="text-2xl font-semibold text-[#29251F] tabular-nums tracking-tight">
                    {price === 0
                      ? lang === 'ar'
                        ? 'مجاناً'
                        : 'Free'
                      : formatSar(price, lang)}
                  </span>
                  {price > 0 && (
                    <span className="text-xs text-[#6E675C]">
                      / {billingCycle === 'monthly' ? (lang === 'ar' ? 'شهرياً' : 'month') : (lang === 'ar' ? 'سنوياً' : 'year')}
                    </span>
                  )}
                </div>

                <ul className="space-y-2.5 text-xs text-[#4F4940] mb-6 flex-1">
                  {(lang === 'ar' ? plan.benefitsAr : plan.benefitsEn).map((b) => (
                    <li key={b} className="flex items-start gap-2">
                      <Check
                        className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                          isCurrent ? 'text-[#4E3B29]' : 'text-[#8F6E34]'
                        }`}
                        strokeWidth={2}
                      />
                      <span className="leading-relaxed">{b}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-auto">
                  <Button
                    variant={isCurrent ? 'outline' : 'primary'}
                    fullWidth
                    disabled={isCurrent}
                    onClick={() => onRequestPlan(plan.id)}
                  >
                    {isCurrent
                      ? lang === 'ar'
                        ? 'الباقة الحالية'
                        : 'Current plan'
                      : lang === 'ar'
                      ? 'طلب التحويل إلى الباقة'
                      : 'Request plan switch'}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Comparison Matrix */}
      <Card>
        <SectionHeader
          title={lang === 'ar' ? 'مقارنة المزايا والحدود' : 'Plan limits & comparison'}
          description={
            lang === 'ar'
              ? 'ملخص سريع للفروقات الأساسية بين الباقات الثلاث.'
              : 'Quick overview of the key differences across membership tiers.'
          }
        />
        {/* Mobile stacked comparison cards */}
        <div className="md:hidden mt-4 space-y-3">
          {SUBSCRIPTION_PLANS.map((p) => {
            const isCurrent = p.id === currentPlanId;
            return (
              <div
                key={`mob-plan-${p.id}`}
                className={`rounded-xl border p-3.5 space-y-2.5 ${
                  isCurrent
                    ? 'border-[#C79A54]/60 bg-[#FBF8F1]/80 dark:bg-[#2F2418]'
                    : 'border-[#E8E4DC] dark:border-[var(--color-border)] bg-[var(--color-surface)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E8E4DC] dark:border-[var(--color-border)]">
                  <p className="text-sm font-bold text-[#29251F] dark:text-[var(--color-ink)]">
                    {lang === 'ar' ? p.nameAr : p.nameEn}
                  </p>
                  {isCurrent && (
                    <span className="text-[11px] font-semibold text-[#9A7426] dark:text-[#E6C891]">
                      {lang === 'ar' ? 'باقتك الحالية' : 'Current'}
                    </span>
                  )}
                </div>
                <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                  <div>
                    <dt className="text-[#6E675C] dark:text-[var(--color-muted)]">
                      {lang === 'ar' ? 'حد العروض النشطة' : 'Active listings'}
                    </dt>
                    <dd className="font-semibold text-[#29251F] dark:text-[var(--color-ink)] tabular-nums mt-0.5">
                      {p.activeListingsLimit}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#6E675C] dark:text-[var(--color-muted)]">
                      {lang === 'ar' ? 'رصيد الترقيات' : 'Highlights'}
                    </dt>
                    <dd className="font-semibold text-[#29251F] dark:text-[var(--color-ink)] mt-0.5">
                      {lang === 'ar' ? p.featuredCreditsAr : p.featuredCreditsEn}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#6E675C] dark:text-[var(--color-muted)]">
                      {lang === 'ar' ? 'مستوى التحليلات' : 'Analytics'}
                    </dt>
                    <dd className="font-semibold text-[#29251F] dark:text-[var(--color-ink)] mt-0.5">
                      {lang === 'ar' ? p.analyticsLevelAr : p.analyticsLevelEn}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#6E675C] dark:text-[var(--color-muted)]">
                      {lang === 'ar' ? 'مستوى التوثيق' : 'Verification'}
                    </dt>
                    <dd className="font-semibold text-[#29251F] dark:text-[var(--color-ink)] mt-0.5">
                      {lang === 'ar' ? p.verificationLabelAr : p.verificationLabelEn}
                    </dd>
                  </div>
                </dl>
              </div>
            );
          })}
        </div>

        {/* Tablet/Desktop comparison table */}
        <div className="hidden md:block mt-4 overflow-x-auto rifad-scroll">
          <table className="w-full text-[13px] min-w-[560px]">
            <thead>
              <tr className="border-b border-[#E8E4DC] dark:border-[var(--color-border)] text-xs text-[#6E675C] dark:text-[var(--color-muted)]">
                <th className="py-2.5 pe-3 text-start font-medium">
                  {lang === 'ar' ? 'الميزة' : 'Capability'}
                </th>
                {SUBSCRIPTION_PLANS.map((p) => {
                  const isCurrent = p.id === currentPlanId;
                  return (
                    <th
                      key={p.id}
                      className={`py-2.5 px-3 text-start font-medium ${
                        isCurrent
                          ? 'bg-[#FBF8F1]/80 dark:bg-[#2F2418] text-[#34271D] dark:text-[#F5EFE4] font-semibold rounded-t-lg'
                          : ''
                      }`}
                    >
                      {lang === 'ar' ? p.nameAr : p.nameEn}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE5] dark:divide-[var(--color-border)] text-xs">
              <tr>
                <td className="py-3 pe-3 font-medium text-[#29251F] dark:text-[var(--color-ink)]">
                  {lang === 'ar' ? 'حد العروض النشطة' : 'Active listings limit'}
                </td>
                {SUBSCRIPTION_PLANS.map((p) => (
                  <td
                    key={p.id}
                    className={`py-3 px-3 text-[#4F4940] dark:text-[#CBBCA4] tabular-nums ${
                      p.id === currentPlanId ? 'bg-[#FBF8F1]/55 dark:bg-[#2F2418]/70 font-medium text-[#29251F] dark:text-[#FAF4E8]' : ''
                    }`}
                  >
                    {p.activeListingsLimit}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 pe-3 font-medium text-[#29251F] dark:text-[var(--color-ink)]">
                  {lang === 'ar' ? 'رصيد الترقيات' : 'Listing highlights'}
                </td>
                {SUBSCRIPTION_PLANS.map((p) => (
                  <td
                    key={p.id}
                    className={`py-3 px-3 text-[#4F4940] dark:text-[#CBBCA4] ${
                      p.id === currentPlanId ? 'bg-[#FBF8F1]/55 dark:bg-[#2F2418]/70' : ''
                    }`}
                  >
                    {lang === 'ar' ? p.featuredCreditsAr : p.featuredCreditsEn}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 pe-3 font-medium text-[#29251F] dark:text-[var(--color-ink)]">
                  {lang === 'ar' ? 'مستوى التحليلات' : 'Analytics level'}
                </td>
                {SUBSCRIPTION_PLANS.map((p) => (
                  <td
                    key={p.id}
                    className={`py-3 px-3 text-[#4F4940] dark:text-[#CBBCA4] ${
                      p.id === currentPlanId ? 'bg-[#FBF8F1]/55 dark:bg-[#2F2418]/70' : ''
                    }`}
                  >
                    {lang === 'ar' ? p.analyticsLevelAr : p.analyticsLevelEn}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 pe-3 font-medium text-[#29251F] dark:text-[var(--color-ink)]">
                  {lang === 'ar' ? 'مستوى التوثيق' : 'Verification tier'}
                </td>
                {SUBSCRIPTION_PLANS.map((p) => (
                  <td
                    key={p.id}
                    className={`py-3 px-3 text-[#4F4940] dark:text-[#CBBCA4] ${
                      p.id === currentPlanId ? 'bg-[#FBF8F1]/55 dark:bg-[#2F2418]/70 rounded-b-lg' : ''
                    }`}
                  >
                    {lang === 'ar' ? p.verificationLabelAr : p.verificationLabelEn}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </Card>

      <InlineNotice>
        {lang === 'ar'
          ? 'تُعرض تفاصيل الباقات والتجديد لأغراض المعاينة فقط ولا يتم تنفيذ أي عمليات دفع إلكتروني من هذه الصفحة.'
          : 'Plan details and renewal dates are shown for preview purposes only; no real billing transactions occur here.'}
      </InlineNotice>
    </div>
  );
}

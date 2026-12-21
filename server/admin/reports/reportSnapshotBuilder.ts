import { buildAdminAnalyticsSnapshot } from '../../ai/admin/adminAnalytics';
import { buildDeterministicExecutiveBrief } from '../../ai/admin/adminBrief';
import { resolveAdminPeriod, type AdminPeriodRequest } from '../../ai/admin/adminPeriodEngine';
import type { MarketplaceRepository } from '../../repositories/types';
import {
  buildFinancialTotalsFromFixture,
  buildReportReconciliation,
  REPORT_FINANCIAL_FIXTURE_ROWS,
  DEFAULT_COMMISSION_SETTINGS_FIXTURE,
} from './reportFinancial';
import type {
  AdminReportSnapshot,
  AdminReportTypeId,
  CustomReportSectionId,
} from './reportTypes';

const TYPE_LABELS: Record<
  AdminReportTypeId,
  { titleAr: string; titleEn: string; disclaimerAr: string; disclaimerEn: string }
> = {
  executive: {
    titleAr: 'تقرير تنفيذي',
    titleEn: 'Executive report',
    disclaimerAr: 'أرقام تنفيذية من لقطة تحليلات محددة — ليست إحصاءات رسمية للمملكة.',
    disclaimerEn: 'Executive metrics from a bounded analytics snapshot — not official Saudi government statistics.',
  },
  financial: {
    titleAr: 'تقرير مالي (عمولات ١٪)',
    titleEn: 'Financial report (1% commission)',
    disclaimerAr: 'لا يتضمن إيراد اشتراكات وهمية؛ العمولات من مسار 04A فقط.',
    disclaimerEn: 'Does not include fabricated subscription revenue; commissions follow 04A path only.',
  },
  user: {
    titleAr: 'تقرير المستخدمين',
    titleEn: 'User report',
    disclaimerAr: 'لا يعرض رسائل خاصة أو بيانات حساسة غير مصرح بها.',
    disclaimerEn: 'Does not expose private messages or unauthorized sensitive data.',
  },
  breeder: {
    titleAr: 'تقرير المربين',
    titleEn: 'Breeder report',
    disclaimerAr: 'لا يُنشئ تقييمات غير موجودة في السجل.',
    disclaimerEn: 'Does not invent ratings not present in records.',
  },
  marketplace: {
    titleAr: 'تقرير السوق',
    titleEn: 'Marketplace report',
    disclaimerAr: 'بيانات منصة مرّباه فقط — ليست إحصاءات سوقية رسمية.',
    disclaimerEn: 'RIFAD platform data only — not official market statistics.',
  },
  moderation: {
    titleAr: 'تقرير المراجعة',
    titleEn: 'Moderation report',
    disclaimerAr: 'ملخص طوابير المراجعة والبلاغات ضمن الفترة.',
    disclaimerEn: 'Moderation queue and reports summary for the selected period.',
  },
  security_ops: {
    titleAr: 'تقرير الأمن والعمليات',
    titleEn: 'Security & ops report',
    disclaimerAr: 'سجلات مُصفّاة دون أسرار أو رموز جلسات.',
    disclaimerEn: 'Sanitized logs without secrets or session tokens.',
  },
  support: {
    titleAr: 'تقرير الدعم والاستفسارات',
    titleEn: 'Support report',
    disclaimerAr: 'لا يتضمن نص رسائل خاصة افتراضياً.',
    disclaimerEn: 'Private message bodies excluded by default.',
  },
  ai_ops: {
    titleAr: 'تقرير عمليات الذكاء الاصطناعي',
    titleEn: 'AI operations report',
    disclaimerAr: 'مقارنة بالحدود والميزانية — بدون تكاليف مزيفة.',
    disclaimerEn: 'Budget vs limits — no fabricated provider costs.',
  },
  custom: {
    titleAr: 'تقرير مخصص',
    titleEn: 'Custom report',
    disclaimerAr: 'أقسام ومعايير معتمدة فقط — بلا استعلام SQL حر.',
    disclaimerEn: 'Approved sections/metrics only — no arbitrary SQL.',
  },
};

function mockNarrative(type: AdminReportTypeId, locale: 'ar' | 'en'): { text: string; authoritative: false } {
  const ar = `ملخص سردي غير ملزم للأرقام — نوع التقرير: ${type}. يعتمد القرار على الجداول أعلاه.`;
  const en = `Non-authoritative narrative for report type ${type}. Decisions must use tabular figures above.`;
  return { text: locale === 'en' ? en : ar, authoritative: false };
}

export async function buildAdminReportSnapshot(input: {
  repo: MarketplaceRepository;
  reportType: AdminReportTypeId;
  period: Partial<AdminPeriodRequest> | AdminPeriodRequest;
  locale: 'ar' | 'en';
  customSectionIds?: CustomReportSectionId[];
  includeNarrative?: boolean;
  now?: Date;
}): Promise<AdminReportSnapshot> {
  const resolved = resolveAdminPeriod(input.period, input.now);
  const analytics = await buildAdminAnalyticsSnapshot(input.repo, input.period);
  const labels = TYPE_LABELS[input.reportType];
  const financialTotals = buildFinancialTotalsFromFixture(DEFAULT_COMMISSION_SETTINGS_FIXTURE);
  const reconciliation = buildReportReconciliation(financialTotals);
  const snapshot: AdminReportSnapshot = {
    schemaVersion: '2.2',
    reportType: input.reportType,
    generatedAtIso: new Date(input.now || Date.now()).toISOString(),
    locale: input.locale,
    titleAr: labels.titleAr,
    titleEn: labels.titleEn,
    periodPreset: resolved.preset,
    periodBounds: resolved,
    analytics,
    financialTotals,
    reconciliation,
    disclaimers: { ar: labels.disclaimerAr, en: labels.disclaimerEn },
  };

  if (input.reportType === 'executive' || input.reportType === 'custom') {
    const brief = buildDeterministicExecutiveBrief(analytics);
    if (input.reportType === 'custom' && input.customSectionIds?.length) {
      const allowed = new Set(input.customSectionIds);
      brief.sectionsV2 = brief.sectionsV2.filter((s) => allowed.has(s.id as CustomReportSectionId));
    }
    snapshot.brief = brief;
    snapshot.customSectionIds = input.customSectionIds;
  }

  if (input.reportType === 'financial') {
    snapshot.disclaimers.ar += ` عينة ثابتة: ${REPORT_FINANCIAL_FIXTURE_ROWS.length} صفوف.`;
    snapshot.disclaimers.en += ` Fixed sample: ${REPORT_FINANCIAL_FIXTURE_ROWS.length} rows.`;
  }

  if (input.includeNarrative) {
    snapshot.narrative = mockNarrative(input.reportType, input.locale);
  }

  return snapshot;
}
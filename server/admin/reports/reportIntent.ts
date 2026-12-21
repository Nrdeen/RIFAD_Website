import {
  ADMIN_REPORT_FORMATS,
  ADMIN_REPORT_TYPES,
  CUSTOM_REPORT_SECTION_IDS,
  type AdminReportFormat,
  type AdminReportIntentPreview,
  type AdminReportTypeId,
  type CustomReportSectionId,
} from './reportTypes';
import { parseAdminPeriodFromHttp } from '../../ai/admin/adminService';
import type { AdminPeriodRequest } from '../../ai/admin/adminPeriodEngine';

const TYPE_ALIASES: Record<string, AdminReportTypeId> = {
  executive: 'executive',
  تنفيذي: 'executive',
  financial: 'financial',
  مالي: 'financial',
  user: 'user',
  users: 'user',
  breeder: 'breeder',
  marketplace: 'marketplace',
  moderation: 'moderation',
  security: 'security_ops',
  security_ops: 'security_ops',
  support: 'support',
  ai: 'ai_ops',
  ai_ops: 'ai_ops',
  custom: 'custom',
};

function parseType(raw: unknown): AdminReportTypeId | null {
  if (typeof raw !== 'string') return null;
  const key = raw.trim().toLowerCase();
  if ((ADMIN_REPORT_TYPES as readonly string[]).includes(key)) return key as AdminReportTypeId;
  return TYPE_ALIASES[key] || TYPE_ALIASES[raw.trim()] || null;
}

function parseFormat(raw: unknown): AdminReportFormat | null {
  if (typeof raw !== 'string') return null;
  const f = raw.trim().toLowerCase() as AdminReportFormat;
  return (ADMIN_REPORT_FORMATS as readonly string[]).includes(f) ? f : null;
}

function parseCustomSections(raw: unknown): CustomReportSectionId[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: CustomReportSectionId[] = [];
  for (const item of raw) {
    if (typeof item === 'string' && (CUSTOM_REPORT_SECTION_IDS as readonly string[]).includes(item)) {
      out.push(item as CustomReportSectionId);
    }
  }
  return out.length ? out : undefined;
}

export function previewReportIntent(body: Record<string, unknown>): AdminReportIntentPreview {
  const issues: string[] = [];
  const reportType = parseType(body.reportType ?? body.type);
  const format = parseFormat(body.format);
  const locale = body.locale === 'en' ? 'en' : body.locale === 'ar' ? 'ar' : null;
  const period = parseAdminPeriodFromHttp(body) as AdminPeriodRequest;

  if (!reportType) issues.push('report_type_required');
  if (!format) issues.push('format_required');
  if (!locale) issues.push('locale_required');

  const customSectionIds = parseCustomSections(body.customSectionIds);
  if (reportType === 'custom' && (!customSectionIds || customSectionIds.length === 0)) {
    issues.push('custom_sections_required');
  }

  const labels: Record<AdminReportTypeId, { titleAr: string; titleEn: string }> = {
    executive: { titleAr: 'تقرير تنفيذي', titleEn: 'Executive report' },
    financial: { titleAr: 'تقرير مالي', titleEn: 'Financial report' },
    user: { titleAr: 'تقرير مستخدمين', titleEn: 'User report' },
    breeder: { titleAr: 'تقرير مربين', titleEn: 'Breeder report' },
    marketplace: { titleAr: 'تقرير السوق', titleEn: 'Marketplace report' },
    moderation: { titleAr: 'تقرير مراجعة', titleEn: 'Moderation report' },
    security_ops: { titleAr: 'تقرير أمن', titleEn: 'Security report' },
    support: { titleAr: 'تقرير دعم', titleEn: 'Support report' },
    ai_ops: { titleAr: 'تقرير ذكاء اصطناعي', titleEn: 'AI ops report' },
    custom: { titleAr: 'تقرير مخصص', titleEn: 'Custom report' },
  };

  const valid = issues.length === 0 && reportType && format && locale && period;
  return {
    valid: Boolean(valid),
    reportType: reportType || undefined,
    format: format || undefined,
    locale: locale || undefined,
    period,
    customSectionIds,
    titleAr: reportType ? labels[reportType].titleAr : undefined,
    titleEn: reportType ? labels[reportType].titleEn : undefined,
    issues,
    requiresConfirmation: true,
  };
}
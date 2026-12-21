import type { AdminPeriodRequest } from '../../ai/admin/adminPeriodEngine';
import { ADMIN_REPORT_FORMATS, ADMIN_REPORT_TYPES, type AdminReportFormat, type AdminReportTypeId } from './reportTypes';
import type { AdminReportRecurrenceKind, AdminReportRecurrenceSpec } from './reportScheduleTypes';
import { defaultPeriodForRecurrence } from './reportScheduleTypes';

export interface AdminReportScheduleIntentPreview {
  valid: boolean;
  issues: string[];
  nameAr?: string;
  nameEn?: string;
  reportType?: AdminReportTypeId;
  format?: AdminReportFormat;
  locale?: 'ar' | 'en';
  recurrence?: AdminReportRecurrenceSpec;
  period?: AdminPeriodRequest;
  requiresConfirmation: true;
}

const RECURRENCE_KINDS: AdminReportRecurrenceKind[] = [
  'daily',
  'weekly',
  'monthly',
  'quarterly',
  'custom_interval',
  'one_time',
];

export function previewReportScheduleIntent(body: Record<string, unknown>): AdminReportScheduleIntentPreview {
  const issues: string[] = [];
  const reportType = body.reportType;
  const format = body.format;
  const locale = body.locale;
  const recurrence = body.recurrence;

  if (typeof reportType !== 'string' || !(ADMIN_REPORT_TYPES as readonly string[]).includes(reportType)) {
    issues.push('invalid_report_type');
  }
  if (typeof format !== 'string' || !(ADMIN_REPORT_FORMATS as readonly string[]).includes(format)) {
    issues.push('invalid_format');
  }
  if (locale !== 'ar' && locale !== 'en') issues.push('locale_required');

  let spec: AdminReportRecurrenceSpec | undefined;
  if (!recurrence || typeof recurrence !== 'object') {
    issues.push('recurrence_required');
  } else {
    const r = recurrence as Record<string, unknown>;
    const kind = r.kind;
    if (typeof kind !== 'string' || !RECURRENCE_KINDS.includes(kind as AdminReportRecurrenceKind)) {
      issues.push('invalid_recurrence_kind');
    } else {
      spec = { kind: kind as AdminReportRecurrenceKind };
      if (kind !== 'one_time') spec.runAtLocalTime = typeof r.runAtLocalTime === 'string' ? r.runAtLocalTime : '06:00';
      if (kind === 'weekly') spec.dayOfWeek = Number(r.dayOfWeek ?? 0);
      if (kind === 'monthly' || kind === 'quarterly') spec.dayOfMonth = Number(r.dayOfMonth ?? 1);
      if (kind === 'custom_interval') spec.intervalDays = Number(r.intervalDays ?? 7);
      if (kind === 'one_time') spec.runAtIso = typeof r.runAtIso === 'string' ? r.runAtIso : undefined;
    }
  }

  const nameAr = typeof body.nameAr === 'string' ? body.nameAr.slice(0, 120) : '';
  const nameEn = typeof body.nameEn === 'string' ? body.nameEn.slice(0, 120) : '';
  if (!nameAr) issues.push('name_ar_required');
  if (!nameEn) issues.push('name_en_required');

  const periodPreset = spec
    ? defaultPeriodForRecurrence(spec.kind)
  : undefined;

  return {
    valid: issues.length === 0,
    issues,
    nameAr: nameAr || undefined,
    nameEn: nameEn || undefined,
    reportType: issues.includes('invalid_report_type') ? undefined : (reportType as AdminReportTypeId),
    format: issues.includes('invalid_format') ? undefined : (format as AdminReportFormat),
    locale: locale === 'ar' || locale === 'en' ? locale : undefined,
    recurrence: spec,
    period: periodPreset ? { preset: periodPreset, compareMode: 'none' } : undefined,
    requiresConfirmation: true,
  };
}
import type { AdminPeriodPreset, AdminPeriodRequest } from '../../ai/admin/adminPeriodEngine';
import type { AdminReportFormat, AdminReportTypeId } from './reportTypes';

export type AdminReportScheduleStatus = 'active' | 'paused' | 'deleted';

export type AdminReportRecurrenceKind =
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'quarterly'
  | 'custom_interval'
  | 'one_time';

export interface AdminReportRecurrenceSpec {
  kind: AdminReportRecurrenceKind;
  /** HH:MM in Asia/Riyadh for recurring kinds */
  runAtLocalTime?: string;
  /** 0=Sunday … 6=Saturday */
  dayOfWeek?: number;
  /** 1–28 safe for all months */
  dayOfMonth?: number;
  /** custom_interval only, 1–90 days */
  intervalDays?: number;
  /** one_time ISO instant */
  runAtIso?: string;
}

export interface StoredReportSchedule {
  id: string;
  ownerKey: string;
  adminUserId: string;
  nameAr: string;
  nameEn: string;
  reportType: AdminReportTypeId;
  format: AdminReportFormat;
  locale: 'ar' | 'en';
  /** Period baked into each generated report (e.g. yesterday for daily executive). */
  period: AdminPeriodRequest;
  recurrence: AdminReportRecurrenceSpec;
  status: AdminReportScheduleStatus;
  nextRunAtIso: string | null;
  lastRunAtIso: string | null;
  includeExecutiveBrief: boolean;
  confirmedAt: string;
  createdAt: string;
  updatedAt: string;
}

export type AdminReportScheduleExecutionStatus =
  | 'pending'
  | 'claimed'
  | 'running'
  | 'succeeded'
  | 'failed'
  | 'skipped';

export interface StoredReportScheduleExecution {
  id: string;
  scheduleId: string;
  ownerKey: string;
  status: AdminReportScheduleExecutionStatus;
  scheduledForIso: string;
  jobId?: string;
  error?: string;
  attempt: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminReportScheduleSummary {
  id: string;
  nameAr: string;
  nameEn: string;
  reportType: AdminReportTypeId;
  format: AdminReportFormat;
  locale: 'ar' | 'en';
  status: AdminReportScheduleStatus;
  recurrence: AdminReportRecurrenceSpec;
  nextRunAtIso: string | null;
  lastRunAtIso: string | null;
}

export interface AdminReportScheduleDetail extends AdminReportScheduleSummary {
  period: AdminPeriodRequest;
  includeExecutiveBrief: boolean;
}

export interface AdminReportScheduleNotification {
  id: string;
  ownerKey: string;
  scheduleId: string;
  executionId?: string;
  jobId?: string;
  titleAr: string;
  titleEn: string;
  href: string;
  dedupeKey: string;
  createdAt: string;
  readAt: string | null;
}

/** Default period presets by recurrence (execution date vs reporting window documented in deliverables). */
export function defaultPeriodForRecurrence(kind: AdminReportRecurrenceKind): AdminPeriodPreset {
  if (kind === 'daily') return 'yesterday';
  if (kind === 'weekly' || kind === 'monthly' || kind === 'quarterly') return 'previous_month';
  return '7d';
}
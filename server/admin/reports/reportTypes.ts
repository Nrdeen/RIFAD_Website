import type { AdminExecutiveBrief } from '../../ai/admin/types';
import type { AdminPeriodRequest, ResolvedAdminPeriodBounds } from '../../ai/admin/adminPeriodEngine';
import type { AdminAnalyticsSnapshot } from '../../ai/admin/types';

export const ADMIN_REPORT_TYPES = [
  'executive',
  'financial',
  'user',
  'breeder',
  'marketplace',
  'moderation',
  'security_ops',
  'support',
  'ai_ops',
  'custom',
] as const;

export type AdminReportTypeId = (typeof ADMIN_REPORT_TYPES)[number];

export const ADMIN_REPORT_FORMATS = ['pdf', 'xlsx', 'csv'] as const;
export type AdminReportFormat = (typeof ADMIN_REPORT_FORMATS)[number];

export const ADMIN_REPORT_STATUSES = [
  'requested',
  'queued',
  'generating',
  'ready',
  'failed',
  'expired',
  'deleted',
] as const;

export type AdminReportJobStatus = (typeof ADMIN_REPORT_STATUSES)[number];

export const CUSTOM_REPORT_SECTION_IDS = [
  'executive_headline',
  'users_overview',
  'commissions_pipeline',
  'moderation_queue',
  'reports_status',
  'ai_command_center',
  'monitoring_risk_center',
  'decision_intelligence',
] as const;

export type CustomReportSectionId = (typeof CUSTOM_REPORT_SECTION_IDS)[number];

export interface AdminReportFinancialTotals {
  sampledCommissionRows: number;
  totalCommissionSar: number;
  ratePercentApplied: number;
  exemptCount: number;
  pendingReviewCount: number;
}

export interface AdminReportReconciliationBlock {
  schemaVersion: '2.2';
  commissionRatePercent: number;
  financialTotals: AdminReportFinancialTotals;
  checksum: string;
}

export interface AdminReportSnapshot {
  schemaVersion: '2.2';
  reportType: AdminReportTypeId;
  generatedAtIso: string;
  locale: 'ar' | 'en';
  titleAr: string;
  titleEn: string;
  periodPreset: AdminPeriodRequest['preset'];
  periodBounds: ResolvedAdminPeriodBounds;
  analytics: AdminAnalyticsSnapshot;
  brief?: AdminExecutiveBrief;
  financialTotals: AdminReportFinancialTotals;
  reconciliation: AdminReportReconciliationBlock;
  customSectionIds?: CustomReportSectionId[];
  narrative?: { text: string; authoritative: false };
  disclaimers: { ar: string; en: string };
}

export interface AdminReportJobSummary {
  id: string;
  reportType: AdminReportTypeId;
  format: AdminReportFormat;
  status: AdminReportJobStatus;
  locale: 'ar' | 'en';
  titleAr: string;
  titleEn: string;
  createdAt: string;
  updatedAt: string;
  expiresAt: string | null;
  error?: string;
}

export interface AdminReportJobDetail extends AdminReportJobSummary {
  period: AdminPeriodRequest;
  snapshotChecksum?: string;
  formatsAvailable: AdminReportFormat[];
}

export interface AdminReportCapabilities {
  reportTypes: Array<{
    id: AdminReportTypeId;
    titleAr: string;
    titleEn: string;
    formats: AdminReportFormat[];
  }>;
  formats: AdminReportFormat[];
  maxActiveJobs: number;
  schemaVersion: '2.2';
  schedulingEnabled: boolean;
  schedulerWorkerEnabled: boolean;
}

export interface AdminReportIntentPreview {
  valid: boolean;
  reportType?: AdminReportTypeId;
  format?: AdminReportFormat;
  locale?: 'ar' | 'en';
  period?: AdminPeriodRequest;
  customSectionIds?: CustomReportSectionId[];
  titleAr?: string;
  titleEn?: string;
  issues: string[];
  requiresConfirmation: true;
}
import type { AdminOverviewStats } from '../../admin';
import type { AiUsageSnapshot } from '../types';

export type AdminAiToolId =
  | 'getExecutiveDashboardMetrics'
  | 'getModerationQueueSummary'
  | 'getCommissionPipelineSummary'
  | 'searchAdminAuditLog'
  | 'retrieveAdminKnowledge'
  | 'getMonitoringRiskSummary'
  | 'getDecisionIntelligenceBrief';

export type AdminAnalyticsDomainId = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'I';
export type AdminMetricStatus = 'available' | 'zero' | 'missing' | 'partial' | 'stale';
export type AdminAnalyticsPeriod = 'today' | '7d' | '30d';
export type { AdminPeriodPreset, AdminPeriodRequest, ResolvedAdminPeriodBounds } from './adminPeriodEngine';
import type { AdminPeriodPreset, ResolvedAdminPeriodBounds } from './adminPeriodEngine';

export interface AdminMetricReading {
  id: string;
  domain: AdminAnalyticsDomainId;
  labelAr: string;
  labelEn: string;
  status: AdminMetricStatus;
  value: number | string | null;
  noteAr?: string;
  noteEn?: string;
}

export interface AdminAnalyticsDomainBlock {
  id: AdminAnalyticsDomainId;
  titleAr: string;
  titleEn: string;
  metrics: AdminMetricReading[];
}

export interface AdminCommissionsSampleSummary {
  pendingReview: number;
  approved: number;
  rejected: number;
  sampledTotal: number;
  status: AdminMetricStatus;
}

export interface AdminAnalyticsReconciliation {
  dataFreshnessIso: string;
  compareActive: boolean;
  boundsPreset: AdminPeriodPreset;
}

export interface AdminAnalyticsHistorical {
  auditEventsInPeriod: number;
  auditEventsInComparePeriod?: number;
}

export interface AdminAnalyticsSnapshot {
  asOfIso: string;
  asOfRiyadh: string;
  timezone: 'Asia/Riyadh';
  /** @deprecated legacy narrow period — use periodPreset */
  period: AdminAnalyticsPeriod;
  periodPreset: AdminPeriodPreset;
  periodLabelRiyadh: { start: string; end: string };
  periodBounds: ResolvedAdminPeriodBounds;
  reconciliation: AdminAnalyticsReconciliation;
  historical: AdminAnalyticsHistorical;
  overview: AdminOverviewStats;
  domains: Record<AdminAnalyticsDomainId, AdminAnalyticsDomainBlock>;
  metrics: AdminMetricReading[];
  commissions: AdminCommissionsSampleSummary;
  unavailableMetrics: string[];
}

export interface AdminStructuredBlockV1 {
  version: 1;
  text: string;
  metrics?: AdminAnalyticsSnapshot;
  highlights?: string[];
  followUps?: string[];
}

export interface AdminAiChatResponse {
  reply: string;
  provider: 'gemini' | 'mock';
  usage: AiUsageSnapshot;
  structured: AdminStructuredBlockV1;
  conversationId?: string;
}

export interface AdminExecutiveBriefSectionV2 {
  id: string;
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
}

export interface AdminExecutiveBriefComparison {
  periodLabelRiyadh: { start: string; end: string };
  summaryAr: string;
  summaryEn: string;
}

export interface AdminExecutiveBriefReconciliation {
  schemaVersion: '2.1';
  compareIncluded: boolean;
  auditEventsPrimary: number;
  auditEventsCompare?: number;
}

export interface AdminExecutiveBrief {
  version: 3;
  schemaVersion: '2.1';
  generatedAtIso: string;
  riyadhDate: string;
  period: AdminAnalyticsPeriod;
  periodPreset: AdminPeriodPreset;
  titleAr: string;
  titleEn: string;
  sectionsV2: AdminExecutiveBriefSectionV2[];
  sectionsAr: string[];
  sectionsEn: string[];
  comparison?: AdminExecutiveBriefComparison;
  reconciliation: AdminExecutiveBriefReconciliation;
  snapshot: AdminAnalyticsSnapshot;
  enrichedByProvider: boolean;
}

export interface AdminAiProviderInput {
  userMessage: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  snapshot: AdminAnalyticsSnapshot;
  locale?: 'ar' | 'en';
}

export interface AdminAiProviderOutput {
  text: string;
  provider: 'gemini' | 'mock';
  snapshot?: AdminAnalyticsSnapshot;
}

export interface AdminAiProvider {
  readonly name: 'gemini' | 'mock';
  generateReply(input: AdminAiProviderInput): Promise<AdminAiProviderOutput>;
}
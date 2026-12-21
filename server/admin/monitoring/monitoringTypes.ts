export type MonitoringRuleDomain = 'security' | 'financial' | 'marketplace' | 'operational' | 'ai_usage';

export type MonitoringSeverity = 'info' | 'low' | 'medium' | 'high' | 'critical';

export type MonitoringAlertStatus = 'open' | 'acknowledged' | 'resolved' | 'dismissed';

export interface MonitoringRuleDefinition {
  id: string;
  version: number;
  domain: MonitoringRuleDomain;
  severity: MonitoringSeverity;
  titleAr: string;
  titleEn: string;
  /** Dot path into evaluation context or synthetic metric id */
  metricPath: string;
  threshold: number;
  comparator: 'gt' | 'gte';
  cooldownMs: number;
  recommendationAr: string;
  recommendationEn: string;
}

export interface StoredMonitoringAlert {
  id: string;
  ownerKey: string;
  ruleId: string;
  ruleVersion: number;
  domain: MonitoringRuleDomain;
  severity: MonitoringSeverity;
  status: MonitoringAlertStatus;
  fingerprint: string;
  titleAr: string;
  titleEn: string;
  evidence: Record<string, unknown>;
  recommendationAr: string;
  recommendationEn: string;
  assignedAdminId?: string;
  createdAt: string;
  updatedAt: string;
  lastSeenAt: string;
  acknowledgedAt?: string;
  resolvedAt?: string;
  dismissedAt?: string;
}

export interface MonitoringOverview {
  openCount: number;
  bySeverity: Record<MonitoringSeverity, number>;
  byDomain: Record<MonitoringRuleDomain, number>;
  evaluatorEnabled: boolean;
  lastEvaluationAt: string | null;
  dataAvailabilityNote: string;
}

export interface MonitoringAlertSummary {
  id: string;
  ruleId: string;
  domain: MonitoringRuleDomain;
  severity: MonitoringSeverity;
  status: MonitoringAlertStatus;
  titleAr: string;
  titleEn: string;
  createdAt: string;
  updatedAt: string;
}

export interface MonitoringNotification {
  id: string;
  ownerKey: string;
  alertId: string;
  titleAr: string;
  titleEn: string;
  href: string;
  dedupeKey: string;
  createdAt: string;
  readAt: string | null;
}
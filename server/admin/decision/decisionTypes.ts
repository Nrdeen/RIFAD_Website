export type DecisionMetricStatus = 'available' | 'missing' | 'stale' | 'zero_denominator';

export interface DecisionMetricReading {
  id: string;
  labelAr: string;
  labelEn: string;
  value: number | null;
  status: DecisionMetricStatus;
  sourcePath: string;
  noteAr?: string;
  noteEn?: string;
}

export type DecisionInsightKind = 'fact' | 'trend' | 'anomaly' | 'hypothesis' | 'recommendation' | 'forecast';

export interface DecisionInsight {
  id: string;
  ruleId: string;
  kind: DecisionInsightKind;
  titleAr: string;
  titleEn: string;
  evidence: Record<string, unknown>;
  recommendationAr?: string;
  recommendationEn?: string;
  hypothesisAr?: string;
  hypothesisEn?: string;
  priorityScore: number;
}

export interface DecisionForecastPoint {
  periodLabel: string;
  value: number | null;
  status: 'projected' | 'INSUFFICIENT_DATA';
}

export interface DecisionForecastBlock {
  metricId: string;
  method: 'naive_last_value';
  points: DecisionForecastPoint[];
  backtestNoteAr: string;
  backtestNoteEn: string;
  confidencePercent: null;
}

export interface DecisionScenarioSaleInput {
  saleAmountSar: number;
  soldViaPlatform: boolean;
  priorPlatformSalesCount?: number;
}

export interface DecisionScenarioPreview {
  scenarioOnly: true;
  labelAr: string;
  labelEn: string;
  totalHypotheticalCommissionSar: number;
  lineItems: Array<{
    saleAmountSar: number;
    commissionAmountSar: number;
    status: string;
    ratePercent: number;
  }>;
  disclaimerAr: string;
  disclaimerEn: string;
}

export interface StoredDecisionScenario {
  id: string;
  ownerKey: string;
  nameAr: string;
  nameEn: string;
  sales: DecisionScenarioSaleInput[];
  preview: DecisionScenarioPreview;
  createdAt: string;
  updatedAt: string;
}

export interface DecisionOverview {
  metricCount: number;
  insightCount: number;
  openMonitoringAlerts: number;
  scenarioWorkspaceIsolated: true;
}
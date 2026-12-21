import ruleCatalog from './insightRuleCatalog.json' with { type: 'json' };
import type { DecisionInsight, DecisionMetricReading } from './decisionTypes';

type Rule = (typeof ruleCatalog.rules)[number];

function metricValue(metrics: DecisionMetricReading[], metricId: string): number | null {
  const m = metrics.find((x) => x.id === metricId);
  if (!m || m.status === 'missing' || m.value === null) return null;
  return m.value;
}

function compare(op: string, value: number, threshold: number): boolean {
  if (op === 'eq') return value === threshold;
  if (op === 'gte') return value >= threshold;
  return value > threshold;
}

export function evaluateDecisionInsights(
  metrics: DecisionMetricReading[],
  openMonitoringAlertCount: number
): DecisionInsight[] {
  const out: DecisionInsight[] = [];
  for (const rule of ruleCatalog.rules as Rule[]) {
    let triggered = false;
    const evidence: Record<string, unknown> = { ruleVersion: rule.version };
    let kind = rule.kind as DecisionInsight['kind'];

    if (rule.source === 'monitoring_open_alerts') {
      triggered = compare(rule.comparator, openMonitoringAlertCount, rule.threshold);
      evidence.openAlerts = openMonitoringAlertCount;
    } else if (rule.metricId) {
      const v = metricValue(metrics, rule.metricId);
      if (v === null) continue;
      triggered = compare(rule.comparator, v, rule.threshold);
      evidence.metricId = rule.metricId;
      evidence.value = v;
    } else {
      continue;
    }
    if (!triggered) continue;
    out.push({
      id: `ins_${rule.id}`,
      ruleId: rule.id,
      kind,
      titleAr: rule.titleAr,
      titleEn: rule.titleEn,
      evidence,
      recommendationAr: 'recommendationAr' in rule ? rule.recommendationAr : undefined,
      recommendationEn: 'recommendationEn' in rule ? rule.recommendationEn : undefined,
      hypothesisAr: 'hypothesisAr' in rule ? rule.hypothesisAr : undefined,
      hypothesisEn: 'hypothesisEn' in rule ? rule.hypothesisEn : undefined,
      priorityScore: rule.priorityWeight ?? 10,
    });
  }
  return out.sort((a, b) => b.priorityScore - a.priorityScore);
}

export function listInsightCatalog() {
  return ruleCatalog.rules;
}
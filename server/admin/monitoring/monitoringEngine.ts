import crypto from 'node:crypto';
import type { MarketplaceRepository } from '../../repositories/types';
import { buildAdminAnalyticsSnapshot } from '../../ai/admin/adminAnalytics';
import { MONITORING_RULES_CATALOG } from './monitoringRulesCatalog';
import type { MonitoringRuleDefinition, StoredMonitoringAlert } from './monitoringTypes';
import { AdminMonitoringStore } from './monitoringStore';

function pickPath(obj: unknown, path: string): unknown {
  const parts = path.split('.');
  let cur: unknown = obj;
  for (const p of parts) {
    if (cur == null || typeof cur !== 'object') return undefined;
    cur = (cur as Record<string, unknown>)[p];
  }
  return cur;
}

function compare(rule: MonitoringRuleDefinition, value: number): boolean {
  if (rule.id === 'published_listings_zero') {
    return value === 0;
  }
  if (rule.comparator === 'gt') return value > rule.threshold;
  return value >= rule.threshold;
}

export interface MonitoringEvaluationContext {
  overview: Record<string, unknown>;
  commissions: { pendingReview: number; approved: number; rejected: number; sampledTotal: number };
  ai: { partialMetricCount: number };
}

export async function buildMonitoringContext(repo: MarketplaceRepository): Promise<MonitoringEvaluationContext> {
  const snapshot = await buildAdminAnalyticsSnapshot(repo, { preset: '7d', compareMode: 'none' });
  const list = await repo.getAdminCommissions({ status: 'all', kind: 'all', q: '', limit: 50, offset: 0 });
  const rows =
    (list as { records?: Array<{ status?: string }> }).records ||
    (list as { items?: Array<{ status?: string }> }).items ||
    [];
  const commissions = { pendingReview: 0, approved: 0, rejected: 0, sampledTotal: rows.length };
  for (const row of rows) {
    if (row.status === 'pending_review') commissions.pendingReview += 1;
    else if (row.status === 'approved') commissions.approved += 1;
    else if (row.status === 'rejected') commissions.rejected += 1;
  }
  const partialMetricCount = snapshot.metrics.filter((m) => m.status === 'partial' || m.status === 'missing').length;
  return {
    overview: snapshot.overview as unknown as Record<string, unknown>,
    commissions,
    ai: { partialMetricCount },
  };
}

function fingerprint(ruleId: string, evidence: Record<string, unknown>): string {
  return crypto.createHash('sha256').update(`${ruleId}:${JSON.stringify(evidence)}`).digest('hex').slice(0, 24);
}

export function previewMonitoringRules(ctx: MonitoringEvaluationContext): Array<{
  ruleId: string;
  triggered: boolean;
  value?: number;
  skipped: boolean;
}> {
  const bundle = { overview: ctx.overview, commissions: ctx.commissions, ai: ctx.ai };
  return MONITORING_RULES_CATALOG.map((rule) => {
    const raw = pickPath(bundle, rule.metricPath);
    if (raw === undefined || raw === null) {
      return { ruleId: rule.id, triggered: false, skipped: true };
    }
    const value = Number(raw);
    if (!Number.isFinite(value)) return { ruleId: rule.id, triggered: false, skipped: true };
    return { ruleId: rule.id, triggered: compare(rule, value), value, skipped: false };
  });
}

export function evaluateMonitoringRules(
  ctx: MonitoringEvaluationContext,
  store: AdminMonitoringStore,
  ownerKey: string,
  nowIso: string
): StoredMonitoringAlert[] {
  const raised: StoredMonitoringAlert[] = [];
  const bundle = { overview: ctx.overview, commissions: ctx.commissions, ai: ctx.ai };

  for (const rule of MONITORING_RULES_CATALOG) {
    const raw = pickPath(bundle, rule.metricPath);
    if (raw === undefined || raw === null) {
      continue; // unavailable ≠ zero
    }
    const value = Number(raw);
    if (!Number.isFinite(value)) continue;
    if (!compare(rule, value)) continue;

    const evidence = { metricPath: rule.metricPath, value, observedAt: nowIso };
    const fp = fingerprint(rule.id, { metricPath: rule.metricPath, value });
    if (store.isInCooldown(ownerKey, fp, rule.cooldownMs, nowIso)) continue;
    const existing = store.findOpenByFingerprint(ownerKey, fp);
    if (existing) {
      existing.lastSeenAt = nowIso;
      existing.updatedAt = nowIso;
      store.saveAlert(existing);
      continue;
    }
    const alert: StoredMonitoringAlert = {
      id: AdminMonitoringStore.newId(),
      ownerKey,
      ruleId: rule.id,
      ruleVersion: rule.version,
      domain: rule.domain,
      severity: rule.severity,
      status: 'open',
      fingerprint: fp,
      titleAr: rule.titleAr,
      titleEn: rule.titleEn,
      evidence,
      recommendationAr: rule.recommendationAr,
      recommendationEn: rule.recommendationEn,
      createdAt: nowIso,
      updatedAt: nowIso,
      lastSeenAt: nowIso,
    };
    store.saveAlert(alert);
    store.touchCooldown(ownerKey, fp, nowIso);
    raised.push(alert);
  }
  return raised;
}
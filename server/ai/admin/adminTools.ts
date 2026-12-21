import type { MarketplaceRepository } from '../../repositories/types';
import knowledgeDoc from './knowledge/adminKnowledge.v1.json' with { type: 'json' };
import { buildAdminAnalyticsSnapshot, parseAdminAnalyticsPeriod } from './adminAnalytics';
import { buildDecisionMetrics } from '../../admin/decision/decisionMetricsEngine';
import { evaluateDecisionInsights } from '../../admin/decision/decisionInsightEngine';
import { buildDecisionForecast } from '../../admin/decision/decisionForecastEngine';
import { buildMonitoringContext, previewMonitoringRules } from '../../admin/monitoring/monitoringEngine';
import { MONITORING_RULES_CATALOG } from '../../admin/monitoring/monitoringRulesCatalog';
import type { AdminAiToolId, AdminAnalyticsSnapshot } from './types';

export const ADMIN_READ_ONLY_TOOLS: AdminAiToolId[] = [
  'getExecutiveDashboardMetrics',
  'getModerationQueueSummary',
  'getCommissionPipelineSummary',
  'searchAdminAuditLog',
  'retrieveAdminKnowledge',
  'getMonitoringRiskSummary',
  'getDecisionIntelligenceBrief',
];

export async function executeAdminTool(
  repo: MarketplaceRepository,
  tool: AdminAiToolId,
  args: Record<string, unknown>,
  snapshot?: AdminAnalyticsSnapshot
): Promise<unknown> {
  switch (tool) {
    case 'getExecutiveDashboardMetrics': {
      if (snapshot) return snapshot;
      const period = parseAdminAnalyticsPeriod(args.period);
      return buildAdminAnalyticsSnapshot(repo, period);
    }
    case 'getModerationQueueSummary': {
      const s = snapshot || (await buildAdminAnalyticsSnapshot(repo));
      const l = s.overview.listings;
      const r = s.overview.reports;
      return {
        pendingListings: l.pending,
        rejectedListings: l.rejected,
        openReports: r.open,
        listingReportsOpen: r.listingReportsOpen,
        commentReportsOpen: r.commentReportsOpen,
      };
    }
    case 'getCommissionPipelineSummary': {
      const list = await repo.getAdminCommissions({ status: 'all', kind: 'all', q: '', limit: 30, offset: 0 });
      const rows = (list as { records?: Array<{ status?: string }> }).records || (list as { items?: Array<{ status?: string }> }).items || [];
      const tally = { pendingReview: 0, approved: 0, rejected: 0 };
      for (const row of rows) {
        if (row.status === 'pending_review') tally.pendingReview += 1;
        else if (row.status === 'approved') tally.approved += 1;
        else if (row.status === 'rejected') tally.rejected += 1;
      }
      return tally;
    }
    case 'searchAdminAuditLog': {
      const q = typeof args.query === 'string' ? args.query : '';
      const res = await repo.listAdminAuditLogs({ q, limit: 8, offset: 0 });
      return { entries: (res as { auditLogs?: unknown[] }).auditLogs || [] };
    }
    case 'retrieveAdminKnowledge': {
      const q = String(args.query || '').toLowerCase();
      const hits = (knowledgeDoc.entries as Array<{ id: string; titleAr: string; titleEn: string; bodyAr: string; bodyEn: string }>).filter(
        (e) =>
          e.titleAr.includes(q) ||
          e.titleEn.toLowerCase().includes(q) ||
          e.bodyAr.includes(q) ||
          e.bodyEn.toLowerCase().includes(q) ||
          !q
      );
      return { snippets: hits.slice(0, 4) };
    }
    case 'getDecisionIntelligenceBrief': {
      const metrics = await buildDecisionMetrics(repo);
      const insights = evaluateDecisionInsights(metrics, 0);
      const forecast = buildDecisionForecast(metrics);
      return {
        authoritative: false,
        facts: metrics.filter((m) => m.status === 'available').map((m) => ({ id: m.id, value: m.value })),
        insights: insights.slice(0, 6),
        forecast,
        recommendations: insights
          .filter((i) => i.recommendationAr)
          .map((i) => ({ id: i.id, ar: i.recommendationAr, en: i.recommendationEn })),
        note: 'Read-only; scenarios and forecasts never mutate production financials.',
      };
    }
    case 'getMonitoringRiskSummary': {
      const ctx = await buildMonitoringContext(repo);
      const preview = previewMonitoringRules(ctx);
      const facts = {
        openReports: ctx.overview.reports && typeof (ctx.overview.reports as { open?: number }).open === 'number'
          ? (ctx.overview.reports as { open: number }).open
          : null,
        pendingListings:
          ctx.overview.listings && typeof (ctx.overview.listings as { pending?: number }).pending === 'number'
            ? (ctx.overview.listings as { pending: number }).pending
            : null,
        commissionsPendingReview: ctx.commissions.pendingReview,
        ruleCatalogSize: MONITORING_RULES_CATALOG.length,
      };
      const anomalies = preview
        .filter((p) => p.triggered)
        .map((p) => {
          const rule = MONITORING_RULES_CATALOG.find((r) => r.id === p.ruleId);
          return {
            ruleId: p.ruleId,
            severity: rule?.severity,
            value: p.value,
            titleAr: rule?.titleAr,
            titleEn: rule?.titleEn,
          };
        });
      const recommendations = anomalies.map((a) => ({
        ruleId: a.ruleId,
        textAr: MONITORING_RULES_CATALOG.find((r) => r.id === a.ruleId)?.recommendationAr,
        textEn: MONITORING_RULES_CATALOG.find((r) => r.id === a.ruleId)?.recommendationEn,
      }));
      return {
        authoritative: false,
        facts,
        anomalies,
        recommendations,
        note: 'Deterministic read-only preview; stored alert lifecycle is separate from this tool.',
      };
    }
    default:
      return { error: 'unsupported_tool' };
  }
}
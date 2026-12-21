import type { MarketplaceRepository } from '../../repositories/types';
import type { AdminMonitoringService } from '../monitoring/monitoringService';
import { buildDecisionMetrics } from './decisionMetricsEngine';
import { evaluateDecisionInsights, listInsightCatalog } from './decisionInsightEngine';
import { buildDecisionForecast } from './decisionForecastEngine';
import {
  DecisionScenarioValidationError,
  previewDecisionScenario,
  validateScenarioSales,
} from './decisionScenarioEngine';
import { DecisionPersistenceError, DecisionScenarioStore } from './decisionStore';
import type { DecisionInsight, DecisionOverview, StoredDecisionScenario } from './decisionTypes';
import catalog from './businessMetricCatalog.json' with { type: 'json' };

export { DecisionPersistenceError, DecisionScenarioValidationError };

export class AdminDecisionService {
  private readonly scenarioStore: DecisionScenarioStore;

  constructor(
    private readonly repo: MarketplaceRepository,
    dataDir: string,
    private readonly monitoring?: AdminMonitoringService,
    opts?: ConstructorParameters<typeof DecisionScenarioStore>[1]
  ) {
    this.scenarioStore = new DecisionScenarioStore(dataDir, opts);
  }

  async ready() {
    await this.scenarioStore.ready;
  }

  async flush() {
    await this.scenarioStore.flush();
  }

  private ownerKey(adminUserId: string) {
    return `admin-decision:${adminUserId}`;
  }

  listMetricCatalog() {
    return catalog;
  }

  listInsightRules() {
    return listInsightCatalog();
  }

  async getMetrics() {
    return buildDecisionMetrics(this.repo);
  }

  async getOverview(adminUserId: string): Promise<DecisionOverview> {
    const metrics = await this.getMetrics();
    const openMonitoringAlerts = this.monitoring
      ? this.monitoring.listAlerts(adminUserId).filter((a) => a.status === 'open' || a.status === 'acknowledged').length
      : 0;
    const insights = evaluateDecisionInsights(metrics, openMonitoringAlerts);
    return {
      metricCount: metrics.length,
      insightCount: insights.length,
      openMonitoringAlerts,
      scenarioWorkspaceIsolated: true,
    };
  }

  async getInsights(adminUserId: string): Promise<DecisionInsight[]> {
    const metrics = await this.getMetrics();
    const openMonitoringAlerts = this.monitoring
      ? this.monitoring.listAlerts(adminUserId).filter((a) => a.status === 'open' || a.status === 'acknowledged').length
      : 0;
    return evaluateDecisionInsights(metrics, openMonitoringAlerts);
  }

  async getForecast() {
    const metrics = await this.getMetrics();
    return buildDecisionForecast(metrics);
  }

  async getPriorities(adminUserId: string) {
    const insights = await this.getInsights(adminUserId);
    return insights.map((i, idx) => ({
      rank: idx + 1,
      insightId: i.id,
      titleAr: i.titleAr,
      titleEn: i.titleEn,
      score: i.priorityScore,
      explainAr: `وزن القاعدة ${i.priorityScore} — ترتيب تنازلي حتمي.`,
      explainEn: `Rule weight ${i.priorityScore} — deterministic descending sort.`,
    }));
  }

  previewScenario(salesInput: unknown) {
    const sales = validateScenarioSales(salesInput);
    return previewDecisionScenario(sales);
  }

  saveScenario(
    adminUserId: string,
    input: { nameAr: string; nameEn: string; sales: unknown }
  ): StoredDecisionScenario {
    const sales = validateScenarioSales(input.sales);
    const preview = previewDecisionScenario(sales);
    const now = new Date().toISOString();
    const rec: StoredDecisionScenario = {
      id: DecisionScenarioStore.newId(),
      ownerKey: this.ownerKey(adminUserId),
      nameAr: String(input.nameAr || '').slice(0, 120),
      nameEn: String(input.nameEn || '').slice(0, 120),
      sales,
      preview,
      createdAt: now,
      updatedAt: now,
    };
    return this.scenarioStore.save(rec);
  }

  listScenarios(adminUserId: string) {
    return this.scenarioStore.list(this.ownerKey(adminUserId));
  }
}

export class AdminDecisionServiceError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code: string
  ) {
    super(message);
    this.name = 'AdminDecisionServiceError';
  }
}
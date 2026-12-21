import type { MarketplaceRepository } from '../../repositories/types';
import { loadMonitoringEvaluatorConfig } from './monitoringConfig';
import { buildMonitoringContext, evaluateMonitoringRules } from './monitoringEngine';
import { MONITORING_RULES_CATALOG } from './monitoringRulesCatalog';
import { AdminMonitoringNotificationStore } from './monitoringNotifications';
import {
  AdminMonitoringStore,
  AdminMonitoringPersistenceError,
} from './monitoringStore';
import type {
  MonitoringAlertSummary,
  MonitoringOverview,
  MonitoringSeverity,
  StoredMonitoringAlert,
} from './monitoringTypes';

export { AdminMonitoringPersistenceError };

export class AdminMonitoringService {
  private readonly store: AdminMonitoringStore;
  private readonly notifications: AdminMonitoringNotificationStore;

  constructor(
    private readonly repo: MarketplaceRepository,
    dataDir: string,
    opts?: ConstructorParameters<typeof AdminMonitoringStore>[1]
  ) {
    this.store = new AdminMonitoringStore(dataDir, opts);
    this.notifications = new AdminMonitoringNotificationStore(dataDir);
  }

  get storeRef() {
    return this.store;
  }

  async ready(): Promise<void> {
    await this.store.ready;
  }

  async flush(): Promise<void> {
    await this.store.flush();
  }

  private ownerKey(adminUserId: string) {
    return `admin-monitoring:${adminUserId}`;
  }

  listRules() {
    return MONITORING_RULES_CATALOG;
  }

  overview(adminUserId: string): MonitoringOverview {
    const alerts = this.store.listAlerts(this.ownerKey(adminUserId));
    const open = alerts.filter((a) => a.status === 'open' || a.status === 'acknowledged');
    const bySeverity = { info: 0, low: 0, medium: 0, high: 0, critical: 0 } as Record<
      MonitoringSeverity,
      number
    >;
    const byDomain = { security: 0, financial: 0, marketplace: 0, operational: 0, ai_usage: 0 };
    for (const a of open) {
      bySeverity[a.severity] += 1;
      byDomain[a.domain] += 1;
    }
    const cfg = loadMonitoringEvaluatorConfig();
    return {
      openCount: open.length,
      bySeverity,
      byDomain,
      evaluatorEnabled: cfg.workerEnabled,
      lastEvaluationAt: this.store.lastEvaluationAt,
      dataAvailabilityNote: 'Metrics unavailable are skipped — not coerced to zero.',
    };
  }

  listAlerts(adminUserId: string): MonitoringAlertSummary[] {
    return this.store.listAlerts(this.ownerKey(adminUserId)).map((a) => this.toSummary(a));
  }

  getAlert(adminUserId: string, id: string) {
    return this.store.getAlert(this.ownerKey(adminUserId), id);
  }

  listNotifications(adminUserId: string) {
    return this.notifications.list(this.ownerKey(adminUserId));
  }

  markNotificationRead(adminUserId: string, id: string) {
    return this.notifications.markRead(this.ownerKey(adminUserId), id);
  }

  async runEvaluation(adminUserId: string): Promise<{ raised: number }> {
    const ownerKey = this.ownerKey(adminUserId);
    const nowIso = new Date().toISOString();
    const ctx = await buildMonitoringContext(this.repo);
    const raised = evaluateMonitoringRules(ctx, this.store, ownerKey, nowIso);
    this.store.setLastEvaluation(nowIso);
    for (const alert of raised) {
      this.notifications.push({
        ownerKey,
        alertId: alert.id,
        titleAr: alert.titleAr,
        titleEn: alert.titleEn,
        href: `/api/v1/admin/monitoring/alerts/${alert.id}`,
        dedupeKey: `mon:${alert.fingerprint}`,
      });
    }
    return { raised: raised.length };
  }

  assign(adminUserId: string, id: string, assigneeAdminId: string): StoredMonitoringAlert {
    const a = this.store.getAlert(this.ownerKey(adminUserId), id);
    if (!a) throw new AdminMonitoringServiceError(404, 'التنبيه غير موجود.', 'alert_not_found');
    a.assignedAdminId = assigneeAdminId;
    a.updatedAt = new Date().toISOString();
    return this.store.saveAlert(a);
  }

  acknowledge(adminUserId: string, id: string): StoredMonitoringAlert {
    const a = this.store.getAlert(this.ownerKey(adminUserId), id);
    if (!a) throw new AdminMonitoringServiceError(404, 'التنبيه غير موجود.', 'alert_not_found');
    a.status = 'acknowledged';
    a.acknowledgedAt = new Date().toISOString();
    a.updatedAt = a.acknowledgedAt;
    return this.store.saveAlert(a);
  }

  resolve(adminUserId: string, id: string): StoredMonitoringAlert {
    const a = this.store.getAlert(this.ownerKey(adminUserId), id);
    if (!a) throw new AdminMonitoringServiceError(404, 'التنبيه غير موجود.', 'alert_not_found');
    a.status = 'resolved';
    a.resolvedAt = new Date().toISOString();
    a.updatedAt = a.resolvedAt;
    return this.store.saveAlert(a);
  }

  dismiss(adminUserId: string, id: string): StoredMonitoringAlert {
    const a = this.store.getAlert(this.ownerKey(adminUserId), id);
    if (!a) throw new AdminMonitoringServiceError(404, 'التنبيه غير موجود.', 'alert_not_found');
    a.status = 'dismissed';
    a.dismissedAt = new Date().toISOString();
    a.updatedAt = a.dismissedAt;
    return this.store.saveAlert(a);
  }

  private toSummary(a: StoredMonitoringAlert): MonitoringAlertSummary {
    return {
      id: a.id,
      ruleId: a.ruleId,
      domain: a.domain,
      severity: a.severity,
      status: a.status,
      titleAr: a.titleAr,
      titleEn: a.titleEn,
      createdAt: a.createdAt,
      updatedAt: a.updatedAt,
    };
  }
}

export class AdminMonitoringServiceError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code: string
  ) {
    super(message);
    this.name = 'AdminMonitoringServiceError';
  }
}
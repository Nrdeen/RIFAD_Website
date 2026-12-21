import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { AppDatabase } from '../../db/client';
import { adminMonitoringAlertRecords } from '../../db/schema';
import type { StoredMonitoringAlert } from './monitoringTypes';

export type AdminMonitoringPersistence = 'json' | 'postgres';

export class AdminMonitoringPersistenceError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly cause?: unknown
  ) {
    super(message);
    this.name = 'AdminMonitoringPersistenceError';
  }
}

export class AdminMonitoringStore {
  private readonly filePath: string;
  private readonly persistence: AdminMonitoringPersistence;
  private readonly db?: AppDatabase;
  private readonly alerts = new Map<string, StoredMonitoringAlert>();
  private readonly cooldowns = new Map<string, string>();
  private pgWriteChain: Promise<void> = Promise.resolve();
  lastEvaluationAt: string | null = null;
  readonly ready: Promise<void>;

  constructor(dataDir: string, opts?: { db?: AppDatabase; persistence?: AdminMonitoringPersistence }) {
    this.filePath = path.join(dataDir, 'admin-monitoring-alerts.json');
    this.persistence = opts?.persistence === 'postgres' ? 'postgres' : 'json';
    this.db = opts?.db;
    if (this.persistence === 'postgres' && !this.db) {
      throw new AdminMonitoringPersistenceError(
        'مركز المراقبة يتطلب Postgres في الإنتاج.',
        'admin_monitoring_pg_not_configured'
      );
    }
    this.ready = this.loadInitial();
  }

  static newId(): string {
    return `mon_${crypto.randomUUID().replace(/-/g, '')}`;
  }

  private async loadInitial(): Promise<void> {
    if (this.persistence === 'postgres' && this.db) {
      try {
        const rows = await this.db.select().from(adminMonitoringAlertRecords);
        for (const row of rows) {
          const rec = row.record as StoredMonitoringAlert;
          if (rec?.id) this.alerts.set(rec.id, rec);
        }
      } catch (err) {
        throw new AdminMonitoringPersistenceError(
          'تعذر تحميل تنبيهات المراقبة من Postgres.',
          'admin_monitoring_pg_load_failed',
          err
        );
      }
      return;
    }
    if (fs.existsSync(this.filePath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
        if (Array.isArray(parsed)) {
          for (const item of parsed) {
            if (item?.id) this.alerts.set(item.id, item as StoredMonitoringAlert);
          }
        }
      } catch {
        // empty
      }
    }
  }

  private persist(rec: StoredMonitoringAlert) {
    if (this.persistence === 'json') {
      fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
      fs.writeFileSync(this.filePath, JSON.stringify([...this.alerts.values()], null, 2), 'utf8');
      return;
    }
    if (!this.db) return;
    const now = new Date();
    this.pgWriteChain = this.pgWriteChain.then(async () => {
      await this.db!
        .insert(adminMonitoringAlertRecords)
        .values({
          id: rec.id,
          ownerKey: rec.ownerKey,
          record: rec,
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: adminMonitoringAlertRecords.id,
          set: { record: rec, ownerKey: rec.ownerKey, updatedAt: now },
        });
    });
  }

  async flush(): Promise<void> {
    await this.pgWriteChain;
  }

  listAlerts(ownerKey: string): StoredMonitoringAlert[] {
    return [...this.alerts.values()]
      .filter((a) => a.ownerKey === ownerKey)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  getAlert(ownerKey: string, id: string): StoredMonitoringAlert | null {
    const a = this.alerts.get(id);
    if (!a || a.ownerKey !== ownerKey) return null;
    return a;
  }

  saveAlert(rec: StoredMonitoringAlert): StoredMonitoringAlert {
    this.alerts.set(rec.id, rec);
    this.persist(rec);
    return rec;
  }

  findOpenByFingerprint(ownerKey: string, fp: string): StoredMonitoringAlert | undefined {
    return [...this.alerts.values()].find(
      (a) => a.ownerKey === ownerKey && a.fingerprint === fp && a.status === 'open'
    );
  }

  isInCooldown(ownerKey: string, fp: string, cooldownMs: number, nowIso: string): boolean {
    const key = `${ownerKey}:${fp}`;
    const last = this.cooldowns.get(key);
    if (!last) return false;
    return new Date(nowIso).getTime() - new Date(last).getTime() < cooldownMs;
  }

  touchCooldown(ownerKey: string, fp: string, nowIso: string) {
    this.cooldowns.set(`${ownerKey}:${fp}`, nowIso);
  }

  setLastEvaluation(iso: string) {
    this.lastEvaluationAt = iso;
  }
}
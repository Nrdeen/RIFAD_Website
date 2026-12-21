import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { AppDatabase } from '../../db/client';
import { adminDecisionScenarioRecords } from '../../db/schema';
import type { StoredDecisionScenario } from './decisionTypes';

export type DecisionPersistence = 'json' | 'postgres';

export class DecisionPersistenceError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly cause?: unknown
  ) {
    super(message);
    this.name = 'DecisionPersistenceError';
  }
}

export class DecisionScenarioStore {
  private readonly filePath: string;
  private readonly persistence: DecisionPersistence;
  private readonly db?: AppDatabase;
  private readonly scenarios = new Map<string, StoredDecisionScenario>();
  private pgChain: Promise<void> = Promise.resolve();
  readonly ready: Promise<void>;

  constructor(dataDir: string, opts?: { db?: AppDatabase; persistence?: DecisionPersistence }) {
    this.filePath = path.join(dataDir, 'admin-decision-scenarios.json');
    this.persistence = opts?.persistence === 'postgres' ? 'postgres' : 'json';
    this.db = opts?.db;
    if (this.persistence === 'postgres' && !this.db) {
      throw new DecisionPersistenceError('مركز القرار يتطلب Postgres في الإنتاج.', 'decision_pg_not_configured');
    }
    this.ready = this.loadInitial();
  }

  static newId() {
    return `dsc_${crypto.randomUUID().replace(/-/g, '')}`;
  }

  private async loadInitial() {
    if (this.persistence === 'postgres' && this.db) {
      try {
        const rows = await this.db.select().from(adminDecisionScenarioRecords);
        for (const row of rows) {
          const rec = row.record as StoredDecisionScenario;
          if (rec?.id) this.scenarios.set(rec.id, rec);
        }
      } catch (err) {
        throw new DecisionPersistenceError('تعذر تحميل السيناريوهات.', 'decision_pg_load_failed', err);
      }
      return;
    }
    if (fs.existsSync(this.filePath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
        if (Array.isArray(parsed)) {
          for (const s of parsed) {
            if (s?.id) this.scenarios.set(s.id, s as StoredDecisionScenario);
          }
        }
      } catch {
        // empty
      }
    }
  }

  list(ownerKey: string) {
    return [...this.scenarios.values()]
      .filter((s) => s.ownerKey === ownerKey)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  save(rec: StoredDecisionScenario) {
    this.scenarios.set(rec.id, rec);
    if (this.persistence === 'json') {
      fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
      fs.writeFileSync(this.filePath, JSON.stringify([...this.scenarios.values()], null, 2), 'utf8');
      return rec;
    }
    const now = new Date();
    this.pgChain = this.pgChain.then(async () => {
      await this.db!
        .insert(adminDecisionScenarioRecords)
        .values({ id: rec.id, ownerKey: rec.ownerKey, record: rec, createdAt: now, updatedAt: now })
        .onConflictDoUpdate({
          target: adminDecisionScenarioRecords.id,
          set: { record: rec, ownerKey: rec.ownerKey, updatedAt: now },
        });
    });
    return rec;
  }

  async flush() {
    await this.pgChain;
  }
}
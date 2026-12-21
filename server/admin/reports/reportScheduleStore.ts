import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { eq } from 'drizzle-orm';
import type { AppDatabase } from '../../db/client';
import {
  adminReportScheduleExecutionRecords,
  adminReportScheduleRecords,
} from '../../db/schema';
import type {
  StoredReportSchedule,
  StoredReportScheduleExecution,
} from './reportScheduleTypes';

export type AdminReportSchedulePersistence = 'json' | 'postgres';

export class AdminReportSchedulePersistenceError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly cause?: unknown
  ) {
    super(message);
    this.name = 'AdminReportSchedulePersistenceError';
  }
}

export class AdminReportScheduleStore {
  private readonly schedulePath: string;
  private readonly executionPath: string;
  private readonly persistence: AdminReportSchedulePersistence;
  private readonly db?: AppDatabase;
  private readonly schedules = new Map<string, StoredReportSchedule>();
  private readonly executions = new Map<string, StoredReportScheduleExecution>();
  private pgWriteChain: Promise<void> = Promise.resolve();
  readonly ready: Promise<void>;

  constructor(
    dataDir: string,
    opts?: { db?: AppDatabase; persistence?: AdminReportSchedulePersistence }
  ) {
    this.schedulePath = path.join(dataDir, 'admin-report-schedules.json');
    this.executionPath = path.join(dataDir, 'admin-report-schedule-executions.json');
    this.persistence = opts?.persistence === 'postgres' ? 'postgres' : 'json';
    this.db = opts?.db;
    if (this.persistence === 'postgres' && !this.db) {
      throw new AdminReportSchedulePersistenceError(
        'جدولة التقارير تتطلب Postgres في الإنتاج.',
        'admin_schedule_pg_not_configured'
      );
    }
    this.ready = this.loadInitial();
  }

  static newId(prefix: 'sch' | 'sex'): string {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, '')}`;
  }

  private async loadInitial(): Promise<void> {
    if (this.persistence === 'postgres' && this.db) {
      try {
        const sRows = await this.db.select().from(adminReportScheduleRecords);
        for (const row of sRows) {
          const rec = row.record as StoredReportSchedule;
          if (rec?.id) this.schedules.set(rec.id, rec);
        }
        const eRows = await this.db.select().from(adminReportScheduleExecutionRecords);
        for (const row of eRows) {
          const rec = row.record as StoredReportScheduleExecution;
          if (rec?.id) this.executions.set(rec.id, rec);
        }
      } catch (err) {
        throw new AdminReportSchedulePersistenceError(
          'تعذر تحميل جداول التقارير من Postgres.',
          'admin_schedule_pg_load_failed',
          err
        );
      }
      return;
    }
    this.loadJsonFile(this.schedulePath, this.schedules);
    this.loadJsonFile(this.executionPath, this.executions);
  }

  private loadJsonFile<T extends { id: string }>(file: string, target: Map<string, T>) {
    if (!fs.existsSync(file)) return;
    try {
      const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (item?.id) target.set(item.id, item as T);
        }
      }
    } catch {
      // empty
    }
  }

  private queuePgWrite(task: () => Promise<void>): void {
    this.pgWriteChain = this.pgWriteChain.then(task).catch(() => undefined);
  }

  private persistSchedule(rec: StoredReportSchedule): void {
    if (this.persistence === 'json') {
      fs.mkdirSync(path.dirname(this.schedulePath), { recursive: true });
      fs.writeFileSync(this.schedulePath, JSON.stringify([...this.schedules.values()], null, 2), 'utf8');
      return;
    }
    if (!this.db) return;
    const now = new Date();
    this.queuePgWrite(async () => {
      await this.db!
        .insert(adminReportScheduleRecords)
        .values({
          id: rec.id,
          ownerKey: rec.ownerKey,
          record: rec,
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: adminReportScheduleRecords.id,
          set: { record: rec, ownerKey: rec.ownerKey, updatedAt: now },
        });
    });
  }

  private persistExecution(rec: StoredReportScheduleExecution): void {
    if (this.persistence === 'json') {
      fs.mkdirSync(path.dirname(this.executionPath), { recursive: true });
      fs.writeFileSync(this.executionPath, JSON.stringify([...this.executions.values()], null, 2), 'utf8');
      return;
    }
    if (!this.db) return;
    const now = new Date();
    this.queuePgWrite(async () => {
      await this.db!
        .insert(adminReportScheduleExecutionRecords)
        .values({
          id: rec.id,
          scheduleId: rec.scheduleId,
          ownerKey: rec.ownerKey,
          record: rec,
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: adminReportScheduleExecutionRecords.id,
          set: { record: rec, updatedAt: now },
        });
    });
  }

  listSchedules(ownerKey: string): StoredReportSchedule[] {
    return [...this.schedules.values()]
      .filter((s) => s.ownerKey === ownerKey && s.status !== 'deleted')
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  getSchedule(ownerKey: string, id: string): StoredReportSchedule | null {
    const s = this.schedules.get(id);
    if (!s || s.ownerKey !== ownerKey || s.status === 'deleted') return null;
    return s;
  }

  saveSchedule(rec: StoredReportSchedule): StoredReportSchedule {
    this.schedules.set(rec.id, rec);
    this.persistSchedule(rec);
    return rec;
  }

  listDueSchedules(nowIso: string): StoredReportSchedule[] {
    const now = new Date(nowIso).getTime();
    return [...this.schedules.values()].filter(
      (s) =>
        s.status === 'active' &&
        s.nextRunAtIso &&
        new Date(s.nextRunAtIso).getTime() <= now
    );
  }

  listExecutions(ownerKey: string, scheduleId?: string): StoredReportScheduleExecution[] {
    return [...this.executions.values()]
      .filter(
        (e) =>
          e.ownerKey === ownerKey && (!scheduleId || e.scheduleId === scheduleId)
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  getExecution(id: string): StoredReportScheduleExecution | null {
    return this.executions.get(id) || null;
  }

  saveExecution(rec: StoredReportScheduleExecution): StoredReportScheduleExecution {
    this.executions.set(rec.id, rec);
    this.persistExecution(rec);
    return rec;
  }

  async flush(): Promise<void> {
    await this.pgWriteChain;
  }

  claimDueExecution(schedule: StoredReportSchedule, nowIso: string): StoredReportScheduleExecution | null {
    const pending = [...this.executions.values()].find(
      (e) =>
        e.scheduleId === schedule.id &&
        (e.status === 'pending' || e.status === 'claimed') &&
        new Date(e.scheduledForIso).getTime() <= new Date(nowIso).getTime()
    );
    if (pending) return pending.status === 'pending' ? pending : null;
    const id = AdminReportScheduleStore.newId('sex');
    const rec: StoredReportScheduleExecution = {
      id,
      scheduleId: schedule.id,
      ownerKey: schedule.ownerKey,
      status: 'claimed',
      scheduledForIso: schedule.nextRunAtIso || nowIso,
      attempt: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    return this.saveExecution(rec);
  }
}
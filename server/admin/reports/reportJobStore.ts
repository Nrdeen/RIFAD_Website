import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { eq } from 'drizzle-orm';
import type { AppDatabase } from '../../db/client';
import { adminReportJobRecords } from '../../db/schema';
import type { AdminPeriodRequest } from '../../ai/admin/adminPeriodEngine';
import type {
  AdminReportFormat,
  AdminReportJobStatus,
  AdminReportSnapshot,
  AdminReportTypeId,
} from './reportTypes';

export type AdminReportJobPersistence = 'json' | 'postgres';

export class AdminReportJobPersistenceError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly cause?: unknown
  ) {
    super(message);
    this.name = 'AdminReportJobPersistenceError';
  }
}

export interface StoredReportJob {
  id: string;
  ownerKey: string;
  reportType: AdminReportTypeId;
  format: AdminReportFormat;
  locale: 'ar' | 'en';
  period: Partial<AdminPeriodRequest> | AdminPeriodRequest;
  status: AdminReportJobStatus;
  titleAr: string;
  titleEn: string;
  snapshot?: AdminReportSnapshot;
  artifactFileName?: string;
  error?: string;
  idempotencyKey?: string;
  createdAt: string;
  updatedAt: string;
  expiresAt: string | null;
}

const MAX_JOBS_PER_OWNER = 30;

export class AdminReportJobStore {
  private readonly filePath: string;
  private readonly persistence: AdminReportJobPersistence;
  private readonly db?: AppDatabase;
  private readonly records = new Map<string, StoredReportJob>();
  private pgWriteChain: Promise<void> = Promise.resolve();
  readonly ready: Promise<void>;

  constructor(
    dataDir: string,
    opts?: { db?: AppDatabase; persistence?: AdminReportJobPersistence }
  ) {
    this.filePath = path.join(dataDir, 'admin-report-jobs.json');
    this.persistence = opts?.persistence === 'postgres' ? 'postgres' : 'json';
    this.db = opts?.db;
    if (this.persistence === 'postgres' && !this.db) {
      throw new AdminReportJobPersistenceError(
        'مركز التقارير يتطلب Postgres لحفظ مهام التصدير.',
        'admin_report_pg_not_configured'
      );
    }
    this.ready = this.loadInitial();
  }

  private async loadInitial(): Promise<void> {
    if (this.persistence === 'postgres' && this.db) {
      try {
        const rows = await this.db.select().from(adminReportJobRecords);
        for (const row of rows) {
          const rec = row.record as StoredReportJob;
          if (rec?.id && rec.ownerKey) this.records.set(rec.id, rec);
        }
      } catch (err) {
        throw new AdminReportJobPersistenceError(
          'تعذر تحميل مهام التقارير من Postgres.',
          'admin_report_pg_load_failed',
          err
        );
      }
      return;
    }
    if (!fs.existsSync(this.filePath)) return;
    try {
      const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (item?.id && item.ownerKey) this.records.set(item.id, item as StoredReportJob);
        }
      }
    } catch {
      // corrupt dev file → empty
    }
  }

  async flush(): Promise<void> {
    await this.pgWriteChain;
  }

  private persistRecord(rec: StoredReportJob) {
    if (this.persistence === 'postgres' && this.db) {
      this.pgWriteChain = this.pgWriteChain.then(() => this.persistPostgres(rec));
      return;
    }
    const all = [...this.records.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    fs.writeFileSync(this.filePath, JSON.stringify(all, null, 2), 'utf8');
  }

  private async persistPostgres(rec: StoredReportJob) {
    if (!this.db) return;
    const now = new Date(rec.updatedAt);
    const created = new Date(rec.createdAt);
    await this.db
      .insert(adminReportJobRecords)
      .values({
        id: rec.id,
        ownerKey: rec.ownerKey,
        record: rec,
        createdAt: created,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: adminReportJobRecords.id,
        set: { record: rec, updatedAt: now, ownerKey: rec.ownerKey },
      });
  }

  list(ownerKey: string): StoredReportJob[] {
    return [...this.records.values()]
      .filter((r) => r.ownerKey === ownerKey && r.status !== 'deleted')
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  get(ownerKey: string, id: string): StoredReportJob | null {
    const rec = this.records.get(id);
    if (!rec || rec.ownerKey !== ownerKey || rec.status === 'deleted') return null;
    return rec;
  }

  findByIdempotency(ownerKey: string, key: string): StoredReportJob | null {
    for (const rec of this.records.values()) {
      if (rec.ownerKey === ownerKey && rec.idempotencyKey === key && rec.status !== 'deleted') return rec;
    }
    return null;
  }

  private trimOwner(ownerKey: string) {
    const list = this.list(ownerKey);
    if (list.length <= MAX_JOBS_PER_OWNER) return;
    const drop = list.slice(MAX_JOBS_PER_OWNER);
    for (const rec of drop) {
      rec.status = 'deleted';
      rec.updatedAt = new Date().toISOString();
      this.persistRecord(rec);
    }
  }

  create(input: Omit<StoredReportJob, 'createdAt' | 'updatedAt'>): StoredReportJob {
    const now = new Date().toISOString();
    const rec: StoredReportJob = { ...input, createdAt: now, updatedAt: now };
    this.records.set(rec.id, rec);
    this.trimOwner(rec.ownerKey);
    this.persistRecord(rec);
    return rec;
  }

  update(rec: StoredReportJob): StoredReportJob {
    rec.updatedAt = new Date().toISOString();
    this.records.set(rec.id, rec);
    this.persistRecord(rec);
    return rec;
  }

  static newJobId(): string {
    return crypto.randomBytes(18).toString('hex');
  }

  async deletePgRow(id: string): Promise<void> {
    if (!this.db) return;
    await this.db.delete(adminReportJobRecords).where(eq(adminReportJobRecords.id, id));
  }
}
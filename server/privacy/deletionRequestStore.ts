import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { eq } from 'drizzle-orm';
import type { AppDatabase } from '../db/client';
import { privacyDeletionRequestRecords } from '../db/schema';
import {
  canTransitionDeletionStatus,
  type DeletionRequestAuditEntry,
  type DeletionRequestStatus,
  type PrivacyDeletionRequestRecord,
  isTerminalDeletionStatus,
} from './deletionTypes';

function nowIso(): string {
  return new Date().toISOString();
}

function newId(): string {
  return `pdr_${crypto.randomBytes(12).toString('hex')}`;
}

export type DeletionRequestPersistence = 'json' | 'postgres';

export class PrivacyDeletionRequestStore {
  private readonly filePath: string;
  private readonly persistence: DeletionRequestPersistence;
  private readonly db?: AppDatabase;
  private readonly byId = new Map<string, PrivacyDeletionRequestRecord>();
  readonly ready: Promise<void>;

  constructor(dataDir: string, opts?: { db?: AppDatabase; persistence?: DeletionRequestPersistence }) {
    this.filePath = path.join(dataDir, 'privacy-deletion-requests.json');
    this.persistence = opts?.persistence === 'postgres' ? 'postgres' : 'json';
    this.db = opts?.db;
    if (this.persistence === 'postgres' && !this.db) {
      throw new Error('PrivacyDeletionRequestStore persistence=postgres requires db');
    }
    this.ready = this.loadInitial();
  }

  private async loadInitial(): Promise<void> {
    if (this.persistence === 'postgres' && this.db) {
      try {
        const rows = await this.db.select().from(privacyDeletionRequestRecords);
        for (const row of rows) {
          const rec = row.record as PrivacyDeletionRequestRecord;
          if (rec?.id && rec.userId) this.byId.set(rec.id, rec);
        }
      } catch {
        // Table may not exist before isolated migration.
      }
      return;
    }
    if (!fs.existsSync(this.filePath)) return;
    try {
      const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (item?.id && item?.userId) this.byId.set(item.id, item as PrivacyDeletionRequestRecord);
        }
      }
    } catch {
      // corrupt file — start empty
    }
  }

  private persist() {
    if (this.persistence === 'postgres' && this.db) {
      void this.persistPostgres();
      return;
    }
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    const tmp = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify([...this.byId.values()], null, 2), 'utf8');
    fs.renameSync(tmp, this.filePath);
  }

  private async persistPostgres(): Promise<void> {
    if (!this.db) return;
    for (const rec of this.byId.values()) {
      const created = new Date(rec.createdAt);
      const updated = new Date(rec.updatedAt);
      await this.db
        .insert(privacyDeletionRequestRecords)
        .values({
          id: rec.id,
          ownerKey: rec.userId,
          record: rec,
          createdAt: created,
          updatedAt: updated,
        })
        .onConflictDoUpdate({
          target: privacyDeletionRequestRecords.id,
          set: { record: rec, updatedAt: updated },
        });
    }
  }

  findActiveForUser(userId: string): PrivacyDeletionRequestRecord | null {
    for (const rec of this.byId.values()) {
      if (rec.userId === userId && !isTerminalDeletionStatus(rec.status)) return rec;
    }
    return null;
  }

  getById(id: string): PrivacyDeletionRequestRecord | null {
    return this.byId.get(id) ?? null;
  }

  listAll(): PrivacyDeletionRequestRecord[] {
    return [...this.byId.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  createRequest(input: {
    userId: string;
    reason?: string;
    idempotencyKey?: string;
  }): PrivacyDeletionRequestRecord {
    const existing = this.findActiveForUser(input.userId);
    if (existing) return existing;
    const at = nowIso();
    const key = input.idempotencyKey || `user:${input.userId}`;
    const rec: PrivacyDeletionRequestRecord = {
      id: newId(),
      userId: input.userId,
      idempotencyKey: key,
      status: 'submitted',
      reason: input.reason,
      scheduledFor: null,
      createdAt: at,
      updatedAt: at,
      audit: [
        {
          at,
          actorType: 'user',
          actorId: input.userId,
          action: 'create',
          toStatus: 'submitted',
        },
      ],
    };
    this.byId.set(rec.id, rec);
    this.persist();
    return rec;
  }

  transition(input: {
    id: string;
    toStatus: DeletionRequestStatus;
    actorType: DeletionRequestAuditEntry['actorType'];
    actorId?: string;
    note?: string;
    scheduledFor?: string | null;
  }): PrivacyDeletionRequestRecord | null {
    const rec = this.byId.get(input.id);
    if (!rec) return null;
    if (!canTransitionDeletionStatus(rec.status, input.toStatus)) {
      throw new Error(`invalid_transition:${rec.status}->${input.toStatus}`);
    }
    const at = nowIso();
    const entry: DeletionRequestAuditEntry = {
      at,
      actorType: input.actorType,
      actorId: input.actorId,
      action: 'status_change',
      fromStatus: rec.status,
      toStatus: input.toStatus,
      note: input.note,
    };
    rec.status = input.toStatus;
    rec.updatedAt = at;
    if (input.scheduledFor !== undefined) rec.scheduledFor = input.scheduledFor;
    rec.audit.push(entry);
    this.persist();
    return rec;
  }

  async flush(): Promise<void> {
    await this.ready;
    if (this.persistence === 'postgres' && this.db) {
      await this.persistPostgres();
    }
  }

  async deleteForSyntheticReset(): Promise<void> {
    this.byId.clear();
    if (this.persistence === 'postgres' && this.db) {
      await this.db.delete(privacyDeletionRequestRecords);
    }
    if (fs.existsSync(this.filePath)) fs.unlinkSync(this.filePath);
  }
}
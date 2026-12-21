import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  CmsActor,
  CmsDocKey,
  CmsRevisionAction,
  CmsScheduleStatus,
} from '../../src/lib/cms/types';

export interface CmsDocumentRecord {
  key: CmsDocKey;
  draft: unknown | null;
  draftRevision: number;
  draftUpdatedAt: string | null;
  draftUpdatedBy: CmsActor | null;
  published: unknown | null;
  publishedVersion: number;
  publishedAt: string | null;
  publishedBy: CmsActor | null;
}

export interface CmsRevisionRecord {
  id: string;
  docKey: CmsDocKey;
  version: number;
  payload: unknown;
  action: CmsRevisionAction;
  note: string;
  scheduleId: string | null;
  createdAt: string;
  createdBy: CmsActor | null;
}

export interface CmsScheduleRecord {
  id: string;
  docKey: CmsDocKey;
  payload: unknown;
  baseDraftRevision: number;
  runAt: string;
  status: CmsScheduleStatus;
  note: string;
  createdAt: string;
  createdBy: CmsActor | null;
  lockedBy: string | null;
  lockedAt: string | null;
  attempts: number;
  lastError: string | null;
  resultVersion: number | null;
  updatedAt: string;
}

export interface CmsMediaVariant {
  width: number;
  height: number;
  bytes: number;
  mime: string;
  storageKey: string;
}

export interface CmsMediaRecord {
  id: string;
  folder: string;
  originalName: string;
  mime: string;
  bytes: number;
  width: number;
  height: number;
  sha256: string;
  storageProvider: string;
  bucket: string | null;
  storageKey: string;
  variants: CmsMediaVariant[];
  altAr: string;
  altEn: string;
  title: string;
  status: 'active' | 'archived';
  history: Array<{ storageKey: string; sha256: string; bytes: number; mime: string; replacedAt: string; variants: CmsMediaVariant[] }>;
  createdAt: string;
  createdBy: CmsActor | null;
  updatedAt: string;
}

export interface CmsAuditRecord {
  id: string;
  actorId: string | null;
  actorName: string | null;
  action: string;
  docKey: string | null;
  target: string | null;
  summary: string;
  details: Record<string, unknown>;
  createdAt: string;
}

export interface PublishInput {
  key: CmsDocKey;
  payload: unknown;
  /** Draft revision the administrator reviewed; null skips the check (scheduler/restore). */
  expectedDraftRevision: number | null;
  clearDraft: boolean;
  action: CmsRevisionAction;
  note: string;
  actor: CmsActor | null;
  nowIso: string;
  scheduleId?: string;
  workerId?: string;
}

export interface MediaFilter {
  folder?: string;
  status?: 'active' | 'archived' | 'all';
  q?: string;
  limit?: number;
  offset?: number;
}

export class CmsConflictError extends Error {
  constructor(
    message: string,
    public readonly currentRevision: number
  ) {
    super(message);
    this.name = 'CmsConflictError';
  }
}

export class CmsSchemaMissingError extends Error {
  constructor() {
    super('CMS database tables are missing. Apply drizzle/0019_cms_dynamic_content.sql.');
    this.name = 'CmsSchemaMissingError';
  }
}

export interface CmsStore {
  readonly backend: 'json' | 'postgres';
  ready(): Promise<void>;
  isSchemaReady(): boolean;
  getDocument(key: CmsDocKey): Promise<CmsDocumentRecord | null>;
  listDocuments(): Promise<CmsDocumentRecord[]>;
  saveDraft(key: CmsDocKey, draft: unknown, expectedRevision: number, actor: CmsActor, nowIso: string): Promise<CmsDocumentRecord>;
  discardDraft(key: CmsDocKey, expectedRevision: number, actor: CmsActor, nowIso: string): Promise<CmsDocumentRecord>;
  /** Atomically publishes a payload, appends a revision and (for schedules) completes the schedule. */
  publish(input: PublishInput): Promise<{ record: CmsDocumentRecord; revision: CmsRevisionRecord }>;
  listRevisions(key: CmsDocKey | null, limit: number): Promise<CmsRevisionRecord[]>;
  getRevision(id: string): Promise<CmsRevisionRecord | null>;
  createSchedule(rec: CmsScheduleRecord): Promise<CmsScheduleRecord>;
  listSchedules(): Promise<CmsScheduleRecord[]>;
  getSchedule(id: string): Promise<CmsScheduleRecord | null>;
  cancelSchedule(id: string, nowIso: string): Promise<CmsScheduleRecord | null>;
  claimDueSchedules(nowIso: string, workerId: string, limit: number): Promise<CmsScheduleRecord[]>;
  failSchedule(id: string, workerId: string, error: string, terminal: boolean, nowIso: string): Promise<void>;
  recoverStaleSchedules(cutoffIso: string, nowIso: string): Promise<number>;
  insertMedia(rec: CmsMediaRecord): Promise<void>;
  updateMedia(rec: CmsMediaRecord): Promise<void>;
  getMedia(id: string): Promise<CmsMediaRecord | null>;
  getMediaMany(ids: string[]): Promise<CmsMediaRecord[]>;
  listMedia(filter: MediaFilter): Promise<{ items: CmsMediaRecord[]; total: number }>;
  findMediaBySha(sha256: string): Promise<CmsMediaRecord | null>;
  deleteMedia(id: string): Promise<void>;
  mediaStats(): Promise<{ count: number; totalBytes: number }>;
  appendAudit(rec: Omit<CmsAuditRecord, 'id'>): Promise<CmsAuditRecord>;
  listAudit(limit: number, offset: number): Promise<{ items: CmsAuditRecord[]; total: number }>;
  close(): Promise<void>;
}

export function newCmsId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(12).toString('hex')}`;
}

export const MAX_REVISIONS_PER_DOC = 80;
export const MAX_AUDIT_EVENTS = 5000;

interface JsonFile {
  version: 1;
  documents: Partial<Record<CmsDocKey, CmsDocumentRecord>>;
  revisions: CmsRevisionRecord[];
  schedules: CmsScheduleRecord[];
  media: CmsMediaRecord[];
  audit: CmsAuditRecord[];
}

const emptyFile = (): JsonFile => ({ version: 1, documents: {}, revisions: [], schedules: [], media: [], audit: [] });

function clone<T>(v: T): T {
  return v === undefined ? v : (JSON.parse(JSON.stringify(v)) as T);
}

function blankDoc(key: CmsDocKey): CmsDocumentRecord {
  return {
    key,
    draft: null,
    draftRevision: 0,
    draftUpdatedAt: null,
    draftUpdatedBy: null,
    published: null,
    publishedVersion: 0,
    publishedAt: null,
    publishedBy: null,
  };
}

function mediaMatches(m: CmsMediaRecord, filter: MediaFilter): boolean {
  const status = filter.status || 'active';
  if (status !== 'all' && m.status !== status) return false;
  if (filter.folder && filter.folder !== 'all' && m.folder !== filter.folder) return false;
  if (filter.q) {
    const q = filter.q.toLowerCase();
    const hay = `${m.originalName} ${m.title} ${m.altAr} ${m.altEn} ${m.id}`.toLowerCase();
    if (!hay.includes(q)) return false;
  }
  return true;
}

/**
 * JSON development persistence: one file under DATA_DIR written atomically (tmp + rename) with
 * all mutations serialized, so publish, revision and schedule completion commit together.
 */
export class JsonCmsStore implements CmsStore {
  readonly backend = 'json' as const;
  private readonly filePath: string;
  private data: JsonFile;
  private chain: Promise<unknown> = Promise.resolve();

  constructor(dataDir: string) {
    this.filePath = path.join(dataDir, 'cms-store.json');
    this.data = this.load();
  }

  private load(): JsonFile {
    if (!fs.existsSync(this.filePath)) return emptyFile();
    const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8')) as Partial<JsonFile>;
    return { ...emptyFile(), ...parsed, version: 1 } as JsonFile;
  }

  private persist(next: JsonFile) {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    const tmp = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(next), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmp, this.filePath);
    this.data = next;
  }

  /** Runs a mutation on a copy and commits it atomically; failures leave the previous state intact. */
  private mutate<T>(fn: (draft: JsonFile) => T): Promise<T> {
    const run = async () => {
      const draft = clone(this.data);
      const result = fn(draft);
      this.persist(draft);
      return result;
    };
    const next = this.chain.then(run, run);
    this.chain = next.catch(() => undefined);
    return next;
  }

  async ready(): Promise<void> {}

  isSchemaReady(): boolean {
    return true;
  }

  async getDocument(key: CmsDocKey) {
    return clone(this.data.documents[key] ?? null);
  }

  async listDocuments() {
    return clone(Object.values(this.data.documents).filter(Boolean) as CmsDocumentRecord[]);
  }

  saveDraft(key: CmsDocKey, draft: unknown, expectedRevision: number, actor: CmsActor, nowIso: string) {
    return this.mutate((d) => {
      const doc = d.documents[key] ?? blankDoc(key);
      if (doc.draftRevision !== expectedRevision) {
        throw new CmsConflictError('تم تعديل المسودة من مسؤول آخر؛ أعد التحميل لمراجعة أحدث نسخة', doc.draftRevision);
      }
      const next: CmsDocumentRecord = {
        ...doc,
        draft: clone(draft),
        draftRevision: doc.draftRevision + 1,
        draftUpdatedAt: nowIso,
        draftUpdatedBy: actor,
      };
      d.documents[key] = next;
      return clone(next);
    });
  }

  discardDraft(key: CmsDocKey, expectedRevision: number, actor: CmsActor, nowIso: string) {
    return this.mutate((d) => {
      const doc = d.documents[key] ?? blankDoc(key);
      if (doc.draftRevision !== expectedRevision) {
        throw new CmsConflictError('تم تعديل المسودة من مسؤول آخر', doc.draftRevision);
      }
      const next: CmsDocumentRecord = {
        ...doc,
        draft: null,
        draftRevision: doc.draftRevision + 1,
        draftUpdatedAt: nowIso,
        draftUpdatedBy: actor,
      };
      d.documents[key] = next;
      return clone(next);
    });
  }

  publish(input: PublishInput) {
    return this.mutate((d) => {
      const doc = d.documents[input.key] ?? blankDoc(input.key);
      if (input.expectedDraftRevision !== null && doc.draftRevision !== input.expectedDraftRevision) {
        throw new CmsConflictError('تغيّرت المسودة بعد مراجعتك؛ راجع أحدث نسخة قبل النشر', doc.draftRevision);
      }
      if (input.scheduleId) {
        const schedule = d.schedules.find((s) => s.id === input.scheduleId);
        if (!schedule || schedule.status !== 'running' || schedule.lockedBy !== input.workerId) {
          throw new Error('schedule_not_claimed');
        }
        if (d.revisions.some((r) => r.scheduleId === input.scheduleId)) throw new Error('schedule_already_published');
      }
      const version = doc.publishedVersion + 1;
      const revision: CmsRevisionRecord = {
        id: newCmsId('cmsr'),
        docKey: input.key,
        version,
        payload: clone(input.payload),
        action: input.action,
        note: input.note,
        scheduleId: input.scheduleId ?? null,
        createdAt: input.nowIso,
        createdBy: input.actor,
      };
      const next: CmsDocumentRecord = {
        ...doc,
        published: clone(input.payload),
        publishedVersion: version,
        publishedAt: input.nowIso,
        publishedBy: input.actor,
        ...(input.clearDraft
          ? { draft: null, draftRevision: doc.draftRevision + 1, draftUpdatedAt: input.nowIso, draftUpdatedBy: input.actor }
          : {}),
      };
      d.documents[input.key] = next;
      d.revisions.push(revision);
      const forDoc = d.revisions.filter((r) => r.docKey === input.key);
      if (forDoc.length > MAX_REVISIONS_PER_DOC) {
        const drop = new Set(forDoc.slice(0, forDoc.length - MAX_REVISIONS_PER_DOC).map((r) => r.id));
        d.revisions = d.revisions.filter((r) => !drop.has(r.id));
      }
      if (input.scheduleId) {
        const schedule = d.schedules.find((s) => s.id === input.scheduleId)!;
        schedule.status = 'published';
        schedule.resultVersion = version;
        schedule.lockedBy = null;
        schedule.lockedAt = null;
        schedule.lastError = null;
        schedule.updatedAt = input.nowIso;
      }
      return { record: clone(next), revision: clone(revision) };
    });
  }

  async listRevisions(key: CmsDocKey | null, limit: number) {
    return clone(
      this.data.revisions
        .filter((r) => !key || r.docKey === key)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.version - a.version)
        .slice(0, limit)
    );
  }

  async getRevision(id: string) {
    return clone(this.data.revisions.find((r) => r.id === id) ?? null);
  }

  createSchedule(rec: CmsScheduleRecord) {
    return this.mutate((d) => {
      d.schedules.push(clone(rec));
      if (d.schedules.length > 500) {
        const keep = d.schedules.filter((s) => s.status === 'pending' || s.status === 'running');
        const done = d.schedules.filter((s) => s.status !== 'pending' && s.status !== 'running').slice(-300);
        d.schedules = [...done, ...keep];
      }
      return clone(rec);
    });
  }

  async listSchedules() {
    return clone([...this.data.schedules].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  }

  async getSchedule(id: string) {
    return clone(this.data.schedules.find((s) => s.id === id) ?? null);
  }

  cancelSchedule(id: string, nowIso: string) {
    return this.mutate((d) => {
      const s = d.schedules.find((x) => x.id === id);
      if (!s || s.status !== 'pending') return null;
      s.status = 'cancelled';
      s.updatedAt = nowIso;
      return clone(s);
    });
  }

  claimDueSchedules(nowIso: string, workerId: string, limit: number) {
    return this.mutate((d) => {
      const now = Date.parse(nowIso);
      const due = d.schedules
        .filter((s) => s.status === 'pending' && Date.parse(s.runAt) <= now)
        .sort((a, b) => a.runAt.localeCompare(b.runAt))
        .slice(0, limit);
      for (const s of due) {
        s.status = 'running';
        s.lockedBy = workerId;
        s.lockedAt = nowIso;
        s.attempts += 1;
        s.updatedAt = nowIso;
      }
      return clone(due);
    });
  }

  async failSchedule(id: string, workerId: string, error: string, terminal: boolean, nowIso: string) {
    await this.mutate((d) => {
      const s = d.schedules.find((x) => x.id === id);
      if (!s || s.lockedBy !== workerId) return;
      s.status = terminal ? 'failed' : 'pending';
      s.lockedBy = null;
      s.lockedAt = null;
      s.lastError = error.slice(0, 300);
      s.updatedAt = nowIso;
    });
  }

  recoverStaleSchedules(cutoffIso: string, nowIso: string) {
    return this.mutate((d) => {
      let n = 0;
      for (const s of d.schedules) {
        if (s.status === 'running' && s.lockedAt && s.lockedAt < cutoffIso) {
          s.status = 'pending';
          s.lockedBy = null;
          s.lockedAt = null;
          s.updatedAt = nowIso;
          n++;
        }
      }
      return n;
    });
  }

  async insertMedia(rec: CmsMediaRecord) {
    await this.mutate((d) => {
      d.media.push(clone(rec));
    });
  }

  async updateMedia(rec: CmsMediaRecord) {
    await this.mutate((d) => {
      const i = d.media.findIndex((m) => m.id === rec.id);
      if (i >= 0) d.media[i] = clone(rec);
    });
  }

  async getMedia(id: string) {
    return clone(this.data.media.find((m) => m.id === id) ?? null);
  }

  async getMediaMany(ids: string[]) {
    const set = new Set(ids);
    return clone(this.data.media.filter((m) => set.has(m.id)));
  }

  async listMedia(filter: MediaFilter) {
    const all = this.data.media
      .filter((m) => mediaMatches(m, filter))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const offset = Math.max(0, filter.offset ?? 0);
    const limit = Math.min(200, Math.max(1, filter.limit ?? 60));
    return { items: clone(all.slice(offset, offset + limit)), total: all.length };
  }

  async findMediaBySha(sha256: string) {
    return clone(this.data.media.find((m) => m.sha256 === sha256) ?? null);
  }

  async deleteMedia(id: string) {
    await this.mutate((d) => {
      d.media = d.media.filter((m) => m.id !== id);
    });
  }

  async mediaStats() {
    let totalBytes = 0;
    for (const m of this.data.media) {
      totalBytes += m.bytes + m.variants.reduce((s, v) => s + v.bytes, 0);
      for (const h of m.history) totalBytes += h.bytes + h.variants.reduce((s, v) => s + v.bytes, 0);
    }
    return { count: this.data.media.length, totalBytes };
  }

  appendAudit(rec: Omit<CmsAuditRecord, 'id'>) {
    return this.mutate((d) => {
      const row: CmsAuditRecord = { ...clone(rec), id: newCmsId('cmsa') };
      d.audit.unshift(row);
      if (d.audit.length > MAX_AUDIT_EVENTS) d.audit = d.audit.slice(0, MAX_AUDIT_EVENTS);
      return clone(row);
    });
  }

  async listAudit(limit: number, offset: number) {
    return { items: clone(this.data.audit.slice(offset, offset + limit)), total: this.data.audit.length };
  }

  async close() {
    await this.chain.catch(() => undefined);
  }
}

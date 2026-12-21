import { and, count, desc, eq, ilike, inArray, lte, or, sql, type SQL } from 'drizzle-orm';
import type { AppDatabase } from '../db/client';
import { cmsAuditEvents, cmsDocuments, cmsMedia, cmsRevisions, cmsSchedules } from '../db/schema';
import type { CmsActor, CmsDocKey, CmsRevisionAction, CmsScheduleStatus } from '../../src/lib/cms/types';
import {
  CmsConflictError,
  CmsSchemaMissingError,
  MAX_REVISIONS_PER_DOC,
  newCmsId,
  type CmsAuditRecord,
  type CmsDocumentRecord,
  type CmsMediaRecord,
  type CmsRevisionRecord,
  type CmsScheduleRecord,
  type CmsStore,
  type MediaFilter,
  type PublishInput,
} from './store';

const iso = (d: Date | string | null | undefined): string | null =>
  d ? (d instanceof Date ? d.toISOString() : new Date(d).toISOString()) : null;

function docRow(row: typeof cmsDocuments.$inferSelect): CmsDocumentRecord {
  return {
    key: row.docKey as CmsDocKey,
    draft: row.draft ?? null,
    draftRevision: row.draftRevision,
    draftUpdatedAt: iso(row.draftUpdatedAt),
    draftUpdatedBy: (row.draftUpdatedBy as CmsActor | null) ?? null,
    published: row.published ?? null,
    publishedVersion: row.publishedVersion,
    publishedAt: iso(row.publishedAt),
    publishedBy: (row.publishedBy as CmsActor | null) ?? null,
  };
}

function revRow(row: typeof cmsRevisions.$inferSelect): CmsRevisionRecord {
  return {
    id: row.id,
    docKey: row.docKey as CmsDocKey,
    version: row.version,
    payload: row.payload,
    action: row.action as CmsRevisionAction,
    note: row.note,
    scheduleId: row.scheduleId ?? null,
    createdAt: iso(row.createdAt)!,
    createdBy: (row.createdBy as CmsActor | null) ?? null,
  };
}

function schedRow(row: typeof cmsSchedules.$inferSelect): CmsScheduleRecord {
  return {
    id: row.id,
    docKey: row.docKey as CmsDocKey,
    payload: row.payload,
    baseDraftRevision: row.baseDraftRevision,
    runAt: iso(row.runAt)!,
    status: row.status as CmsScheduleStatus,
    note: row.note,
    createdAt: iso(row.createdAt)!,
    createdBy: (row.createdBy as CmsActor | null) ?? null,
    lockedBy: row.lockedBy ?? null,
    lockedAt: iso(row.lockedAt),
    attempts: row.attempts,
    lastError: row.lastError ?? null,
    resultVersion: row.resultVersion ?? null,
    updatedAt: iso(row.updatedAt)!,
  };
}

/** Raw `RETURNING *` rows use snake_case column names. */
function schedRaw(r: Record<string, unknown>): CmsScheduleRecord {
  return {
    id: String(r.id),
    docKey: String(r.doc_key) as CmsDocKey,
    payload: r.payload,
    baseDraftRevision: Number(r.base_draft_revision),
    runAt: iso(r.run_at as Date)!,
    status: String(r.status) as CmsScheduleStatus,
    note: String(r.note ?? ''),
    createdAt: iso(r.created_at as Date)!,
    createdBy: (r.created_by as CmsActor | null) ?? null,
    lockedBy: (r.locked_by as string | null) ?? null,
    lockedAt: iso(r.locked_at as Date | null),
    attempts: Number(r.attempts),
    lastError: (r.last_error as string | null) ?? null,
    resultVersion: r.result_version === null || r.result_version === undefined ? null : Number(r.result_version),
    updatedAt: iso(r.updated_at as Date)!,
  };
}

function mediaRow(row: typeof cmsMedia.$inferSelect): CmsMediaRecord {
  return {
    id: row.id,
    folder: row.folder,
    originalName: row.originalName,
    mime: row.mime,
    bytes: row.bytes,
    width: row.width,
    height: row.height,
    sha256: row.sha256,
    storageProvider: row.storageProvider,
    bucket: row.bucket ?? null,
    storageKey: row.storageKey,
    variants: (row.variants as CmsMediaRecord['variants']) ?? [],
    altAr: row.altAr,
    altEn: row.altEn,
    title: row.title,
    status: row.status === 'archived' ? 'archived' : 'active',
    history: (row.history as CmsMediaRecord['history']) ?? [],
    createdAt: iso(row.createdAt)!,
    createdBy: (row.createdBy as CmsActor | null) ?? null,
    updatedAt: iso(row.updatedAt)!,
  };
}

function mediaValues(rec: CmsMediaRecord) {
  return {
    id: rec.id,
    folder: rec.folder,
    originalName: rec.originalName,
    mime: rec.mime,
    bytes: rec.bytes,
    width: rec.width,
    height: rec.height,
    sha256: rec.sha256,
    storageProvider: rec.storageProvider,
    bucket: rec.bucket,
    storageKey: rec.storageKey,
    variants: rec.variants,
    altAr: rec.altAr,
    altEn: rec.altEn,
    title: rec.title,
    status: rec.status,
    history: rec.history,
    createdBy: rec.createdBy,
    createdAt: new Date(rec.createdAt),
    updatedAt: new Date(rec.updatedAt),
  };
}

/** PostgreSQL production persistence (tables from drizzle/0019_cms_dynamic_content.sql). */
export class PgCmsStore implements CmsStore {
  readonly backend = 'postgres' as const;
  private schemaOk = false;

  constructor(private readonly db: AppDatabase) {}

  async ready(): Promise<void> {
    const res = await this.db.execute(
      sql`SELECT to_regclass('public.cms_documents')::text AS d, to_regclass('public.cms_revisions')::text AS r,
                 to_regclass('public.cms_schedules')::text AS s, to_regclass('public.cms_media')::text AS m,
                 to_regclass('public.cms_audit_events')::text AS a`
    );
    const row = (res.rows?.[0] ?? {}) as Record<string, unknown>;
    this.schemaOk = Boolean(row.d && row.r && row.s && row.m && row.a);
  }

  isSchemaReady(): boolean {
    return this.schemaOk;
  }

  private ensure() {
    if (!this.schemaOk) throw new CmsSchemaMissingError();
  }

  async getDocument(key: CmsDocKey) {
    this.ensure();
    const rows = await this.db.select().from(cmsDocuments).where(eq(cmsDocuments.docKey, key)).limit(1);
    return rows[0] ? docRow(rows[0]) : null;
  }

  async listDocuments() {
    this.ensure();
    return (await this.db.select().from(cmsDocuments)).map(docRow);
  }

  async saveDraft(key: CmsDocKey, draft: unknown, expectedRevision: number, actor: CmsActor, nowIso: string) {
    this.ensure();
    return this.db.transaction(async (tx) => {
      await tx.insert(cmsDocuments).values({ docKey: key }).onConflictDoNothing();
      const [row] = await tx.select().from(cmsDocuments).where(eq(cmsDocuments.docKey, key)).for('update');
      if (row.draftRevision !== expectedRevision) {
        throw new CmsConflictError('تم تعديل المسودة من مسؤول آخر؛ أعد التحميل لمراجعة أحدث نسخة', row.draftRevision);
      }
      const now = new Date(nowIso);
      const [updated] = await tx
        .update(cmsDocuments)
        .set({ draft: draft as object, draftRevision: row.draftRevision + 1, draftUpdatedAt: now, draftUpdatedBy: actor, updatedAt: now })
        .where(eq(cmsDocuments.docKey, key))
        .returning();
      return docRow(updated);
    });
  }

  async discardDraft(key: CmsDocKey, expectedRevision: number, actor: CmsActor, nowIso: string) {
    this.ensure();
    return this.db.transaction(async (tx) => {
      await tx.insert(cmsDocuments).values({ docKey: key }).onConflictDoNothing();
      const [row] = await tx.select().from(cmsDocuments).where(eq(cmsDocuments.docKey, key)).for('update');
      if (row.draftRevision !== expectedRevision) {
        throw new CmsConflictError('تم تعديل المسودة من مسؤول آخر', row.draftRevision);
      }
      const now = new Date(nowIso);
      const [updated] = await tx
        .update(cmsDocuments)
        .set({ draft: null, draftRevision: row.draftRevision + 1, draftUpdatedAt: now, draftUpdatedBy: actor, updatedAt: now })
        .where(eq(cmsDocuments.docKey, key))
        .returning();
      return docRow(updated);
    });
  }

  async publish(input: PublishInput) {
    this.ensure();
    return this.db.transaction(async (tx) => {
      await tx.insert(cmsDocuments).values({ docKey: input.key }).onConflictDoNothing();
      const [row] = await tx.select().from(cmsDocuments).where(eq(cmsDocuments.docKey, input.key)).for('update');
      if (input.expectedDraftRevision !== null && row.draftRevision !== input.expectedDraftRevision) {
        throw new CmsConflictError('تغيّرت المسودة بعد مراجعتك؛ راجع أحدث نسخة قبل النشر', row.draftRevision);
      }
      if (input.scheduleId) {
        const [sch] = await tx.select().from(cmsSchedules).where(eq(cmsSchedules.id, input.scheduleId)).for('update');
        if (!sch || sch.status !== 'running' || sch.lockedBy !== input.workerId) throw new Error('schedule_not_claimed');
      }
      const now = new Date(input.nowIso);
      const version = row.publishedVersion + 1;
      const revision: CmsRevisionRecord = {
        id: newCmsId('cmsr'),
        docKey: input.key,
        version,
        payload: input.payload,
        action: input.action,
        note: input.note,
        scheduleId: input.scheduleId ?? null,
        createdAt: input.nowIso,
        createdBy: input.actor,
      };
      await tx.insert(cmsRevisions).values({
        id: revision.id,
        docKey: revision.docKey,
        version,
        payload: input.payload as object,
        action: input.action,
        note: input.note,
        scheduleId: revision.scheduleId,
        createdBy: input.actor,
        createdAt: now,
      });
      const [updated] = await tx
        .update(cmsDocuments)
        .set({
          published: input.payload as object,
          publishedVersion: version,
          publishedAt: now,
          publishedBy: input.actor,
          updatedAt: now,
          ...(input.clearDraft
            ? { draft: null, draftRevision: row.draftRevision + 1, draftUpdatedAt: now, draftUpdatedBy: input.actor }
            : {}),
        })
        .where(eq(cmsDocuments.docKey, input.key))
        .returning();
      if (input.scheduleId) {
        await tx
          .update(cmsSchedules)
          .set({ status: 'published', resultVersion: version, lockedBy: null, lockedAt: null, lastError: null, updatedAt: now })
          .where(eq(cmsSchedules.id, input.scheduleId));
      }
      if (version > MAX_REVISIONS_PER_DOC) {
        await tx
          .delete(cmsRevisions)
          .where(and(eq(cmsRevisions.docKey, input.key), lte(cmsRevisions.version, version - MAX_REVISIONS_PER_DOC)));
      }
      return { record: docRow(updated), revision };
    });
  }

  async listRevisions(key: CmsDocKey | null, limit: number) {
    this.ensure();
    const q = this.db.select().from(cmsRevisions);
    const rows = await (key ? q.where(eq(cmsRevisions.docKey, key)) : q)
      .orderBy(desc(cmsRevisions.createdAt), desc(cmsRevisions.version))
      .limit(limit);
    return rows.map(revRow);
  }

  async getRevision(id: string) {
    this.ensure();
    const rows = await this.db.select().from(cmsRevisions).where(eq(cmsRevisions.id, id)).limit(1);
    return rows[0] ? revRow(rows[0]) : null;
  }

  async createSchedule(rec: CmsScheduleRecord) {
    this.ensure();
    await this.db.insert(cmsSchedules).values({
      id: rec.id,
      docKey: rec.docKey,
      payload: rec.payload as object,
      baseDraftRevision: rec.baseDraftRevision,
      runAt: new Date(rec.runAt),
      status: rec.status,
      note: rec.note,
      createdBy: rec.createdBy,
      createdAt: new Date(rec.createdAt),
      lockedBy: null,
      lockedAt: null,
      attempts: 0,
      lastError: null,
      resultVersion: null,
      updatedAt: new Date(rec.updatedAt),
    });
    return rec;
  }

  async listSchedules() {
    this.ensure();
    return (await this.db.select().from(cmsSchedules).orderBy(desc(cmsSchedules.createdAt)).limit(500)).map(schedRow);
  }

  async getSchedule(id: string) {
    this.ensure();
    const rows = await this.db.select().from(cmsSchedules).where(eq(cmsSchedules.id, id)).limit(1);
    return rows[0] ? schedRow(rows[0]) : null;
  }

  async cancelSchedule(id: string, nowIso: string) {
    this.ensure();
    const rows = await this.db
      .update(cmsSchedules)
      .set({ status: 'cancelled', updatedAt: new Date(nowIso) })
      .where(and(eq(cmsSchedules.id, id), eq(cmsSchedules.status, 'pending')))
      .returning();
    return rows[0] ? schedRow(rows[0]) : null;
  }

  async claimDueSchedules(nowIso: string, workerId: string, limit: number) {
    this.ensure();
    const now = new Date(nowIso);
    const res = await this.db.execute(sql`
      UPDATE cms_schedules
         SET status = 'running', locked_by = ${workerId}, locked_at = ${now}, attempts = attempts + 1, updated_at = ${now}
       WHERE id IN (
         SELECT id FROM cms_schedules
          WHERE status = 'pending' AND run_at <= ${now}
          ORDER BY run_at
          LIMIT ${limit}
          FOR UPDATE SKIP LOCKED)
      RETURNING *`);
    return (res.rows as Record<string, unknown>[]).map(schedRaw);
  }

  async failSchedule(id: string, workerId: string, error: string, terminal: boolean, nowIso: string) {
    this.ensure();
    await this.db
      .update(cmsSchedules)
      .set({
        status: terminal ? 'failed' : 'pending',
        lockedBy: null,
        lockedAt: null,
        lastError: error.slice(0, 300),
        updatedAt: new Date(nowIso),
      })
      .where(and(eq(cmsSchedules.id, id), eq(cmsSchedules.lockedBy, workerId)));
  }

  async recoverStaleSchedules(cutoffIso: string, nowIso: string) {
    this.ensure();
    const res = await this.db.execute(sql`
      UPDATE cms_schedules SET status = 'pending', locked_by = NULL, locked_at = NULL, updated_at = ${new Date(nowIso)}
       WHERE status = 'running' AND locked_at < ${new Date(cutoffIso)}
      RETURNING id`);
    return res.rows.length;
  }

  async insertMedia(rec: CmsMediaRecord) {
    this.ensure();
    await this.db.insert(cmsMedia).values(mediaValues(rec));
  }

  async updateMedia(rec: CmsMediaRecord) {
    this.ensure();
    const { id: _id, createdAt: _c, ...rest } = mediaValues(rec);
    await this.db.update(cmsMedia).set(rest).where(eq(cmsMedia.id, rec.id));
  }

  async getMedia(id: string) {
    this.ensure();
    const rows = await this.db.select().from(cmsMedia).where(eq(cmsMedia.id, id)).limit(1);
    return rows[0] ? mediaRow(rows[0]) : null;
  }

  async getMediaMany(ids: string[]) {
    this.ensure();
    if (!ids.length) return [];
    return (await this.db.select().from(cmsMedia).where(inArray(cmsMedia.id, ids))).map(mediaRow);
  }

  async listMedia(filter: MediaFilter) {
    this.ensure();
    const conds: SQL[] = [];
    const status = filter.status || 'active';
    if (status !== 'all') conds.push(eq(cmsMedia.status, status));
    if (filter.folder && filter.folder !== 'all') conds.push(eq(cmsMedia.folder, filter.folder));
    if (filter.q) {
      const like = `%${filter.q.replace(/[%_\\]/g, (m) => `\\${m}`)}%`;
      conds.push(
        or(
          ilike(cmsMedia.originalName, like),
          ilike(cmsMedia.title, like),
          ilike(cmsMedia.altAr, like),
          ilike(cmsMedia.altEn, like),
          ilike(cmsMedia.id, like)
        )!
      );
    }
    const where = conds.length ? and(...conds) : undefined;
    const limit = Math.min(200, Math.max(1, filter.limit ?? 60));
    const offset = Math.max(0, filter.offset ?? 0);
    const rows = await this.db.select().from(cmsMedia).where(where).orderBy(desc(cmsMedia.createdAt)).limit(limit).offset(offset);
    const [{ n }] = await this.db.select({ n: count() }).from(cmsMedia).where(where);
    return { items: rows.map(mediaRow), total: Number(n) };
  }

  async findMediaBySha(sha256: string) {
    this.ensure();
    const rows = await this.db.select().from(cmsMedia).where(eq(cmsMedia.sha256, sha256)).limit(1);
    return rows[0] ? mediaRow(rows[0]) : null;
  }

  async deleteMedia(id: string) {
    this.ensure();
    await this.db.delete(cmsMedia).where(eq(cmsMedia.id, id));
  }

  async mediaStats() {
    this.ensure();
    const rows = await this.db
      .select({ bytes: cmsMedia.bytes, variants: cmsMedia.variants, history: cmsMedia.history })
      .from(cmsMedia);
    let totalBytes = 0;
    for (const r of rows) {
      totalBytes += r.bytes;
      for (const v of (r.variants as CmsMediaRecord['variants']) || []) totalBytes += v.bytes;
      for (const h of (r.history as CmsMediaRecord['history']) || []) {
        totalBytes += h.bytes + (h.variants || []).reduce((s, v) => s + v.bytes, 0);
      }
    }
    return { count: rows.length, totalBytes };
  }

  async appendAudit(rec: Omit<CmsAuditRecord, 'id'>) {
    this.ensure();
    const row: CmsAuditRecord = { ...rec, id: newCmsId('cmsa') };
    await this.db.insert(cmsAuditEvents).values({
      id: row.id,
      actorId: row.actorId,
      actorName: row.actorName,
      action: row.action,
      docKey: row.docKey,
      target: row.target,
      summary: row.summary.slice(0, 500),
      details: row.details,
      createdAt: new Date(row.createdAt),
    });
    return row;
  }

  async listAudit(limit: number, offset: number) {
    this.ensure();
    const rows = await this.db.select().from(cmsAuditEvents).orderBy(desc(cmsAuditEvents.createdAt)).limit(limit).offset(offset);
    const [{ n }] = await this.db.select({ n: count() }).from(cmsAuditEvents);
    return {
      items: rows.map((r) => ({
        id: r.id,
        actorId: r.actorId ?? null,
        actorName: r.actorName ?? null,
        action: r.action,
        docKey: r.docKey ?? null,
        target: r.target ?? null,
        summary: r.summary,
        details: (r.details as Record<string, unknown>) ?? {},
        createdAt: iso(r.createdAt)!,
      })),
      total: Number(n),
    };
  }

  async close() {}
}

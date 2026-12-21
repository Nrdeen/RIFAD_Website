import crypto from 'node:crypto';
import type { AdminPermission } from '../adminEnterprise/rbac';
import { MediaUploadError } from '../media';
import type { MediaStorageAdapter, MediaStorageProvider } from '../mediaStorage';
import type { MarketplaceRepository } from '../repositories/types';
import { createDefaultDoc } from '../../src/lib/cms/defaults';
import { diffDocs, type CmsDiffEntry } from '../../src/lib/cms/diff';
import { legacyToCmsDocs } from '../../src/lib/cms/legacy';
import { ensureCompleteCmsDocs, filterPublishedForPublic } from '../../src/lib/cms/runtime';
import {
  CMS_DOC_KEYS,
  type CmsActor,
  type CmsDocKey,
  type CmsDocMap,
  type CmsDocs,
  type CmsDocumentMeta,
  type CmsMediaPublic,
  type CmsPublicConfig,
  type CmsRevisionSummary,
  type CmsScheduleSummary,
  type CmsValidationIssue,
  type PagesDoc,
} from '../../src/lib/cms/types';
import {
  changedLegalPages,
  collectMediaRefs,
  introducesNewFinancialClaims,
  LEGAL_SUBDOCS,
  sanitizeCmsDoc,
  type CatalogKnownIds,
} from '../../src/lib/cms/validate';
import {
  CMS_MEDIA_LIMITS,
  cleanMediaName,
  cmsObjectKey,
  inspectCmsImage,
  isCmsMediaFolder,
  newCmsMediaId,
  validateVariant,
} from './media';
import {
  CmsConflictError,
  newCmsId,
  type CmsDocumentRecord,
  type CmsMediaRecord,
  type CmsRevisionRecord,
  type CmsScheduleRecord,
  type CmsStore,
} from './store';

export class CmsHttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code: string,
    public readonly extra: Record<string, unknown> = {}
  ) {
    super(message);
    this.name = 'CmsHttpError';
  }
}

export type Can = (permission: AdminPermission) => boolean;

const DOC_PERMISSION: Partial<Record<CmsDocKey, AdminPermission>> = {
  branding: 'cms:branding',
  navigation: 'cms:navigation',
  footer: 'cms:navigation',
};

export const CMS_TIMEZONE = 'Asia/Riyadh';
const PUBLIC_CACHE_MS = 60_000;
const STALE_SCHEDULE_MS = 10 * 60_000;
const MAX_SCHEDULE_ATTEMPTS = 3;

export interface CmsServiceDeps {
  store: CmsStore;
  repo: MarketplaceRepository;
  mediaStorage: MediaStorageAdapter;
  primaryMediaStorage: MediaStorageAdapter;
  mediaKeyPrefix?: string;
  readLegacyCustomization?: () => unknown;
  now?: () => number;
}

interface PublicCache {
  payload: CmsPublicConfig;
  etag: string;
  stamp: number;
  expiresAt: number;
}

export interface MediaUsage {
  docKey: CmsDocKey;
  where: 'published' | 'draft' | 'schedule' | 'revision';
  label: string;
}

function truncate(value: string, max = 160): string {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

function safeDiff(entries: CmsDiffEntry[], limit = 40) {
  return entries.slice(0, limit).map((e) => ({
    path: truncate(e.path, 120),
    before: truncate(e.before),
    after: truncate(e.after),
    kind: e.kind,
  }));
}

export class CmsService {
  private readonly store: CmsStore;
  private readonly repo: MarketplaceRepository;
  private readonly now: () => number;
  private legacyDocs: Partial<CmsDocs> = {};
  private stamp = 1;
  private publicCache: PublicCache | null = null;
  private publicMediaIds = new Set<string>();
  private authoritativeCache: { value: CmsPublicConfig['authoritative']; at: number } | null = null;
  private catalogCache: { value: CatalogKnownIds; at: number } | null = null;

  constructor(private readonly deps: CmsServiceDeps) {
    this.store = deps.store;
    this.repo = deps.repo;
    this.now = deps.now ?? (() => Date.now());
  }

  async init(): Promise<void> {
    await this.store.ready();
    try {
      this.legacyDocs = legacyToCmsDocs(this.deps.readLegacyCustomization?.() ?? null);
    } catch {
      this.legacyDocs = {};
    }
    if (!this.store.isSchemaReady()) {
      console.warn('[cms] PostgreSQL CMS tables are missing; public site uses approved defaults until drizzle/0019_cms_dynamic_content.sql is applied.');
    }
  }

  get schemaReady(): boolean {
    return this.store.isSchemaReady();
  }

  private nowIso(): string {
    return new Date(this.now()).toISOString();
  }

  private invalidate() {
    this.stamp++;
    this.publicCache = null;
  }

  private requireSchema() {
    if (!this.store.isSchemaReady()) {
      throw new CmsHttpError(503, 'جداول نظام المحتوى غير مهيأة في قاعدة البيانات بعد', 'cms_schema_missing');
    }
  }

  /* -------------------------------------------------------------- Documents */

  private normalize<K extends CmsDocKey>(key: K, raw: unknown): CmsDocMap[K] {
    return sanitizeCmsDoc(key, raw).value;
  }

  private effectivePublished<K extends CmsDocKey>(key: K, record: CmsDocumentRecord | null) {
    if (record?.published) return { doc: this.normalize(key, record.published), source: 'published' as const };
    const legacy = this.legacyDocs[key];
    if (legacy) return { doc: legacy as CmsDocMap[K], source: 'legacy' as const };
    return { doc: createDefaultDoc(key), source: 'default' as const };
  }

  private async records(): Promise<Map<CmsDocKey, CmsDocumentRecord>> {
    if (!this.store.isSchemaReady()) return new Map();
    const list = await this.store.listDocuments();
    return new Map(list.map((r) => [r.key, r]));
  }

  private async getRecord(key: CmsDocKey): Promise<CmsDocumentRecord | null> {
    if (!this.store.isSchemaReady()) return null;
    return this.store.getDocument(key);
  }

  private async composeDocs(mode: 'published' | 'preview'): Promise<CmsDocs> {
    const records = await this.records();
    const docs = {} as CmsDocs;
    for (const key of CMS_DOC_KEYS) {
      const record = records.get(key) ?? null;
      const published = this.effectivePublished(key, record).doc;
      (docs as Record<string, unknown>)[key] =
        mode === 'preview' && record?.draft ? this.normalize(key, record.draft) : published;
    }
    return docs;
  }

  private async authoritative(): Promise<CmsPublicConfig['authoritative']> {
    if (this.authoritativeCache && this.now() - this.authoritativeCache.at < PUBLIC_CACHE_MS) {
      return this.authoritativeCache.value;
    }
    const info = await this.repo.getCommissionPublicInfo(null);
    const s = info.settings;
    const value = {
      commissionRatePercent: s.commissionRatePercent,
      promoEnabled: s.promoEnabled,
      promoFreeDays: s.promoFreeDays,
      promoFreeListingsCount: s.promoFreeListingsCount,
      featuredWeeklyPriceSar: s.featuredWeeklyPriceSar,
    };
    this.authoritativeCache = { value, at: this.now() };
    return value;
  }

  private mediaUrl(rec: CmsMediaRecord, file: string): string {
    return `/api/v1/cms/media/${rec.id}/${file}?v=${rec.sha256.slice(0, 12)}`;
  }

  private toPublicMedia(rec: CmsMediaRecord): CmsMediaPublic {
    return {
      id: rec.id,
      url: this.mediaUrl(rec, 'original'),
      width: rec.width,
      height: rec.height,
      mime: rec.mime,
      alt: { ar: rec.altAr, en: rec.altEn },
      variants: rec.variants
        .slice()
        .sort((a, b) => a.width - b.width)
        .map((v) => ({ width: v.width, url: this.mediaUrl(rec, `w${v.width}`) })),
    };
  }

  private async mediaMap(ids: string[]): Promise<Record<string, CmsMediaPublic>> {
    if (!ids.length || !this.store.isSchemaReady()) return {};
    const recs = await this.store.getMediaMany(ids);
    return Object.fromEntries(recs.map((r) => [r.id, this.toPublicMedia(r)]));
  }

  /** Published, public-only configuration (drafts and future-scheduled items are never included). */
  async getPublicConfig(): Promise<{ payload: CmsPublicConfig; etag: string }> {
    const nowMs = this.now();
    const cached = this.publicCache;
    if (cached && cached.stamp === this.stamp && nowMs < cached.expiresAt) {
      return { payload: cached.payload, etag: cached.etag };
    }
    const docs = await this.composeDocs('published');
    const { docs: live, nextRefreshAt } = filterPublishedForPublic(docs, nowMs);
    const liveComplete = ensureCompleteCmsDocs(live);
    const mediaIds = collectMediaRefs(liveComplete);
    const media = await this.mediaMap(mediaIds);
    const authoritative = await this.authoritative();
    const body = { docs: liveComplete, media, authoritative };
    const version = crypto.createHash('sha256').update(JSON.stringify(body)).digest('hex').slice(0, 20);
    const payload: CmsPublicConfig = {
      version,
      generatedAt: new Date(nowMs).toISOString(),
      nextRefreshAt,
      preview: false,
      ...body,
    };
    const boundary = nextRefreshAt ? Date.parse(nextRefreshAt) : Number.POSITIVE_INFINITY;
    this.publicMediaIds = new Set(mediaIds);
    this.publicCache = {
      payload,
      etag: `"cms-${version}"`,
      stamp: this.stamp,
      expiresAt: Math.min(nowMs + PUBLIC_CACHE_MS, boundary),
    };
    return { payload, etag: this.publicCache.etag };
  }

  /** Draft-merged configuration for authenticated admin preview (optionally as of a future time). */
  async getPreviewConfig(atIso?: string): Promise<CmsPublicConfig> {
    const at = atIso && Number.isFinite(Date.parse(atIso)) ? Date.parse(atIso) : this.now();
    const docs = await this.composeDocs('preview');
    const { docs: live, nextRefreshAt } = filterPublishedForPublic(docs, at);
    const liveComplete = ensureCompleteCmsDocs(live);
    const media = await this.mediaMap(collectMediaRefs(liveComplete));
    return {
      version: `preview-${this.stamp}-${at}`,
      generatedAt: this.nowIso(),
      nextRefreshAt,
      preview: true,
      docs: liveComplete,
      media,
      authoritative: await this.authoritative(),
    };
  }

  async isPublicMedia(id: string): Promise<boolean> {
    if (!this.publicCache || this.publicCache.stamp !== this.stamp) await this.getPublicConfig();
    return this.publicMediaIds.has(id);
  }

  private async pendingScheduleCount(): Promise<Map<CmsDocKey, number>> {
    const counts = new Map<CmsDocKey, number>();
    if (!this.store.isSchemaReady()) return counts;
    for (const s of await this.store.listSchedules()) {
      if (s.status === 'pending' || s.status === 'running') counts.set(s.docKey, (counts.get(s.docKey) ?? 0) + 1);
    }
    return counts;
  }

  private meta(key: CmsDocKey, record: CmsDocumentRecord | null, pending: number): CmsDocumentMeta {
    const source = this.effectivePublished(key, record).source;
    return {
      key,
      draftRevision: record?.draftRevision ?? 0,
      hasDraft: Boolean(record?.draft),
      draftUpdatedAt: record?.draftUpdatedAt ?? null,
      draftUpdatedBy: record?.draftUpdatedBy ?? null,
      publishedVersion: record?.publishedVersion ?? 0,
      publishedAt: record?.publishedAt ?? null,
      publishedBy: record?.publishedBy ?? null,
      source,
      pendingSchedules: pending,
    };
  }

  async listMeta(): Promise<CmsDocumentMeta[]> {
    const records = await this.records();
    const pending = await this.pendingScheduleCount();
    return CMS_DOC_KEYS.map((key) => this.meta(key, records.get(key) ?? null, pending.get(key) ?? 0));
  }

  async getAdminDoc<K extends CmsDocKey>(key: K) {
    const record = await this.getRecord(key);
    const pending = await this.pendingScheduleCount();
    const published = this.effectivePublished(key, record);
    return {
      meta: this.meta(key, record, pending.get(key) ?? 0),
      draft: record?.draft ? this.normalize(key, record.draft) : published.doc,
      published: published.doc,
      defaults: createDefaultDoc(key),
    };
  }

  private requireDocPermission(key: CmsDocKey, can: Can) {
    const extra = DOC_PERMISSION[key];
    if (extra && !can(extra)) {
      throw new CmsHttpError(403, 'لا تملك صلاحية إدارة هذا القسم', 'cms_forbidden', { required: extra });
    }
  }

  private requirePermission(permission: AdminPermission, can: Can) {
    if (!can(permission)) {
      throw new CmsHttpError(403, 'صلاحيات نظام المحتوى غير كافية', 'cms_forbidden', { required: permission });
    }
  }

  private async catalogKnownIds(): Promise<CatalogKnownIds> {
    if (this.catalogCache && this.now() - this.catalogCache.at < PUBLIC_CACHE_MS) return this.catalogCache.value;
    const boot = await this.repo.getBootstrap(null, null);
    const value = {
      categories: new Set<string>((boot?.categories || []).map((c: { id: string }) => c.id)),
      breeds: new Set<string>((boot?.breeds || []).map((b: { id: string }) => b.id)),
    };
    this.catalogCache = { value, at: this.now() };
    return value;
  }

  private async validateDoc<K extends CmsDocKey>(key: K, raw: unknown) {
    const result = sanitizeCmsDoc(key, raw, key === 'catalog' ? { catalog: await this.catalogKnownIds() } : {});
    if (!result.ok) {
      throw new CmsHttpError(422, 'يرجى تصحيح الحقول المشار إليها قبل الحفظ', 'cms_validation', { issues: result.issues });
    }
    if (result.mediaIds.length) {
      const found = new Set((await this.store.getMediaMany(result.mediaIds)).map((m) => m.id));
      const missing = result.mediaIds.filter((id) => !found.has(id));
      if (missing.length) {
        throw new CmsHttpError(422, 'إحدى الصور المختارة لم تعد موجودة في مكتبة الوسائط', 'cms_media_missing', { missing });
      }
    }
    return result;
  }

  private preserveLegalArchive(next: PagesDoc, current: PagesDoc): PagesDoc {
    const out = { ...next };
    for (const key of LEGAL_SUBDOCS) {
      out[key] = { ...out[key], legal: { ...out[key].legal, archive: current[key].legal.archive } };
    }
    return out;
  }

  /** Enforces legal-content permission and version bumps; archives the outgoing legal versions. */
  private applyLegalPublishRules(next: PagesDoc, current: PagesDoc, can: Can, archiveAt: string): PagesDoc {
    const changed = changedLegalPages(next, current);
    if (!changed.length) return this.preserveLegalArchive(next, current);
    if (!can('cms:legal')) {
      throw new CmsHttpError(403, 'نشر المحتوى القانوني يتطلب صلاحية إدارة المحتوى القانوني', 'cms_legal_required', {
        pages: changed,
      });
    }
    const out = this.preserveLegalArchive(next, current);
    for (const key of changed) {
      const before = current[key];
      const after = out[key];
      if (after.legal.version === before.legal.version) {
        throw new CmsHttpError(422, 'عند تعديل وثيقة قانونية يجب تحديث رقم الإصدار وتاريخ السريان', 'legal_version_required', {
          page: key,
        });
      }
      const archived = {
        version: before.legal.version,
        effectiveDate: before.legal.effectiveDate,
        archivedAt: archiveAt,
        eyebrow: before.eyebrow,
        sections: before.sections,
        body: before.body,
      };
      out[key] = { ...after, legal: { ...after.legal, archive: [archived, ...before.legal.archive].slice(0, 20) } };
    }
    return out;
  }

  private requireFinancialReview(next: unknown, current: unknown, can: Can) {
    const fresh = introducesNewFinancialClaims(next, current);
    if (fresh.length && !can('cms:legal')) {
      throw new CmsHttpError(
        403,
        'المحتوى يتضمن ادعاءات مالية أو عروضاً ترويجية جديدة وتحتاج مراجعة صاحب صلاحية المحتوى القانوني والمالي',
        'financial_review_required',
        { claims: fresh.slice(0, 10) }
      );
    }
  }

  async saveDraft<K extends CmsDocKey>(key: K, raw: unknown, baseRevision: number, actor: CmsActor, can: Can) {
    this.requireSchema();
    this.requirePermission('cms:edit', can);
    this.requireDocPermission(key, can);
    const result = await this.validateDoc(key, raw);
    const record = await this.getRecord(key);
    const current = record?.draft ? this.normalize(key, record.draft) : this.effectivePublished(key, record).doc;
    let value: unknown = result.value;
    if (key === 'pages') {
      const changed = changedLegalPages(result.value as PagesDoc, current as PagesDoc);
      if (changed.length && !can('cms:legal')) {
        throw new CmsHttpError(403, 'تعديل الوثائق القانونية يتطلب صلاحية إدارة المحتوى القانوني', 'cms_legal_required', {
          pages: changed,
        });
      }
      value = this.preserveLegalArchive(result.value as PagesDoc, current as PagesDoc);
    }
    const saved = await this.store.saveDraft(key, value, baseRevision, actor, this.nowIso());
    const changes = diffDocs(current, value);
    await this.audit(actor, 'draft.save', key, null, `حفظ مسودة (${changes.length} تغيير)`, { changes: safeDiff(changes) });
    return {
      meta: this.meta(key, saved, (await this.pendingScheduleCount()).get(key) ?? 0),
      draft: value as CmsDocMap[K],
      warnings: result.issues.filter((i) => i.severity === 'warning'),
    };
  }

  async discardDraft(key: CmsDocKey, baseRevision: number, actor: CmsActor, can: Can) {
    this.requireSchema();
    this.requirePermission('cms:edit', can);
    this.requireDocPermission(key, can);
    const saved = await this.store.discardDraft(key, baseRevision, actor, this.nowIso());
    await this.audit(actor, 'draft.discard', key, null, 'تجاهل المسودة والعودة للمنشور', {});
    return this.meta(key, saved, (await this.pendingScheduleCount()).get(key) ?? 0);
  }

  async resetDraftToDefault(key: CmsDocKey, baseRevision: number, actor: CmsActor, can: Can) {
    const defaults = createDefaultDoc(key);
    const res = await this.saveDraft(key, defaults, baseRevision, actor, can);
    await this.audit(actor, 'draft.reset_default', key, null, 'إعادة المسودة إلى التصميم المعتمد الافتراضي', {});
    return res;
  }

  private async preparePublishPayload<K extends CmsDocKey>(key: K, raw: unknown, current: CmsDocMap[K], can: Can, archiveAt: string) {
    const result = await this.validateDoc(key, raw);
    let payload: unknown = result.value;
    if (key === 'pages') payload = this.applyLegalPublishRules(result.value as PagesDoc, current as PagesDoc, can, archiveAt);
    this.requireFinancialReview(payload, current, can);
    return payload as CmsDocMap[K];
  }

  async publish(key: CmsDocKey, expectedDraftRevision: number, note: string, actor: CmsActor, can: Can) {
    this.requireSchema();
    this.requirePermission('cms:publish', can);
    this.requireDocPermission(key, can);
    const record = await this.getRecord(key);
    if (!record?.draft) throw new CmsHttpError(409, 'لا توجد مسودة غير منشورة لهذا القسم', 'cms_nothing_to_publish');
    const current = this.effectivePublished(key, record).doc;
    const nowIso = this.nowIso();
    const payload = await this.preparePublishPayload(key, record.draft, current, can, nowIso);
    const { record: saved, revision } = await this.store.publish({
      key,
      payload,
      expectedDraftRevision,
      clearDraft: true,
      action: 'publish',
      note: truncate(note || '', 500),
      actor,
      nowIso,
    });
    this.invalidate();
    const changes = diffDocs(current, payload);
    await this.audit(actor, 'publish', key, `v${revision.version}`, `نشر الإصدار ${revision.version} (${changes.length} تغيير)`, {
      version: revision.version,
      changes: safeDiff(changes),
    });
    return { meta: this.meta(key, saved, (await this.pendingScheduleCount()).get(key) ?? 0), version: revision.version };
  }

  /** Returns the public site to the approved baseline for this document (recorded as a new revision). */
  async unpublish(key: CmsDocKey, actor: CmsActor, can: Can) {
    this.requireSchema();
    this.requirePermission('cms:publish', can);
    this.requireDocPermission(key, can);
    const record = await this.getRecord(key);
    const current = this.effectivePublished(key, record).doc;
    const baseline = this.legacyDocs[key] ?? createDefaultDoc(key);
    let payload: unknown = baseline;
    if (key === 'pages') payload = this.preserveLegalArchive(baseline as PagesDoc, current as PagesDoc);
    const { record: saved, revision } = await this.store.publish({
      key,
      payload,
      expectedDraftRevision: null,
      clearDraft: false,
      action: 'unpublish',
      note: 'إلغاء النشر والعودة للمحتوى المعتمد',
      actor,
      nowIso: this.nowIso(),
    });
    this.invalidate();
    await this.audit(actor, 'unpublish', key, `v${revision.version}`, 'إلغاء نشر التخصيصات والعودة للمحتوى المعتمد', {
      version: revision.version,
      changes: safeDiff(diffDocs(current, payload)),
    });
    return { meta: this.meta(key, saved, 0), version: revision.version };
  }

  async listRevisions(key: CmsDocKey | null, limit = 50): Promise<CmsRevisionSummary[]> {
    this.requireSchema();
    return (await this.store.listRevisions(key, Math.min(200, Math.max(1, limit)))).map((r) => ({
      id: r.id,
      docKey: r.docKey,
      version: r.version,
      action: r.action,
      note: r.note,
      createdAt: r.createdAt,
      createdBy: r.createdBy,
    }));
  }

  async getRevision(id: string): Promise<CmsRevisionRecord> {
    this.requireSchema();
    const rev = await this.store.getRevision(id);
    if (!rev) throw new CmsHttpError(404, 'الإصدار غير موجود', 'cms_revision_not_found');
    return { ...rev, payload: this.normalize(rev.docKey, rev.payload) };
  }

  private async resolveSide(key: CmsDocKey, side: string): Promise<unknown> {
    const record = await this.getRecord(key);
    if (side === 'published') return this.effectivePublished(key, record).doc;
    if (side === 'draft') return record?.draft ? this.normalize(key, record.draft) : this.effectivePublished(key, record).doc;
    if (side === 'default') return createDefaultDoc(key);
    const rev = await this.getRevision(side);
    if (rev.docKey !== key) throw new CmsHttpError(400, 'الإصدار لا يتبع هذا القسم', 'cms_revision_mismatch');
    return rev.payload;
  }

  async compare(key: CmsDocKey, left: string, right: string) {
    const [a, b] = await Promise.all([this.resolveSide(key, left), this.resolveSide(key, right)]);
    return { left, right, changes: diffDocs(a, b) };
  }

  async restore(revisionId: string, mode: 'draft' | 'publish', actor: CmsActor, can: Can) {
    this.requireSchema();
    this.requirePermission('cms:restore', can);
    const rev = await this.getRevision(revisionId);
    this.requireDocPermission(rev.docKey, can);
    const record = await this.getRecord(rev.docKey);
    if (mode === 'draft') {
      const res = await this.saveDraft(rev.docKey, rev.payload, record?.draftRevision ?? 0, actor, can);
      await this.audit(actor, 'restore.draft', rev.docKey, `v${rev.version}`, `استعادة الإصدار ${rev.version} كمسودة`, {
        revisionId,
      });
      return { meta: res.meta, version: null };
    }
    this.requirePermission('cms:publish', can);
    const current = this.effectivePublished(rev.docKey, record).doc;
    const nowIso = this.nowIso();
    const payload = await this.preparePublishPayload(rev.docKey, rev.payload, current, can, nowIso);
    const { record: saved, revision } = await this.store.publish({
      key: rev.docKey,
      payload,
      expectedDraftRevision: null,
      clearDraft: false,
      action: 'restore',
      note: `استعادة الإصدار ${rev.version}`,
      actor,
      nowIso,
    });
    this.invalidate();
    await this.audit(actor, 'restore.publish', rev.docKey, `v${revision.version}`, `استعادة ونشر الإصدار ${rev.version}`, {
      restoredFrom: rev.version,
      version: revision.version,
      changes: safeDiff(diffDocs(current, payload)),
    });
    return { meta: this.meta(rev.docKey, saved, 0), version: revision.version };
  }

  /* ------------------------------------------------------------- Schedules */

  private scheduleSummary(s: CmsScheduleRecord): CmsScheduleSummary {
    return {
      id: s.id,
      docKey: s.docKey,
      runAt: s.runAt,
      status: s.status,
      note: s.note,
      createdAt: s.createdAt,
      createdBy: s.createdBy,
      resultVersion: s.resultVersion,
      lastError: s.lastError,
      attempts: s.attempts,
    };
  }

  async listSchedules(): Promise<CmsScheduleSummary[]> {
    if (!this.store.isSchemaReady()) return [];
    return (await this.store.listSchedules()).map((s) => this.scheduleSummary(s));
  }

  async schedule(key: CmsDocKey, runAtRaw: unknown, expectedDraftRevision: number, note: string, actor: CmsActor, can: Can) {
    this.requireSchema();
    this.requirePermission('cms:schedule', can);
    this.requireDocPermission(key, can);
    const runAtMs = typeof runAtRaw === 'string' ? Date.parse(runAtRaw) : Number.NaN;
    const nowMs = this.now();
    if (!Number.isFinite(runAtMs) || runAtMs < nowMs + 1_000) {
      throw new CmsHttpError(422, 'موعد النشر يجب أن يكون في المستقبل', 'cms_invalid_schedule');
    }
    if (runAtMs > nowMs + 366 * 86_400_000) {
      throw new CmsHttpError(422, 'لا يمكن جدولة النشر لأكثر من سنة', 'cms_invalid_schedule');
    }
    const record = await this.getRecord(key);
    if (!record?.draft) throw new CmsHttpError(409, 'احفظ مسودة أولاً ثم قم بجدولتها', 'cms_nothing_to_publish');
    if (record.draftRevision !== expectedDraftRevision) {
      throw new CmsConflictError('تغيّرت المسودة بعد مراجعتك؛ راجع أحدث نسخة قبل الجدولة', record.draftRevision);
    }
    const current = this.effectivePublished(key, record).doc;
    const payload = await this.preparePublishPayload(key, record.draft, current, can, this.nowIso());
    const nowIso = this.nowIso();
    const rec: CmsScheduleRecord = {
      id: newCmsId('cmss'),
      docKey: key,
      payload: key === 'pages' ? record.draft : payload,
      baseDraftRevision: record.draftRevision,
      runAt: new Date(runAtMs).toISOString(),
      status: 'pending',
      note: truncate(note || '', 500),
      createdAt: nowIso,
      createdBy: actor,
      lockedBy: null,
      lockedAt: null,
      attempts: 0,
      lastError: null,
      resultVersion: null,
      updatedAt: nowIso,
    };
    await this.store.createSchedule(rec);
    await this.audit(actor, 'schedule.create', key, rec.id, `جدولة نشر بتاريخ ${rec.runAt} (${CMS_TIMEZONE})`, {
      runAt: rec.runAt,
      timezone: CMS_TIMEZONE,
    });
    return this.scheduleSummary(rec);
  }

  async cancelSchedule(id: string, actor: CmsActor, can: Can) {
    this.requireSchema();
    this.requirePermission('cms:schedule', can);
    const existing = await this.store.getSchedule(id);
    if (!existing) throw new CmsHttpError(404, 'الجدولة غير موجودة', 'cms_schedule_not_found');
    this.requireDocPermission(existing.docKey, can);
    const cancelled = await this.store.cancelSchedule(id, this.nowIso());
    if (!cancelled) throw new CmsHttpError(409, 'لا يمكن إلغاء جدولة تم تنفيذها أو قيد التنفيذ', 'cms_schedule_not_pending');
    await this.audit(actor, 'schedule.cancel', existing.docKey, id, 'إلغاء نشر مجدول', {});
    return this.scheduleSummary(cancelled);
  }

  /** Server-side scheduler tick: claims due schedules atomically and publishes each exactly once. */
  async runDueSchedules(workerId: string): Promise<number> {
    if (!this.store.isSchemaReady()) return 0;
    const nowIso = this.nowIso();
    await this.store.recoverStaleSchedules(new Date(this.now() - STALE_SCHEDULE_MS).toISOString(), nowIso);
    const claimed = await this.store.claimDueSchedules(nowIso, workerId, 10);
    let published = 0;
    for (const s of claimed) {
      try {
        const record = await this.store.getDocument(s.docKey);
        const current = this.effectivePublished(s.docKey, record).doc;
        const result = sanitizeCmsDoc(s.docKey, s.payload);
        if (!result.ok) throw new Error('validation_failed');
        let payload: unknown = result.value;
        if (s.docKey === 'pages') {
          const allowLegal: Can = () => true;
          payload = this.applyLegalPublishRules(result.value as PagesDoc, current as PagesDoc, allowLegal, nowIso);
        }
        const clearDraft = Boolean(record?.draft) && record?.draftRevision === s.baseDraftRevision;
        const { revision } = await this.store.publish({
          key: s.docKey,
          payload,
          expectedDraftRevision: null,
          clearDraft,
          action: 'scheduled_publish',
          note: s.note || 'نشر مجدول',
          actor: s.createdBy,
          nowIso: this.nowIso(),
          scheduleId: s.id,
          workerId,
        });
        this.invalidate();
        published++;
        await this.audit(s.createdBy, 'schedule.publish', s.docKey, s.id, `تنفيذ النشر المجدول (الإصدار ${revision.version})`, {
          version: revision.version,
          runAt: s.runAt,
          changes: safeDiff(diffDocs(current, payload)),
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        const terminal = s.attempts >= MAX_SCHEDULE_ATTEMPTS || message === 'validation_failed';
        await this.store.failSchedule(s.id, workerId, message, terminal, this.nowIso());
        await this.audit(s.createdBy, 'schedule.failed', s.docKey, s.id, `تعذر تنفيذ النشر المجدول: ${truncate(message, 120)}`, {
          terminal,
        });
      }
    }
    return published;
  }

  /* ------------------------------------------------------------------ Media */

  async listMedia(filter: { folder?: string; status?: string; q?: string; limit?: number; offset?: number }) {
    this.requireSchema();
    const status = filter.status === 'archived' || filter.status === 'all' ? filter.status : 'active';
    const res = await this.store.listMedia({
      folder: filter.folder,
      status,
      q: typeof filter.q === 'string' ? filter.q.slice(0, 80) : undefined,
      limit: filter.limit,
      offset: filter.offset,
    });
    const usage = await this.usageIndex();
    return {
      total: res.total,
      items: res.items.map((m) => this.adminMedia(m, usage.get(m.id) ?? [])),
      stats: await this.store.mediaStats(),
      limits: { ...CMS_MEDIA_LIMITS, variantWidths: [...CMS_MEDIA_LIMITS.variantWidths] },
    };
  }

  private adminMedia(m: CmsMediaRecord, usage: MediaUsage[]) {
    return {
      ...this.toPublicMedia(m),
      folder: m.folder,
      originalName: m.originalName,
      title: m.title,
      bytes: m.bytes,
      status: m.status,
      sha256: m.sha256,
      createdAt: m.createdAt,
      updatedAt: m.updatedAt,
      createdBy: m.createdBy,
      variantCount: m.variants.length,
      historyCount: m.history.length,
      usage,
    };
  }

  /** Every place a media item is referenced: published, drafts, pending schedules and retained revisions. */
  private async usageIndex(): Promise<Map<string, MediaUsage[]>> {
    const index = new Map<string, MediaUsage[]>();
    const add = (ids: string[], entry: MediaUsage) => {
      for (const id of ids) {
        const list = index.get(id) ?? [];
        if (!list.some((u) => u.docKey === entry.docKey && u.where === entry.where && u.label === entry.label)) list.push(entry);
        index.set(id, list);
      }
    };
    const records = await this.records();
    for (const key of CMS_DOC_KEYS) {
      const record = records.get(key) ?? null;
      add(collectMediaRefs(this.effectivePublished(key, record).doc), { docKey: key, where: 'published', label: 'المنشور' });
      if (record?.draft) add(collectMediaRefs(record.draft), { docKey: key, where: 'draft', label: 'المسودة' });
    }
    for (const s of await this.store.listSchedules()) {
      if (s.status === 'pending' || s.status === 'running') {
        add(collectMediaRefs(s.payload), { docKey: s.docKey, where: 'schedule', label: `مجدول ${s.runAt}` });
      }
    }
    for (const r of await this.store.listRevisions(null, 2000)) {
      add(collectMediaRefs(r.payload), { docKey: r.docKey, where: 'revision', label: `الإصدار ${r.version}` });
    }
    return index;
  }

  async mediaUsage(id: string): Promise<MediaUsage[]> {
    this.requireSchema();
    return (await this.usageIndex()).get(id) ?? [];
  }

  private async assertQuota(extraBytes: number, newItem: boolean) {
    const stats = await this.store.mediaStats();
    if (newItem && stats.count >= CMS_MEDIA_LIMITS.maxItems) {
      throw new MediaUploadError(429, 'تم بلوغ الحد الأقصى لعدد الصور في المكتبة', 'cms_media_quota');
    }
    if (stats.totalBytes + extraBytes > CMS_MEDIA_LIMITS.maxTotalBytes) {
      throw new MediaUploadError(413, 'تم بلوغ الحد الأقصى لمساحة مكتبة الوسائط (400 ميجابايت)', 'cms_media_quota');
    }
  }

  async uploadMedia(input: {
    bytes: Buffer;
    filename?: string;
    folder: unknown;
    altAr?: unknown;
    altEn?: unknown;
    title?: unknown;
    actor: CmsActor;
    can: Can;
  }) {
    this.requireSchema();
    this.requirePermission('cms:media', input.can);
    const folder = isCmsMediaFolder(input.folder) ? input.folder : 'general';
    const image = inspectCmsImage(input.bytes);
    const duplicate = await this.store.findMediaBySha(image.sha256);
    if (duplicate) {
      await this.audit(input.actor, 'media.duplicate', null, duplicate.id, 'رفع صورة مكررة؛ تمت إعادة استخدام الملف الموجود', {});
      return { media: this.adminMedia(duplicate, (await this.usageIndex()).get(duplicate.id) ?? []), duplicate: true };
    }
    await this.assertQuota(image.bytes, true);
    const storageKey = cmsObjectKey(image.ext, this.deps.mediaKeyPrefix);
    const put = await this.deps.primaryMediaStorage.putObject({
      objectKey: storageKey,
      bytes: input.bytes,
      mimeType: image.mime,
      sha256Hex: image.sha256,
    });
    const nowIso = this.nowIso();
    const clean = (v: unknown, max: number) =>
      typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, max) : '';
    const rec: CmsMediaRecord = {
      id: newCmsMediaId(),
      folder,
      originalName: cleanMediaName(input.filename, image.ext),
      mime: image.mime,
      bytes: image.bytes,
      width: image.width,
      height: image.height,
      sha256: image.sha256,
      storageProvider: put.provider,
      bucket: put.bucket,
      storageKey: put.objectKey,
      variants: [],
      altAr: clean(input.altAr, 300),
      altEn: clean(input.altEn, 300),
      title: clean(input.title, 120),
      status: 'active',
      history: [],
      createdAt: nowIso,
      createdBy: input.actor,
      updatedAt: nowIso,
    };
    try {
      await this.store.insertMedia(rec);
    } catch (err) {
      await this.deps.mediaStorage.deleteObject(this.ref(rec, rec.storageKey)).catch(() => {});
      throw err;
    }
    await this.audit(input.actor, 'media.upload', null, rec.id, `رفع صورة ${rec.originalName} (${rec.width}×${rec.height})`, {
      folder,
      bytes: rec.bytes,
    });
    return { media: this.adminMedia(rec, []), duplicate: false };
  }

  private ref(rec: Pick<CmsMediaRecord, 'storageProvider' | 'bucket'>, objectKey: string) {
    return { provider: rec.storageProvider as MediaStorageProvider, bucket: rec.bucket, objectKey };
  }

  private async requireMedia(id: string): Promise<CmsMediaRecord> {
    const rec = await this.store.getMedia(id);
    if (!rec) throw new CmsHttpError(404, 'الصورة غير موجودة في المكتبة', 'cms_media_not_found');
    return rec;
  }

  async addVariant(id: string, bytes: Buffer, width: number, actor: CmsActor, can: Can) {
    this.requireSchema();
    this.requirePermission('cms:media', can);
    const rec = await this.requireMedia(id);
    const image = inspectCmsImage(bytes);
    validateVariant(rec, image, width);
    if (rec.variants.some((v) => v.width === width)) {
      return this.adminMedia(rec, (await this.usageIndex()).get(id) ?? []);
    }
    await this.assertQuota(image.bytes, false);
    const storageKey = cmsObjectKey('webp', this.deps.mediaKeyPrefix);
    const put = await this.deps.primaryMediaStorage.putObject({
      objectKey: storageKey,
      bytes,
      mimeType: image.mime,
      sha256Hex: image.sha256,
    });
    rec.variants = [...rec.variants, { width: image.width, height: image.height, bytes: image.bytes, mime: image.mime, storageKey: put.objectKey }]
      .sort((a, b) => a.width - b.width)
      .slice(0, CMS_MEDIA_LIMITS.variantWidths.length);
    rec.updatedAt = this.nowIso();
    await this.store.updateMedia(rec);
    this.invalidate();
    await this.audit(actor, 'media.variant', null, id, `إضافة نسخة WebP متجاوبة بعرض ${image.width}`, {});
    return this.adminMedia(rec, (await this.usageIndex()).get(id) ?? []);
  }

  async replaceMedia(id: string, bytes: Buffer, filename: string | undefined, actor: CmsActor, can: Can) {
    this.requireSchema();
    this.requirePermission('cms:media', can);
    const rec = await this.requireMedia(id);
    const image = inspectCmsImage(bytes);
    await this.assertQuota(image.bytes, false);
    const storageKey = cmsObjectKey(image.ext, this.deps.mediaKeyPrefix);
    const put = await this.deps.primaryMediaStorage.putObject({
      objectKey: storageKey,
      bytes,
      mimeType: image.mime,
      sha256Hex: image.sha256,
    });
    const nowIso = this.nowIso();
    const history = [
      { storageKey: rec.storageKey, sha256: rec.sha256, bytes: rec.bytes, mime: rec.mime, replacedAt: nowIso, variants: rec.variants },
      ...rec.history,
    ];
    const dropped = history.slice(CMS_MEDIA_LIMITS.maxHistory);
    const next: CmsMediaRecord = {
      ...rec,
      originalName: cleanMediaName(filename, image.ext),
      mime: image.mime,
      bytes: image.bytes,
      width: image.width,
      height: image.height,
      sha256: image.sha256,
      storageProvider: put.provider,
      bucket: put.bucket,
      storageKey: put.objectKey,
      variants: [],
      history: history.slice(0, CMS_MEDIA_LIMITS.maxHistory),
      updatedAt: nowIso,
    };
    await this.store.updateMedia(next);
    for (const h of dropped) {
      for (const key of [h.storageKey, ...h.variants.map((v) => v.storageKey)]) {
        await this.deps.mediaStorage.deleteObject(this.ref(rec, key)).catch(() => {});
      }
    }
    this.invalidate();
    await this.audit(actor, 'media.replace', null, id, `استبدال الصورة بملف جديد (${image.width}×${image.height})`, {
      previousSha: rec.sha256.slice(0, 12),
      newSha: image.sha256.slice(0, 12),
    });
    return this.adminMedia(next, (await this.usageIndex()).get(id) ?? []);
  }

  async updateMediaMeta(id: string, patch: Record<string, unknown>, actor: CmsActor, can: Can) {
    this.requireSchema();
    this.requirePermission('cms:media', can);
    const rec = await this.requireMedia(id);
    const clean = (v: unknown, max: number, fallback: string) =>
      typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, max) : fallback;
    const next: CmsMediaRecord = {
      ...rec,
      altAr: clean(patch.altAr, 300, rec.altAr),
      altEn: clean(patch.altEn, 300, rec.altEn),
      title: clean(patch.title, 120, rec.title),
      folder: isCmsMediaFolder(patch.folder) ? patch.folder : rec.folder,
      updatedAt: this.nowIso(),
    };
    await this.store.updateMedia(next);
    this.invalidate();
    await this.audit(actor, 'media.update', null, id, 'تحديث بيانات الصورة (النص البديل/المجلد)', {
      before: { altAr: rec.altAr, altEn: rec.altEn, folder: rec.folder, title: rec.title },
      after: { altAr: next.altAr, altEn: next.altEn, folder: next.folder, title: next.title },
    });
    return this.adminMedia(next, (await this.usageIndex()).get(id) ?? []);
  }

  async setMediaArchived(id: string, archived: boolean, actor: CmsActor, can: Can) {
    this.requireSchema();
    this.requirePermission('cms:archive', can);
    const rec = await this.requireMedia(id);
    const next: CmsMediaRecord = { ...rec, status: archived ? 'archived' : 'active', updatedAt: this.nowIso() };
    await this.store.updateMedia(next);
    await this.audit(actor, archived ? 'media.archive' : 'media.restore', null, id, archived ? 'أرشفة صورة' : 'استعادة صورة من الأرشيف', {});
    return this.adminMedia(next, (await this.usageIndex()).get(id) ?? []);
  }

  /** Permanent deletion is refused while any published content, draft, schedule or retained revision uses the image. */
  async deleteMedia(id: string, actor: CmsActor, can: Can) {
    this.requireSchema();
    this.requirePermission('cms:archive', can);
    const rec = await this.requireMedia(id);
    const usage = await this.mediaUsage(id);
    if (usage.length) {
      throw new CmsHttpError(409, 'لا يمكن حذف صورة مستخدمة في محتوى منشور أو مسودة أو إصدار محفوظ؛ يمكنك أرشفتها بدلاً من ذلك', 'cms_media_in_use', {
        usage,
      });
    }
    await this.store.deleteMedia(id);
    const keys = [rec.storageKey, ...rec.variants.map((v) => v.storageKey)];
    for (const h of rec.history) keys.push(h.storageKey, ...h.variants.map((v) => v.storageKey));
    for (const key of keys) await this.deps.mediaStorage.deleteObject(this.ref(rec, key)).catch(() => {});
    this.invalidate();
    await this.audit(actor, 'media.delete', null, id, `حذف نهائي لصورة غير مستخدمة (${rec.originalName})`, {});
    return { ok: true };
  }

  /** Resolves a stored object for serving; `file` is `original` or `w<width>`. */
  async resolveMediaFile(id: string, file: string) {
    if (!this.store.isSchemaReady() || !/^cmsm_[a-f0-9]{24}$/.test(id)) return null;
    const rec = await this.store.getMedia(id);
    if (!rec) return null;
    if (file === 'original') return { rec, objectKey: rec.storageKey, mime: rec.mime, bytes: rec.bytes };
    const m = /^w(\d{2,4})$/.exec(file);
    if (!m) return null;
    const variant = rec.variants.find((v) => v.width === Number(m[1]));
    if (!variant) return { rec, objectKey: rec.storageKey, mime: rec.mime, bytes: rec.bytes };
    return { rec, objectKey: variant.storageKey, mime: variant.mime, bytes: variant.bytes };
  }

  mediaObjectRef(rec: CmsMediaRecord, objectKey: string) {
    return this.ref(rec, objectKey);
  }

  /* ------------------------------------------------------------------ Audit */

  async audit(actor: CmsActor | null, action: string, docKey: CmsDocKey | null, target: string | null, summary: string, details: Record<string, unknown>) {
    if (!this.store.isSchemaReady()) return;
    await this.store.appendAudit({
      actorId: actor?.id ?? null,
      actorName: actor?.name ?? null,
      action,
      docKey,
      target,
      summary: truncate(summary, 500),
      details,
      createdAt: this.nowIso(),
    });
  }

  async listAudit(limit: number, offset: number) {
    this.requireSchema();
    return this.store.listAudit(Math.min(200, Math.max(1, limit)), Math.max(0, offset));
  }

  async overview() {
    const documents = await this.listMeta();
    const schedules = (await this.listSchedules()).filter((s) => s.status === 'pending' || s.status === 'running' || s.status === 'failed');
    return {
      schemaReady: this.store.isSchemaReady(),
      backend: this.store.backend,
      timezone: CMS_TIMEZONE,
      documents,
      schedules: schedules.slice(0, 20),
      drafts: documents.filter((d) => d.hasDraft).length,
      recentAudit: this.store.isSchemaReady() ? (await this.store.listAudit(12, 0)).items : [],
      media: this.store.isSchemaReady() ? await this.store.mediaStats() : { count: 0, totalBytes: 0 },
    };
  }

  issuesOf(err: unknown): CmsValidationIssue[] {
    return err instanceof CmsHttpError && Array.isArray(err.extra.issues) ? (err.extra.issues as CmsValidationIssue[]) : [];
  }
}

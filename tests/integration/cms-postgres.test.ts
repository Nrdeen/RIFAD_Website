import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { sql } from 'drizzle-orm';
import { hashPassword } from '../../server/auth/password';
import { PgCmsStore } from '../../server/cms/pgStore';
import { CmsConflictError, newCmsId } from '../../server/cms/store';
import { resolvePostgresConfigFromEnv } from '../../server/config';
import { applyMigrationsSql, createDb, createPgPool, type AppDatabase } from '../../server/db/client';
import { loadEnvForEntryPoint } from '../../server/env';
import { createDefaultDoc } from '../../src/lib/cms/defaults';
import { startIsolatedMirbah } from '../helpers/isolatedMirbahHarness';
import { call, login } from '../helpers/cmsTestKit';

loadEnvForEntryPoint();
const pgCfg = resolvePostgresConfigFromEnv(process.env, false);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const MIGRATION = fs.readFileSync(path.join(ROOT, 'drizzle/0019_cms_dynamic_content.sql'), 'utf8');
const PG_ADMIN = { id: 'usr_synth_cms_pg_admin', phone: '0593100188', password: 'Synth-PgAdmin-Pass12' };
const actor = { id: 'usr_synth_cms_pg_admin', name: 'Synthetic PG Admin' };

function pgEnv(): Record<string, string> {
  return {
    STORAGE_BACKEND: 'postgres',
    RATE_LIMIT_BACKEND: 'postgres',
    PGHOST: process.env.PGHOST || '',
    PGPORT: process.env.PGPORT || '',
    PGDATABASE: process.env.PGDATABASE || '',
    PGUSER: process.env.PGUSER || '',
    PGPASSWORD: process.env.PGPASSWORD || '',
    DATABASE_URL: process.env.DATABASE_URL || '',
    CMS_SCHEDULER_INTERVAL_MS: '300',
  };
}

describe('RIPP-31 CMS on the isolated PostgreSQL harness', { skip: !pgCfg }, () => {
  let pool: ReturnType<typeof createPgPool>;
  let db: AppDatabase;
  let store: PgCmsStore;

  before(async () => {
    pool = createPgPool(pgCfg!);
    db = createDb(pool);
    await applyMigrationsSql(db, [MIGRATION]);
    await applyMigrationsSql(db, [MIGRATION]);
    await applyMigrationsSql(db, [fs.readFileSync(path.join(ROOT, 'drizzle/0016_admin_enterprise_security.sql'), 'utf8')]);
    await applyMigrationsSql(db, [
      fs.readFileSync(path.join(ROOT, 'drizzle/0020_financial_admin_config.sql'), 'utf8'),
    ]);
    await db.execute(sql`TRUNCATE cms_documents, cms_revisions, cms_schedules, cms_media, cms_audit_events`);
    store = new PgCmsStore(db);
    await store.ready();
  });

  after(async () => {
    await pool.end();
  });

  test('migration 0019 is idempotent and creates every CMS table', async () => {
    assert.equal(store.isSchemaReady(), true);
    const res = await db.execute(
      sql`SELECT count(*)::int AS n FROM information_schema.tables WHERE table_name IN ('cms_documents','cms_revisions','cms_schedules','cms_media','cms_audit_events')`
    );
    assert.equal((res.rows[0] as { n: number }).n, 5);
  });

  test('drafts use optimistic locking and publishing is atomic with revisions', async () => {
    const draft = createDefaultDoc('footer');
    draft.copyright.ar = '© نسخة PG تجريبية';
    const saved = await store.saveDraft('footer', draft, 0, actor, new Date().toISOString());
    assert.equal(saved.draftRevision, 1);
    await assert.rejects(store.saveDraft('footer', draft, 0, actor, new Date().toISOString()), CmsConflictError);
    const results = await Promise.allSettled([
      store.publish({ key: 'footer', payload: draft, expectedDraftRevision: 1, clearDraft: true, action: 'publish', note: 'a', actor, nowIso: new Date().toISOString() }),
      store.publish({ key: 'footer', payload: draft, expectedDraftRevision: 1, clearDraft: true, action: 'publish', note: 'b', actor, nowIso: new Date().toISOString() }),
    ]);
    assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1, 'exactly one concurrent publish wins');
    const rejected = results.find((r) => r.status === 'rejected') as PromiseRejectedResult;
    assert.ok(rejected.reason instanceof CmsConflictError);
    const doc = await store.getDocument('footer');
    assert.equal(doc?.publishedVersion, 1);
    assert.equal(doc?.draft, null);
    const revisions = await store.listRevisions('footer', 10);
    assert.equal(revisions.length, 1);
    assert.equal((revisions[0].payload as any).copyright.ar, '© نسخة PG تجريبية');
  });

  test('due schedules are claimed by exactly one worker and published once', async () => {
    const now = new Date();
    const payload = createDefaultDoc('contact');
    payload.email = 'scheduled-pg@example.invalid';
    const id = newCmsId('cmss');
    await store.createSchedule({
      id,
      docKey: 'contact',
      payload,
      baseDraftRevision: 0,
      runAt: new Date(now.getTime() - 1000).toISOString(),
      status: 'pending',
      note: '',
      createdAt: now.toISOString(),
      createdBy: actor,
      lockedBy: null,
      lockedAt: null,
      attempts: 0,
      lastError: null,
      resultVersion: null,
      updatedAt: now.toISOString(),
    });
    const [a, b] = await Promise.all([
      store.claimDueSchedules(now.toISOString(), 'worker-a', 10),
      store.claimDueSchedules(now.toISOString(), 'worker-b', 10),
    ]);
    const claims = [...a, ...b].filter((s) => s.id === id);
    assert.equal(claims.length, 1, 'SKIP LOCKED gives the schedule to a single worker');
    const winner = a.some((s) => s.id === id) ? 'worker-a' : 'worker-b';
    await store.publish({
      key: 'contact',
      payload,
      expectedDraftRevision: null,
      clearDraft: false,
      action: 'scheduled_publish',
      note: '',
      actor,
      nowIso: new Date().toISOString(),
      scheduleId: id,
      workerId: winner,
    });
    await assert.rejects(
      store.publish({
        key: 'contact',
        payload,
        expectedDraftRevision: null,
        clearDraft: false,
        action: 'scheduled_publish',
        note: '',
        actor,
        nowIso: new Date().toISOString(),
        scheduleId: id,
        workerId: winner,
      })
    );
    const sch = await store.getSchedule(id);
    assert.equal(sch?.status, 'published');
    assert.equal(sch?.resultVersion, 1);
  });

  test('media metadata and audit events persist', async () => {
    const nowIso = new Date().toISOString();
    await store.insertMedia({
      id: 'cmsm_0123456789abcdef01234567',
      folder: 'banners',
      originalName: 'pg.png',
      mime: 'image/png',
      bytes: 1234,
      width: 800,
      height: 400,
      sha256: 'a'.repeat(64),
      storageProvider: 'local',
      bucket: null,
      storageKey: 'cms/med_00000000-0000-4000-8000-000000000000.png',
      variants: [],
      altAr: 'بديل',
      altEn: 'alt',
      title: '',
      status: 'active',
      history: [],
      createdAt: nowIso,
      createdBy: actor,
      updatedAt: nowIso,
    });
    const list = await store.listMedia({ folder: 'banners', q: 'pg' });
    assert.equal(list.total, 1);
    assert.equal((await store.findMediaBySha('a'.repeat(64)))?.id, 'cmsm_0123456789abcdef01234567');
    assert.equal((await store.mediaStats()).totalBytes, 1234);
    await store.appendAudit({ actorId: actor.id, actorName: actor.name, action: 'test.pg', docKey: null, target: null, summary: 'pg audit', details: { ok: true }, createdAt: nowIso });
    const audit = await store.listAudit(10, 0);
    assert.ok(audit.items.some((e) => e.action === 'test.pg'));
    await store.deleteMedia('cmsm_0123456789abcdef01234567');
  });

  test('S13 (PostgreSQL): owner publication through the API persists across a server restart', { timeout: 180_000 }, async () => {
    await db.execute(sql`TRUNCATE cms_documents, cms_revisions, cms_schedules, cms_media, cms_audit_events`);
    const hash = await hashPassword(PG_ADMIN.password);
    await db.execute(sql`INSERT INTO users (id, phone, email, name, role, status, phone_verified_at)
      VALUES (${PG_ADMIN.id}, ${PG_ADMIN.phone}, 'cms-pg-admin@example.invalid', 'Synthetic PG Admin', 'admin', 'active', now())
      ON CONFLICT (id) DO NOTHING`);
    await db.execute(sql`INSERT INTO user_credentials (user_id, password_hash) VALUES (${PG_ADMIN.id}, ${hash})
      ON CONFLICT (user_id) DO UPDATE SET password_hash = EXCLUDED.password_hash`);
    await db.execute(sql`INSERT INTO admin_staff_assignments (user_id, staff_role, status, owner_protected, must_change_password, mfa_enabled, updated_at)
      VALUES (${PG_ADMIN.id}, 'super_admin', 'active', false, false, false, now())
      ON CONFLICT (user_id) DO UPDATE SET staff_role = 'super_admin', status = 'active'`);

    let h = await startIsolatedMirbah({ serveFrontend: false, env: pgEnv() });
    try {
      const owner = await login(h.baseUrl, PG_ADMIN);
      const doc = await call(h.baseUrl, owner, 'GET', '/api/v1/admin/cms/documents/announcements');
      assert.equal(doc.status, 200, JSON.stringify(doc.json));
      const draft = structuredClone(doc.json.draft);
      draft.items[0].headline.ar = 'إعلان منشور عبر PostgreSQL';
      const saved = await call(h.baseUrl, owner, 'PUT', '/api/v1/admin/cms/documents/announcements/draft', {
        draft,
        baseRevision: doc.json.meta.draftRevision,
      });
      assert.equal(saved.status, 200, JSON.stringify(saved.json));
      const pub = await call(h.baseUrl, owner, 'POST', '/api/v1/admin/cms/documents/announcements/publish', {
        expectedDraftRevision: saved.json.meta.draftRevision,
        confirm: true,
      });
      assert.equal(pub.status, 200, JSON.stringify(pub.json));
    } finally {
      await h.close();
    }
    h = await startIsolatedMirbah({ serveFrontend: false, env: pgEnv() });
    try {
      const cfg = await call(h.baseUrl, null, 'GET', '/api/v1/cms/public');
      assert.equal(cfg.json.config.docs.announcements.items[0].headline.ar, 'إعلان منشور عبر PostgreSQL');
      const owner = await login(h.baseUrl, PG_ADMIN);
      const revs = await call(h.baseUrl, owner, 'GET', '/api/v1/admin/cms/documents/announcements/revisions');
      assert.equal(revs.json.revisions.length, 1);
      assert.equal(revs.json.revisions[0].createdBy.id, PG_ADMIN.id);
    } finally {
      await h.close();
    }
  });
});

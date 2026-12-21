import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { startServer } from '../../server';
import {
  assertIsolatedDataDir,
  DEFAULT_ISOLATED_ENV,
  freeLoopbackPort,
  seedSyntheticJsonStore,
} from '../helpers/isolatedMirbahHarness';
import { call, login, SYNTH_ADMIN } from '../helpers/cmsTestKit';

const running = new Set<{ close(): Promise<void> }>();

async function closeAll() {
  for (const srv of [...running]) {
    running.delete(srv);
    await srv.close().catch(() => {});
  }
}

async function boot(dataDir: string) {
  assertIsolatedDataDir(dataDir);
  const port = await freeLoopbackPort();
  const env = {
    ...DEFAULT_ISOLATED_ENV,
    DATA_DIR: dataDir,
    PORT: String(port),
    APP_URL: `http://127.0.0.1:${port}`,
    CMS_SCHEDULER_INTERVAL_MS: '250',
  };
  const started = await startServer({ serveFrontend: false, env });
  const server = {
    close: async () => {
      running.delete(server);
      await started.close();
    },
  };
  running.add(server);
  return { server, base: `http://127.0.0.1:${port}` };
}

async function freshDataDir(): Promise<{ root: string; dataDir: string }> {
  const root = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'mirbah-cms-restart-'));
  const dataDir = path.join(root, 'data');
  await seedSyntheticJsonStore(dataDir);
  return { root, dataDir };
}

const sha = (p: string) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');

test('S3 + S13: a scheduled banner publishes after an application restart and published settings persist', { timeout: 120_000 }, async () => {
  const { root, dataDir } = await freshDataDir();
  try {
    let run = await boot(dataDir);
    const owner = await login(run.base, SYNTH_ADMIN);
    const doc = await call(run.base, owner, 'GET', '/api/v1/admin/cms/documents/homeHero');
    const draft = structuredClone(doc.json.draft);
    draft.slides[0].title = { ar: 'بانر مجدول تجريبي', en: 'Synthetic scheduled banner' };
    const saved = await call(run.base, owner, 'PUT', '/api/v1/admin/cms/documents/homeHero/draft', {
      draft,
      baseRevision: doc.json.meta.draftRevision,
    });
    assert.equal(saved.status, 200, JSON.stringify(saved.json));
    const runAt = new Date(Date.now() + 2500).toISOString();
    const scheduled = await call(run.base, owner, 'POST', '/api/v1/admin/cms/documents/homeHero/schedule', {
      runAt,
      expectedDraftRevision: saved.json.meta.draftRevision,
      note: 'synthetic restart test',
    });
    assert.equal(scheduled.status, 201, JSON.stringify(scheduled.json));
    assert.equal(scheduled.json.schedule.status, 'pending');
    const early = await call(run.base, null, 'GET', '/api/v1/cms/public');
    assert.equal(early.json.config.docs.homeHero.slides[0].title.ar, 'سوق المواشي الموثوق');

    await run.server.close();
    await new Promise((r) => setTimeout(r, 3200));

    run = await boot(dataDir);
    let published = false;
    for (let i = 0; i < 40 && !published; i++) {
      const cfg = await call(run.base, null, 'GET', '/api/v1/cms/public');
      published = cfg.json.config.docs.homeHero.slides[0].title.ar === 'بانر مجدول تجريبي';
      if (!published) await new Promise((r) => setTimeout(r, 150));
    }
    assert.ok(published, 'scheduled publication must run after restart');
    const owner2 = await login(run.base, SYNTH_ADMIN);
    const schedules = await call(run.base, owner2, 'GET', '/api/v1/admin/cms/schedules');
    const s = schedules.json.schedules.find((x: any) => x.id === scheduled.json.schedule.id);
    assert.equal(s.status, 'published');
    assert.equal(s.resultVersion, 1);
    const revisions = await call(run.base, owner2, 'GET', '/api/v1/admin/cms/documents/homeHero/revisions');
    assert.equal(revisions.json.revisions[0].action, 'scheduled_publish');
    const after = await call(run.base, owner2, 'GET', '/api/v1/admin/cms/documents/homeHero');
    assert.equal(after.json.meta.hasDraft, false, 'untouched draft is consumed by the scheduled publication');
    await run.server.close();

    run = await boot(dataDir);
    const persisted = await call(run.base, null, 'GET', '/api/v1/cms/public');
    assert.equal(persisted.json.config.docs.homeHero.slides[0].title.ar, 'بانر مجدول تجريبي');
    const owner3 = await login(run.base, SYNTH_ADMIN);
    const again = await call(run.base, owner3, 'GET', '/api/v1/admin/cms/schedules');
    assert.equal(again.json.schedules.filter((x: any) => x.status === 'published').length, 1, 'published exactly once');
    await run.server.close();
  } finally {
    await closeAll();
    await fs.promises.rm(root, { recursive: true, force: true });
  }
});

test('cancelled schedules never publish', { timeout: 60_000 }, async () => {
  const { root, dataDir } = await freshDataDir();
  try {
    const run = await boot(dataDir);
    const owner = await login(run.base, SYNTH_ADMIN);
    const doc = await call(run.base, owner, 'GET', '/api/v1/admin/cms/documents/footer');
    const draft = structuredClone(doc.json.draft);
    draft.copyright.ar = '© نص مجدول ملغى';
    const saved = await call(run.base, owner, 'PUT', '/api/v1/admin/cms/documents/footer/draft', { draft, baseRevision: doc.json.meta.draftRevision });
    const sch = await call(run.base, owner, 'POST', '/api/v1/admin/cms/documents/footer/schedule', {
      runAt: new Date(Date.now() + 1200).toISOString(),
      expectedDraftRevision: saved.json.meta.draftRevision,
    });
    assert.equal(sch.status, 201);
    const cancel = await call(run.base, owner, 'POST', `/api/v1/admin/cms/schedules/${sch.json.schedule.id}/cancel`);
    assert.equal(cancel.status, 200);
    await new Promise((r) => setTimeout(r, 2000));
    const cfg = await call(run.base, null, 'GET', '/api/v1/cms/public');
    assert.equal(cfg.json.config.docs.footer.copyright.ar, '© 2026 منصة رِفاد. جميع الحقوق محفوظة.');
    const past = await call(run.base, owner, 'POST', '/api/v1/admin/cms/documents/footer/schedule', {
      runAt: new Date(Date.now() - 60_000).toISOString(),
      expectedDraftRevision: saved.json.meta.draftRevision,
    });
    assert.equal(past.status, 422);
    await run.server.close();
  } finally {
    await closeAll();
    await fs.promises.rm(root, { recursive: true, force: true });
  }
});

test('S14: owner customizations from the legacy studio are honoured and never overwritten by startup', { timeout: 120_000 }, async () => {
  const { root, dataDir } = await freshDataDir();
  try {
    const legacyPath = path.join(dataDir, 'site-customization.json');
    fs.writeFileSync(
      legacyPath,
      JSON.stringify({
        announcementBar: { enabled: true, headlineAr: 'تخصيص المالك القديم للشريط', ctaTarget: 'pricing' },
        brand: { contactPhone: '0112223333', contactEmail: 'owner-legacy@example.invalid' },
        visibility: { showFaqSection: false },
      }),
      'utf8'
    );
    const legacyHash = sha(legacyPath);
    const cmsFile = path.join(dataDir, 'cms-store.json');

    let run = await boot(dataDir);
    assert.equal(fs.existsSync(cmsFile), false, 'startup must not write CMS state');
    let cfg = (await call(run.base, null, 'GET', '/api/v1/cms/public')).json.config;
    assert.equal(cfg.docs.announcements.items[0].headline.ar, 'تخصيص المالك القديم للشريط');
    assert.equal(cfg.docs.announcements.items[0].ctaTarget, '/pricing');
    assert.equal(cfg.docs.contact.phone, '0112223333');
    assert.equal(cfg.docs.homeSections.sections.find((s: any) => s.builtin === 'faq').visible, false);
    const owner = await login(run.base, SYNTH_ADMIN);
    const meta = await call(run.base, owner, 'GET', '/api/v1/admin/cms/documents/announcements');
    assert.equal(meta.json.meta.source, 'legacy');
    const footer = await call(run.base, owner, 'GET', '/api/v1/admin/cms/documents/footer');
    const fd = structuredClone(footer.json.draft);
    fd.copyright.en = '© Synthetic footer change';
    const saved = await call(run.base, owner, 'PUT', '/api/v1/admin/cms/documents/footer/draft', { draft: fd, baseRevision: footer.json.meta.draftRevision });
    assert.equal(
      (await call(run.base, owner, 'POST', '/api/v1/admin/cms/documents/footer/publish', { expectedDraftRevision: saved.json.meta.draftRevision, confirm: true })).status,
      200
    );
    await run.server.close();

    for (let i = 0; i < 2; i++) {
      run = await boot(dataDir);
      cfg = (await call(run.base, null, 'GET', '/api/v1/cms/public')).json.config;
      assert.equal(cfg.docs.announcements.items[0].headline.ar, 'تخصيص المالك القديم للشريط');
      assert.equal(cfg.docs.contact.email, 'owner-legacy@example.invalid');
      assert.equal(cfg.docs.footer.copyright.en, '© Synthetic footer change');
      await run.server.close();
    }
    assert.equal(sha(legacyPath), legacyHash, 'legacy owner file is never rewritten');
    const stored = JSON.parse(fs.readFileSync(cmsFile, 'utf8'));
    assert.deepEqual(Object.keys(stored.documents), ['footer'], 'only explicitly published documents are stored');
  } finally {
    await closeAll();
    await fs.promises.rm(root, { recursive: true, force: true });
  }
});

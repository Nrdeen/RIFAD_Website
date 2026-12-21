import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { searchHelpCenter } from '../../src/lib/cms/help-center';
import { startServer } from '../../server';
import {
  assertIsolatedDataDir,
  DEFAULT_ISOLATED_ENV,
  freeLoopbackPort,
  seedSyntheticJsonStore,
  startIsolatedMirbah,
} from '../helpers/isolatedMirbahHarness';
import { call, login, SYNTH_ADMIN, SYNTH_BUYER, type Session } from '../helpers/cmsTestKit';

async function bootJson(dataDir: string) {
  assertIsolatedDataDir(dataDir);
  const port = await freeLoopbackPort();
  const env = {
    ...DEFAULT_ISOLATED_ENV,
    DATA_DIR: dataDir,
    PORT: String(port),
    APP_URL: `http://127.0.0.1:${port}`,
  };
  const started = await startServer({ serveFrontend: false, env });
  return {
    base: `http://127.0.0.1:${port}`,
    close: started.close,
  };
}

describe('Help Center CMS lifecycle (synthetic admin, isolated JSON)', () => {
  let h: Awaited<ReturnType<typeof startIsolatedMirbah>>;
  let owner: Session;
  const base = () => h.baseUrl;

  before(async () => {
    h = await startIsolatedMirbah({ serveFrontend: false, seedSynthetic: true });
    owner = await login(base(), SYNTH_ADMIN);
  });

  after(async () => {
    await h.close();
  });

  test('draft article stays out of public config; buyers cannot edit CMS', async () => {
    const docRes = await call(base(), owner, 'GET', '/api/v1/admin/cms/documents/helpCenter');
    assert.equal(docRes.status, 200);
    const doc = docRes.json as { meta: { draftRevision: number }; draft: any };
    const draft = structuredClone(doc.draft);
    const synthId = 'hc_art_synth_lifecycle';
    draft.articles.push({
      id: synthId,
      slug: 'synthetic-lifecycle-article',
      categoryId: 'hc_cat_tech',
      status: 'draft',
      scheduledAt: null,
      title: { ar: 'مسودة تجريبية', en: 'Synthetic draft article' },
      description: { ar: 'لا تظهر للزوار', en: 'Must not appear to visitors' },
      sections: [],
      steps: [],
      videoUrl: '',
      relatedArticleIds: [],
      featureCta: null,
      updatedAt: new Date().toISOString(),
    });
    const saved = await call(base(), owner, 'PUT', '/api/v1/admin/cms/documents/helpCenter/draft', {
      draft,
      baseRevision: doc.meta.draftRevision,
    });
    assert.equal(saved.status, 200, JSON.stringify(saved.json));

    const pubRes = await call(base(), null, 'GET', '/api/v1/cms/public');
    const pubHc = pubRes.json.config.docs.helpCenter;
    assert.equal(pubHc.articles.some((a: { id: string }) => a.id === synthId), false);
    assert.equal(searchHelpCenter(pubHc, 'Synthetic draft article').some((hit) => hit.id === synthId), false);

    const after = await call(base(), owner, 'GET', '/api/v1/admin/cms/documents/helpCenter');
    assert.ok(after.json.draft.articles.some((a: { id: string }) => a.id === synthId), 'draft retained server-side');

    const buyer = await login(base(), SYNTH_BUYER);
    assert.equal(
      (await call(base(), buyer, 'PUT', '/api/v1/admin/cms/documents/helpCenter/draft', { draft, baseRevision: 1 })).status,
      403
    );
  });
});

test('helpCenter publish, archive, restore revision, restart persistence', { timeout: 120_000 }, async () => {
  const root = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'rifad-hc-life-'));
  const dataDir = path.join(root, 'data');
  await seedSyntheticJsonStore(dataDir);
  let run = await bootJson(dataDir);
  try {
    let owner = await login(run.base, SYNTH_ADMIN);
    const getDoc = async () => {
      const r = await call(run.base, owner, 'GET', '/api/v1/admin/cms/documents/helpCenter');
      assert.equal(r.status, 200);
      return r.json as { meta: { draftRevision: number }; draft: any };
    };
    const publicHc = async () => {
      const r = await call(run.base, null, 'GET', '/api/v1/cms/public');
      return r.json.config.docs.helpCenter;
    };

    const doc = await getDoc();
    const draft = structuredClone(doc.draft);
    const synthId = 'hc_art_synth_published';
    draft.articles = draft.articles.filter((a: { id: string }) => a.id !== synthId);
    draft.articles.push({
      id: synthId,
      slug: 'synthetic-published-help',
      categoryId: 'hc_cat_tech',
      status: 'published',
      scheduledAt: null,
      title: { ar: 'مقال تجريبي', en: 'Synthetic published help article' },
      description: { ar: 'وصف', en: 'Synthetic body' },
      sections: [],
      steps: [{ id: 'st1', title: { ar: '١', en: 'One' }, body: { ar: 'ن', en: 'N' } }],
      videoUrl: 'https://example.invalid/demo',
      relatedArticleIds: [],
      featureCta: null,
      updatedAt: new Date().toISOString(),
    });
    let saved = await call(run.base, owner, 'PUT', '/api/v1/admin/cms/documents/helpCenter/draft', {
      draft,
      baseRevision: doc.meta.draftRevision,
    });
    assert.equal(saved.status, 200);
    assert.equal(
      (await call(run.base, owner, 'POST', '/api/v1/admin/cms/documents/helpCenter/publish', {
        expectedDraftRevision: saved.json.meta.draftRevision,
        confirm: true,
        note: 'hc lifecycle',
      })).status,
      200
    );
    assert.ok((await publicHc()).articles.some((a: { id: string }) => a.id === synthId));

    const cmsPath = path.join(dataDir, 'cms-store.json');
    const hashBefore = crypto.createHash('sha256').update(fs.readFileSync(cmsPath)).digest('hex');
    await run.close();

    run = await bootJson(dataDir);
    owner = await login(run.base, SYNTH_ADMIN);
    const hashAfter = crypto.createHash('sha256').update(fs.readFileSync(cmsPath)).digest('hex');
    assert.equal(hashAfter, hashBefore);
    assert.ok((await publicHc()).articles.some((a: { id: string }) => a.id === synthId), 'persists after restart');

    const doc2 = await getDoc();
    const draft2 = structuredClone(doc2.draft);
    const idx = draft2.articles.findIndex((a: { id: string }) => a.id === synthId);
    draft2.articles[idx] = { ...draft2.articles[idx], status: 'archived' };
    saved = await call(run.base, owner, 'PUT', '/api/v1/admin/cms/documents/helpCenter/draft', {
      draft: draft2,
      baseRevision: doc2.meta.draftRevision,
    });
    assert.equal(saved.status, 200);
    assert.equal(
      (await call(run.base, owner, 'POST', '/api/v1/admin/cms/documents/helpCenter/publish', {
        expectedDraftRevision: saved.json.meta.draftRevision,
        confirm: true,
        note: 'archive',
      })).status,
      200
    );
    assert.equal((await publicHc()).articles.some((a: { id: string }) => a.id === synthId), false);

    const revs = await call(run.base, owner, 'GET', '/api/v1/admin/cms/documents/helpCenter/revisions');
    const v1 = revs.json.revisions.find((r: { version: number }) => r.version === 1);
    assert.ok(v1?.id);
    assert.equal(
      (await call(run.base, owner, 'POST', `/api/v1/admin/cms/revisions/${v1.id}/restore`, { mode: 'publish', confirm: true }))
        .status,
      200
    );
    assert.ok((await publicHc()).articles.some((a: { id: string }) => a.id === synthId));
    await run.close();
  } finally {
    await fs.promises.rm(root, { recursive: true, force: true });
  }
});
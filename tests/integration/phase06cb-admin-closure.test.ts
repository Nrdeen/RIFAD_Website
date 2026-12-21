import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, test } from 'node:test';
import { resolveAdminPeriod } from '../../server/ai/admin/adminPeriodEngine';
import { buildAdminAnalyticsSnapshot } from '../../server/ai/admin/adminAnalytics';
import { createFakeAiRepo } from '../helpers/aiTestRepo';
import { loadAiConfig } from '../../server/ai/config';
import { AdminAiCommandService } from '../../server/ai/admin/adminService';
import { AdminAiConversationStore } from '../../server/ai/admin/adminConversationsStore';
import { resolvePostgresConfigFromEnv } from '../../server/config';
import { createDb, createPgPool } from '../../server/db/client';

const pgCfg = resolvePostgresConfigFromEnv(process.env, false);
const pgAvailable = Boolean(pgCfg);

describe('phase06cb period engine', () => {
  test('yesterday and compare previous period bounds', () => {
    const fixed = resolveAdminPeriod({ preset: '7d', compareMode: 'previous_period' }, new Date('2026-06-15T12:00:00Z'));
    assert.equal(fixed.preset, '7d');
    assert.ok(fixed.compare);
    assert.ok(fixed.compare!.labelRiyadh.start);
  });

  test('custom range rejects > 366 days', () => {
    assert.throws(() =>
      resolveAdminPeriod({ preset: 'custom', rangeStart: '2024-01-01', rangeEnd: '2026-01-01' })
    );
  });

  test('snapshot includes historical reconciliation fields', async () => {
    const { repo } = createFakeAiRepo();
    const snap = await buildAdminAnalyticsSnapshot(repo, { preset: 'previous_month', compareMode: 'previous_period' });
    assert.equal(snap.periodPreset, 'previous_month');
    assert.equal(snap.reconciliation.compareActive, true);
    assert.ok(snap.historical.auditEventsInPeriod >= 0);
  });
});

describe('phase06cb admin PG conversations', { skip: !pgAvailable }, () => {
  test('postgres persistence writes and reads isolated owner', async () => {
    const pool = createPgPool(pgCfg!);
    const db = createDb(pool);
    const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'adm-pg-'));
    const store = new AdminAiConversationStore(dataDir, { db, persistence: 'postgres' });
    await store.ready;
    const suffix = crypto.randomUUID().slice(0, 8);
    const ownerA = `admin-ai:pg-a-${suffix}`;
    const ownerB = `admin-ai:pg-b-${suffix}`;
    store.appendTurn({ ownerKey: ownerA, userText: 'مرحبا', assistantText: 'أهلاً' });
    store.appendTurn({ ownerKey: ownerB, userText: 'hi', assistantText: 'hello' });
    await store.flush();
    assert.equal(store.list(ownerA).length, 1);
    assert.equal(store.list(ownerB).length, 1);
    const store2 = new AdminAiConversationStore(dataDir, { db, persistence: 'postgres' });
    await store2.ready;
    assert.equal(store2.list(ownerA).length, 1);
    await pool.end();
  });
});

describe('phase06cb fail-closed postgres config', () => {
  test('postgres mode without db throws at construction', () => {
    assert.throws(
      () => new AdminAiConversationStore(os.tmpdir(), { persistence: 'postgres' }),
      /Postgres/
    );
  });

  test('json mode preserved for dev', async () => {
    const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'adm-json-'));
    const { repo } = createFakeAiRepo();
    const service = new AdminAiCommandService(
      repo,
      { ...loadAiConfig({ AI_PROVIDER: 'mock' }), providerMode: 'mock' },
      { dataDir, conversationPersistence: 'json' }
    );
    await service.conversationStoreReady();
    const out = await service.chat({ adminUserId: 'x', message: 'test', history: [] });
    assert.ok(out.conversationId);
  });
});
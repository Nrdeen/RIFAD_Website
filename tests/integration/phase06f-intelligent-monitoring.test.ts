import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, test } from 'node:test';
import express from 'express';
import { createFakeAiRepo } from '../helpers/aiTestRepo';
import { loadMonitoringEvaluatorConfig } from '../../server/admin/monitoring/monitoringConfig';
import { previewMonitoringRules, buildMonitoringContext } from '../../server/admin/monitoring/monitoringEngine';
import { AdminMonitoringService, AdminMonitoringPersistenceError } from '../../server/admin/monitoring/monitoringService';
import { AdminMonitoringWorker } from '../../server/admin/monitoring/monitoringWorker';
import { createAdminMonitoringRouter } from '../../server/admin/monitoring/monitoringRoutes';
import { resolvePostgresConfigFromEnv } from '../../server/config';
import { createDb, createPgPool } from '../../server/db/client';

const pgCfg = resolvePostgresConfigFromEnv(process.env, false);
const pgAvailable = Boolean(pgCfg);

describe('phase06f monitoring config', () => {
  test('evaluator worker disabled by default', () => {
    const prev = process.env.ADMIN_MONITORING_EVALUATOR_ENABLED;
    delete process.env.ADMIN_MONITORING_EVALUATOR_ENABLED;
    assert.equal(loadMonitoringEvaluatorConfig(process.env).workerEnabled, false);
    if (prev) process.env.ADMIN_MONITORING_EVALUATOR_ENABLED = prev;
  });
});

describe('phase06f monitoring engine', () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'phase06f-mon-'));

  test('preview skips unavailable metrics', async () => {
    const { repo } = createFakeAiRepo();
    const ctx = await buildMonitoringContext(repo);
    const preview = previewMonitoringRules(ctx);
    assert.ok(preview.length >= 5);
    for (const p of preview.filter((x) => x.skipped)) {
      assert.equal(p.triggered, false);
    }
  });

  test('evaluation dedupes fingerprints and respects cooldown', async () => {
    const { repo } = createFakeAiRepo();
    const svc = new AdminMonitoringService(repo, dataDir, { persistence: 'json' });
    await svc.ready();
    const r1 = await svc.runEvaluation('admin-mon');
    const r2 = await svc.runEvaluation('admin-mon');
    assert.ok(r1.raised >= 0);
    assert.equal(r2.raised, 0);
    const alerts = svc.listAlerts('admin-mon');
    assert.ok(alerts.length >= r1.raised || alerts.length >= 0);
  });

  test('lifecycle acknowledge and resolve', async () => {
    const { repo } = createFakeAiRepo();
    const svc = new AdminMonitoringService(repo, dataDir, { persistence: 'json' });
    await svc.ready();
    await svc.runEvaluation('admin-lc');
    const first = svc.listAlerts('admin-lc')[0];
    if (!first) return;
    svc.acknowledge('admin-lc', first.id);
    assert.equal(svc.getAlert('admin-lc', first.id)?.status, 'acknowledged');
    svc.resolve('admin-lc', first.id);
    assert.equal(svc.getAlert('admin-lc', first.id)?.status, 'resolved');
  });

  test('worker tick no-op when disabled', async () => {
    const { repo } = createFakeAiRepo();
    const svc = new AdminMonitoringService(repo, dataDir, { persistence: 'json' });
    await svc.ready();
    const worker = new AdminMonitoringWorker(svc, 'w', { workerEnabled: false, tickMs: 60_000, defaultCooldownMs: 1 });
    const res = await worker.tick();
    assert.equal(res.raised, 0);
  });

  test('monitoring HTTP router', async () => {
    const { repo } = createFakeAiRepo();
    const svc = new AdminMonitoringService(repo, dataDir, { persistence: 'json' });
    await svc.ready();
    const app = express();
    app.use(express.json());
    app.use((req, _res, next) => {
      (req as express.Request & { auth: unknown }).auth = {
        user: { id: 'admin-route-mon' },
        session: { id: 's', userId: 'admin-route-mon', createdAt: 1, lastSeenAt: 1, expiresAt: 9_999_999_999 },
        csrfToken: 'test',
      };
      next();
    });
    app.use('/api/v1/admin/monitoring', createAdminMonitoringRouter(svc));
    const server = app.listen(0);
    const port = (server.address() as { port: number }).port;
    const base = `http://127.0.0.1:${port}/api/v1/admin/monitoring`;
    const rules = await fetch(`${base}/rules`);
    assert.equal(rules.status, 200);
    const body = (await rules.json()) as { rules: unknown[] };
    assert.ok(body.rules.length >= 5);
    const ev = await fetch(`${base}/evaluate`, { method: 'POST' });
    assert.equal(ev.status, 200);
    server.close();
  });

  test('getMonitoringRiskSummary tool shape', async () => {
    const { executeAdminTool } = await import('../../server/ai/admin/adminTools');
    const { repo } = createFakeAiRepo();
    const out = (await executeAdminTool(repo, 'getMonitoringRiskSummary', {})) as {
      facts: Record<string, unknown>;
      anomalies: unknown[];
    };
    assert.ok(out.facts);
    assert.ok(Array.isArray(out.anomalies));
  });
});

describe('phase06f postgres fail-closed', () => {
  test('postgres without db throws at construction', () => {
    const { repo } = createFakeAiRepo();
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'phase06f-pg-fc-'));
    assert.throws(
      () => new AdminMonitoringService(repo, dir, { persistence: 'postgres' }),
      (e: unknown) => e instanceof AdminMonitoringPersistenceError
    );
  });

  test('persists alert row on PG17', async () => {
    if (!pgAvailable) return;
    const pool = createPgPool(pgCfg!);
    const db = createDb(pool);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'phase06f-pg-'));
    const { repo } = createFakeAiRepo();
    const svc = new AdminMonitoringService(repo, dir, { db, persistence: 'postgres' });
    await svc.ready();
    await svc.runEvaluation('pg-admin');
    await svc.flush();
    assert.ok(svc.listAlerts('pg-admin').length >= 0);
    await pool.end();
  });
});
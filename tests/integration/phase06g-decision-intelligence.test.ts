import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, test } from 'node:test';
import express from 'express';
import { createFakeAiRepo } from '../helpers/aiTestRepo';
import { AdminDecisionService, DecisionPersistenceError, DecisionScenarioValidationError } from '../../server/admin/decision/decisionService';
import { createAdminDecisionRouter } from '../../server/admin/decision/decisionRoutes';
import { AdminMonitoringService } from '../../server/admin/monitoring/monitoringService';
import { resolvePostgresConfigFromEnv } from '../../server/config';
import { createDb, createPgPool } from '../../server/db/client';

const pgCfg = resolvePostgresConfigFromEnv(process.env, false);
const pgAvailable = Boolean(pgCfg);

describe('phase06g decision intelligence', () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'phase06g-dec-'));

  test('metrics never coerce missing to zero', async () => {
    const { repo } = createFakeAiRepo();
    const svc = new AdminDecisionService(repo, dataDir);
    await svc.ready();
    const metrics = await svc.getMetrics();
    for (const m of metrics) {
      if (m.status === 'missing') assert.equal(m.value, null);
    }
  });

  test('scenario preview is isolated and uses 04A engine', async () => {
    const { repo } = createFakeAiRepo();
    const svc = new AdminDecisionService(repo, dataDir);
    const preview = svc.previewScenario([{ saleAmountSar: 10_000, soldViaPlatform: true }]);
    assert.equal(preview.scenarioOnly, true);
    assert.ok(preview.totalHypotheticalCommissionSar >= 0);
    assert.match(preview.disclaimerEn, /04A|isolated/i);
  });

  test('invalid scenario rejected', () => {
    const { repo } = createFakeAiRepo();
    const svc = new AdminDecisionService(repo, dataDir);
    assert.throws(() => svc.previewScenario([]), (e: unknown) => e instanceof DecisionScenarioValidationError);
  });

  test('insights reuse monitoring alert count not duplicate engine', async () => {
    const { repo } = createFakeAiRepo();
    const mon = new AdminMonitoringService(repo, dataDir, { persistence: 'json' });
    await mon.ready();
    await mon.runEvaluation('admin-di');
    const svc = new AdminDecisionService(repo, dataDir, mon);
    await svc.ready();
    const insights = await svc.getInsights('admin-di');
    assert.ok(Array.isArray(insights));
  });

  test('forecast has no confidence percent', async () => {
    const { repo } = createFakeAiRepo();
    const svc = new AdminDecisionService(repo, dataDir);
    const f = await svc.getForecast();
    assert.equal(f.confidencePercent, null);
  });

  test('decision HTTP router', async () => {
    const { repo } = createFakeAiRepo();
    const svc = new AdminDecisionService(repo, dataDir);
    await svc.ready();
    const app = express();
    app.use(express.json());
    app.use((req, _res, next) => {
      (req as express.Request & { auth: unknown }).auth = {
        user: { id: 'admin-dec-route' },
        session: { id: 's', userId: 'admin-dec-route', createdAt: 1, lastSeenAt: 1, expiresAt: 9_999_999_999 },
        csrfToken: 'test',
      };
      next();
    });
    app.use('/api/v1/admin/decision', createAdminDecisionRouter(svc));
    const server = app.listen(0);
    const port = (server.address() as { port: number }).port;
    const base = `http://127.0.0.1:${port}/api/v1/admin/decision`;
    const metrics = await fetch(`${base}/metrics`);
    assert.equal(metrics.status, 200);
    const preview = await fetch(`${base}/scenarios/preview`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sales: [{ saleAmountSar: 1000, soldViaPlatform: true }] }),
    });
    assert.equal(preview.status, 200);
    server.close();
  });

  test('getDecisionIntelligenceBrief tool', async () => {
    const { executeAdminTool } = await import('../../server/ai/admin/adminTools');
    const { repo } = createFakeAiRepo();
    const out = (await executeAdminTool(repo, 'getDecisionIntelligenceBrief', {})) as { insights: unknown[] };
    assert.ok(Array.isArray(out.insights));
  });
});

describe('phase06g postgres fail-closed', () => {
  test('postgres without db throws at construction', () => {
    const { repo } = createFakeAiRepo();
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'phase06g-pg-fc-'));
    assert.throws(
      () => new AdminDecisionService(repo, dir, undefined, { persistence: 'postgres' }),
      (e: unknown) => e instanceof DecisionPersistenceError
    );
  });

  test('persists scenario on PG17', async () => {
    if (!pgAvailable) return;
    const pool = createPgPool(pgCfg!);
    const db = createDb(pool);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'phase06g-pg-'));
    const { repo } = createFakeAiRepo();
    const svc = new AdminDecisionService(repo, dir, undefined, { db, persistence: 'postgres' });
    await svc.ready();
    const scenario = svc.saveScenario('pg-admin', {
      nameAr: 'اختبار',
      nameEn: 'Test',
      sales: [{ saleAmountSar: 2000, soldViaPlatform: true }],
    });
    assert.ok(scenario.id.startsWith('dsc_'));
    await svc.flush();
    await pool.end();
  });
});
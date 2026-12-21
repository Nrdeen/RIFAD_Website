import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, test } from 'node:test';
import express from 'express';
import { createFakeAiRepo } from '../helpers/aiTestRepo';
import { AdminReportService, AdminReportServiceError } from '../../server/admin/reports/reportService';
import { createAdminReportsRouter } from '../../server/admin/reports/reportRoutes';
import { AdminReportJobStore } from '../../server/admin/reports/reportJobStore';
import {
  buildFinancialTotalsFromFixture,
  reconciliationChecksum,
} from '../../server/admin/reports/reportFinancial';
import { buildAdminReportSnapshot } from '../../server/admin/reports/reportSnapshotBuilder';
import { generateReportArtifact, extractTotalsFromXlsxBuffer } from '../../server/admin/reports/reportGenerators';
import { csvEscapeCell } from '../../server/admin/reports/reportFormulaSafe';
import { resolvePostgresConfigFromEnv } from '../../server/config';
import { createDb, createPgPool } from '../../server/db/client';

const pgCfg = resolvePostgresConfigFromEnv(process.env, false);
const pgAvailable = Boolean(pgCfg);

describe('phase06d financial reconciliation fixtures', () => {
  test('1% commission totals are stable', () => {
    const totals = buildFinancialTotalsFromFixture();
    assert.equal(totals.ratePercentApplied, 1);
    assert.equal(totals.totalCommissionSar, 1100);
    const checksum = reconciliationChecksum(totals);
    assert.match(checksum, /^[a-f0-9]{16}$/);
  });

  test('csv formula injection is neutralized', () => {
    assert.equal(csvEscapeCell('=1+1'), `"'=1+1"`);
    assert.equal(csvEscapeCell('+cmd'), `"'+cmd"`);
  });
});

describe('phase06d snapshot and exports', () => {
  test('generates pdf xlsx csv from same snapshot totals', async () => {
    const { repo } = createFakeAiRepo();
    const snapshot = await buildAdminReportSnapshot({
      repo,
      reportType: 'financial',
      period: { preset: '7d', compareMode: 'none' },
      locale: 'ar',
    });
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rpt-art-'));
    const pdf = path.join(dir, 'r.pdf');
    const xlsx = path.join(dir, 'r.xlsx');
    const csv = path.join(dir, 'r.csv');
    await generateReportArtifact(snapshot, 'pdf', pdf);
    await generateReportArtifact(snapshot, 'xlsx', xlsx);
    await generateReportArtifact(snapshot, 'csv', csv);
    assert.ok(fs.statSync(pdf).size > 200);
    assert.ok(fs.statSync(xlsx).size > 1000);
    const csvText = fs.readFileSync(csv, 'utf8');
    assert.ok(csvText.includes(snapshot.reconciliation.checksum));
    const xBuf = fs.readFileSync(xlsx);
    const xTotal = await extractTotalsFromXlsxBuffer(xBuf);
    assert.equal(xTotal, snapshot.financialTotals.totalCommissionSar);
  });
});

describe('phase06d admin reports service', () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'phase06d-rpt-'));

  test('create requires confirmation', async () => {
    const { repo } = createFakeAiRepo();
    const svc = new AdminReportService(repo, dataDir, { persistence: 'json' });
    await svc.ready();
    await assert.rejects(
      () =>
        svc.createJob({
          adminUserId: 'admin-1',
          reportType: 'executive',
          format: 'pdf',
          locale: 'ar',
          period: { preset: 'today', compareMode: 'none' },
          confirmed: false,
        }),
      (err: unknown) => err instanceof AdminReportServiceError && err.code === 'confirmation_required'
    );
  });

  test('happy path executive pdf', async () => {
    const { repo } = createFakeAiRepo();
    const svc = new AdminReportService(repo, dataDir, { persistence: 'json' });
    await svc.ready();
    const job = await svc.createJob({
      adminUserId: 'admin-1',
      reportType: 'executive',
      format: 'pdf',
      locale: 'ar',
      period: { preset: '7d', compareMode: 'none' },
      confirmed: true,
      idempotencyKey: `idem-${crypto.randomUUID()}`,
    });
    assert.equal(job.status, 'ready');
    assert.ok(job.snapshotChecksum);
    const dl = svc.openDownload('admin-1', job.id, 'pdf');
    assert.ok(dl);
  });

  test('download rejected for other admin', async () => {
    const { repo } = createFakeAiRepo();
    const svc = new AdminReportService(repo, dataDir, { persistence: 'json' });
    await svc.ready();
    const job = await svc.createJob({
      adminUserId: 'owner-a',
      reportType: 'user',
      format: 'csv',
      locale: 'en',
      period: { preset: 'today' },
      confirmed: true,
    });
    assert.equal(svc.openDownload('owner-b', job.id, 'csv'), null);
  });

  test('path traversal job id blocked', async () => {
    const { repo } = createFakeAiRepo();
    const svc = new AdminReportService(repo, dataDir, { persistence: 'json' });
    await svc.ready();
    assert.equal(svc.openDownload('admin-1', '../../../etc/passwd', 'pdf'), null);
  });
});

describe('phase06d postgres report jobs fail-closed', { skip: !pgAvailable }, () => {
  test('postgres without db throws at construction', () => {
    assert.throws(() => new AdminReportJobStore(os.tmpdir(), { persistence: 'postgres' }), /Postgres/);
  });

  test('persists job metadata', async () => {
    const pool = createPgPool(pgCfg!);
    const db = createDb(pool);
    const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rpt-pg-'));
    const { repo } = createFakeAiRepo();
    const svc = new AdminReportService(repo, dataDir, { db, persistence: 'postgres' });
    await svc.ready();
    const suffix = crypto.randomUUID().slice(0, 8);
    const job = await svc.createJob({
      adminUserId: `pg-admin-${suffix}`,
      reportType: 'moderation',
      format: 'xlsx',
      locale: 'ar',
      period: { preset: '30d', compareMode: 'none' },
      confirmed: true,
    });
    await svc.flush();
    const svc2 = new AdminReportService(repo, dataDir, { db, persistence: 'postgres' });
    await svc2.ready();
    const listed = svc2.listJobs(`pg-admin-${suffix}`);
    assert.ok(listed.some((j) => j.id === job.id));
    await pool.end();
  });
});

describe('phase06d reports router auth shape', () => {
  test('router mounted without auth middleware returns non-admin behavior at app level', async () => {
    const { repo } = createFakeAiRepo();
    const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rpt-route-'));
    const svc = new AdminReportService(repo, dataDir);
    await svc.ready();
    const app = express();
    app.use(express.json());
    app.use('/api/v1/admin/reports', createAdminReportsRouter(svc));
    const server = app.listen(0);
    const port = (server.address() as { port: number }).port;
    const res = await fetch(`http://127.0.0.1:${port}/api/v1/admin/reports/capabilities`);
    server.close();
    assert.equal(res.status, 200);
  });
});
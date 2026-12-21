import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, test } from 'node:test';
import express from 'express';
import { createFakeAiRepo } from '../helpers/aiTestRepo';
import { AdminReportService, AdminReportServiceError } from '../../server/admin/reports/reportService';
import { createAdminReportsRouter } from '../../server/admin/reports/reportRoutes';
import { AdminReportScheduleService, AdminReportSchedulePersistenceError } from '../../server/admin/reports/reportScheduleService';
import { AdminReportScheduleWorker } from '../../server/admin/reports/reportScheduleWorker';
import { computeNextRunAt } from '../../server/admin/reports/reportScheduleRecurrence';
import { previewReportScheduleIntent } from '../../server/admin/reports/reportScheduleIntent';
import { loadReportSchedulerConfig } from '../../server/admin/reports/reportSchedulerConfig';
import { resolvePostgresConfigFromEnv } from '../../server/config';
import { createDb, createPgPool } from '../../server/db/client';

const pgCfg = resolvePostgresConfigFromEnv(process.env, false);
const pgAvailable = Boolean(pgCfg);

describe('phase06e schedule recurrence', () => {
  test('daily next run is after reference instant in Riyadh', () => {
    const after = new Date('2026-06-15T03:00:00.000Z');
    const next = computeNextRunAt({ kind: 'daily', runAtLocalTime: '06:00' }, after);
    assert.ok(next);
    assert.ok(next!.getTime() > after.getTime());
  });

  test('schedule intent requires confirmation fields', () => {
    const p = previewReportScheduleIntent({ reportType: 'executive', format: 'pdf', locale: 'ar' });
    assert.equal(p.valid, false);
    assert.ok(p.issues.includes('recurrence_required'));
    assert.equal(p.requiresConfirmation, true);
  });
});

describe('phase06e automated reporting service', () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'phase06e-rpt-'));

  test('scheduler worker disabled by default', () => {
    const prev = process.env.ADMIN_REPORT_SCHEDULER_ENABLED;
    delete process.env.ADMIN_REPORT_SCHEDULER_ENABLED;
    const cfg = loadReportSchedulerConfig(process.env);
    assert.equal(cfg.workerEnabled, false);
    if (prev) process.env.ADMIN_REPORT_SCHEDULER_ENABLED = prev;
  });

  test('create schedule and run-now reuses report engine', async () => {
    const { repo } = createFakeAiRepo();
    const reportSvc = new AdminReportService(repo, dataDir, { persistence: 'json' });
    await reportSvc.ready();
    const schedSvc = new AdminReportScheduleService(reportSvc, dataDir, { persistence: 'json' });
    await schedSvc.ready();
    const schedule = await schedSvc.create({
      adminUserId: 'admin-1',
      nameAr: 'تنفيذي أسبوعي',
      nameEn: 'Weekly executive',
      reportType: 'executive',
      format: 'pdf',
      locale: 'ar',
      recurrence: { kind: 'weekly', runAtLocalTime: '06:00', dayOfWeek: 0 },
      confirmed: true,
    });
    assert.ok(schedule.id.startsWith('sch_'));
    const result = await schedSvc.runNow('admin-1', schedule.id, true);
    assert.equal(result.skipped, false);
    if (!result.skipped) {
      assert.equal(result.job.status, 'ready');
      const notes = schedSvc.listNotifications('admin-1');
      assert.ok(notes.length >= 1);
    }
  });

  test('schedule mutations require confirmation', async () => {
    const { repo } = createFakeAiRepo();
    const reportSvc = new AdminReportService(repo, dataDir, { persistence: 'json' });
    const schedSvc = new AdminReportScheduleService(reportSvc, dataDir, { persistence: 'json' });
    await schedSvc.ready();
    await assert.rejects(
      () =>
        schedSvc.create({
          adminUserId: 'admin-2',
          nameAr: 'x',
          nameEn: 'x',
          reportType: 'financial',
          format: 'csv',
          locale: 'en',
          recurrence: { kind: 'daily', runAtLocalTime: '07:00' },
          confirmed: false,
        }),
      (e: unknown) => e instanceof AdminReportServiceError && e.code === 'schedule_confirmation_required'
    );
  });

  test('router exposes schedule endpoints', async () => {
    const { repo } = createFakeAiRepo();
    const reportSvc = new AdminReportService(repo, dataDir, { persistence: 'json' });
    await reportSvc.ready();
    const schedSvc = new AdminReportScheduleService(reportSvc, dataDir, { persistence: 'json' });
    await schedSvc.ready();
    const app = express();
    app.use(express.json());
    app.use((req, _res, next) => {
      (req as express.Request & { auth: unknown }).auth = {
        user: { id: 'admin-route' },
        session: { id: 's', userId: 'admin-route', createdAt: 1, lastSeenAt: 1, expiresAt: 9_999_999_999 },
        csrfToken: 'test',
      };
      next();
    });
    app.use('/api/v1/admin/reports', createAdminReportsRouter(reportSvc, schedSvc));
    const caps = await fetch('http://127.0.0.1:0/api/v1/admin/reports/capabilities').catch(() => null);
    void caps;
    const server = app.listen(0);
    const port = (server.address() as { port: number }).port;
    const base = `http://127.0.0.1:${port}/api/v1/admin/reports`;
    const list = await fetch(`${base}/schedules`);
    assert.equal(list.status, 200);
    const created = await fetch(`${base}/schedules`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nameAr: 'جدول',
        nameEn: 'Schedule',
        reportType: 'executive',
        format: 'pdf',
        locale: 'ar',
        recurrence: { kind: 'daily', runAtLocalTime: '06:00' },
        preset: '7d',
        confirmed: true,
      }),
    });
    assert.equal(created.status, 201);
    server.close();
  });

  test('worker tick processes due schedule with enabled config', async () => {
    const { repo } = createFakeAiRepo();
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'phase06e-worker-'));
    const reportSvc = new AdminReportService(repo, dir, { persistence: 'json' });
    const schedSvc = new AdminReportScheduleService(reportSvc, dir, { persistence: 'json' });
    await schedSvc.ready();
    const schedule = await schedSvc.create({
      adminUserId: 'admin-w',
      nameAr: 'فوري',
      nameEn: 'Due',
      reportType: 'executive',
      format: 'csv',
      locale: 'ar',
      recurrence: { kind: 'one_time', runAtIso: '2020-01-01T06:00:00+03:00' },
      confirmed: true,
    });
    const stored = schedSvc.storeRef.getSchedule(`admin-report:admin-w`, schedule.id)!;
    stored.nextRunAtIso = '2020-01-01T03:00:00.000Z';
    schedSvc.storeRef.saveSchedule(stored);
    const worker = new AdminReportScheduleWorker(
      schedSvc,
      { workerEnabled: true, tickMs: 1000, maxConcurrentExecutions: 2, timezone: 'Asia/Riyadh' },
      () => new Date('2026-01-01T12:00:00.000Z')
    );
    const tick = await worker.tick();
    assert.equal(tick.processed, 1);
  });
});

describe('phase06e postgres fail-closed schedules', () => {
  test('postgres without db throws at construction', () => {
    const { repo } = createFakeAiRepo();
    const reportSvc = new AdminReportService(repo, fs.mkdtempSync(path.join(os.tmpdir(), 'pg-fc-')), {
      persistence: 'json',
    });
    assert.throws(
      () => new AdminReportScheduleService(reportSvc, '/tmp', { persistence: 'postgres' }),
      (e: unknown) => e instanceof AdminReportSchedulePersistenceError
    );
  });

  test('persists schedule row on PG17', async () => {
    if (!pgAvailable) return;
    const pool = createPgPool(pgCfg!);
    const db = createDb(pool);
    const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'phase06e-pg-'));
    const { repo } = createFakeAiRepo();
    const reportSvc = new AdminReportService(repo, dataDir, { db, persistence: 'postgres' });
    await reportSvc.ready();
    const schedSvc = new AdminReportScheduleService(reportSvc, dataDir, { db, persistence: 'postgres' });
    await schedSvc.ready();
    const schedule = await schedSvc.create({
      adminUserId: 'pg-admin',
      nameAr: 'PG',
      nameEn: 'PG',
      reportType: 'financial',
      format: 'xlsx',
      locale: 'ar',
      recurrence: { kind: 'monthly', runAtLocalTime: '06:00', dayOfMonth: 1 },
      confirmed: true,
    });
    assert.ok(schedule.id);
    await schedSvc.flush();
    await pool.end();
  });
});
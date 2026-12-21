import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { previewReportIntent } from '../../server/admin/reports/reportIntent';
import { AdminReportService, AdminReportServiceError } from '../../server/admin/reports/reportService';
import { createFakeAiRepo } from '../helpers/aiTestRepo';
import { csvEscapeCell } from '../../server/admin/reports/reportFormulaSafe';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

describe('phase06da reports quality closure', () => {
  test('confirmed true does not bypass validation — invalid intent still rejected', () => {
    const preview = previewReportIntent({ reportType: 'executive', confirmed: true });
    assert.equal(preview.valid, false);
    assert.ok(preview.issues.length > 0);
  });

  test('createJob still requires confirmed flag even with valid body', async () => {
    const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), '06da-rpt-'));
    const { repo } = createFakeAiRepo();
    const svc = new AdminReportService(repo, dataDir, { persistence: 'json' });
    await svc.ready();
    await assert.rejects(
      () =>
        svc.createJob({
          adminUserId: 'admin-a',
          reportType: 'financial',
          format: 'csv',
          locale: 'ar',
          period: { preset: '7d', compareMode: 'none' },
          confirmed: false,
        }),
      (e: unknown) => e instanceof AdminReportServiceError && e.code === 'confirmation_required'
    );
  });

  test('csv formula injection neutralization', () => {
    assert.match(csvEscapeCell('=cmd'), /^"'=/);
  });
});
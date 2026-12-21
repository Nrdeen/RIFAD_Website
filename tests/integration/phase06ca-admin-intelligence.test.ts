import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createFakeAiRepo } from '../helpers/aiTestRepo';
import { buildAdminAnalyticsSnapshot } from '../../server/ai/admin/adminAnalytics';
import { executeAdminTool } from '../../server/ai/admin/adminTools';

const FIXTURE = JSON.parse(
  fs.readFileSync(
    path.join(path.dirname(fileURLToPath(import.meta.url)), '../fixtures/admin-financial-synthetic.json'),
    'utf8'
  )
);

describe('phase06ca admin intelligence', () => {
  test('metric catalog domains A–I are populated', async () => {
    const { repo } = createFakeAiRepo();
    const snap = await buildAdminAnalyticsSnapshot(repo, '30d');
    for (const id of ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I']) {
      assert.ok(snap.domains[id as keyof typeof snap.domains], `domain ${id}`);
      assert.ok(snap.domains[id as keyof typeof snap.domains].metrics.length > 0);
    }
    assert.equal(snap.period, '30d');
  });

  test('financial fixture tally matches fake repo commission tool', async () => {
    const { repo } = createFakeAiRepo();
    repo.getAdminCommissions = async () => ({
      records: FIXTURE.records.map((r: { status: string }) => ({ status: r.status })),
    });
    const toolOut = (await executeAdminTool(repo, 'getCommissionPipelineSummary', {}, undefined)) as {
      pendingReview: number;
      approved: number;
      rejected: number;
    };
    assert.equal(toolOut.pendingReview, FIXTURE.expectedTally.pendingReview);
    assert.equal(toolOut.approved, FIXTURE.expectedTally.approved);
    assert.equal(toolOut.rejected, FIXTURE.expectedTally.rejected);
    const snap = await buildAdminAnalyticsSnapshot(repo);
    assert.equal(snap.commissions.pendingReview, FIXTURE.expectedTally.pendingReview);
    assert.equal(snap.commissions.sampledTotal, FIXTURE.expectedTally.sampledTotal);
  });

  test('analytics endpoint security: validateAiInput rejects empty message', async () => {
    const { validateAiInput } = await import('../../server/ai/guardrails');
    const v = validateAiInput('   ', 4000);
    assert.equal(v.ok, false);
  });
});
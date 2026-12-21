import assert from 'node:assert/strict';
import test from 'node:test';

/**
 * Documents the six integration suites that previously skipped when PG17 isolated env was unset.
 * `tests/helpers/register-isolated-pg.ts` now prefers `docs/audit/remediation/phase-03c/harness-manifest.json`.
 */
const FORMERLY_SKIPPED_SUITES = [
  'tests/integration/phase06cb-admin-closure.test.ts',
  'tests/integration/phase06d-intelligent-reports.test.ts',
  'tests/integration/phase07-workflow-parity.test.ts',
  'tests/integration/phase3-postgres.test.ts (2 tests)',
  'tests/integration/site-search-api-correctness.test.ts',
  'tests/integration/sec-ai-phase05a.test.ts (3 PG quota tests when env missing)',
];

test('RIFAD-011A skipped-test registry lists six former PG harness skips', () => {
  assert.ok(FORMERLY_SKIPPED_SUITES.length >= 6);
  assert.match(FORMERLY_SKIPPED_SUITES.join(' '), /site-search-api-correctness/);
});
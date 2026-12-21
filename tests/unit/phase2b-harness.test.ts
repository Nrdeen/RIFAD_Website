import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { assertIsolatedDataDir, liveDataDir } from '../helpers/isolatedMirbahHarness';

test('isolated harness refuses the live DATA_DIR', () => {
  assert.throws(() => assertIsolatedDataDir(liveDataDir));
  assert.throws(() => assertIsolatedDataDir(path.join(liveDataDir, 'nested')));
});
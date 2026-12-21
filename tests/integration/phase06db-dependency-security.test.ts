import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

function installedVersion(pkg: string): string {
  return require(`${pkg}/package.json`).version as string;
}

function parseSemver(v: string): [number, number, number] {
  const m = v.match(/^(\d+)\.(\d+)\.(\d+)/);
  if (!m) throw new Error(`bad semver: ${v}`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

function assertGte(pkg: string, min: [number, number, number]) {
  const v = parseSemver(installedVersion(pkg));
  const ok =
    v[0] > min[0] ||
    (v[0] === min[0] && v[1] > min[1]) ||
    (v[0] === min[0] && v[1] === min[1] && v[2] >= min[2]);
  assert.ok(ok, `${pkg}@${installedVersion(pkg)} must be >= ${min.join('.')}`);
}

describe('phase06db dependency security remediation', () => {
  test('patched transitive versions are present in node_modules', () => {
    assertGte('unzipper', [0, 12, 5]);
    assertGte('uuid', [11, 1, 1]);
    assertGte('glob', [14, 0, 6]);
  });

  test('exceljs remains 4.x direct dependency', () => {
    const v = installedVersion('exceljs');
    assert.match(v, /^4\./);
  });

  test('xlsx package is not installed', () => {
    assert.throws(() => require.resolve('xlsx'), /Cannot find module/);
  });
});
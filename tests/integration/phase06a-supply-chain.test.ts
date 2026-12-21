import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const ROOT = path.resolve(import.meta.dirname, '../..');

test('root package.json must not list xlsx dependency', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as {
    dependencies?: Record<string, string>;
  };
  assert.equal(pkg.dependencies?.xlsx, undefined);
});

test('drizzle-kit is dev-only (OCI prod install must not need it)', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as {
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
  };
  assert.equal(pkg.dependencies?.['drizzle-kit'], undefined);
  assert.ok(pkg.devDependencies?.['drizzle-kit']);
});

test('root src/server/scripts have no xlsx import path', () => {
  const dirs = ['src', 'server', 'scripts'];
  const offenders: string[] = [];
  for (const dir of dirs) {
    const base = path.join(ROOT, dir);
    if (!fs.existsSync(base)) continue;
    for (const rel of walk(base)) {
      const text = fs.readFileSync(rel, 'utf8');
      if (/from\s+['"]xlsx['"]|require\(\s*['"]xlsx['"]\)/.test(text)) offenders.push(rel);
    }
  }
  assert.deepEqual(offenders, []);
});

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) out.push(...walk(p));
    else if (/\.(ts|tsx|mjs|js)$/.test(name)) out.push(p);
  }
  return out;
}
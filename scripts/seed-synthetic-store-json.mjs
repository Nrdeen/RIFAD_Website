#!/usr/bin/env node
/** Write a hydrate-safe minimal store.json for disposable PG migrate rehearsal. */
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = process.argv[2];
if (!out) {
  console.error('Usage: node scripts/seed-synthetic-store-json.mjs <output-store.json>');
  process.exit(2);
}
const core = path.join(ROOT, 'scripts', 'seed-synthetic-store-json-core.ts');
const r = spawnSync(process.execPath, ['--import', 'tsx', core, out], {
  cwd: ROOT,
  encoding: 'utf8',
  stdio: 'inherit',
});
process.exit(r.status ?? 1);
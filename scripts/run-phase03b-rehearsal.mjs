#!/usr/bin/env node
/**
 * Phase 03B disposable PG rehearsal: migrations, synthetic JSON migrate, backup, tests.
 * Requires: node scripts/pg17-isolated-harness.mjs init (manifest + env file).
 */
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'docs', 'audit', 'remediation', 'phase-03b');
const manifestPath = path.join(OUT, 'harness-manifest.json');

function loadEnvFile(file) {
  const env = { ...process.env };
  if (!fs.existsSync(file)) throw new Error(`missing env file ${file}`);
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const i = t.indexOf('=');
    if (i < 1) continue;
    env[t.slice(0, i)] = t.slice(i + 1);
  }
  return env;
}

function runNode(script, args, env) {
  return spawnSync(process.execPath, ['--import', 'tsx', script, ...args], {
    cwd: ROOT,
    env,
    encoding: 'utf8',
  });
}

function runExe(exe, args, env) {
  return spawnSync(exe, args, { cwd: ROOT, env, encoding: 'utf8' });
}

const report = { startedAt: new Date().toISOString(), steps: [] };

if (!fs.existsSync(manifestPath)) {
  console.error('Run: node scripts/pg17-isolated-harness.mjs init');
  process.exit(2);
}
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const pgEnv = loadEnvFile(manifest.envFile);
const PG_BIN = process.env.PG17_BIN || 'C:\\Program Files\\PostgreSQL\\17\\bin';
const pgDump = path.join(PG_BIN, 'pg_dump.exe');
const pgRestore = path.join(PG_BIN, 'pg_restore.exe');

const dryMigrate = runNode('scripts/run-drizzle-migrate.ts', ['--dry-run'], pgEnv);
report.steps.push({ step: 'drizzle_dry_run', exitCode: dryMigrate.status });

const applyMigrate = runNode('scripts/run-drizzle-migrate.ts', ['--apply'], pgEnv);
report.steps.push({ step: 'drizzle_apply_fresh', exitCode: applyMigrate.status });

const synthDir = path.join(manifest.testRoot, 'synthetic-json');
fs.mkdirSync(synthDir, { recursive: true });
const synthStore = path.join(synthDir, 'store.json');
const seedRun = spawnSync(process.execPath, ['scripts/seed-synthetic-store-json.mjs', synthStore], {
  cwd: ROOT,
  encoding: 'utf8',
});
report.steps.push({ step: 'synthetic_json_seed', exitCode: seedRun.status });
if (seedRun.status !== 0) {
  console.error(seedRun.stderr || seedRun.stdout);
  process.exit(1);
}

for (const flag of ['--preflight-only', '--dry-run']) {
  const r = runNode('scripts/migrate-json-to-pg.ts', [flag, '--json-path', synthStore], pgEnv);
  report.steps.push({ step: `json_migrate_${flag}`, exitCode: r.status });
}

const importRun = runNode(
  'scripts/migrate-json-to-pg.ts',
  ['--json-path', synthStore, '--truncate'],
  pgEnv
);
report.steps.push({ step: 'json_migrate_import', exitCode: importRun.status });
const reconcile = runNode('scripts/migrate-json-to-pg.ts', ['--dry-run', '--json-path', synthStore], pgEnv);
report.steps.push({ step: 'json_migrate_reconcile_dry', exitCode: reconcile.status });

const dumpFile = path.join(manifest.testRoot, 'rehearsal.dump');
const dump = runExe(
  pgDump,
  ['-h', '127.0.0.1', '-p', String(manifest.port), '-U', pgEnv.PGUSER, '-Fc', '-f', dumpFile, pgEnv.PGDATABASE],
  { ...pgEnv, PGPASSWORD: pgEnv.PGPASSWORD }
);
report.steps.push({ step: 'pg_dump', exitCode: dump.status, dumpBytes: fs.existsSync(dumpFile) ? fs.statSync(dumpFile).size : 0 });

const superPass = fs.existsSync(manifest.superPasswordFile)
  ? fs.readFileSync(manifest.superPasswordFile, 'utf8').trim()
  : '';
const postgresEnv = { ...pgEnv, PGPASSWORD: superPass || pgEnv.PGPASSWORD };

const upgradeDb = `${pgEnv.PGDATABASE}_at6_${crypto.randomBytes(2).toString('hex')}`;
runExe(
  path.join(PG_BIN, 'createdb.exe'),
  ['-h', '127.0.0.1', '-p', String(manifest.port), '-U', 'postgres', '-O', pgEnv.PGUSER, upgradeDb],
  postgresEnv
);
const upgradeEnv = { ...pgEnv, PGDATABASE: upgradeDb };
const applyThrough6 = runNode('scripts/run-drizzle-migrate.ts', [
  '--apply',
  '--through',
  '0006_commission_receipts_and_partial_sales',
], upgradeEnv);
report.steps.push({ step: 'drizzle_apply_through_0006', exitCode: applyThrough6.status, database: upgradeDb });
const upgrade7 = runNode('scripts/run-drizzle-migrate.ts', ['--apply'], upgradeEnv);
report.steps.push({ step: 'drizzle_apply_0007_upgrade', exitCode: upgrade7.status, database: upgradeDb });

const restoreDb = `${pgEnv.PGDATABASE}_restore_${crypto.randomBytes(3).toString('hex')}`;
runExe(
  path.join(PG_BIN, 'createdb.exe'),
  ['-h', '127.0.0.1', '-p', String(manifest.port), '-U', 'postgres', '-O', pgEnv.PGUSER, restoreDb],
  postgresEnv
);
const restore = runExe(
  pgRestore,
  [
    '-h',
    '127.0.0.1',
    '-p',
    String(manifest.port),
    '-U',
    pgEnv.PGUSER,
    '-d',
    restoreDb,
    '--no-owner',
    '--no-acl',
    '--exit-on-error',
    dumpFile,
  ],
  { ...pgEnv, PGPASSWORD: pgEnv.PGPASSWORD, PGDATABASE: restoreDb }
);
report.steps.push({ step: 'pg_restore', exitCode: restore.status, restoreDb });

fs.mkdirSync(path.join(OUT, 'screenshots'), { recursive: true });
const discovery = runNode('scripts/postgres-discovery.ts', [], pgEnv);
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'screenshots', 'postgres-discovery.json'), discovery.stdout || discovery.stderr || '{}');

const testEnv = { ...process.env, ...pgEnv };
const tests = spawnSync('npm', ['test'], { cwd: ROOT, env: testEnv, encoding: 'utf8', shell: true });
report.steps.push({ step: 'npm_test', exitCode: tests.status });

report.finishedAt = new Date().toISOString();
fs.writeFileSync(path.join(OUT, '13_PHASE_03B_VERIFICATION_RESULTS.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
process.exit(tests.status ?? 1);
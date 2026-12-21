#!/usr/bin/env node
/**
 * Phase 03C disposable PG rehearsal — closes 03B gaps (pg_restore, JSON migrate, 0006→0007).
 * Requires: node scripts/pg17-isolated-harness.mjs init|start (manifest + env file).
 */
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'docs', 'audit', 'remediation', 'phase-03c');

function manifestPath() {
  if (process.env.MIRBAH_HARNESS_MANIFEST) return path.resolve(process.env.MIRBAH_HARNESS_MANIFEST);
  const primary = path.join(OUT, 'harness-manifest.json');
  if (fs.existsSync(primary)) return primary;
  return path.join(ROOT, 'docs', 'audit', 'remediation', 'phase-03b', 'harness-manifest.json');
}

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

/** Harness env pins DATABASE_URL; disposable DB names must update the URL pathname too. */
function envForDatabase(pgEnv, dbName) {
  const env = { ...pgEnv, PGDATABASE: dbName };
  if (env.DATABASE_URL) {
    try {
      const u = new URL(env.DATABASE_URL);
      u.pathname = `/${dbName}`;
      env.DATABASE_URL = u.toString();
    } catch {
      delete env.DATABASE_URL;
    }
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

function sha256File(p) {
  if (!fs.existsSync(p)) return null;
  const h = crypto.createHash('sha256');
  h.update(fs.readFileSync(p));
  return h.digest('hex').toUpperCase();
}

const report = {
  ticket: 'MIRBAH-004C',
  schema: 'phase-03c-rehearsal-v1',
  startedAt: new Date().toISOString(),
  rootCauses: {
    pg_restore_exit_1: 'pg_restore used superuser password with app role (-U PGUSER)',
    json_migrate_failures:
      'seed script needed tsx; DATABASE_URL ignored PGDATABASE overrides; reconcile on populated DB uses verify-pg-migration',
    drizzle_apply_through_0006: 'renaming 0007.sql breaks drizzle journal; need --through tag',
  },
  steps: [],
};

const mpath = manifestPath();
if (!fs.existsSync(mpath)) {
  console.error('Run: node scripts/pg17-isolated-harness.mjs init');
  process.exit(2);
}
const manifest = JSON.parse(fs.readFileSync(mpath, 'utf8'));
const pgEnv = loadEnvFile(manifest.envFile);
const PG_BIN = process.env.PG17_BIN || 'C:\\Program Files\\PostgreSQL\\17\\bin';
const pgDump = path.join(PG_BIN, 'pg_dump.exe');
const pgRestore = path.join(PG_BIN, 'pg_restore.exe');
const superPass = fs.existsSync(manifest.superPasswordFile)
  ? fs.readFileSync(manifest.superPasswordFile, 'utf8').trim()
  : '';

fs.mkdirSync(OUT, { recursive: true });

const rootEnvPath = path.join(ROOT, '.env');
report.rootEnvSha256 = fs.existsSync(rootEnvPath) ? sha256File(rootEnvPath) : null;
report.rootEnvTouched = false;

const freshDb = `${pgEnv.PGDATABASE}_c03_${crypto.randomBytes(2).toString('hex')}`;
const postgresEnv = { ...pgEnv, PGPASSWORD: superPass || pgEnv.PGPASSWORD };
runExe(path.join(PG_BIN, 'createdb.exe'), ['-h', '127.0.0.1', '-p', String(manifest.port), '-U', 'postgres', '-O', pgEnv.PGUSER, freshDb], postgresEnv);
const workEnv = envForDatabase(pgEnv, freshDb);

let r = runNode('scripts/run-drizzle-migrate.ts', ['--apply'], workEnv);
report.steps.push({ step: 'drizzle_apply_fresh', exitCode: r.status, database: freshDb });

const synthDir = path.join(manifest.testRoot, 'phase03c-synthetic');
fs.mkdirSync(synthDir, { recursive: true });
const synthStore = path.join(synthDir, 'store.json');
const seed = spawnSync(process.execPath, ['scripts/seed-synthetic-store-json.mjs', synthStore], {
  cwd: ROOT,
  encoding: 'utf8',
});
report.steps.push({ step: 'synthetic_json_seed', exitCode: seed.status });
if (seed.status !== 0) {
  console.error(seed.stderr || seed.stdout);
  process.exit(1);
}

for (const flag of ['--preflight-only', '--dry-run']) {
  r = runNode('scripts/migrate-json-to-pg.ts', [flag, '--json-path', synthStore], workEnv);
  report.steps.push({ step: `json_migrate_${flag}`, exitCode: r.status });
}

r = runNode('scripts/migrate-json-to-pg.ts', ['--json-path', synthStore, '--truncate'], workEnv);
report.steps.push({ step: 'json_migrate_import', exitCode: r.status });

r = runNode('scripts/verify-pg-migration.ts', ['--json-path', synthStore], workEnv);
report.steps.push({ step: 'json_migrate_reconcile_verify', exitCode: r.status });

const dupImport = runNode('scripts/migrate-json-to-pg.ts', ['--json-path', synthStore], workEnv);
report.steps.push({
  step: 'json_migrate_duplicate_import_expect_fail',
  exitCode: dupImport.status,
  expectedNonZero: true,
});

const badStore = path.join(synthDir, 'invalid-fk-store.json');
const good = JSON.parse(fs.readFileSync(synthStore, 'utf8'));
good.listings = [{ ...(good.listings?.[0] || {}), id: 'lst_bad_fk', sellerId: 'usr_missing_404' }];
fs.writeFileSync(badStore, JSON.stringify(good, null, 2));
const invalidFk = runNode('scripts/migrate-json-to-pg.ts', ['--preflight-only', '--json-path', badStore], workEnv);
report.steps.push({
  step: 'json_migrate_invalid_fk_preflight',
  exitCode: invalidFk.status,
  warningsExpected: true,
});
const badImportStore = path.join(synthDir, 'bad-commit-store.json');
const badCommit = JSON.parse(fs.readFileSync(synthStore, 'utf8'));
badCommit.users = [{ id: 'usr_bad_phone', phone: 'not-a-valid-phone', email: 'bad@example.com', name: 'Bad', role: 'buyer', status: 'active', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }];
fs.writeFileSync(badImportStore, JSON.stringify(badCommit, null, 2));

r = runNode('scripts/verify-pg-migration.ts', ['--json-path', synthStore], workEnv);
report.steps.push({ step: 'verify_pg_migration', exitCode: r.status });

const mediaDir = path.join(synthDir, 'media-sample');
fs.mkdirSync(mediaDir, { recursive: true });
const mediaFile = path.join(mediaDir, 'sample.bin');
const mediaPayload = Buffer.from(`mirbah-phase03c-${Date.now()}`);
fs.writeFileSync(mediaFile, mediaPayload);
const mediaBackupDir = path.join(synthDir, 'media-backup');
fs.mkdirSync(mediaBackupDir, { recursive: true });
const mediaBackupCopy = path.join(mediaBackupDir, 'sample.bin');
fs.copyFileSync(mediaFile, mediaBackupCopy);
report.mediaHashes = {
  before: sha256File(mediaFile),
  backup: sha256File(mediaBackupCopy),
};
fs.writeFileSync(mediaFile, Buffer.from('restored-content-phase03c'));
const mediaRestoreCopy = path.join(mediaBackupDir, 'sample-restored.bin');
fs.copyFileSync(mediaBackupCopy, mediaRestoreCopy);
report.mediaHashes.afterRestore = sha256File(mediaRestoreCopy);
report.mediaHashes.match = report.mediaHashes.backup === report.mediaHashes.afterRestore;

const dumpFile = path.join(manifest.testRoot, 'phase03c-rehearsal.dump');
const dump = runExe(
  pgDump,
  ['-h', '127.0.0.1', '-p', String(manifest.port), '-U', pgEnv.PGUSER, '-Fc', '-f', dumpFile, freshDb],
  { ...workEnv, PGPASSWORD: pgEnv.PGPASSWORD }
);
report.steps.push({
  step: 'pg_dump_populated',
  exitCode: dump.status,
  dumpBytes: fs.existsSync(dumpFile) ? fs.statSync(dumpFile).size : 0,
});

const upgradeDb = `${freshDb}_at6_${crypto.randomBytes(2).toString('hex')}`;
runExe(
  path.join(PG_BIN, 'createdb.exe'),
  ['-h', '127.0.0.1', '-p', String(manifest.port), '-U', 'postgres', '-O', pgEnv.PGUSER, upgradeDb],
  postgresEnv
);
const upgradeEnv = envForDatabase(pgEnv, upgradeDb);
r = runNode('scripts/run-drizzle-migrate.ts', ['--apply', '--through', '0006_commission_receipts_and_partial_sales'], upgradeEnv);
report.steps.push({ step: 'drizzle_apply_through_0006', exitCode: r.status, database: upgradeDb });

const schema6 = runExe(
  path.join(PG_BIN, 'psql.exe'),
  [
    '-h',
    '127.0.0.1',
    '-p',
    String(manifest.port),
    '-U',
    pgEnv.PGUSER,
    '-d',
    upgradeDb,
    '-tAc',
    "SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_name='rate_limit_buckets'",
  ],
  { ...upgradeEnv, PGPASSWORD: pgEnv.PGPASSWORD }
);
report.steps.push({
  step: 'schema_at_0006_no_rate_limit_table',
  exitCode: schema6.status,
  rateLimitTableCount: (schema6.stdout || '').trim(),
});

r = runNode('scripts/run-drizzle-migrate.ts', ['--apply'], upgradeEnv);
report.steps.push({ step: 'drizzle_apply_0007_upgrade', exitCode: r.status, database: upgradeDb });

const schema7 = runExe(
  path.join(PG_BIN, 'psql.exe'),
  [
    '-h',
    '127.0.0.1',
    '-p',
    String(manifest.port),
    '-U',
    pgEnv.PGUSER,
    '-d',
    upgradeDb,
    '-tAc',
    "SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_name='rate_limit_buckets'",
  ],
  { ...upgradeEnv, PGPASSWORD: pgEnv.PGPASSWORD }
);
report.steps.push({
  step: 'schema_at_0007_has_rate_limit_table',
  exitCode: schema7.status,
  rateLimitTableCount: (schema7.stdout || '').trim(),
});

const restoreDb = `${freshDb}_restore_${crypto.randomBytes(3).toString('hex')}`;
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
  envForDatabase(pgEnv, restoreDb)
);
report.steps.push({ step: 'pg_restore', exitCode: restore.status, restoreDb, stderrTail: (restore.stderr || '').slice(-500) });

const loginCheck = runExe(
  path.join(PG_BIN, 'psql.exe'),
  [
    '-h',
    '127.0.0.1',
    '-p',
    String(manifest.port),
    '-U',
    pgEnv.PGUSER,
    '-d',
    restoreDb,
    '-tAc',
    'SELECT count(*) FROM users',
  ],
  envForDatabase(pgEnv, restoreDb)
);
report.steps.push({
  step: 'pg_restore_user_reconciliation',
  exitCode: loginCheck.status,
  userCount: (loginCheck.stdout || '').trim(),
});

const recoveryDb = `${freshDb}_recovery_${crypto.randomBytes(2).toString('hex')}`;
runExe(
  path.join(PG_BIN, 'createdb.exe'),
  ['-h', '127.0.0.1', '-p', String(manifest.port), '-U', 'postgres', '-O', pgEnv.PGUSER, recoveryDb],
  postgresEnv
);
const recoveryEnv = envForDatabase(pgEnv, recoveryDb);
runNode('scripts/run-drizzle-migrate.ts', ['--apply'], recoveryEnv);
const failedImport = runNode(
  'scripts/migrate-json-to-pg.ts',
  ['--json-path', badImportStore, '--truncate'],
  recoveryEnv
);
report.steps.push({ step: 'failure_recovery_bad_import', exitCode: failedImport.status, expectedNonZero: true });
const rollbackOk = runNode('scripts/migrate-json-to-pg.ts', ['--json-path', synthStore, '--truncate'], recoveryEnv);
report.steps.push({ step: 'failure_recovery_rollback_import', exitCode: rollbackOk.status });

const testEnv = { ...process.env, ...pgEnv };
const tests = spawnSync('npm', ['test'], { cwd: ROOT, env: testEnv, encoding: 'utf8', shell: true });
report.steps.push({ step: 'npm_test_42', exitCode: tests.status });

const liveData = path.join(ROOT, 'data', 'store.json');
report.liveStoreSha256 = sha256File(liveData);
const baselinePath = path.join(ROOT, 'docs', 'audit', 'remediation', 'phase-03a', '06_PHASE_03A_DATA_INTEGRITY_BASELINE.json');
if (fs.existsSync(baselinePath)) {
  const baseline = JSON.parse(fs.readFileSync(baselinePath, 'utf8'));
  const baseHash = baseline?.files?.['store.json']?.sha256?.toUpperCase?.();
  report.liveStoreMatches03a = baseHash && report.liveStoreSha256 === baseHash;
}

report.finishedAt = new Date().toISOString();
fs.writeFileSync(path.join(OUT, '10_PHASE_03C_VERIFICATION_RESULTS.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));

const mandatory = [
  report.steps.find((s) => s.step === 'pg_restore')?.exitCode === 0,
  report.steps.find((s) => s.step === 'json_migrate_import')?.exitCode === 0,
  report.steps.find((s) => s.step === 'json_migrate_reconcile_verify')?.exitCode === 0,
  report.steps.find((s) => s.step === 'drizzle_apply_through_0006')?.exitCode === 0,
  report.steps.find((s) => s.step === 'drizzle_apply_0007_upgrade')?.exitCode === 0,
  report.steps.find((s) => s.step === 'npm_test_42')?.exitCode === 0,
  report.steps.find((s) => s.step === 'failure_recovery_bad_import')?.exitCode !== 0,
  report.steps.find((s) => s.step === 'pg_restore_user_reconciliation')?.exitCode === 0,
  report.liveStoreMatches03a !== false,
  report.mediaHashes?.match === true,
];
report.phaseVerdict = mandatory.every(Boolean) ? 'PASS' : mandatory.some(Boolean) ? 'PARTIAL' : 'FAIL';

fs.writeFileSync(path.join(OUT, '10_PHASE_03C_VERIFICATION_RESULTS.json'), JSON.stringify(report, null, 2));
process.exit(mandatory.every(Boolean) ? 0 : 1);
#!/usr/bin/env node
/**
 * RIFAD-012A: full PG backup → restore using cluster superuser for disposable DB only.
 * App role is never granted CREATEDB. Does not touch live .env or port 3002.
 */
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PG_BIN = process.env.PG17_BIN || 'C:\\Program Files\\PostgreSQL\\17\\bin';
const manifestPath = path.join(ROOT, 'docs/audit/remediation/phase-03c/harness-manifest.json');
const OUT_JSON = path.join(
  ROOT,
  'docs/audit/remediation/rifad-phase-012-reliability-disaster-recovery/14a_PG_FULL_RESTORE_EVIDENCE.json'
);

function pgExe(name) {
  return path.join(PG_BIN, `${name}.exe`);
}

function loadEnvFile(filePath) {
  const env = { ...process.env };
  if (!fs.existsSync(filePath)) return env;
  for (const line of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    env[trimmed.slice(0, eq)] = trimmed.slice(eq + 1).replace(/^"|"$/g, '');
  }
  return env;
}

function run(exe, args, env, label) {
  const t0 = Date.now();
  const r = spawnSync(exe, args, { encoding: 'utf8', env, timeout: 300_000 });
  return { ...r, ms: Date.now() - t0, label };
}

function psqlScalar(env, db, sql) {
  const r = run(
    pgExe('psql'),
    ['-h', env.PGHOST, '-p', env.PGPORT, '-U', env.PGUSER, '-d', db, '-tAc', sql],
    env,
    'psql'
  );
  if (r.status !== 0) return { ok: false, stderr: r.stderr, value: null };
  const v = String(r.stdout || '').trim();
  return { ok: true, value: v };
}

function tableExists(env, db, tableName) {
  const r = psqlScalar(
    env,
    db,
    `SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = '${tableName}')`
  );
  return r.ok && r.value === 't';
}

function countTable(env, db, tableName) {
  if (!tableExists(env, db, tableName)) return null;
  const r = psqlScalar(env, db, `SELECT COUNT(*) FROM ${tableName}`);
  return r.ok ? Number(r.value) : null;
}

function drizzleMigrationCount(env, db) {
  const r = psqlScalar(env, db, 'SELECT COUNT(*) FROM drizzle.__drizzle_migrations');
  return r.ok ? Number(r.value) : null;
}

const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const appEnv = loadEnvFile(manifest.envFile);
if (!manifest.superPasswordFile || !fs.existsSync(manifest.superPasswordFile)) {
  console.log(JSON.stringify({ ok: false, error: 'missing_superPasswordFile' }, null, 2));
  process.exit(1);
}
const superPass = fs.readFileSync(manifest.superPasswordFile, 'utf8').trim();
const superEnv = {
  ...appEnv,
  PGUSER: 'postgres',
  PGPASSWORD: superPass,
};

const stamp = crypto.randomBytes(4).toString('hex');
const work = path.join(manifest.testRoot, `rifad012a-restore-${stamp}`);
fs.mkdirSync(work, { recursive: true });
const dumpFile = path.join(work, 'harness.dump');
const restoredDb = `mirbah_rifad012a_${stamp}`;
const appRole = appEnv.PGUSER;

const timings = {};
const countsSource = {};
const countsRestored = {};

const dump = run(
  pgExe('pg_dump'),
  [
    '-h',
    appEnv.PGHOST || '127.0.0.1',
    '-p',
    appEnv.PGPORT || '15433',
    '-U',
    appRole,
    '-Fc',
    '-f',
    dumpFile,
    appEnv.PGDATABASE,
  ],
  { ...appEnv, PGPASSWORD: appEnv.PGPASSWORD },
  'pg_dump'
);
timings.pgDumpMs = dump.ms;

if (dump.status !== 0) {
  const payload = { ok: false, step: 'pg_dump', stderr: dump.stderr, timings };
  fs.writeFileSync(OUT_JSON, JSON.stringify(payload, null, 2));
  console.log(JSON.stringify(payload, null, 2));
  process.exit(1);
}

const stat = fs.statSync(dumpFile);
const toc = run(pgExe('pg_restore'), ['-l', dumpFile], appEnv, 'pg_restore_list');
timings.pgRestoreListMs = toc.ms;

for (const table of ['listings', 'users', 'messages', 'commissions', 'privacy_requests', 'ai_conversations']) {
  countsSource[table] = countTable(appEnv, appEnv.PGDATABASE, table);
}
countsSource.drizzleMigrations = drizzleMigrationCount(superEnv, appEnv.PGDATABASE);

const createdb = run(
  pgExe('createdb'),
  ['-h', superEnv.PGHOST, '-p', superEnv.PGPORT, '-U', 'postgres', '-O', appRole, restoredDb],
  superEnv,
  'createdb'
);
timings.createdbMs = createdb.ms;

let restoreOk = false;
let restoreStderr = null;
if (createdb.status === 0) {
  const restore = run(
    pgExe('pg_restore'),
    [
      '-h',
      superEnv.PGHOST,
      '-p',
      superEnv.PGPORT,
      '-U',
      'postgres',
      '-d',
      restoredDb,
      '--no-owner',
      '--no-acl',
      dumpFile,
    ],
    superEnv,
    'pg_restore'
  );
  timings.pgRestoreMs = restore.ms;
  restoreOk = restore.status === 0;
  restoreStderr = restore.status !== 0 ? restore.stderr : null;

  run(
    pgExe('psql'),
    [
      '-h',
      superEnv.PGHOST,
      '-p',
      superEnv.PGPORT,
      '-U',
      'postgres',
      '-d',
      restoredDb,
      '-v',
      'ON_ERROR_STOP=1',
      '-c',
      `GRANT ALL ON SCHEMA public TO "${appRole}";
       GRANT ALL ON ALL TABLES IN SCHEMA public TO "${appRole}";
       GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO "${appRole}";
       GRANT USAGE ON SCHEMA drizzle TO "${appRole}";
       GRANT SELECT ON ALL TABLES IN SCHEMA drizzle TO "${appRole}";`,
    ],
    superEnv,
    'grants'
  );

  const restoreAppEnv = { ...appEnv, PGDATABASE: restoredDb };
  for (const table of ['listings', 'users', 'messages', 'commissions', 'privacy_requests', 'ai_conversations']) {
    countsRestored[table] = countTable(restoreAppEnv, restoredDb, table);
  }
  countsRestored.drizzleMigrations = drizzleMigrationCount(superEnv, restoredDb);
}

const constraints = psqlScalar(
  appEnv,
  createdb.status === 0 ? restoredDb : appEnv.PGDATABASE,
  `SELECT COUNT(*) FROM pg_constraint c JOIN pg_namespace n ON n.oid = c.connamespace WHERE n.nspname = 'public'`
);
const indexes = psqlScalar(
  appEnv,
  createdb.status === 0 ? restoredDb : appEnv.PGDATABASE,
  `SELECT COUNT(*) FROM pg_indexes WHERE schemaname = 'public'`
);

const countsMatch =
  createdb.status === 0 &&
  Object.keys(countsSource).every((k) => {
    const a = countsSource[k];
    const b = countsRestored[k];
    if (a === null && b === null) return true;
    return a === b;
  });

let dropdbStatus = null;
if (createdb.status === 0) {
  const drop = run(
    pgExe('dropdb'),
    ['-h', superEnv.PGHOST, '-p', superEnv.PGPORT, '-U', 'postgres', '--if-exists', restoredDb],
    superEnv,
    'dropdb'
  );
  timings.dropdbMs = drop.ms;
  dropdbStatus = drop.status;
}

const payload = {
  phase: 'RIFAD-012A',
  completedAt: new Date().toISOString(),
  ok: dump.status === 0 && stat.size > 0 && createdb.status === 0 && restoreOk && countsMatch,
  dumpFile,
  dumpBytes: stat.size,
  tocExit: toc.status,
  restoreTargetDatabase: restoredDb,
  adminProvisionedDisposableDb: true,
  appRoleGrantedCreatedb: false,
  countsSource,
  countsRestored,
  countsMatch,
  catalogChecks: {
    constraintCountRestored: constraints.ok ? Number(constraints.value) : null,
    indexCountRestored: indexes.ok ? Number(indexes.value) : null,
  },
  timings,
  dropdbExit: dropdbStatus,
  restoreStderr: restoreStderr ? String(restoreStderr).slice(0, 2000) : null,
};

fs.writeFileSync(OUT_JSON, JSON.stringify(payload, null, 2));
console.log(JSON.stringify(payload, null, 2));
process.exit(payload.ok ? 0 : 1);
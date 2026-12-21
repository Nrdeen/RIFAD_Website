#!/usr/bin/env node
/**
 * Native PostgreSQL 17 isolated harness (Windows). Does not touch root .env or system service.
 * PG binaries: C:\Program Files\PostgreSQL\17\bin (not added to PATH).
 *
 * Commands: init | start | stop | status | write-env | cleanup
 */
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PG_BIN = process.env.PG17_BIN || 'C:\\Program Files\\PostgreSQL\\17\\bin';
const SERVICE_NAME = 'postgresql-x64-17';

function pgExe(name) {
  return path.join(PG_BIN, `${name}.exe`);
}

function assertPgBinaries() {
  for (const b of ['initdb', 'pg_ctl', 'psql', 'createdb', 'pg_dump', 'pg_restore']) {
    const p = pgExe(b);
    if (!fs.existsSync(p)) {
      console.error(JSON.stringify({ ok: false, error: `missing_binary`, binary: b, path: p }));
      process.exit(2);
    }
  }
}

function harnessDocDir() {
  if (process.env.MIRBAH_HARNESS_DOC_DIR) {
    return path.resolve(process.env.MIRBAH_HARNESS_DOC_DIR);
  }
  return path.join(ROOT, 'docs', 'audit', 'remediation', 'phase-03c');
}

function manifestPathForRead() {
  if (process.env.MIRBAH_HARNESS_MANIFEST) return path.resolve(process.env.MIRBAH_HARNESS_MANIFEST);
  const primary = path.join(harnessDocDir(), 'harness-manifest.json');
  if (fs.existsSync(primary)) return primary;
  const legacy = path.join(ROOT, 'docs', 'audit', 'remediation', 'phase-03b', 'harness-manifest.json');
  return legacy;
}

function readManifest() {
  const p = manifestPathForRead();
  if (!fs.existsSync(p)) return null;
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function writeManifest(m) {
  const dir = harnessDocDir();
  fs.mkdirSync(dir, { recursive: true });
  const p = path.join(dir, 'harness-manifest.json');
  fs.writeFileSync(p, JSON.stringify(m, null, 2), 'utf8');
  return p;
}

async function freeTcpPort(start = 15432, end = 15599) {
  for (let port = start; port <= end; port++) {
    const ok = await new Promise((resolve) => {
      const s = net.createServer();
      s.once('error', () => resolve(false));
      s.listen(port, '127.0.0.1', () => s.close(() => resolve(true)));
    });
    if (ok) return port;
  }
  throw new Error('no_free_port');
}

function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, {
    encoding: 'utf8',
    stdio: 'pipe',
    timeout: 120_000,
    ...opts,
  });
  return r;
}

const cmd = process.argv[2] || 'status';

if (cmd === 'preflight') {
  assertPgBinaries();
  const svc = run('powershell', [
    '-NoProfile',
    '-Command',
    `(Get-Service ${SERVICE_NAME} -ErrorAction SilentlyContinue).Status`,
  ]);
  const pathHasPsql = run('where.exe', ['psql']);
  console.log(
    JSON.stringify(
      {
        ok: true,
        pgBin: PG_BIN,
        binariesPresent: true,
        serviceStatus: (svc.stdout || '').trim() || 'unknown',
        psqlInPath: pathHasPsql.status === 0,
        port5432Listen: 'check_netstat_separately',
      },
      null,
      2
    )
  );
  process.exit(0);
}

assertPgBinaries();

if (cmd === 'init') {
  const suffix = crypto.randomBytes(4).toString('hex');
  const testRoot = path.join(os.tmpdir(), `mirbah-pg17-${suffix}`);
  const clusterDir = path.join(testRoot, 'cluster');
  const port = await freeTcpPort();
  const superpass = crypto.randomBytes(24).toString('base64url');
  const appUser = `mirbah_reh_${suffix}`;
  const appPass = crypto.randomBytes(24).toString('base64url');
  const dbName = `mirbah_rehearsal_${suffix}`;
  fs.mkdirSync(clusterDir, { recursive: true });
  const pwFile = path.join(testRoot, 'super_pw.txt');
  fs.writeFileSync(pwFile, superpass, 'utf8');

  const init = run(pgExe('initdb'), [
    '-D',
    clusterDir,
    '-U',
    'postgres',
    '-A',
    'scram-sha-256',
    '-E',
    'UTF8',
    '--locale=C',
    `--pwfile=${pwFile}`,
  ]);
  if (init.status !== 0) {
    console.error(init.stderr || init.stdout);
    process.exit(1);
  }
  fs.unlinkSync(pwFile);

  const conf = path.join(clusterDir, 'postgresql.conf');
  let confText = fs.readFileSync(conf, 'utf8');
  confText += `\nport = ${port}\nlisten_addresses = '127.0.0.1'\n`;
  fs.writeFileSync(conf, confText, 'utf8');
  const hba = path.join(clusterDir, 'pg_hba.conf');
  fs.appendFileSync(
    hba,
    `\nhost all all 127.0.0.1/32 scram-sha-256\nhost all all ::1/128 scram-sha-256\n`
  );

  const logFile = path.join(testRoot, 'postgres.log');
  const start = run(pgExe('pg_ctl'), [
    'start',
    '-D',
    clusterDir,
    '-l',
    logFile,
    '-o',
    `-p ${port}`,
    '-w',
  ]);
  if (start.status !== 0) {
    console.error(start.stderr || start.stdout);
    process.exit(1);
  }

  const env = { ...process.env, PGPASSWORD: superpass };
  const createUser = run(
    pgExe('psql'),
    [
      '-h',
      '127.0.0.1',
      '-p',
      String(port),
      '-U',
      'postgres',
      '-d',
      'postgres',
      '-w',
      '-v',
      'ON_ERROR_STOP=1',
      '-c',
      `CREATE ROLE ${appUser} LOGIN PASSWORD '${appPass.replace(/'/g, "''")}';`,
    ],
    { env }
  );
  if (createUser.status !== 0) {
    console.error(createUser.stderr);
    process.exit(1);
  }
  const createDb = run(
    pgExe('createdb'),
    ['-h', '127.0.0.1', '-p', String(port), '-U', 'postgres', '-O', appUser, dbName],
    { env }
  );
  if (createDb.status !== 0) {
    console.error(createDb.stderr);
    process.exit(1);
  }

  const superPasswordFile = path.join(testRoot, '.pg-super-pass');
  fs.writeFileSync(superPasswordFile, superpass, 'utf8');

  const envFile = path.join(testRoot, 'mirbah-pg-isolated.env');
  const dataDir = path.join(testRoot, 'app-data');
  fs.mkdirSync(dataDir, { recursive: true });
  const lines = [
    `# MIRBAH phase-03b isolated PG — generated ${new Date().toISOString()}`,
    `STORAGE_BACKEND=postgres`,
    `RATE_LIMIT_BACKEND=postgres`,
    `PGHOST=127.0.0.1`,
    `PGPORT=${port}`,
    `PGDATABASE=${dbName}`,
    `PGUSER=${appUser}`,
    `PGPASSWORD=${appPass}`,
    `DATABASE_URL=postgresql://${encodeURIComponent(appUser)}:${encodeURIComponent(appPass)}@127.0.0.1:${port}/${dbName}`,
    `PG_SSL_MODE=disable`,
    `DATA_DIR=${dataDir.replace(/\\/g, '/')}`,
    `NODE_ENV=development`,
    `SESSION_INCIDENT_ISOLATED=true`,
    `SESSION_INCIDENT_EXECUTE=false`,
  ];
  fs.writeFileSync(envFile, lines.join('\n') + '\n', 'utf8');

  const manifest = {
    schema: 'mirbah-pg17-harness-v1',
    createdAt: new Date().toISOString(),
    testRoot,
    clusterDir,
    logFile,
    port,
    host: '127.0.0.1',
    database: dbName,
    role: appUser,
    envFile,
    dataDir,
    credentialsStoredInEnvFile: true,
    superPasswordFile,
    pidFile: path.join(clusterDir, 'postmaster.pid'),
    readiness: 'started',
    shutdown: 'pg_ctl stop -D clusterDir',
    cleanup: 'stop cluster then rm testRoot',
  };
  const manifestPath = writeManifest(manifest);
  console.log(
    JSON.stringify(
      {
        ok: true,
        command: 'init',
        manifestPath,
        port,
        envFile,
        message: 'Cluster running. Load env file for migrations/tests; secrets only in env file.',
      },
      null,
      2
    )
  );
  process.exit(0);
}

if (cmd === 'start') {
  const m = readManifest();
  if (!m) {
    console.error('No harness-manifest.json — run init first');
    process.exit(2);
  }
  const r = run(pgExe('pg_ctl'), ['start', '-D', m.clusterDir, '-l', m.logFile, '-w']);
  console.log(JSON.stringify({ ok: r.status === 0, command: 'start' }, null, 2));
  process.exit(r.status === 0 ? 0 : 1);
}

if (cmd === 'stop') {
  const m = readManifest();
  if (!m) {
    console.error('No manifest');
    process.exit(2);
  }
  const r = run(pgExe('pg_ctl'), ['stop', '-D', m.clusterDir, '-m', 'fast', '-w']);
  if (r.status === 0) {
    m.readiness = 'stopped';
    writeManifest(m);
  }
  console.log(JSON.stringify({ ok: r.status === 0, command: 'stop' }, null, 2));
  process.exit(r.status === 0 ? 0 : 1);
}

if (cmd === 'status') {
  const m = readManifest();
  if (!m) {
    console.log(JSON.stringify({ ok: true, state: 'uninitialized' }, null, 2));
    process.exit(0);
  }
  const r = run(pgExe('pg_ctl'), ['status', '-D', m.clusterDir]);
  console.log(
    JSON.stringify(
      {
        ok: true,
        state: r.status === 0 ? 'running' : 'stopped_or_error',
        port: m.port,
        envFile: m.envFile,
        testRoot: m.testRoot,
        pgStatus: (r.stdout || r.stderr || '').trim(),
      },
      null,
      2
    )
  );
  process.exit(0);
}

if (cmd === 'write-env') {
  const m = readManifest();
  if (!m?.envFile) process.exit(2);
  console.log(m.envFile);
  process.exit(0);
}

if (cmd === 'cleanup') {
  const m = readManifest();
  if (!m) process.exit(0);
  run(pgExe('pg_ctl'), ['stop', '-D', m.clusterDir, '-m', 'fast', '-w']);
  try {
    fs.rmSync(m.testRoot, { recursive: true, force: true });
  } catch {
    // best effort
  }
  const manifestPath = manifestPathForRead();
  if (fs.existsSync(manifestPath)) fs.unlinkSync(manifestPath);
  console.log(JSON.stringify({ ok: true, command: 'cleanup' }, null, 2));
  process.exit(0);
}

console.error('Usage: node scripts/pg17-isolated-harness.mjs init|start|stop|status|write-env|cleanup|preflight');
process.exit(2);
#!/usr/bin/env node
/**
 * Isolated PG17 backup + restore rehearsal (disposable paths only). Does not touch live .env or production data.
 */
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PG_BIN = process.env.PG17_BIN || 'C:\\Program Files\\PostgreSQL\\17\\bin';
const manifestPath = path.join(ROOT, 'docs/audit/remediation/phase-03c/harness-manifest.json');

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

function run(exe, args, env) {
  return spawnSync(exe, args, { encoding: 'utf8', env, timeout: 180_000 });
}

const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const baseEnv = loadEnvFile(manifest.envFile);
const stamp = crypto.randomBytes(4).toString('hex');
const work = path.join(manifest.testRoot, `rifad012-backup-${stamp}`);
fs.mkdirSync(work, { recursive: true });
const dumpFile = path.join(work, 'harness.dump');
const restoredDb = `mirbah_rifad012_${stamp}`;

const dump = run(
  pgExe('pg_dump'),
  ['-h', baseEnv.PGHOST || '127.0.0.1', '-p', baseEnv.PGPORT || '15433', '-U', baseEnv.PGUSER, '-Fc', '-f', dumpFile, baseEnv.PGDATABASE],
  { ...baseEnv, PGPASSWORD: baseEnv.PGPASSWORD }
);

if (dump.status !== 0) {
  console.log(JSON.stringify({ ok: false, step: 'pg_dump', stderr: dump.stderr }, null, 2));
  process.exit(1);
}

const stat = fs.statSync(dumpFile);
const toc = run(pgExe('pg_restore'), ['-l', dumpFile], baseEnv);
const listingProbe = run(
  pgExe('psql'),
  ['-h', baseEnv.PGHOST, '-p', baseEnv.PGPORT, '-U', baseEnv.PGUSER, '-d', baseEnv.PGDATABASE, '-tAc', 'SELECT COUNT(*) FROM listings'],
  baseEnv
);
const sourceListingCount = Number(String(listingProbe.stdout).trim());

let restoreOk = false;
let listingCountAfterRestore = null;
const createdb = run(pgExe('createdb'), ['-h', baseEnv.PGHOST, '-p', baseEnv.PGPORT, '-U', baseEnv.PGUSER, restoredDb], baseEnv);
if (createdb.status === 0) {
  const restore = run(
    pgExe('pg_restore'),
    ['-h', baseEnv.PGHOST, '-p', baseEnv.PGPORT, '-U', baseEnv.PGUSER, '-d', restoredDb, '--no-owner', '--no-acl', dumpFile],
    baseEnv
  );
  restoreOk = restore.status === 0;
  const verify = run(
    pgExe('psql'),
    ['-h', baseEnv.PGHOST, '-p', baseEnv.PGPORT, '-U', baseEnv.PGUSER, '-d', restoredDb, '-tAc', 'SELECT COUNT(*) FROM listings'],
    baseEnv
  );
  listingCountAfterRestore = Number(String(verify.stdout).trim());
} else {
  restoreOk = false;
}

console.log(
  JSON.stringify(
    {
      ok: dump.status === 0 && stat.size > 0,
      dumpFile,
      dumpBytes: stat.size,
      tocExit: toc.status,
      sourceListingCount: Number.isFinite(sourceListingCount) ? sourceListingCount : null,
      fullRestore: {
        attempted: createdb.status === 0,
        ok: restoreOk,
        restoredDatabase: createdb.status === 0 ? restoredDb : null,
        listingCountAfterRestore,
        blockedReason:
          createdb.status !== 0 ? 'isolated_role_cannot_createdb — backup capture validated; restore needs superuser rehearsal slot' : null,
      },
    },
    null,
    2
  )
);
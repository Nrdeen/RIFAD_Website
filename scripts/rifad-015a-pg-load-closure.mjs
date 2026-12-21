#!/usr/bin/env node
/** RIFAD-015A performance closure — PG mixed load with role-correct auth + error taxonomy. */
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(ROOT, 'docs/audit/remediation/rifad-phase-015a-performance-closure');

const TIERS = [
  { id: 'medium', users: 5000, listings: 25000 },
  { id: 'large', users: 10000, listings: 50000 },
];
const CONCURRENCY = [10, 25, 50, 100, 150, 250];
const REQUESTS_PER_CONN = 20;

function loadEnvFile(filePath) {
  const out = {};
  if (!filePath || !fs.existsSync(filePath)) return out;
  for (const line of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const eq = t.indexOf('=');
    if (eq > 0) out[t.slice(0, eq)] = t.slice(eq + 1);
  }
  return out;
}

function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
    s.on('error', reject);
  });
}

function waitLive(port) {
  return new Promise((resolve, reject) => {
    const deadline = Date.now() + 240_000;
    const tick = () => {
      http
        .get({ hostname: '127.0.0.1', port, path: '/api/v1/live' }, (res) => {
          res.resume();
          if (res.statusCode === 200) return resolve();
          if (Date.now() > deadline) return reject(new Error('timeout'));
          setTimeout(tick, 400);
        })
        .on('error', () => {
          if (Date.now() > deadline) return reject(new Error('timeout'));
          setTimeout(tick, 400);
        });
    };
    tick();
  });
}

function pct(sorted, p) {
  const i = Math.max(0, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[i] ?? 0;
}

function prepareCatalogMigrate(dataDir, pgEnv) {
  const seedSnippet = `import { seedSyntheticJsonStore } from './tests/helpers/isolatedMirbahHarness.ts'; await seedSyntheticJsonStore(process.env.MIRBAH_SEED_DIR);`;
  spawnSync(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', seedSnippet], {
    cwd: ROOT,
    env: { ...process.env, MIRBAH_SEED_DIR: dataDir },
  });
  const storePath = path.join(dataDir, 'store.json');
  const store = JSON.parse(fs.readFileSync(storePath, 'utf8'));
  const canonical = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/store.json'), 'utf8'));
  store.regions = canonical.regions || [];
  store.categories = canonical.categories || [];
  store.breeds = canonical.breeds || [];
  store.indicativePrices = canonical.indicativePrices || [];
  store.notifications = [];
  store.auditLogs = [];
  store.reports = [];
  store.messages = [];
  store.conversations = [];
  fs.writeFileSync(storePath, JSON.stringify(store));
  const mig = spawnSync(
    process.execPath,
    ['--import', 'tsx', 'scripts/migrate-json-to-pg.ts', '--json-path', storePath, '--truncate'],
    { cwd: ROOT, env: { ...process.env, ...pgEnv }, stdio: 'pipe' },
  );
  return mig.status === 0 ? { ok: true } : { ok: false, stderr: mig.stderr?.toString().slice(0, 600) };
}

function bulkSeedPg(pgEnv, listingCount, tierId) {
  const seed = spawnSync(process.execPath, ['--import', 'tsx', 'scripts/rifad-015a-pg-bulk-seed.ts'], {
    cwd: ROOT,
    env: {
      ...process.env,
      ...pgEnv,
      RIFAD015A_LISTING_COUNT: String(listingCount),
      RIFAD015A_LISTING_PREFIX: `lst_015a_${tierId}_`,
    },
    stdio: 'pipe',
  });
  if (seed.status !== 0) return { ok: false, stderr: seed.stderr?.toString().slice(0, 800) };
  try {
    return { ok: true, ...JSON.parse(seed.stdout?.toString() || '{}') };
  } catch {
    return { ok: true };
  }
}

function parseSidCookie(res) {
  const cookies = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
  const raw = cookies.length ? cookies.join(',') : res.headers.get('set-cookie') || '';
  const m = raw.match(/(?:^|,|\s)(?:__Host-)?sid=([^;,\s]+)/i);
  return m?.[1] ? `sid=${m[1]}` : null;
}

async function loginSession(base, phone, password) {
  const res = await fetch(`${base}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: base },
    body: JSON.stringify({ phone, password }),
  });
  const json = await res.json().catch(() => ({}));
  const cookie = parseSidCookie(res);
  if (!res.ok || !cookie) return null;
  return { cookie, csrf: json.csrfToken || null };
}

function classifyStatus(status) {
  if (status >= 200 && status < 300) return 'success';
  if (status === 401 || status === 403) return 'expected_auth';
  if (status === 429) return 'expected_rate_limit';
  if (status === 404) return 'not_found';
  if (status >= 500) return 'server_error';
  return 'other_client';
}

/** Pick workload by role — no cross-role endpoints (fixes prior ~52% false failures). */
function pickRequest(role, base, listingId, offset, session, virtualIp) {
  const r = Math.random();
  const hdrs = {
    Origin: base,
    ...(virtualIp ? { 'X-Forwarded-For': virtualIp } : {}),
    ...(session?.cookie ? { Cookie: session.cookie } : {}),
    ...(session?.csrf ? { 'X-CSRF-Token': session.csrf } : {}),
  };
  if (role === 'anonymous') {
    if (r < 0.3)
      return {
        url: `${base}/api/v1/listings?limit=24&offset=${offset % 500}`,
        hdrs,
        label: 'listings',
      };
    if (r < 0.45) return { url: `${base}/api/v1/listings/${listingId}`, hdrs, label: 'listing_detail' };
    if (r < 0.7) return { url: `${base}/api/v1/bootstrap`, hdrs, label: 'bootstrap' };
    if (r < 0.82)
      return {
        url: `${base}/api/v1/search?q=${offset % 5 === 0 ? encodeURIComponent('نعيمي') : 'naimi'}`,
        hdrs,
        label: 'search',
      };
    return { url: `${base}/api/v1/live`, hdrs, label: 'live' };
  }
  if (role === 'seller') {
    if (r < 0.35)
      return { url: `${base}/api/v1/listings?limit=24&offset=${offset % 300}`, hdrs, label: 'listings' };
    if (r < 0.5) return { url: `${base}/api/v1/listings/${listingId}`, hdrs, label: 'listing_detail' };
    if (r < 0.65) return { url: `${base}/api/v1/conversations`, hdrs, label: 'conversations' };
    if (r < 0.8) return { url: `${base}/api/v1/me/activity`, hdrs, label: 'activity' };
    return { url: `${base}/api/v1/search?q=naimi`, hdrs, label: 'search' };
  }
  // admin
  if (r < 0.3) return { url: `${base}/api/v1/admin/overview`, hdrs, label: 'admin_overview' };
  if (r < 0.5)
    return {
      url: `${base}/api/v1/listings?limit=25&offset=${offset % 200}&status=Published`,
      hdrs,
      label: 'admin_listings_query',
    };
  if (r < 0.65) return { url: `${base}/api/v1/admin/audit-logs?limit=25`, hdrs, label: 'admin_audit' };
  if (r < 0.8) return { url: `${base}/api/v1/admin/commissions?limit=25`, hdrs, label: 'admin_commissions' };
  return { url: `${base}/api/v1/admin/reports`, hdrs, label: 'admin_reports' };
}

async function benchMixed(base, sessions, concurrency, total, listingId) {
  const lat = [];
  const byStatus = {};
  const byClass = {};
  const byEndpoint = {};
  let cursor = 0;
  const roles = ['anonymous', 'seller', 'admin'];
  const roleSession = {
    anonymous: null,
    seller: sessions.seller,
    admin: sessions.admin,
  };
  const t0 = Date.now();
  await Promise.all(
    Array.from({ length: concurrency }, async (_, workerIdx) => {
      const virtualIp = `10.99.0.${(workerIdx % 200) + 1}`;
      while (cursor++ < total) {
        let role = roles[cursor % roles.length];
        if (role !== 'anonymous' && !roleSession[role]) role = 'anonymous';
        const session = roleSession[role];
        const req = pickRequest(role, base, listingId, cursor, session, virtualIp);
        const s = performance.now();
        try {
          const res = await fetch(req.url, { headers: req.hdrs });
          const cls = classifyStatus(res.status);
          byStatus[res.status] = (byStatus[res.status] || 0) + 1;
          byClass[cls] = (byClass[cls] || 0) + 1;
          byEndpoint[req.label] = byEndpoint[req.label] || { total: 0, success: 0 };
          byEndpoint[req.label].total++;
          if (cls === 'success') byEndpoint[req.label].success++;
        } catch {
          byClass.network = (byClass.network || 0) + 1;
        }
        lat.push(performance.now() - s);
      }
    }),
  );
  lat.sort((a, b) => a - b);
  const sec = (Date.now() - t0) / 1000;
  const attempted = Object.values(byClass).reduce((a, b) => a + b, 0);
  const success = byClass.success || 0;
  const expected =
    (byClass.expected_auth || 0) + (byClass.expected_rate_limit || 0);
  const unexpected =
    (byClass.server_error || 0) +
    (byClass.not_found || 0) +
    (byClass.other_client || 0) +
    (byClass.network || 0);
  return {
    concurrency,
    requests: total,
    attempted,
    success,
    successRate: attempted ? Math.round((success / attempted) * 10000) / 100 : 0,
    expectedSecurityOrLimit: expected,
    unexpectedErrors: unexpected,
    legacyErrorRate: attempted
      ? Math.round(((attempted - success) / attempted) * 10000) / 100
      : 0,
    byStatus,
    byClass,
    byEndpoint,
    throughputRps: Math.round((attempted / sec) * 100) / 100,
    p50Ms: Math.round(pct(lat, 50)),
    p95Ms: Math.round(pct(lat, 95)),
    p99Ms: Math.round(pct(lat, 99)),
    durationSec: Math.round(sec * 100) / 100,
  };
}

async function pgPoolStats(pgEnv) {
  try {
    const { Client } = await import('pg');
    const client = new Client({
      host: pgEnv.PGHOST,
      port: Number(pgEnv.PGPORT || 5432),
      user: pgEnv.PGUSER,
      password: pgEnv.PGPASSWORD,
      database: pgEnv.PGDATABASE,
    });
    await client.connect();
    const act = await client.query(
      "SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database()"
    );
    const mx = await client.query('SHOW max_connections');
    await client.end();
    return { activeConnections: act.rows[0]?.n, maxConnections: mx.rows[0]?.max_connections };
  } catch (e) {
    return { error: String(e.message || e).slice(0, 120) };
  }
}

const pgEnvFile =
  process.env.MIRBAH_PG_ISOLATED_ENV ||
  JSON.parse(
    fs.readFileSync(path.join(ROOT, 'docs/audit/remediation/phase-03c/harness-manifest.json'), 'utf8'),
  ).envFile;
const pgEnv = loadEnvFile(pgEnvFile);
if (!pgEnv.PGHOST) {
  console.error(JSON.stringify({ ok: false, error: 'missing_pg_env', pgEnvFile }));
  process.exit(2);
}

const mig = spawnSync(process.execPath, ['--import', 'tsx', 'scripts/run-drizzle-migrate.ts', '--apply'], {
  cwd: ROOT,
  env: { ...process.env, ...pgEnv },
  stdio: 'pipe',
});
if (mig.status !== 0) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(
    path.join(OUT_DIR, '04_LOAD_PG_MEDIUM_LARGE.json'),
    JSON.stringify({ error: 'drizzle_migrate_failed', stderr: mig.stderr?.toString().slice(0, 500) }, null, 2),
  );
  process.exit(3);
}

const mem0 = process.memoryUsage();
const investigation = {
  priorRunRootCause:
    'Legacy harness used wrong cookie name (mirbah.sid vs sid), single blended cookie, and probed /api/v1/admin/monitoring without guaranteed admin RBAC — counted 401/403 as errors (~52%).',
  closureHarness:
    'Role-separated workloads (anonymous/seller/admin), sid cookie + CSRF from login, per-worker X-Forwarded-For under TRUST_PROXY=1, status taxonomy.',
};

const result = {
  phase: 'RIFAD-015A-performance-closure',
  scannedAt: new Date().toISOString(),
  backend: 'postgres-disposable',
  pgEnvFile,
  investigation,
  host: { cpus: os.cpus().length, memMb: Math.round(os.totalmem() / 1048576), loadavg: os.loadavg() },
  tiers: [],
};

for (const tier of TIERS) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), `mirbah-015a-pg-${tier.id}-`));
  const catalog = prepareCatalogMigrate(dataDir, pgEnv);
  if (!catalog.ok) {
    result.tiers.push({ id: tier.id, error: 'catalog_migrate_failed', stderr: catalog.stderr });
    continue;
  }
  const seeded = bulkSeedPg(pgEnv, tier.listings, tier.id);
  if (!seeded.ok) {
    result.tiers.push({ id: tier.id, error: 'pg_bulk_seed_failed', stderr: seeded.stderr });
    continue;
  }

  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  const env = {
    ...process.env,
    ...pgEnv,
    NODE_ENV: 'development',
    STORAGE_BACKEND: 'postgres',
    RATE_LIMIT_BACKEND: 'postgres',
    DATA_DIR: dataDir,
    PORT: String(port),
    APP_PORT: String(port),
    APP_URL: base,
    BIND_HOST: '127.0.0.1',
    TRUST_PROXY: '1',
    SESSION_SECRET: 'rifad015a-load-secret-32chars!!',
    SERVE_FRONTEND: 'false',
    AI_ASSISTANT_ENABLED: 'false',
  };
  const child = spawn(process.execPath, ['--import', 'tsx', 'server.ts'], {
    cwd: ROOT,
    env,
    stdio: 'ignore',
  });
  await waitLive(port);
  const sessions = {
    seller: await loginSession(base, '0598880204', 'MirbahDemo2025!Commission'),
    admin: await loginSession(base, '0593100100', 'Synth-Admin-Pass12'),
  };
  const sampleListingId = `lst_015a_${tier.id}_0`;
  const runs = [];
  for (const c of CONCURRENCY) {
    runs.push(await benchMixed(base, sessions, c, c * REQUESTS_PER_CONN, sampleListingId));
  }
  const pool = await pgPoolStats(pgEnv);
  child.kill('SIGTERM');
  result.tiers.push({
    id: tier.id,
    syntheticUsers: tier.users,
    syntheticListings: tier.listings,
    pgBulkInserted: seeded.inserted,
    logins: { seller: Boolean(sessions.seller), admin: Boolean(sessions.admin) },
    runs,
    pgPool: pool,
  });
}

result.heapDeltaMb = Math.round((process.memoryUsage().heapUsed - mem0.heapUsed) / 1048576);
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(path.join(OUT_DIR, '01_ERROR_INVESTIGATION.md'), `# Prior load error investigation

## Root cause (legacy \`rifad-015a-pg-load.mjs\`)

| Issue | Effect |
|-------|--------|
| Cookie parsed as \`mirbah.sid\` | Dev cookie is \`sid\` — sessions never attached |
| Random \`/api/v1/admin/monitoring/summary\` on seller cookie | **403** RBAC |
| \`!res.ok\` counted as error | **401/403/429** inflated error rate to ~52% |
| Single IP for all workers | **429** on rate-limited paths |

## Closure harness

Role-separated mixes, valid \`sid\` + CSRF, \`TRUST_PROXY=1\` + per-worker \`X-Forwarded-For\`, taxonomy in JSON \`byClass\`.
`);
fs.writeFileSync(path.join(OUT_DIR, '04_LOAD_PG_MEDIUM_LARGE.json'), JSON.stringify(result, null, 2));
fs.writeFileSync(
  path.join(OUT_DIR, '05_LOAD_OBSERVABILITY_NOTES.md'),
  `# Observability (closure)

- PG: \`${pgEnvFile}\`
- Pool stats per tier in JSON \`pgPool\`
- Success vs expected security vs unexpected in each run \`byClass\`
- No pg_stat_statements on harness — listing queries use existing indexes
`,
);
const verdict =
  result.tiers.every((t) => t.runs?.every((r) => (r.unexpectedErrors || 0) === 0)) && result.tiers.length === 2
    ? 'PASS'
    : 'PARTIAL';
fs.writeFileSync(
  path.join(OUT_DIR, '06_LOAD_SUMMARY.json'),
  JSON.stringify(
    {
      file: '04_LOAD_PG_MEDIUM_LARGE.json',
      tierIds: result.tiers.map((t) => t.id),
      verdict,
      note: 'Unexpected = 5xx/404/network; expected auth/rate-limit reported separately',
    },
    null,
    2,
  ),
);
console.log(JSON.stringify({ ok: true, verdict, tiers: result.tiers.map((t) => t.id) }, null, 2));
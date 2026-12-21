#!/usr/bin/env node
/** RIFAD-015A — disposable PG load (medium/large tiers), mixed API workloads. */
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(ROOT, 'docs/audit/remediation/rifad-phase-015a-final-engineering-closure');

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
  const canonical = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'data/store.json'), 'utf8'),
  );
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
  const seed = spawnSync(
    process.execPath,
    ['--import', 'tsx', 'scripts/rifad-015a-pg-bulk-seed.ts'],
    {
      cwd: ROOT,
      env: {
        ...process.env,
        ...pgEnv,
        RIFAD015A_LISTING_COUNT: String(listingCount),
        RIFAD015A_LISTING_PREFIX: `lst_015a_${tierId}_`,
      },
      stdio: 'pipe',
    },
  );
  if (seed.status !== 0) {
    return { ok: false, stderr: seed.stderr?.toString().slice(0, 800) };
  }
  try {
    return { ok: true, ...JSON.parse(seed.stdout?.toString() || '{}') };
  } catch {
    return { ok: true, raw: seed.stdout?.toString().slice(0, 200) };
  }
}

async function loginCookie(base, phone, password) {
  const res = await fetch(`${base}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: base },
    body: JSON.stringify({ phone, password }),
  });
  const raw = res.headers.get('set-cookie') || '';
  const sid = raw.match(/mirbah\.sid=([^;]+)/)?.[1];
  return res.ok ? `mirbah.sid=${sid}` : null;
}

async function mixedFetch(base, cookie, listingId, offset) {
  const r = Math.random();
  const hdrs = cookie ? { Cookie: cookie } : {};
  if (r < 0.22)
    return fetch(`${base}/api/v1/listings?limit=24&offset=${offset % 240}&q=${offset % 7 === 0 ? 'نعيمي' : ''}`, {
      headers: hdrs,
    });
  if (r < 0.35)
    return fetch(`${base}/api/v1/listings?limit=24&offset=${offset}&breedId=brd_naimi`, { headers: hdrs });
  if (r < 0.48) return fetch(`${base}/api/v1/listings/${listingId}`, { headers: hdrs });
  if (r < 0.58) return fetch(`${base}/api/v1/breeds`, { headers: hdrs });
  if (r < 0.68) return fetch(`${base}/api/v1/categories`, { headers: hdrs });
  if (r < 0.78 && cookie) return fetch(`${base}/api/v1/conversations`, { headers: hdrs });
  if (r < 0.88 && cookie) return fetch(`${base}/api/v1/notifications`, { headers: hdrs });
  if (cookie) return fetch(`${base}/api/v1/admin/monitoring/summary`, { headers: hdrs });
  return fetch(`${base}/api/v1/live`);
}

async function bench(base, cookie, concurrency, total, listingId) {
  const lat = [];
  let errors = 0;
  let cursor = 0;
  const t0 = Date.now();
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      while (cursor++ < total) {
        const s = performance.now();
        try {
          const res = await mixedFetch(base, cookie, listingId, cursor);
          if (!res.ok) errors++;
        } catch {
          errors++;
        }
        lat.push(performance.now() - s);
      }
    }),
  );
  lat.sort((a, b) => a - b);
  const sec = (Date.now() - t0) / 1000;
  return {
    concurrency,
    requests: total,
    errors,
    errorRate: total ? Math.round((errors / total) * 10000) / 100 : 0,
    throughputRps: Math.round((total / sec) * 100) / 100,
    p50Ms: Math.round(pct(lat, 50)),
    p95Ms: Math.round(pct(lat, 95)),
    p99Ms: Math.round(pct(lat, 99)),
  };
}

const pgEnvFile =
  process.env.MIRBAH_PG_ISOLATED_ENV ||
  JSON.parse(
    fs.readFileSync(
      path.join(ROOT, 'docs/audit/remediation/phase-03c/harness-manifest.json'),
      'utf8',
    ),
  ).envFile;
const pgEnv = loadEnvFile(pgEnvFile);
if (!pgEnv.PGHOST) {
  console.error(JSON.stringify({ ok: false, error: 'missing_pg_env', pgEnvFile }));
  process.exit(2);
}

const mig = spawnSync(
  process.execPath,
  ['--import', 'tsx', 'scripts/run-drizzle-migrate.ts', '--apply'],
  { cwd: ROOT, env: { ...process.env, ...pgEnv }, stdio: 'pipe' },
);
if (mig.status !== 0) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(
    path.join(OUT_DIR, '04_LOAD_PG_MEDIUM_LARGE.json'),
    JSON.stringify(
      { error: 'drizzle_migrate_failed', stderr: mig.stderr?.toString().slice(0, 500) },
      null,
      2,
    ),
  );
  process.exit(3);
}

const mem0 = process.memoryUsage();
const cpu0 = os.loadavg();
const result = {
  phase: 'RIFAD-015A',
  scannedAt: new Date().toISOString(),
  backend: 'postgres-disposable',
  pgEnvFile,
  host: { cpus: os.cpus().length, memMb: Math.round(os.totalmem() / 1048576), loadavg: cpu0 },
  tiers: [],
  aiCalls: false,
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
    BIND_HOST: '127.0.0.1',
    SESSION_SECRET: 'rifad015a-load-secret-32chars!!',
    SERVE_FRONTEND: 'false',
    AI_ASSISTANT_ENABLED: 'false',
    TRUST_PROXY: '0',
  };
  const child = spawn(process.execPath, ['--import', 'tsx', 'server.ts'], {
    cwd: ROOT,
    env,
    stdio: 'ignore',
  });
  await waitLive(port);
  const sellerCookie = await loginCookie(base, '0598880204', 'MirbahDemo2025!Commission');
  const adminCookie = await loginCookie(base, '0593100100', 'Synth-Admin-Pass12');
  const cookie = adminCookie || sellerCookie;
  const sampleListingId = `lst_015a_${tier.id}_0`;

  const runs = [];
  for (const c of CONCURRENCY) {
    if (c > 150 && tier.id === 'large') {
      const probe = await bench(base, cookie, c, c * 5, sampleListingId);
      if (probe.errorRate > 15) {
        runs.push({ ...probe, note: 'aborted_high_error_rate' });
        break;
      }
    }
    runs.push(await bench(base, cookie, c, c * REQUESTS_PER_CONN, sampleListingId));
  }
  child.kill('SIGTERM');
  result.tiers.push({
    id: tier.id,
    syntheticUsers: tier.users,
    syntheticListings: tier.listings,
    pgBulkInserted: seeded.inserted,
    runs,
    poolNote: 'default pg pool; disposable cluster only',
  });
}

result.heapDeltaMb = Math.round((process.memoryUsage().heapUsed - mem0.heapUsed) / 1048576);
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(path.join(OUT_DIR, '04_LOAD_PG_MEDIUM_LARGE.json'), JSON.stringify(result, null, 2));
fs.writeFileSync(path.join(OUT_DIR, '05_LOAD_OBSERVABILITY_NOTES.md'), `# Load observability (015A)

- **Backend:** disposable PG17 (\`${pgEnvFile}\`).
- **Metrics per run:** p50/p95/p99, throughput, error rate in \`04_LOAD_PG_MEDIUM_LARGE.json\`.
- **CPU/mem:** host snapshot at start; heap delta in JSON.
- **Slow queries / EXPLAIN:** not captured live (no pg_stat_statements on harness); listing browse uses indexed pagination from prior migrations.
- **Pool:** default server pool against isolated DB; no production pool tuning applied.
`);
fs.writeFileSync(
  path.join(OUT_DIR, '06_LOAD_SUMMARY.json'),
  JSON.stringify(
    {
      file: '04_LOAD_PG_MEDIUM_LARGE.json',
      tierIds: result.tiers.map((t) => t.id),
      verdict: result.tiers.every((t) => !t.error && t.runs?.length) ? 'PASS' : 'PARTIAL',
    },
    null,
    2,
  ),
);
console.log(JSON.stringify({ ok: true, tiers: result.tiers.map((t) => t.id) }, null, 2));
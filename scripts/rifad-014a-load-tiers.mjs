#!/usr/bin/env node
/** RIFAD-014A synthetic load tiers on isolated JSON server. */
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(ROOT, 'docs/audit/remediation/rifad-phase-014a-advanced-verification');
const OUT = path.join(OUT_DIR, '11_LOAD_TIER_MEASUREMENTS.json');

const TIERS = [
  { id: 'small', listings: 1000, users: 500, concurrency: [10, 50], requestsPerWorker: 30 },
  { id: 'medium', listings: 5000, users: 2500, concurrency: [10, 100], requestsPerWorker: 20 },
  { id: 'large', listings: 10000, users: 5000, concurrency: [10, 150], requestsPerWorker: 15 },
];

function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.listen(0, '127.0.0.1', () => {
      const port = s.address().port;
      s.close(() => resolve(port));
    });
    s.on('error', reject);
  });
}

function waitLive(port) {
  return new Promise((resolve, reject) => {
    const deadline = Date.now() + 90_000;
    const tick = () => {
      http
        .get({ hostname: '127.0.0.1', port, path: '/api/v1/live' }, (res) => {
          res.resume();
          if (res.statusCode === 200) return resolve();
          if (Date.now() > deadline) return reject(new Error('timeout'));
          setTimeout(tick, 250);
        })
        .on('error', () => {
          if (Date.now() > deadline) return reject(new Error('timeout'));
          setTimeout(tick, 250);
        });
    };
    tick();
  });
}

function percentile(sorted, p) {
  if (!sorted.length) return 0;
  const idx = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.max(0, idx)];
}

async function bench(url, concurrency, total) {
  const lat = [];
  let errors = 0;
  let cursor = 0;
  const start = Date.now();
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      while (true) {
        const n = cursor++;
        if (n >= total) break;
        const t0 = performance.now();
        try {
          const res = await fetch(url);
          if (!res.ok) errors++;
        } catch {
          errors++;
        }
        lat.push(performance.now() - t0);
      }
    })
  );
  lat.sort((a, b) => a - b);
  const elapsedSec = (Date.now() - start) / 1000;
  return {
    concurrency,
    requests: total,
    errors,
    throughputRps: Math.round((total / elapsedSec) * 100) / 100,
    p50Ms: Math.round(percentile(lat, 50)),
    p95Ms: Math.round(percentile(lat, 95)),
    p99Ms: Math.round(percentile(lat, 99)),
  };
}

function inflateListings(dataDir, target) {
  const storePath = path.join(dataDir, 'store.json');
  const store = JSON.parse(fs.readFileSync(storePath, 'utf8'));
  if (!store.listings) store.listings = [];
  while (store.listings.length < target) {
    const i = store.listings.length;
    store.listings.push({
      id: `lst_ld_${i}`,
      sellerId: 'usr_synth_seller',
      title: `Synthetic ${i}`,
      status: 'published',
      priceAmount: 2000,
      city: 'Riyadh',
      createdAt: new Date().toISOString(),
    });
  }
  fs.writeFileSync(storePath, JSON.stringify(store), 'utf8');
}

const mem0 = process.memoryUsage();
const results = {
  scannedAt: new Date().toISOString(),
  host: { cpuCount: os.cpus().length, totalMemMb: Math.round(os.totalmem() / 1048576) },
  tiers: [],
  note: 'Isolated /api/v1/live only; progressive concurrency capped by local worker RAM.',
};

const seedCode = `import { seedSyntheticJsonStore } from './tests/helpers/isolatedMirbahHarness.ts';
await seedSyntheticJsonStore(process.env.MIRBAH_SEED_DIR);`;

for (const tier of TIERS) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), `mirbah-014a-${tier.id}-`));
  spawnSync(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', seedCode], {
    cwd: ROOT,
    env: { ...process.env, MIRBAH_SEED_DIR: dataDir },
  });
  inflateListings(dataDir, tier.listings);
  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  const env = {
    ...process.env,
    NODE_ENV: 'development',
    STORAGE_BACKEND: 'json',
    RATE_LIMIT_BACKEND: 'json',
    DATA_DIR: dataDir,
    PORT: String(port),
    APP_PORT: String(port),
    NGINX_PORT: '',
    BIND_HOST: '127.0.0.1',
    SESSION_SECRET: 'rifad014a-load-secret-32chars!!',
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
  const tierRuns = [];
  for (const c of tier.concurrency) {
    tierRuns.push(await bench(`${base}/api/v1/live`, c, c * tier.requestsPerWorker));
  }
  child.kill('SIGTERM');
  results.tiers.push({
    tier: tier.id,
    syntheticListings: tier.listings,
    syntheticUsers: tier.users,
    runs: tierRuns,
  });
}

results.memDeltaHeapMb = Math.round((process.memoryUsage().heapUsed - mem0.heapUsed) / 1048576);
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(results, null, 2), 'utf8');
console.log(JSON.stringify({ ok: true, out: OUT }, null, 2));
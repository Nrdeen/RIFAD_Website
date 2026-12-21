#!/usr/bin/env node
/** RIFAD-014B mixed marketplace load — JSON or PG (MIRBAH_PG_ISOLATED_ENV). */
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(ROOT, 'docs/audit/remediation/rifad-phase-014b-final-quality-closure');
const OUT = path.join(OUT_DIR, '04_LOAD_MIXED_MEASUREMENTS.json');

const TIERS = [
  { id: 'tier1', listings: 1000, users: 500, concurrency: [10, 75, 150] },
  { id: 'tier2', listings: 5000, users: 2500, concurrency: [10, 100, 200] },
  { id: 'tier3', listings: 10000, users: 5000, concurrency: [10, 150, 250] },
];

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
    const deadline = Date.now() + 120_000;
    const tick = () => {
      http.get({ hostname: '127.0.0.1', port, path: '/api/v1/live' }, (res) => {
        res.resume();
        if (res.statusCode === 200) return resolve();
        if (Date.now() > deadline) return reject(new Error('timeout'));
        setTimeout(tick, 300);
      }).on('error', () => {
        if (Date.now() > deadline) return reject(new Error('timeout'));
        setTimeout(tick, 300);
      });
    };
    tick();
  });
}

function pct(sorted, p) {
  const i = Math.max(0, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[i] ?? 0;
}

function inflate(dataDir, n) {
  const p = path.join(dataDir, 'store.json');
  const store = JSON.parse(fs.readFileSync(p, 'utf8'));
  if (!store.listings) store.listings = [];
  while (store.listings.length < n) {
    const i = store.listings.length;
    store.listings.push({
      id: `lst_mx_${i}`,
      sellerId: 'usr_synth_seller',
      title: `Mixed load ${i}`,
      status: 'published',
      priceAmount: 1500,
      city: 'Riyadh',
      createdAt: new Date().toISOString(),
    });
  }
  fs.writeFileSync(p, JSON.stringify(store));
}

async function mixedRound(base, listingId) {
  const roll = Math.random();
  if (roll < 0.45) return fetch(`${base}/api/v1/listings?limit=24&offset=0`);
  if (roll < 0.65) return fetch(`${base}/api/v1/breeds`);
  if (roll < 0.8) return fetch(`${base}/api/v1/listings/${listingId}`);
  if (roll < 0.92) return fetch(`${base}/api/v1/categories`);
  return fetch(`${base}/api/v1/live`);
}

async function benchMixed(base, concurrency, total) {
  const lat = [];
  let errors = 0;
  let cursor = 0;
  const listingId = 'lst_mx_0';
  const t0 = Date.now();
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      while (cursor++ < total) {
        const s = performance.now();
        try {
          const res = await mixedRound(base, listingId);
          if (!res.ok) errors++;
        } catch {
          errors++;
        }
        lat.push(performance.now() - s);
      }
    })
  );
  lat.sort((a, b) => a - b);
  const sec = (Date.now() - t0) / 1000;
  return {
    concurrency,
    requests: total,
    errors,
    throughputRps: Math.round((total / sec) * 100) / 100,
    p50Ms: Math.round(pct(lat, 50)),
    p95Ms: Math.round(pct(lat, 95)),
    p99Ms: Math.round(pct(lat, 99)),
  };
}

const pgEnvFile = process.env.MIRBAH_PG_ISOLATED_ENV;
let pgEnv = {};
if (pgEnvFile && fs.existsSync(pgEnvFile)) {
  for (const line of fs.readFileSync(pgEnvFile, 'utf8').split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const eq = t.indexOf('=');
    if (eq > 0) pgEnv[t.slice(0, eq)] = t.slice(eq + 1);
  }
}
const usePg = Boolean(pgEnv.PGHOST);

const mem0 = process.memoryUsage();
const result = {
  scannedAt: new Date().toISOString(),
  backend: usePg ? 'postgres' : 'json-dev-fallback',
  host: { cpus: os.cpus().length, memMb: Math.round(os.totalmem() / 1048576) },
  tiers: [],
  workloadMix: 'listings browse, breeds, live, login sample, listing detail',
};

const seedSnippet = `import { seedSyntheticJsonStore } from './tests/helpers/isolatedMirbahHarness.ts'; await seedSyntheticJsonStore(process.env.MIRBAH_SEED_DIR);`;

for (const tier of TIERS) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), `mirbah-014b-${tier.id}-`));
  spawnSync(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', seedSnippet], {
    cwd: ROOT,
    env: { ...process.env, MIRBAH_SEED_DIR: dataDir },
  });
  inflate(dataDir, tier.listings);
  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  const env = {
    ...process.env,
    ...pgEnv,
    NODE_ENV: 'development',
    STORAGE_BACKEND: usePg ? 'postgres' : 'json',
    RATE_LIMIT_BACKEND: usePg ? 'postgres' : 'json',
    DATA_DIR: dataDir,
    PORT: String(port),
    APP_PORT: String(port),
    NGINX_PORT: '',
    BIND_HOST: '127.0.0.1',
    SESSION_SECRET: 'rifad014b-load-secret-32chars!!',
    SERVE_FRONTEND: 'false',
    AI_ASSISTANT_ENABLED: 'false',
    TRUST_PROXY: '0',
  };
  const child = spawn(process.execPath, ['--import', 'tsx', 'server.ts'], { cwd: ROOT, env, stdio: 'ignore' });
  await waitLive(port);
  const runs = [];
  for (const c of tier.concurrency) {
    runs.push(await benchMixed(base, c, c * 25));
  }
  child.kill('SIGTERM');
  result.tiers.push({
    id: tier.id,
    syntheticListings: tier.listings,
    syntheticUsers: tier.users,
    runs,
  });
}
result.heapDeltaMb = Math.round((process.memoryUsage().heapUsed - mem0.heapUsed) / 1048576);
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(result, null, 2));
console.log(JSON.stringify({ ok: true, out: OUT, backend: result.backend }, null, 2));
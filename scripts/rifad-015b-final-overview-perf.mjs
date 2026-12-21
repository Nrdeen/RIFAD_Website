#!/usr/bin/env node
/**
 * Isolated PG/overview load — never port 3002.
 * Output: docs/audit/remediation/rifad-phase-015b-final-acceptance/04_OVERVIEW_PERF.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'docs/audit/remediation/rifad-phase-015b-final-acceptance/04_OVERVIEW_PERF.json');

const tiers = [0, 100, 1000, 10000, 50000];
const concurrencies = [1, 5, 10, 25, 50];

async function waitHttp(url, ms = 60_000) {
  const start = Date.now();
  while (Date.now() - start < ms) {
    try {
      const r = await fetch(url);
      if (r.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`timeout ${url}`);
}

async function runTier(subscriberTarget) {
  const port = 3100 + Math.min(9, Math.floor(subscriberTarget / 5000));
  const dataDir = fs.mkdtempSync(path.join(process.env.TEMP || '/tmp', 'nl-ov-'));
  const { seedSyntheticJsonStore } = await import('../tests/helpers/isolatedMirbahHarness.ts');
  await seedSyntheticJsonStore(dataDir);
  const env = {
    ...process.env,
    APP_PORT: String(port),
    DATA_DIR: dataDir,
    STORAGE_BACKEND: process.env.STORAGE_BACKEND || 'json',
    MARKETING_EMAIL_PROVIDER: 'mock',
    BIND_HOST: '127.0.0.1',
  };
  const child = spawn('npx', ['tsx', 'server.ts'], { cwd: ROOT, env, stdio: 'pipe', shell: true });
  const base = `http://127.0.0.1:${port}`;
  try {
    await waitHttp(`${base}/api/v1/live`);
    for (let i = 0; i < subscriberTarget; i++) {
      await fetch(`${base}/api/v1/newsletter`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: base },
        body: JSON.stringify({
          email: `perf${subscriberTarget}_${i}@load.test`,
          consent: true,
          policyVersion: 'rifad-newsletter-2025-12',
        }),
      });
    }
    const login = await fetch(`${base}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: base },
      body: JSON.stringify({ phone: '0593100100', password: 'Synth-Admin-Pass12' }),
    });
    const loginJson = await login.json().catch(() => ({}));
    const fromHeader = (login.headers.get('set-cookie') || '').split(';')[0];
    const cookie =
      fromHeader && fromHeader.includes('=')
        ? fromHeader
        : loginJson.sessionToken
          ? `sid=${loginJson.sessionToken}`
          : '';
    if (!cookie) throw new Error('admin login failed — no session cookie');
    const runs = [];
    for (const c of concurrencies) {
      const latencies = [];
      let errors = 0;
      const started = Date.now();
      await Promise.all(
        Array.from({ length: c }, async () => {
          const t0 = performance.now();
          const res = await fetch(`${base}/api/v1/admin/newsletter/overview`, { headers: { Cookie: cookie } });
          latencies.push(performance.now() - t0);
          if (!res.ok) errors++;
        })
      );
      latencies.sort((a, b) => a - b);
      const p = (q) => latencies[Math.min(latencies.length - 1, Math.floor(q * latencies.length))] || 0;
      runs.push({
        concurrency: c,
        errors,
        p50Ms: Math.round(p(0.5)),
        p95Ms: Math.round(p(0.95)),
        durationMs: Date.now() - started,
      });
    }
    return { subscriberTarget, runs };
  } finally {
    child.kill('SIGTERM');
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
}

const report = { generatedAt: new Date().toISOString(), tiers: [] };
for (const n of tiers) {
  if (n > 5000 && process.env.RIFAD_OVERVIEW_PERF_FULL !== '1') {
    report.tiers.push({ subscriberTarget: n, skipped: true, reason: 'set RIFAD_OVERVIEW_PERF_FULL=1' });
    continue;
  }
  report.tiers.push(await runTier(n));
}
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(report, null, 2));
console.log('Wrote', OUT);
#!/usr/bin/env node
/**
 * 006F admin matrix — monitoring-risk + intelligent-reports, ar/en, 360–1920.
 */
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT =
  process.env.PHASE06F_OUT_DIR ||
  path.join(ROOT, 'docs', 'audit', 'remediation', 'phase-06f-intelligent-monitoring', 'screenshots');
const RESULTS =
  process.env.PHASE06F_RESULTS_JSON ||
  path.join(ROOT, 'docs', 'audit', 'remediation', 'phase-06f-intelligent-monitoring', 'playwright-phase06f-results.json');

const VIEWPORTS = [
  { w: 360, h: 800 },
  { w: 1280, h: 900 },
  { w: 1920, h: 1080 },
];
const SECTIONS = [
  { section: 'monitoring-risk', testId: 'admin-monitoring-risk-center' },
  { section: 'intelligent-reports', testId: 'admin-intelligent-reports-center' },
];

async function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.listen(0, '127.0.0.1', () => {
      const p = s.address().port;
      s.close(() => resolve(p));
    });
    s.on('error', reject);
  });
}

function waitLive(port) {
  return new Promise((resolve, reject) => {
    const deadline = Date.now() + 120_000;
    const tick = () => {
      http
        .get({ hostname: '127.0.0.1', port, path: '/api/v1/live' }, (res) => {
          res.resume();
          if (res.statusCode === 200) return resolve();
          if (Date.now() > deadline) return reject(new Error('timeout'));
          setTimeout(tick, 150);
        })
        .on('error', () => {
          if (Date.now() > deadline) return reject(new Error('timeout'));
          setTimeout(tick, 150);
        });
    };
    tick();
  });
}

function seed(dataDir) {
  const code = `import { seedSyntheticJsonStore } from './tests/helpers/isolatedMirbahHarness.ts'; await seedSyntheticJsonStore(process.env.MIRBAH_SEED_DIR);`;
  const r = spawnSync(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', code], {
    cwd: ROOT,
    env: { ...process.env, MIRBAH_SEED_DIR: dataDir },
    encoding: 'utf8',
  });
  if (r.status !== 0) throw new Error(r.stderr || r.stdout);
}

const port = await freePort();
const dataDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'mirbah-06f-pw-'));
seed(dataDir);
fs.mkdirSync(OUT, { recursive: true });

const env = {
  ...process.env,
  NODE_ENV: 'development',
  STORAGE_BACKEND: 'json',
  RATE_LIMIT_BACKEND: 'json',
  PGHOST: '',
  DATABASE_URL: '',
  DATA_DIR: dataDir,
  MIRBAH_DATA_DIR: dataDir,
  BIND_HOST: '127.0.0.1',
  PORT: String(port),
  APP_PORT: String(port),
  AI_PROVIDER: 'mock',
  SERVE_FRONTEND: 'true',
  SESSION_SECRET: 'phase06f-playwright-secret!!!',
};

const server = spawn(process.execPath, ['--import', 'tsx', 'server.ts'], { cwd: ROOT, env, stdio: 'pipe' });
await waitLive(port);

const boot = await fetch(`http://127.0.0.1:${port}/api/v1/bootstrap`);
const bootJson = await boot.json();
const csrf = bootJson?.csrfToken || '';
const loginRes = await fetch(`http://127.0.0.1:${port}/api/v1/auth/login`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    Origin: `http://127.0.0.1:${port}`,
    ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
  },
  body: JSON.stringify({ phone: '0593100100', password: 'Synth-Admin-Pass12' }),
});
const adminCookie = (loginRes.headers.getSetCookie?.() || []).map((c) => c.split(';')[0]).join('; ');

const browser = await chromium.launch({ headless: true });
const matrix = [];

for (const locale of ['ar', 'en']) {
  for (const vp of VIEWPORTS) {
    for (const { section, testId } of SECTIONS) {
      const id = `${locale}_${vp.w}_${section}`;
      const ctx = await browser.newContext({
        viewport: { width: vp.w, height: vp.h },
        locale: locale === 'en' ? 'en-US' : 'ar-SA',
        extraHTTPHeaders: {
          ...(adminCookie ? { Cookie: adminCookie } : {}),
          ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
        },
      });
      if (locale === 'en') {
        await ctx.addInitScript(() => {
          try {
            localStorage.setItem('mirbah_locale', 'en');
          } catch {}
        });
      }
      const page = await ctx.newPage();
      let status = 'PASS';
      let detail = '';
      try {
        const q = locale === 'en' ? `?lang=en&section=${section}` : `?section=${section}`;
        await page.goto(`http://127.0.0.1:${port}/admin${q}`, { waitUntil: 'networkidle', timeout: 90_000 });
        await page.getByTestId(testId).waitFor({ timeout: 25_000 });
        await page.screenshot({ path: path.join(OUT, `${id}.png`), fullPage: false });
      } catch (e) {
        status = 'FAIL';
        detail = e instanceof Error ? e.message : String(e);
      }
      matrix.push({ id, locale, viewport: `${vp.w}x${vp.h}`, section, status, detail });
      await ctx.close();
    }
  }
}

await browser.close();
server.kill();

const summary = {
  generatedAt: new Date().toISOString(),
  baseUrl: `http://127.0.0.1:${port}`,
  shotDir: OUT,
  cases: matrix,
  ok: matrix.every((m) => m.status === 'PASS'),
};
fs.writeFileSync(RESULTS, JSON.stringify(summary, null, 2));
console.log(JSON.stringify({ ok: summary.ok, total: matrix.length, fail: matrix.filter((m) => m.status !== 'PASS').length, results: RESULTS }));
process.exit(summary.ok ? 0 : 1);
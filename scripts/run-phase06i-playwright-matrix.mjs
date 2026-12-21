#!/usr/bin/env node
/** MIRBAH-006I: 15 admin sections × ar/en × 7 viewports (target 210). */
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const AUDIT =
  process.env.MIRBAH_PHASE06I_DOC_DIR ||
  path.join(ROOT, 'docs', 'audit', 'remediation', 'phase-06i-final-admin-integration');
const OUT = path.join(AUDIT, 'artifacts', 'screenshots');
const RESULTS = path.join(AUDIT, '15_PLAYWRIGHT_MATRIX.json');

const SECTIONS = [
  { id: 'overview', testId: 'admin-daily-priorities' },
  { id: 'listings', testId: 'marai-admin-main-scroll' },
  { id: 'catalog', testId: 'marai-admin-main-scroll' },
  { id: 'users', testId: 'marai-admin-main-scroll' },
  { id: 'verification', testId: 'marai-admin-main-scroll' },
  { id: 'moderation', testId: 'marai-admin-main-scroll' },
  { id: 'commissions', testId: 'marai-admin-main-scroll' },
  { id: 'content', testId: 'marai-admin-main-scroll' },
  { id: 'design', testId: 'marai-admin-main-scroll' },
  { id: 'inquiries', testId: 'marai-admin-main-scroll' },
  { id: 'audit', testId: 'marai-admin-main-scroll' },
  { id: 'ai-command', testId: 'admin-ai-command-center' },
  { id: 'intelligent-reports', testId: 'admin-intelligent-reports-center' },
  { id: 'monitoring-risk', testId: 'admin-monitoring-risk-center' },
  { id: 'decision-intelligence', testId: 'admin-decision-intelligence-center' },
];

const VIEWPORTS = [
  { w: 360, h: 800 },
  { w: 390, h: 844 },
  { w: 430, h: 932 },
  { w: 768, h: 1024 },
  { w: 1280, h: 800 },
  { w: 1440, h: 900 },
  { w: 1920, h: 1080 },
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
const dataDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'mirbah-06i-'));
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
  BIND_HOST: '127.0.0.1',
  PORT: String(port),
  APP_PORT: String(port),
  AI_PROVIDER: 'mock',
  AI_ASSISTANT_ENABLED: 'true',
  AI_ALLOW_GUEST: 'true',
  SERVE_FRONTEND: 'true',
  SESSION_SECRET: 'phase06i-playwright-secret!!!',
};

const server = spawn(process.execPath, ['--import', 'tsx', 'server.ts'], { cwd: ROOT, env, stdio: 'pipe' });
await waitLive(port);

let adminCookie = '';
let csrf = '';
try {
  const boot = await fetch(`http://127.0.0.1:${port}/api/v1/bootstrap`);
  const bootJson = await boot.json();
  csrf = bootJson?.csrfToken || '';
  const loginRes = await fetch(`http://127.0.0.1:${port}/api/v1/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: `http://127.0.0.1:${port}`,
      ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
    },
    body: JSON.stringify({ phone: '0593100100', password: 'Synth-Admin-Pass12' }),
  });
  const setCookie = loginRes.headers.getSetCookie?.() || [];
  adminCookie = setCookie.map((c) => c.split(';')[0]).join('; ');
} catch {
  adminCookie = '';
}

const browser = await chromium.launch({ headless: true });
const matrix = [];

for (const section of SECTIONS) {
  for (const locale of ['ar', 'en']) {
    for (const vp of VIEWPORTS) {
      const fileId = `${section.id}_${locale}_${vp.w}`;
      const ctx = await browser.newContext({
        viewport: { width: vp.w, height: vp.h },
        locale: locale === 'en' ? 'en-US' : 'ar-SA',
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
        await page.setExtraHTTPHeaders({
          ...(adminCookie ? { Cookie: adminCookie } : {}),
          ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
        });
        const langQ = locale === 'en' ? '&lang=en' : '';
        await page.goto(`http://127.0.0.1:${port}/admin?section=${section.id}${langQ}`, {
          waitUntil: 'networkidle',
          timeout: 90_000,
        });
        await page.waitForSelector(`[data-testid="${section.testId}"]`, { timeout: 30_000 });
        await page.screenshot({ path: path.join(OUT, `${fileId}.png`), fullPage: false });
      } catch (e) {
        status = 'FAIL';
        detail = e instanceof Error ? e.message : String(e);
        try {
          await page.screenshot({ path: path.join(OUT, `${fileId}_FAIL.png`), fullPage: false });
        } catch {}
      }
      matrix.push({
        section: section.id,
        locale,
        viewport: `${vp.w}x${vp.h}`,
        status,
        detail,
        screenshot: `${fileId}.png`,
      });
      await ctx.close();
    }
  }
}

await browser.close();
server.kill('SIGTERM');

const pass = matrix.filter((m) => m.status === 'PASS').length;
const payload = {
  phase: '06I-FINAL-ADMIN-INTEGRATION',
  generatedAt: new Date().toISOString(),
  designCommit: '93784ae7d0320102663320d625ee6fceb5fe8285',
  targetCases: 210,
  viewports: VIEWPORTS.map((v) => `${v.w}x${v.h}`),
  sections: SECTIONS.map((s) => s.id),
  total: matrix.length,
  pass,
  fail: matrix.length - pass,
  cases: matrix,
  realGeminiTested: false,
};
fs.writeFileSync(RESULTS, JSON.stringify(payload, null, 2), 'utf8');
console.log(JSON.stringify({ total: payload.total, pass, fail: payload.fail }));
process.exit(pass === matrix.length ? 0 : 1);
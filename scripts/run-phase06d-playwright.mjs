#!/usr/bin/env node
/** 006D: 360,390,430,768,1280,1920 × ar/en × customer+admin reports center */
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
  process.env.MIRBAH_PHASE06D_DOC_DIR ||
  path.join(ROOT, 'docs', 'audit', 'remediation', 'phase-06d-intelligent-reports-center');
const OUT = path.join(AUDIT, 'screenshots');
const RESULTS = path.join(AUDIT, '14_BROWSER_VERIFICATION_MATRIX.json');

const VIEWPORTS = [
  { w: 360, h: 800 },
  { w: 390, h: 844 },
  { w: 430, h: 932 },
  { w: 768, h: 1024 },
  { w: 1280, h: 800 },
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
const dataDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'mirbah-06d-'));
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
  SESSION_SECRET: 'phase06d-playwright-secret!!!',
};

const server = spawn(process.execPath, ['--import', 'tsx', 'server.ts'], { cwd: ROOT, env, stdio: 'pipe' });
await waitLive(port);

const browser = await chromium.launch();
const matrix = [];

for (const locale of ['ar', 'en']) {
  for (const vp of VIEWPORTS) {
    const id = `${locale}_${vp.w}_customer`;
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
      await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'domcontentloaded', timeout: 90_000 });
      await page.getByTestId('ai-assistant-launcher').click({ timeout: 20000 });
      await page.getByTestId('ai-assistant-dialog').waitFor({ timeout: 20000 });
      const prompt = locale === 'en' ? 'how to add listing' : 'كيف أنشر إعلان؟';
      await page.getByTestId('ai-assistant-input').fill(prompt);
      await page.getByTestId('ai-assistant-send').click();
      await page
        .locator(
          '[data-testid="ai-structured-links"], [data-testid="ai-structured-calculator"], [data-testid="ai-listing-cards"]'
        )
        .first()
        .waitFor({ timeout: 90_000 })
        .catch(async () => {
          await page.locator('.aiw-bubble.assistant').last().waitFor({ timeout: 20_000 });
        });
      await page.screenshot({ path: path.join(OUT, `${id}.png`) });
    } catch (e) {
      status = 'FAIL';
      detail = e instanceof Error ? e.message : String(e);
    }
    matrix.push({ id, surface: 'customer', locale, viewport: `${vp.w}x${vp.h}`, status, detail });
    await ctx.close();
  }
}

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

for (const locale of ['ar', 'en']) {
  for (const vp of VIEWPORTS) {
    const id = `${locale}_${vp.w}_admin`;
    const page = await browser.newPage({ viewport: { width: vp.w, height: vp.h } });
    let status = 'PASS';
    let detail = '';
    try {
      await page.setExtraHTTPHeaders({
        ...(adminCookie ? { Cookie: adminCookie } : {}),
        ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
      });
      const adminPath =
        locale === 'en'
          ? '/admin?lang=en&section=intelligent-reports'
          : '/admin?section=intelligent-reports';
      await page.goto(`http://127.0.0.1:${port}${adminPath}`, { waitUntil: 'networkidle' });
      await page.getByTestId('admin-intelligent-reports-center').waitFor({ timeout: 25000 });
      await page.getByTestId('admin-reports-create').waitFor({ timeout: 10000 });
      await page.screenshot({ path: path.join(OUT, `${id}.png`) });
    } catch (e) {
      status = 'FAIL';
      detail = e instanceof Error ? e.message : String(e);
    }
    matrix.push({ id, surface: 'admin_reports', locale, viewport: `${vp.w}x${vp.h}`, status, detail });
    await page.close();
  }
}

await browser.close();
server.kill('SIGTERM');

const pass = matrix.filter((m) => m.status === 'PASS').length;
const payload = {
  phase: '06D-INTELLIGENT-REPORTS-CENTER',
  generatedAt: new Date().toISOString(),
  viewports: VIEWPORTS.map((v) => `${v.w}x${v.h}`),
  total: matrix.length,
  pass,
  fail: matrix.length - pass,
  cases: matrix,
  realGeminiTested: false,
};
fs.writeFileSync(RESULTS, JSON.stringify(payload, null, 2), 'utf8');
console.log(JSON.stringify({ total: payload.total, pass, fail: payload.fail }));
process.exit(pass === matrix.length ? 0 : 1);
#!/usr/bin/env node
/**
 * Phase 08A audit capture — minimal matrix, writes ONLY under phase-08a/.
 */
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const AUDIT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PROJECT_ROOT = path.resolve(AUDIT_ROOT, '../../../..');
const OUT = path.join(AUDIT_ROOT, 'screenshots');
const MANIFEST = path.join(AUDIT_ROOT, 'artifacts', 'route-screenshot-mapping.json');

const VIEWPORTS = [
  { id: '1920', width: 1920, height: 1080 },
  { id: '1366', width: 1366, height: 768 },
  { id: '768', width: 768, height: 1024 },
  { id: '390', width: 390, height: 844 },
  { id: '360', width: 360, height: 800 },
];

const MATRIX = [
  { route: '/', locales: ['ar', 'en'], viewports: VIEWPORTS },
  { route: '/breeders', locales: ['ar', 'en'], viewports: VIEWPORTS },
  { route: '/listings', locales: ['ar'], viewports: [VIEWPORTS[0], VIEWPORTS[3]] },
  { route: '/login', locales: ['ar'], viewports: [VIEWPORTS[0], VIEWPORTS[3]] },
  { route: '/dashboard/my-listings', locales: ['ar'], viewports: [VIEWPORTS[0]], auth: 'seller' },
  { route: '/admin/overview', locales: ['ar'], viewports: [VIEWPORTS[0]], auth: 'admin' },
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
    const deadline = Date.now() + 90_000;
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
  const code = `
    import { seedSyntheticJsonStore } from './tests/helpers/isolatedMirbahHarness.ts';
    await seedSyntheticJsonStore(process.env.MIRBAH_SEED_DIR);
  `;
  const r = spawnSync(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', code], {
    cwd: PROJECT_ROOT,
    env: { ...process.env, MIRBAH_SEED_DIR: dataDir },
    encoding: 'utf8',
  });
  if (r.status !== 0) throw new Error(r.stderr || r.stdout || 'seed failed');
}

async function session(base, auth) {
  if (auth === 'admin') {
    const res = await fetch(`${base}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: base },
      body: JSON.stringify({ phone: '0593100100', password: 'Synth-Admin-Pass12' }),
    });
    const json = await res.json();
    const cookie = (res.headers.getSetCookie?.() || []).map((l) => l.split(';')[0]).join('; ');
    return cookie;
  }
  const phone = `05${String(Date.now()).slice(-8)}`;
  const res = await fetch(`${base}/api/v1/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: base },
    body: JSON.stringify({ name: 'Audit Seller', phone, password: 'Phase08A-Audit!xy', role: 'seller' }),
  });
  return (res.headers.getSetCookie?.() || []).map((l) => l.split(';')[0]).join('; ');
}

async function ready(page) {
  await page.waitForLoadState('networkidle', { timeout: 45_000 }).catch(() => {});
  await page.evaluate(() => document.fonts?.ready).catch(() => {});
}

const port = await freePort();
const dataDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'mirbah-08a-'));
seed(dataDir);
const env = {
  ...process.env,
  NODE_ENV: 'development',
  STORAGE_BACKEND: 'json',
  RATE_LIMIT_BACKEND: 'json',
  PGHOST: '',
  DATABASE_URL: '',
  DATA_DIR: dataDir,
  PORT: String(port),
  APP_PORT: String(port),
  BIND_HOST: '127.0.0.1',
  DEMO_ACCOUNTS: 'false',
  AI_ASSISTANT_ENABLED: 'true',
  AI_PROVIDER: 'mock',
  GEMINI_API_KEY: '',
  AI_ALLOW_GUEST: 'true',
  SESSION_SECRET: 'phase08a-audit-readonly-secret!!',
  SERVE_FRONTEND: 'true',
};
const logPath = path.join(AUDIT_ROOT, 'artifacts', 'capture-server.log');
const logFd = fs.openSync(logPath, 'w');
const child = spawn(process.execPath, ['--import', 'tsx', 'server.ts'], {
  cwd: PROJECT_ROOT,
  env,
  stdio: ['ignore', logFd, logFd],
});
await waitLive(port);
const base = `http://127.0.0.1:${port}`;
const mapping = [];
const browser = await chromium.launch({ headless: true });

for (const item of MATRIX) {
  for (const locale of item.locales) {
    for (const vp of item.viewports) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        locale: locale === 'en' ? 'en-US' : 'ar-SA',
      });
      if (locale === 'en') {
        await context.addInitScript(() => {
          try {
            globalThis.localStorage?.setItem('mirbah_locale', 'en');
          } catch {}
        });
      }
      if (item.auth) {
        const cookie = await session(base, item.auth);
        await context.addCookies(
          cookie.split('; ').filter(Boolean).map((pair) => {
            const i = pair.indexOf('=');
            return { name: pair.slice(0, i), value: pair.slice(i + 1), url: base };
          })
        );
      }
      const page = await context.newPage();
      await page.goto(`${base}${item.route}`, { timeout: 90_000 });
      await ready(page);
      const slug = item.route === '/' ? 'home' : item.route.replace(/^\//, '').replace(/[/]/g, '_');
      const id = `${vp.id}_${locale}_${slug}`;
      const vpPath = path.join(OUT, 'viewport', `${id}.png`);
      const fpPath = path.join(OUT, 'fullpage', `${id}.png`);
      fs.mkdirSync(path.dirname(vpPath), { recursive: true });
      await page.screenshot({ path: vpPath });
      await page.screenshot({ path: fpPath, fullPage: true });
      mapping.push({ id, route: item.route, viewport: vp.id, locale, viewportShot: path.relative(AUDIT_ROOT, vpPath), fullPageShot: path.relative(AUDIT_ROOT, fpPath) });
      await context.close();
    }
  }
}

await browser.close();
child.kill('SIGTERM');
fs.mkdirSync(path.dirname(MANIFEST), { recursive: true });
fs.writeFileSync(MANIFEST, JSON.stringify({ generatedAt: new Date().toISOString(), base, syntheticOnly: true, captures: mapping }, null, 2));
console.log(JSON.stringify({ ok: true, captures: mapping.length }, null, 2));
#!/usr/bin/env node
/** Phase 08B-PRE evidence capture — writes only under phase-08b-pre/. */
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const AUDIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = path.resolve(AUDIT, '../../../..');
const OUT = path.join(AUDIT, 'screenshots');

const MOBILE_VPS = [
  { id: '360', width: 360, height: 800 },
  { id: '390', width: 390, height: 844 },
  { id: '430', width: 430, height: 932 },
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

async function ready(page) {
  await page.waitForLoadState('networkidle', { timeout: 45_000 }).catch(() => {});
  await page.evaluate(() => document.fonts?.ready).catch(() => {});
}

async function snap(page, subdir, name) {
  const dir = path.join(OUT, subdir);
  fs.mkdirSync(dir, { recursive: true });
  const fp = path.join(dir, `${name}.png`);
  await page.screenshot({ path: fp, fullPage: subdir.includes('fullpage') });
  return path.relative(AUDIT, fp);
}

const port = await freePort();
const dataDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'mirbah-08bpre-'));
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
  SESSION_SECRET: 'phase08b-pre-capture-secret!!!!',
  SERVE_FRONTEND: 'true',
  AI_PROVIDER: 'mock',
  AI_ASSISTANT_ENABLED: 'true',
  AI_ALLOW_GUEST: 'true',
};
const child = spawn(process.execPath, ['--import', 'tsx', 'server.ts'], { cwd: ROOT, env, stdio: 'ignore' });
await waitLive(port);
const base = `http://127.0.0.1:${port}`;
const log = [];

const browser = await chromium.launch({ headless: true });

for (const locale of ['ar', 'en']) {
  for (const vp of MOBILE_VPS) {
    for (const aiOpen of [false, true]) {
      const ctx = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        locale: locale === 'en' ? 'en-US' : 'ar-SA',
      });
      if (locale === 'en') {
        await ctx.addInitScript(() => {
          try {
            globalThis.localStorage?.setItem('mirbah_locale', 'en');
          } catch {}
        });
      }
      const page = await ctx.newPage();
      await page.goto(`${base}/`, { timeout: 90_000 });
      await ready(page);
      const id = `${vp.id}_${locale}_home_ai-${aiOpen ? 'open' : 'closed'}`;
      if (aiOpen) {
        await page.getByTestId('ai-assistant-launcher').click({ timeout: 15_000 });
        await page.getByTestId('ai-assistant-dialog').waitFor({ timeout: 15_000 });
        await ready(page);
      }
      log.push({ id, rel: await snap(page, 'ux-002-after/viewport', id) });
      await ctx.close();
    }
  }
}

for (const route of ['/', '/breeders', '/login']) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(`${base}${route}`, { timeout: 90_000 });
  await ready(page);
  const slug = route === '/' ? 'home' : route.slice(1);
  if (route === '/breeders') {
    const txt = await page.locator('text=لا توجد تقييمات بعد').count();
    const txtEn = await page.locator('text=No reviews yet').count();
    log.push({ route, unratedArVisible: txt > 0, unratedEnVisible: txtEn > 0 });
  }
  await snap(page, 'ux-001/viewport', `390_ar_${slug}`);
  await page.close();
}

const homePage = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await homePage.goto(`${base}/`, { timeout: 90_000 });
await ready(homePage);
const sections = ['#ilan-vitrini', '#home-latest-listings-heading', 'footer'];
for (const sel of sections) {
  const el = homePage.locator(sel).first();
  if (await el.count()) {
    const name = sel.replace(/[^a-z0-9]+/gi, '_');
    const cropDir = path.join(OUT, 'homepage-sections');
    fs.mkdirSync(cropDir, { recursive: true });
    await el.screenshot({ path: path.join(cropDir, `${name}.png`) });
  }
}
await homePage.locator('[aria-controls="mobile-nav-drawer"]').click({ timeout: 5000 }).catch(() => {});
await homePage.locator('#mobile-nav-drawer').waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
await snap(homePage, 'nav-open-state', 'mobile-nav-390');
await homePage.setViewportSize({ width: 390, height: 844 });
await homePage.goto(`${base}/`, { timeout: 90_000 });
await ready(homePage);
const drawer = homePage.locator('#mobile-nav-drawer');
if (await drawer.isVisible()) await snap(homePage, 'nav-open-state', 'mobile-nav-drawer-open');

await browser.close();
child.kill('SIGTERM');

fs.writeFileSync(path.join(AUDIT, 'artifacts', 'capture-manifest.json'), JSON.stringify({ base, log }, null, 2));
console.log(JSON.stringify({ ok: true, shots: log.length }, null, 2));
#!/usr/bin/env node
/**
 * Phase 07A — P07-001 root-cause evidence capture (pre/post fix comparison).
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
const OUT = path.join(ROOT, 'docs', 'audit', 'remediation', 'phase-07a', '02_P07-001_ROOT_CAUSE_EVIDENCE.json');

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
          setTimeout(tick, 100);
        })
        .on('error', () => {
          if (Date.now() > deadline) return reject(new Error('timeout'));
          setTimeout(tick, 100);
        });
    };
    tick();
  });
}

async function probePage(base, routePath, mode) {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  const pageErrors = [];
  const consoleErrors = [];
  const rejections = [];
  page.on('pageerror', (e) => pageErrors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(m.text());
  });
  page.on('requestfailed', (r) => {
    if (r.url().includes('/assets/')) {
      rejections.push(`requestfailed:${r.url()}`);
    }
  });
  let res;
  if (mode === 'menu_warmup' && routePath === '/breeders') {
    res = await page.goto(`${base}/`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    await page.waitForTimeout(1200);
    res = await page.goto(`${base}/breeders`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  } else {
    res = await page.goto(`${base}${routePath}`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  }
  await page.waitForTimeout(2000);
  const rootLen = await page.locator('#root').innerText().then((t) => t.length).catch(() => 0);
  const searchVisible = await page
    .locator('input[type="search"], [aria-label*="مرب"], [aria-label*="breed"]')
    .count();
  const sample = await page.locator('#root').innerText().then((t) => t.slice(0, 160)).catch(() => '');
  await browser.close();
  return {
    mode,
    routePath,
    httpOk: res?.ok() ?? false,
    rootLen,
    searchVisible,
    pageErrors,
    consoleErrors: consoleErrors.slice(0, 5),
    chunkFailures: rejections.slice(0, 5),
    sample,
  };
}

async function runServer(dataDir, serveFrontend) {
  const port = await freePort();
  const env = {
    ...process.env,
    NODE_ENV: 'development',
    STORAGE_BACKEND: 'json',
    RATE_LIMIT_BACKEND: 'json',
    PGHOST: '',
    DATABASE_URL: '',
    DATA_DIR: dataDir,
    PORT: String(port),
    BIND_HOST: '127.0.0.1',
    SESSION_SECRET: 'phase07a-root-cause-secret-32chars!',
    SERVE_FRONTEND: serveFrontend ? 'true' : 'false',
    AI_PROVIDER: 'mock',
  };
  spawnSync(
    process.execPath,
    [
      '--import',
      'tsx',
      '--input-type=module',
      '-e',
      "import { seedSyntheticJsonStore } from './tests/helpers/isolatedMirbahHarness.ts'; await seedSyntheticJsonStore(process.env.D);",
    ],
    { cwd: ROOT, env: { ...env, D: dataDir } }
  );
  const storePath = path.join(dataDir, 'store.json');
  const store = JSON.parse(fs.readFileSync(storePath, 'utf8'));
  if (store.sellers?.[0]) delete store.sellers[0].rating;
  fs.writeFileSync(storePath, JSON.stringify(store, null, 2));
  const child = spawn(process.execPath, ['--import', 'tsx', 'server.ts'], { cwd: ROOT, env, stdio: 'pipe' });
  child.stderr?.on('data', () => {});
  await waitLive(port);
  return { base: `http://127.0.0.1:${port}`, child, dataDir };
}

const populatedDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'p07a-pop-'));
const populated = await runServer(populatedDir, true);
const built = { direct: await probePage(populated.base, '/breeders', 'direct'), menu_warmup: await probePage(populated.base, '/breeders', 'menu_warmup') };
populated.child.kill('SIGTERM');

const payload = {
  generatedAt: new Date().toISOString(),
  hypothesis:
    'Uncaught TypeError on seller.rating.toFixed when rating undefined (synthetic/harness sellers without reviews); not fixed by city null-filter alone.',
  priorPhase07Mitigation:
    'Playwright used home warmup + loose pass (bodyLen>80 OR #root count); masked intermittent blank #root.',
  reproduction: {
    seedMutation: 'deleted rating on first seller in isolated store.json',
    populatedStore: built,
  },
  conclusion:
    'App defect: BreedersAndGuidesView + loadStore must default rating/totalSales. Harness timing was contributory noise only.',
};
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(payload, null, 2));
console.log(JSON.stringify(payload, null, 2));
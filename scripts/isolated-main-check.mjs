#!/usr/bin/env node
/* eslint-disable no-undef -- page.evaluate browser globals */
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const freePort = () =>
  new Promise((res, rej) => {
    const s = net.createServer();
    s.listen(0, '127.0.0.1', () => {
      const p = s.address().port;
      s.close(() => res(p));
    });
    s.on('error', rej);
  });

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'main-chk-'));
spawnSync(
  process.execPath,
  [
    '--import',
    'tsx',
    '--input-type=module',
    '-e',
    `import { seedSyntheticJsonStore } from './tests/helpers/isolatedMirbahHarness.ts'; await seedSyntheticJsonStore(process.env.MIRBAH_SEED_DIR);`,
  ],
  { cwd: ROOT, env: { MIRBAH_SEED_DIR: dataDir } },
);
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
  APP_URL: base,
  BIND_HOST: '127.0.0.1',
  SESSION_SECRET: 'main-check-secret-32chars!!!!!!',
  SERVE_FRONTEND: 'true',
  AI_PROVIDER: 'mock',
  AI_ASSISTANT_ENABLED: 'false',
  DEMO_ACCOUNTS: 'false',
  TRUST_PROXY: '0',
  DISABLE_HMR: 'true',
};
const child = spawn(process.execPath, ['--import', 'tsx', 'server.ts'], { cwd: ROOT, env, stdio: 'ignore' });
await new Promise((res, rej) => {
  const d = Date.now() + 60_000;
  const tick = () =>
    http
      .get({ hostname: '127.0.0.1', port, path: '/api/v1/live' }, (r) => {
        r.resume();
        if (r.statusCode === 200) return res();
        if (Date.now() > d) return rej(new Error('timeout'));
        setTimeout(tick, 200);
      })
      .on('error', () => setTimeout(tick, 200));
  tick();
});
const browser = await chromium.launch();
const page = await (await browser.newContext()).newPage();
const consoleLog = [];
const badModules = [];
page.on('console', (m) => consoleLog.push(`${m.type()}: ${m.text()}`));
page.on('pageerror', (e) => consoleLog.push(`pageerror: ${e.message}`));
page.on('response', (res) => {
  const url = res.url();
  const ct = res.headers()['content-type'] || '';
  if (ct.includes('image/jpeg') || (url.includes('main.tsx') && !ct.includes('javascript'))) {
    badModules.push({ url, ct, status: res.status() });
  }
});
const nav = await page.goto(`${base}/`, { waitUntil: 'domcontentloaded', timeout: 90_000 });
try {
  await page.waitForFunction(
    () => document.querySelectorAll('main').length === 1 && Boolean(document.querySelector('h1')),
    { timeout: 60_000 },
  );
} catch (err) {
  const diag = await page.evaluate(() => ({
    mains: document.querySelectorAll('main').length,
    h1: document.querySelectorAll('h1').length,
    rootKids: document.getElementById('root')?.childElementCount ?? 0,
    rootHtml: document.getElementById('root')?.innerHTML?.slice(0, 300) ?? '',
    text: document.body?.innerText?.slice(0, 200) ?? '',
    scripts: [...document.querySelectorAll('script[src]')].map((s) => s.getAttribute('src')),
  }));
  console.error(
    JSON.stringify(
      { base, http: nav?.status(), diag, badModules, consoleLog: consoleLog.slice(0, 20) },
      null,
      2,
    ),
  );
  throw err;
}
const diag = await page.evaluate(() => ({
  mains: document.querySelectorAll('main').length,
  h1: document.querySelectorAll('h1').length,
  rootKids: document.getElementById('root')?.childElementCount ?? 0,
  text: document.body?.innerText?.slice(0, 120) ?? '',
}));
console.log(diag);
child.kill('SIGTERM');
await browser.close();
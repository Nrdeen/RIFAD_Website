#!/usr/bin/env node
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.listen(0, '127.0.0.1', () => {
      const port = s.address().port;
      s.close(() => resolve(port));
    });
    s.on('error', reject);
  });
}

const port = await freePort();
const dataDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'p07b-'));
spawnSync(
  process.execPath,
  [
    '--import',
    'tsx',
    '--input-type=module',
    '-e',
    "import { seedSyntheticJsonStore } from './tests/helpers/isolatedMirbahHarness.ts'; await seedSyntheticJsonStore(process.env.D);",
  ],
  { cwd: ROOT, env: { ...process.env, D: dataDir } }
);
const env = {
  ...process.env,
  NODE_ENV: 'development',
  STORAGE_BACKEND: 'json',
  DATA_DIR: dataDir,
  PORT: String(port),
  BIND_HOST: '127.0.0.1',
  SESSION_SECRET: 'phase07-playwright-secret-32chars!!!',
  SERVE_FRONTEND: 'true',
  AI_PROVIDER: 'mock',
};
const child = spawn(process.execPath, ['--import', 'tsx', 'server.ts'], { cwd: ROOT, env, stdio: 'pipe' });
await new Promise((resolve) => {
  const tick = () => {
    http
      .get({ hostname: '127.0.0.1', port, path: '/api/v1/live' }, (res) => {
        res.resume();
        if (res.statusCode === 200) resolve();
        else setTimeout(tick, 100);
      })
      .on('error', () => setTimeout(tick, 100));
  };
  tick();
});
const base = `http://127.0.0.1:${port}`;
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
const res = await page.goto(`${base}/breeders`, { waitUntil: 'domcontentloaded', timeout: 120_000 });
await page.waitForTimeout(3000);
const rootLen = await page.locator('#root').innerText().then((t) => t.length).catch(() => 0);
const html = await page.content();
console.log(JSON.stringify({ ok: res?.ok(), rootLen, errors, htmlLen: html.length }, null, 2));
await browser.close();
child.kill('SIGTERM');
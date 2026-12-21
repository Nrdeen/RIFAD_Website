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
const STORE_MEDIA =
  process.env.LOGO_SCREENSHOT_DIR ||
  path.join(
    'C:/Users/nrdan/AppData/Local/Cursor/AgentStores/cursor_agent_stores/bc-03e9f242-650d-48d4-baaa-f402c52a0927/files/media/rifad-logo-integration-after'
  );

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
        setTimeout(tick, 250);
      }).on('error', () => {
        if (Date.now() > deadline) return reject(new Error('timeout'));
        setTimeout(tick, 250);
      });
    };
    tick();
  });
}

const shots = [
  { id: 'home-ar-desktop', route: '/', locale: 'ar', width: 1440 },
  { id: 'home-en-desktop', route: '/', locale: 'en', width: 1440 },
  { id: 'home-ar-mobile', route: '/', locale: 'ar', width: 390 },
  { id: 'login-ar-tablet', route: '/login', locale: 'ar', width: 768 },
  { id: 'admin-ar-desktop', route: '/admin', locale: 'ar', width: 1440 },
];

fs.mkdirSync(STORE_MEDIA, { recursive: true });
const port = await freePort();
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rifad-logo-shot-'));
spawnSync(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', `import { seedSyntheticJsonStore } from './tests/helpers/isolatedMirbahHarness.ts'; await seedSyntheticJsonStore(process.env.MIRBAH_SEED_DIR);`], {
  cwd: ROOT,
  env: { ...process.env, MIRBAH_SEED_DIR: dataDir },
});
const env = {
  ...process.env,
  NODE_ENV: 'development',
  STORAGE_BACKEND: 'json',
  DATA_DIR: dataDir,
  PORT: String(port),
  APP_PORT: String(port),
  NGINX_PORT: '',
  BIND_HOST: '127.0.0.1',
  SESSION_SECRET: 'rifad-logo-shot-secret-32chars!!',
  SERVE_FRONTEND: 'true',
  TRUST_PROXY: '0',
};
const child = spawn(process.execPath, ['--import', 'tsx', 'server.ts'], { cwd: ROOT, env, stdio: 'ignore' });
await waitLive(port);
const base = `http://127.0.0.1:${port}`;
const browser = await chromium.launch({ headless: true });
for (const s of shots) {
  const ctx = await browser.newContext({
    viewport: { width: s.width, height: s.width > 500 ? 900 : 844 },
    locale: s.locale === 'ar' ? 'ar-SA' : 'en-US',
  });
  const page = await ctx.newPage();
  if (s.route === '/admin') {
    await ctx.request.post(`${base}/api/v1/auth/login`, {
      data: { phone: '0593100100', password: 'Synth-Admin-Pass12' },
      headers: { Origin: base, 'Content-Type': 'application/json' },
    });
  }
  await page.goto(`${base}${s.route}`, { waitUntil: 'networkidle', timeout: 90_000 });
  await page.screenshot({ path: path.join(STORE_MEDIA, `${s.id}.png`), fullPage: false });
  await ctx.close();
}
await browser.close();
child.kill('SIGTERM');
console.log(JSON.stringify({ ok: true, out: STORE_MEDIA, count: shots.length }, null, 2));
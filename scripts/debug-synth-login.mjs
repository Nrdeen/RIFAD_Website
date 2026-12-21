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
const freePort = () =>
  new Promise((res, rej) => {
    const s = net.createServer();
    s.listen(0, '127.0.0.1', () => {
      const p = s.address().port;
      s.close(() => res(p));
    });
    s.on('error', rej);
  });
const waitLive = (port) =>
  new Promise((res, rej) => {
    const d = Date.now() + 60_000;
    const t = () =>
      http
        .get({ hostname: '127.0.0.1', port, path: '/api/v1/live' }, (r) => {
          r.resume();
          if (r.statusCode === 200) return res();
          if (Date.now() > d) return rej(new Error('timeout'));
          setTimeout(t, 200);
        })
        .on('error', () => {
          if (Date.now() > d) return rej(new Error('timeout'));
          setTimeout(t, 200);
        });
    t();
  });

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dbg-login-'));
spawnSync(
  process.execPath,
  [
    '--import',
    'tsx',
    '--input-type=module',
    '-e',
    `import { seedSyntheticJsonStore } from './tests/helpers/isolatedMirbahHarness.ts'; await seedSyntheticJsonStore(process.env.MIRBAH_SEED_DIR);`,
  ],
  { cwd: ROOT, env: { ...process.env, MIRBAH_SEED_DIR: dataDir } },
);
const port = await freePort();
const base = `http://127.0.0.1:${port}`;
const env = {
  NODE_ENV: 'development',
  STORAGE_BACKEND: 'json',
  RATE_LIMIT_BACKEND: 'json',
  DATA_DIR: dataDir,
  PORT: String(port),
  APP_PORT: String(port),
  BIND_HOST: '127.0.0.1',
  SESSION_SECRET: 'dbg-login-secret-32chars!!!!!!!',
  SERVE_FRONTEND: 'true',
  APP_URL: base,
};
const child = spawn(process.execPath, ['--import', 'tsx', 'server.ts'], { cwd: ROOT, env, stdio: 'ignore' });
try {
  await waitLive(port);
  const browser = await chromium.launch();
  const context = await browser.newContext();
  const page = await context.newPage();
  for (const cred of [
    { label: 'admin', phone: '0593100100', password: 'Synth-Admin-Pass12' },
    { label: 'seller', phone: '0598880204', password: 'MirbahDemo2025!Commission' },
  ]) {
    const res = await page.request.post(`${base}/api/v1/auth/login`, {
      data: { phone: cred.phone, password: cred.password },
      headers: { Origin: base, Referer: `${base}/login` },
    });
    console.log(cred.label, res.status(), await res.text());
    await page.goto(`${base}/dashboard`, { waitUntil: 'domcontentloaded' });
    console.log(cred.label, 'url', page.url());
  }
  await browser.close();
} finally {
  child.kill('SIGTERM');
}
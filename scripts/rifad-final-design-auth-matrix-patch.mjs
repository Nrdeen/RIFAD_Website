#!/usr/bin/env node
/* eslint-disable no-undef -- browser globals in page.evaluate / addInitScript */
/** Re-run auth-only matrix rows and merge into visual-matrix.json */
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MATRIX_PATH = path.join(
  ROOT,
  'docs/audit/remediation/rifad-final-design-integration/artifacts/visual-matrix.json',
);
const BASE_ENV_PORT = async () => {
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
      const d = Date.now() + 120_000;
      const tick = () =>
        http
          .get({ hostname: '127.0.0.1', port, path: '/api/v1/live' }, (r) => {
            r.resume();
            if (r.statusCode === 200) return res();
            if (Date.now() > d) return rej(new Error('timeout'));
            setTimeout(tick, 250);
          })
          .on('error', () => {
            if (Date.now() > d) return rej(new Error('timeout'));
            setTimeout(tick, 250);
          });
      tick();
    });
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rif-auth-patch-'));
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
    APP_URL: base,
    BIND_HOST: '127.0.0.1',
    SESSION_SECRET: 'rif-auth-patch-secret-32chars!!',
    SERVE_FRONTEND: 'true',
    AI_PROVIDER: 'mock',
    AI_ASSISTANT_ENABLED: 'false',
    DEMO_ACCOUNTS: 'false',
    TRUST_PROXY: '0',
  };
  const child = spawn(process.execPath, ['--import', 'tsx', 'server.ts'], { cwd: ROOT, env, stdio: 'ignore' });
  await waitLive(port);
  return { base, child };
};

async function loginSession(context, base, phone, password) {
  const body = JSON.stringify({ phone, password });
  const u = new URL(`${base}/api/v1/auth/login`);
  const setCookies = await new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: u.hostname,
        port: u.port,
        path: u.pathname,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body),
          Origin: base,
          Referer: `${base}/login`,
        },
      },
      (res) => {
        res.resume();
        resolve({ cookies: res.headers['set-cookie'] || [], status: res.statusCode });
      },
    );
    req.on('error', reject);
    req.write(body);
    req.end();
  });
  if (setCookies.status !== 200 || !setCookies.cookies.length) return false;
  await context.addCookies(
    setCookies.cookies.map((line) => {
      const [pair] = line.split(';');
      const eq = pair.indexOf('=');
      return { name: pair.slice(0, eq), value: pair.slice(eq + 1), url: base };
    }),
  );
  return true;
}

const matrix = JSON.parse(fs.readFileSync(MATRIX_PATH, 'utf8'));
const skipRows = matrix.results.filter((r) => r.status === 'skip');
const VIEWPORTS = {
  390: { width: 390, height: 844 },
  1280: { width: 1280, height: 800 },
};
const { base, child } = await BASE_ENV_PORT();
const browser = await chromium.launch({ headless: true });
const updated = [];

for (const row of skipRows) {
  const vp = VIEWPORTS[row.viewport];
  const context = await browser.newContext({
    viewport: vp,
    locale: row.locale === 'ar' ? 'ar-SA' : 'en-US',
  });
  const page = await context.newPage();
  await page.addInitScript(
    ({ lc, th }) => {
      localStorage.setItem('souq-lang', lc);
      localStorage.setItem('souq-theme', th);
      if (th === 'dark') document.documentElement.classList.add('dark');
      else document.documentElement.classList.remove('dark');
    },
    { lc: row.locale, th: row.theme },
  );
  const cred =
    row.role === 'admin'
      ? { phone: '0593100100', password: 'Synth-Admin-Pass12' }
      : { phone: '0598880204', password: 'MirbahDemo2025!Commission' };
  const ok = await loginSession(context, base, cred.phone, cred.password);
  if (!ok) {
    updated.push({ ...row, status: 'skip', detail: 'login_failed' });
    await context.close();
    continue;
  }
  const res = await page.goto(`${base}${row.route}`, { waitUntil: 'domcontentloaded', timeout: 45_000 });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
  let status = 'pass';
  let detail = '';
  if (!res || res.status() >= 400) {
    status = 'fail';
    detail = `http=${res?.status()}`;
  } else if (overflow && vp.width < 768) {
    status = 'warn';
    detail = 'horizontal_overflow';
  }
  updated.push({ ...row, status, detail, http: res?.status() });
  await context.close();
}
await browser.close();
child.kill('SIGTERM');

const byKey = (r) => `${r.route}|${r.viewport}|${r.locale}|${r.theme}|${r.role}`;
const patchMap = Object.fromEntries(updated.map((r) => [byKey(r), r]));
matrix.results = matrix.results.map((r) => patchMap[byKey(r)] || r);
matrix.pass = matrix.results.filter((r) => r.status === 'pass').length;
matrix.warn = matrix.results.filter((r) => r.status === 'warn').length;
matrix.fail = matrix.results.filter((r) => r.status === 'fail').length;
matrix.skip = matrix.results.filter((r) => r.status === 'skip').length;
matrix.authPatchAt = new Date().toISOString();
fs.writeFileSync(MATRIX_PATH, JSON.stringify(matrix, null, 2));
console.log(JSON.stringify({ pass: matrix.pass, skip: matrix.skip, fail: matrix.fail }, null, 2));
#!/usr/bin/env node
/** Chromium only — mock AI, synthetic server. Writes under phase-06b-ai-advanced/screenshots/ */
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
const dataDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'mirbah-06b-'));
seed(dataDir);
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
  SESSION_SECRET: 'phase06b-playwright-secret!!!',
};
const child = spawn(process.execPath, ['--import', 'tsx', 'server.ts'], { cwd: ROOT, env, stdio: 'ignore' });
await waitLive(port);
const base = `http://127.0.0.1:${port}`;
const browser = await chromium.launch({ headless: true });
for (const [locale, vp] of [
  ['ar', { width: 1280, height: 800 }],
  ['en', { width: 390, height: 844 }],
]) {
  const ctx = await browser.newContext({ viewport: vp, locale: locale === 'en' ? 'en-US' : 'ar-SA' });
  if (locale === 'en') {
    await ctx.addInitScript(() => {
      try {
        localStorage.setItem('mirbah_locale', 'en');
      } catch {}
    });
  }
  const page = await ctx.newPage();
  await page.goto(base, { timeout: 90_000 });
  await page.getByTestId('ai-assistant-launcher').click();
  await page.getByTestId('ai-assistant-dialog').waitFor({ timeout: 20_000 });
  const shot = path.join(OUT, `${locale}_${vp.width}_ai_open.png`);
  fs.mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: shot });
  await ctx.close();
}
await browser.close();
child.kill('SIGTERM');
fs.mkdirSync(path.join(AUDIT, 'artifacts'), { recursive: true });
fs.writeFileSync(
  path.join(AUDIT, 'artifacts', 'playwright-phase06b-results.json'),
  JSON.stringify({ ok: true, base, shots: fs.readdirSync(OUT) }, null, 2)
);
console.log(JSON.stringify({ ok: true }, null, 2));
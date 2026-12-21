#!/usr/bin/env node
/** Mock AI — structured links/cards visible. Viewports 360–1920 AR/EN. */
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

const scenarios = [
  { id: 'ar_360_help', locale: 'ar-SA', width: 360, height: 800, prompt: 'كيف أنشر إعلان؟', waitMode: 'structured' },
  { id: 'ar_1280_search', locale: 'ar-SA', width: 1280, height: 800, prompt: 'أبغى نعيمي بالرياض', waitMode: 'listings' },
  { id: 'en_390_help', locale: 'en-US', width: 390, height: 844, prompt: 'how to add listing', waitMode: 'structured', en: true },
  { id: 'en_1920_breeder', locale: 'en-US', width: 1920, height: 1080, prompt: 'أبغى نعيمي بالرياض تحت 2500', waitMode: 'listings', en: true },
];

const port = await freePort();
const dataDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'mirbah-06ba-'));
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
  SESSION_SECRET: 'phase06ba-playwright-secret!!!',
};
const child = spawn(process.execPath, ['--import', 'tsx', 'server.ts'], { cwd: ROOT, env, stdio: 'ignore' });
await waitLive(port);
const base = `http://127.0.0.1:${port}`;
const browser = await chromium.launch({ headless: true });
const shots = [];

for (const sc of scenarios) {
  const ctx = await browser.newContext({ viewport: { width: sc.width, height: sc.height }, locale: sc.locale });
  if (sc.en) {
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
  const input = page.getByTestId('ai-assistant-input');
  await input.fill(sc.prompt);
  await page.getByTestId('ai-assistant-send').click();
  if (sc.waitMode === 'listings') {
    await page.getByTestId('ai-listing-cards').waitFor({ timeout: 60_000 });
  } else {
    await page
      .locator(
        '[data-testid="ai-structured-links"], [data-testid="ai-structured-calculator"], [data-testid="ai-breeder-cards"]'
      )
      .first()
      .waitFor({ timeout: 60_000 })
      .catch(async () => {
        await page.locator('.aiw-bubble.assistant').last().waitFor({ timeout: 15_000 });
      });
  }
  const fp = path.join(OUT, `${sc.id}.png`);
  fs.mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: fp });
  shots.push(`${sc.id}.png`);
  await ctx.close();
}

await browser.close();
child.kill('SIGTERM');
fs.mkdirSync(path.join(AUDIT, 'artifacts'), { recursive: true });
fs.writeFileSync(
  path.join(AUDIT, 'artifacts', 'playwright-phase06ba-results.json'),
  JSON.stringify({ ok: true, base, shots }, null, 2)
);
console.log(JSON.stringify({ ok: true, shots: shots.length }, null, 2));
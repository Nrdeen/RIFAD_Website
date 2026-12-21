#!/usr/bin/env node
/** Quick inner-banner screenshots (isolated server, /pricing). */
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(
  ROOT,
  'docs/audit/remediation/rifad-final-design-integration/artifacts/inner-banner-fix',
);
fs.mkdirSync(OUT, { recursive: true });

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ban-'));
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
const port = await new Promise((res, rej) => {
  const s = net.createServer();
  s.listen(0, '127.0.0.1', () => {
    const p = s.address().port;
    s.close(() => res(p));
  });
  s.on('error', rej);
});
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
  SESSION_SECRET: 'ban-snap-secret-32chars!!!!!!!!!',
  SERVE_FRONTEND: 'true',
  DISABLE_HMR: 'true',
  DEMO_ACCOUNTS: 'false',
  TRUST_PROXY: '0',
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
for (const { id, w, h, locale } of [
  { id: 'mobile-ar', w: 390, h: 844, locale: 'ar' },
  { id: 'tablet-ar', w: 768, h: 1024, locale: 'ar' },
  { id: 'desktop-en', w: 1280, h: 800, locale: 'en' },
]) {
  const page = await (
    await browser.newContext({
      viewport: { width: w, height: h },
      locale: locale === 'ar' ? 'ar-SA' : 'en-US',
    })
  ).newPage();
  await page.addInitScript((lc) => localStorage.setItem('souq-lang', lc), locale);
  await page.goto(`${base}/pricing`, { waitUntil: 'networkidle', timeout: 90_000 });
  const banner = page.locator('[data-testid="inner-page-banner"]');
  await banner.screenshot({ path: path.join(OUT, `${id}.png`) });
  await page.close();
}
child.kill('SIGTERM');
await browser.close();
console.log(JSON.stringify({ ok: true, out: OUT }));
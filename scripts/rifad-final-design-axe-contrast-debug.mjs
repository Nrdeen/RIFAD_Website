#!/usr/bin/env node
import http from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { AxeBuilder } from '@axe-core/playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'axe-d-'));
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
  SESSION_SECRET: 'x'.repeat(32),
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
const page = await (
  await browser.newContext({ locale: 'en-US', viewport: { width: 1280, height: 800 } })
).newPage();
await page.addInitScript(() => localStorage.setItem('souq-lang', 'en'));
await page.goto(`${base}/`, { waitUntil: 'networkidle', timeout: 60_000 });
const axe = await new AxeBuilder({ page }).analyze();
const v = axe.violations.find((x) => x.id === 'color-contrast');
console.log(
  JSON.stringify(
    v?.nodes?.map((n) => ({
      html: n.html?.slice(0, 300),
      fg: n.any?.[0]?.data?.fgColor,
      bg: n.any?.[0]?.data?.bgColor,
      summary: n.failureSummary,
    })),
    null,
    2,
  ),
);
child.kill('SIGTERM');
await browser.close();
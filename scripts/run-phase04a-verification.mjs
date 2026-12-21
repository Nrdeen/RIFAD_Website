#!/usr/bin/env node
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.listen(0, '127.0.0.1', () => {
      const port = s.address().port;
      s.close(() => resolve(port));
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

function seedSyntheticJson(dataDir) {
  const code = `
    import { seedSyntheticJsonStore } from './tests/helpers/isolatedMirbahHarness.ts';
    await seedSyntheticJsonStore(process.env.MIRBAH_SEED_DIR);
  `;
  const r = spawnSync(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', code], {
    cwd: ROOT,
    env: { ...process.env, MIRBAH_SEED_DIR: dataDir },
    encoding: 'utf8',
  });
  if (r.status !== 0) {
    console.error(r.stderr || r.stdout);
    process.exit(r.status ?? 1);
  }
}

const port = await freePort();
const isolatedData = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'mirbah-phase04a-'));
seedSyntheticJson(isolatedData);
const env = {
  ...process.env,
  NODE_ENV: 'development',
  STORAGE_BACKEND: 'json',
  RATE_LIMIT_BACKEND: 'json',
  DATA_DIR: isolatedData,
  PORT: String(port),
  APP_PORT: String(port),
  NGINX_PORT: '',
  BIND_HOST: '127.0.0.1',
  DEMO_ACCOUNTS: 'false',
  AI_ASSISTANT_ENABLED: 'false',
  SESSION_SECRET: 'phase04a-playwright-secret-32chars',
  SERVE_FRONTEND: 'true',
  PGHOST: '',
  PGPORT: '',
  PGDATABASE: '',
  PGUSER: '',
  PGPASSWORD: '',
  DATABASE_URL: '',
};
const child = spawn(process.execPath, ['--import', 'tsx', 'server.ts'], {
  cwd: ROOT,
  env,
  stdio: 'inherit',
});
await waitLive(port);
const base = `http://127.0.0.1:${port}`;
const pw = spawn(process.execPath, ['scripts/playwright-phase04a-financial.mjs'], {
  cwd: ROOT,
  env: { ...env, APP_BASE_URL: base, DATA_DIR: isolatedData },
  stdio: 'inherit',
});
const code = await new Promise((r) => pw.on('close', r));
child.kill('SIGTERM');
process.exit(code ?? 1);
#!/usr/bin/env node
/** Disposable JSON server + built dist (no Vite WS) + full responsive capture. */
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
    const deadline = Date.now() + 120_000;
    const tick = () => {
      http
        .get({ hostname: '127.0.0.1', port, path: '/api/v1/live' }, (res) => {
          res.resume();
          if (res.statusCode === 200) return resolve();
          if (Date.now() > deadline) return reject(new Error('timeout'));
          setTimeout(tick, 250);
        })
        .on('error', () => {
          if (Date.now() > deadline) return reject(new Error('timeout'));
          setTimeout(tick, 250);
        });
    };
    tick();
  });
}

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rifad015a-shot-'));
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

const PORT = process.env.APP_PORT ? Number(process.env.APP_PORT) : await freePort();
const base = `http://127.0.0.1:${PORT}`;
const env = {
  ...process.env,
  NODE_ENV: 'development',
  STORAGE_BACKEND: 'json',
  RATE_LIMIT_BACKEND: 'json',
  DATA_DIR: dataDir,
  PORT: String(PORT),
  APP_PORT: String(PORT),
  NGINX_PORT: '',
  APP_URL: base,
  BIND_HOST: '127.0.0.1',
  SESSION_SECRET: 'rifad015a-shot-secret-32chars!!!',
  SERVE_FRONTEND: 'true',
  AI_PROVIDER: 'mock',
  AI_ASSISTANT_ENABLED: 'true',
  DEMO_ACCOUNTS: 'false',
  TRUST_PROXY: '0',
  DISABLE_HMR: 'true',
};

const child = spawn(process.execPath, ['--import', 'tsx', 'server.ts'], { cwd: ROOT, env, stdio: 'ignore' });
let killed = false;
const shutdown = () => {
  if (killed) return;
  killed = true;
  child.kill('SIGTERM');
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

try {
  await waitLive(PORT);
  const r = spawnSync(process.execPath, ['scripts/rifad-015a-responsive-evidence.mjs'], {
    cwd: ROOT,
    env: {
      ...env,
      APP_BASE_URL: base,
      RIFAD015A_SKIP_PUBLIC: process.env.RIFAD015A_SKIP_PUBLIC || '',
      RIFAD015A_PUBLIC_ONLY: process.env.RIFAD015A_PUBLIC_ONLY || '',
    },
    stdio: 'inherit',
  });
  shutdown();
  try {
    fs.rmSync(dataDir, { recursive: true, force: true });
  } catch {
    // ignore
  }
  process.exit(r.status ?? 1);
} catch (err) {
  shutdown();
  console.error(err);
  process.exit(1);
}
#!/usr/bin/env node
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TASMEM4 = process.env.TASMEM4_DIR || 'C:\\Users\\nrdan\\Desktop\\Tasmem4-integration-temp';
const TASMEM4_PORT = Number(process.env.TASMEM4_PORT || 4178);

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

function waitHttp(port, pathname) {
  return new Promise((resolve, reject) => {
    const deadline = Date.now() + 120_000;
    const tick = () => {
      http
        .get({ hostname: '127.0.0.1', port, path: pathname }, (res) => {
          res.resume();
          if (res.statusCode && res.statusCode < 500) return resolve();
          if (Date.now() > deadline) return reject(new Error('timeout'));
          setTimeout(tick, 400);
        })
        .on('error', () => {
          if (Date.now() > deadline) return reject(new Error('timeout'));
          setTimeout(tick, 400);
        });
    };
    tick();
  });
}

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rif-compare-'));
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
  SESSION_SECRET: 'rif-compare-secret-32chars!!!!!!',
  SERVE_FRONTEND: 'true',
  AI_PROVIDER: 'mock',
  AI_ASSISTANT_ENABLED: 'false',
  DEMO_ACCOUNTS: 'false',
  TRUST_PROXY: '0',
};

const prodChild = spawn(process.execPath, ['--import', 'tsx', 'server.ts'], { cwd: ROOT, env, stdio: 'ignore' });
const tasmem4Child = spawn(
  process.execPath,
  ['./node_modules/vite/bin/vite.js', '--port', String(TASMEM4_PORT), '--host', '127.0.0.1'],
  { cwd: TASMEM4, env: { ...process.env, DISABLE_HMR: 'true' }, stdio: 'ignore' },
);
try {
  await waitHttp(port, '/api/v1/live');
  await waitHttp(TASMEM4_PORT, '/');
  const r = spawnSync(process.execPath, ['scripts/rifad-final-design-tasmem4-compare.mjs'], {
    cwd: ROOT,
    env: {
      APP_BASE_URL: base,
      TASMEM4_BASE_URL: `http://127.0.0.1:${TASMEM4_PORT}`,
    },
    stdio: 'inherit',
  });
  process.exit(r.status ?? 1);
} finally {
  prodChild.kill('SIGTERM');
  tasmem4Child.kill('SIGTERM');
}
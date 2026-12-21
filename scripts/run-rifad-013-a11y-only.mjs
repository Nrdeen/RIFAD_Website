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
    const deadline = Date.now() + 120_000;
    const tick = () => {
      http
        .get({ hostname: '127.0.0.1', port, path: '/api/v1/live' }, (res) => {
          res.resume();
          if (res.statusCode === 200) return resolve();
          if (Date.now() > deadline) return reject(new Error('timeout'));
          setTimeout(tick, 200);
        })
        .on('error', () => {
          if (Date.now() > deadline) return reject(new Error('timeout'));
          setTimeout(tick, 200);
        });
    };
    tick();
  });
}

const port = await freePort();
const dataDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'rifad013-axe-'));
const seedCode = `import { seedSyntheticJsonStore } from './tests/helpers/isolatedMirbahHarness.ts';
await seedSyntheticJsonStore(process.env.MIRBAH_SEED_DIR);`;
spawnSync(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', seedCode], {
  cwd: ROOT,
  env: { ...process.env, MIRBAH_SEED_DIR: dataDir },
});
const env = {
  ...process.env,
  NODE_ENV: 'development',
  STORAGE_BACKEND: 'json',
  RATE_LIMIT_BACKEND: 'json',
  DATA_DIR: dataDir,
  PORT: String(port),
  APP_PORT: String(port),
  NGINX_PORT: '',
  APP_URL: `http://127.0.0.1:${port}`,
  BIND_HOST: '127.0.0.1',
  SESSION_SECRET: 'rifad013-axe-secret-32chars!!!!',
  SERVE_FRONTEND: 'true',
  AI_PROVIDER: 'mock',
  GEMINI_API_KEY: '',
  AI_ASSISTANT_ENABLED: 'false',
  DEMO_ACCOUNTS: 'false',
  TRUST_PROXY: '0',
};
const child = spawn(process.execPath, ['--import', 'tsx', 'server.ts'], { cwd: ROOT, env, stdio: 'inherit' });
await waitLive(port);
const r = spawnSync(process.execPath, ['scripts/rifad-013-a11y-matrix.mjs'], {
  cwd: ROOT,
  env: { ...env, APP_BASE_URL: `http://127.0.0.1:${port}` },
  encoding: 'utf8',
});
child.kill('SIGTERM');
console.log(r.stdout || r.stderr);
process.exit(r.status ?? 1);
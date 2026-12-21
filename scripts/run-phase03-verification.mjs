#!/usr/bin/env node
import { spawn } from 'node:child_process';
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
      http.get({ hostname: '127.0.0.1', port, path: '/api/v1/live' }, (res) => {
        res.resume();
        if (res.statusCode === 200) return resolve();
        if (Date.now() > deadline) return reject(new Error('timeout'));
        setTimeout(tick, 150);
      }).on('error', () => {
        if (Date.now() > deadline) return reject(new Error('timeout'));
        setTimeout(tick, 150);
      });
    };
    tick();
  });
}

const port = await freePort();
const isolatedData = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'mirbah-phase03c-'));
const env = {
  NODE_ENV: 'development',
  STORAGE_BACKEND: 'json',
  RATE_LIMIT_BACKEND: 'json',
  DATA_DIR: isolatedData,
  PORT: String(port),
  APP_PORT: String(port),
  NGINX_PORT: '',
  SERVE_FRONTEND: 'true',
  BIND_HOST: '127.0.0.1',
  DEMO_ACCOUNTS: 'false',
  AI_ASSISTANT_ENABLED: 'false',
  SESSION_SECRET: 'phase03b-playwright-secret-32chars',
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
const pw = spawn(process.execPath, ['scripts/playwright-phase03-auth.mjs'], {
  cwd: ROOT,
  env: { ...env, APP_BASE_URL: base },
  stdio: 'inherit',
});
const code = await new Promise((r) => pw.on('close', r));
child.kill('SIGTERM');
process.exit(code ?? 1);
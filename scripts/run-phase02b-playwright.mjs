#!/usr/bin/env node
/** Start isolated MIRBAH with frontend, run Phase 02B Playwright smoke, then stop. */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIVE_DATA = path.resolve(ROOT, 'data');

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

function waitLive(port, timeoutMs = 90_000) {
  const deadline = Date.now() + timeoutMs;
  return new Promise((resolve, reject) => {
    const tick = () => {
      const req = http.get({ hostname: '127.0.0.1', port, path: '/api/v1/live' }, (res) => {
        res.resume();
        if (res.statusCode === 200) return resolve();
        if (Date.now() > deadline) return reject(new Error('timeout'));
        setTimeout(tick, 100);
      });
      req.on('error', () => {
        if (Date.now() > deadline) return reject(new Error('timeout'));
        setTimeout(tick, 100);
      });
    };
    tick();
  });
}

const tempRoot = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'mirbah-pw-'));
const dataDir = path.join(tempRoot, 'data');
if (path.resolve(dataDir) === path.resolve(LIVE_DATA)) {
  console.error('Refusing live DATA_DIR');
  process.exit(2);
}
await fs.promises.mkdir(dataDir, { recursive: true });

const port = await freePort();
const baseUrl = `http://127.0.0.1:${port}`;
const tsxCli = path.join(ROOT, 'node_modules', 'tsx', 'dist', 'cli.mjs');
const child = spawn(
  process.execPath,
  [tsxCli, path.join(ROOT, 'tests', 'helpers', 'boot-isolated-server.ts')],
  {
    cwd: ROOT,
    env: {
      ...process.env,
      PORT: String(port),
      DATA_DIR: dataDir,
      BIND_HOST: '127.0.0.1',
      NODE_ENV: 'development',
      STORAGE_BACKEND: 'json',
      DEMO_ACCOUNTS: 'false',
      AI_ASSISTANT_ENABLED: 'false',
      AI_PROVIDER: 'mock',
      SESSION_SECRET: 'phase02b-playwright-secret-32ch',
      SERVE_FRONTEND: 'true',
    },
    stdio: 'inherit',
  }
);

let exitCode = 1;
try {
  await waitLive(port);
  const pw = spawn(process.execPath, [path.join(ROOT, 'scripts', 'playwright-phase02b-smoke.mjs')], {
    cwd: ROOT,
    env: { ...process.env, APP_BASE_URL: baseUrl },
    stdio: 'inherit',
  });
  exitCode = await new Promise((resolve) => pw.on('exit', (c) => resolve(c ?? 1)));
} finally {
  child.kill('SIGTERM');
  await fs.promises.rm(tempRoot, { recursive: true, force: true }).catch(() => {});
}
process.exit(exitCode);
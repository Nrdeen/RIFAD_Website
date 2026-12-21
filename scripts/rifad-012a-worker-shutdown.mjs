#!/usr/bin/env node
/** Isolated server SIGTERM graceful shutdown smoke (not port 3002). */
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(
  ROOT,
  'docs/audit/remediation/rifad-phase-012-reliability-disaster-recovery/16a_WORKER_SHUTDOWN_EVIDENCE.json'
);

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
          if (Date.now() > deadline) return reject(new Error('timeout_live'));
          setTimeout(tick, 200);
        })
        .on('error', () => {
          if (Date.now() > deadline) return reject(new Error('timeout_live'));
          setTimeout(tick, 200);
        });
    };
    tick();
  });
}

const port = await freePort();
const dataDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'rifad012a-wkr-'));
const seedCode = `import { seedSyntheticJsonStore } from './tests/helpers/isolatedMirbahHarness.ts';
await seedSyntheticJsonStore(process.env.MIRBAH_SEED_DIR);`;
const seed = spawnSync(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', seedCode], {
  cwd: ROOT,
  env: { ...process.env, MIRBAH_SEED_DIR: dataDir },
  encoding: 'utf8',
});
if (seed.status !== 0) {
  console.log(JSON.stringify({ ok: false, step: 'seed', stderr: seed.stderr }, null, 2));
  process.exit(1);
}

const env = {
  ...process.env,
  NODE_ENV: 'development',
  STORAGE_BACKEND: 'json',
  RATE_LIMIT_BACKEND: 'json',
  DATA_DIR: dataDir,
  PORT: String(port),
  APP_PORT: String(port),
  BIND_HOST: '127.0.0.1',
  DEMO_ACCOUNTS: 'false',
  AI_ASSISTANT_ENABLED: 'false',
  AI_PROVIDER: 'mock',
  GEMINI_API_KEY: '',
  SESSION_SECRET: 'rifad012a-worker-shutdown-secret32',
  SERVE_FRONTEND: 'false',
  TRUST_PROXY: '0',
};

const child = spawn(process.execPath, ['--import', 'tsx', 'server.ts'], {
  cwd: ROOT,
  env,
  stdio: ['ignore', 'pipe', 'pipe'],
});

let logTail = '';
child.stderr?.on('data', (d) => {
  logTail = (logTail + d.toString()).slice(-4000);
});
child.stdout?.on('data', (d) => {
  logTail = (logTail + d.toString()).slice(-4000);
});

const t0 = Date.now();
await waitLive(port);
const liveMs = Date.now() - t0;

const exitPromise = new Promise((resolve) => {
  child.on('exit', (code, signal) => resolve({ code, signal }));
});

child.kill('SIGTERM');
const exit = await Promise.race([
  exitPromise,
  new Promise((resolve) => setTimeout(() => resolve({ code: null, signal: 'TIMEOUT' }), 30_000)),
]);

const payload = {
  phase: 'RIFAD-012A',
  ok: exit.code === 0 || exit.signal === 'SIGTERM',
  port,
  liveReadyMs: liveMs,
  exit,
  logContainsShutdown: /shutdown|SIGTERM|closing/i.test(logTail),
};

fs.writeFileSync(OUT, JSON.stringify(payload, null, 2));
console.log(JSON.stringify(payload, null, 2));
try {
  fs.rmSync(dataDir, { recursive: true, force: true });
} catch {
  /* ignore */
}
process.exit(payload.ok ? 0 : 1);
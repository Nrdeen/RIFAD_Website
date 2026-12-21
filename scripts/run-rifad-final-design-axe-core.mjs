#!/usr/bin/env node
/** Bootstrap isolated server — use with rifad-final-design-axe.mjs (set RIFAD_AXE_CORE=1). */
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

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rif-axe-core-'));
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
  ...process.env,
  NODE_ENV: 'development',
  STORAGE_BACKEND: 'json',
  RATE_LIMIT_BACKEND: 'json',
  DATA_DIR: dataDir,
  PORT: String(port),
  APP_PORT: String(port),
  APP_URL: base,
  BIND_HOST: '127.0.0.1',
  SESSION_SECRET: 'rif-axe-core-secret-32chars!!!!!!!!',
  SERVE_FRONTEND: 'true',
  AI_PROVIDER: 'mock',
  AI_ASSISTANT_ENABLED: 'false',
  DEMO_ACCOUNTS: 'false',
  TRUST_PROXY: '0',
  DISABLE_HMR: 'true',
  RIFAD_AXE_CORE: '1',
};

const child = spawn(process.execPath, ['--import', 'tsx', 'server.ts'], { cwd: ROOT, env, stdio: 'ignore' });
try {
  await waitLive(port);
  const r = spawnSync(process.execPath, ['scripts/rifad-final-design-axe.mjs'], {
    cwd: ROOT,
    env: { ...env, APP_BASE_URL: base },
    stdio: 'inherit',
  });
  const outPath = path.join(
    ROOT,
    'docs/audit/remediation/rifad-final-design-integration/artifacts/a11y-axe.json',
  );
  if (fs.existsSync(outPath)) {
    fs.copyFileSync(
      outPath,
      path.join(
        ROOT,
        'docs/audit/remediation/rifad-final-design-integration/artifacts/a11y-axe-after.json',
      ),
    );
  }
  process.exit(r.status ?? 1);
} finally {
  child.kill('SIGTERM');
}
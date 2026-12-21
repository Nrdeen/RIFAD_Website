#!/usr/bin/env node
/** Orchestrate isolated-server closure gates (never binds owner :3002). */
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ART = path.join(ROOT, 'docs/audit/remediation/rifad-final-design-integration/artifacts');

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

function waitHttp(port, pathname, expect = 200) {
  return new Promise((resolve, reject) => {
    const deadline = Date.now() + 120_000;
    const tick = () => {
      http
        .get({ hostname: '127.0.0.1', port, path: pathname }, (res) => {
          res.resume();
          if (res.statusCode === expect) return resolve();
          if (Date.now() > deadline) return reject(new Error(`timeout waiting ${pathname}`));
          setTimeout(tick, 250);
        })
        .on('error', () => {
          if (Date.now() > deadline) return reject(new Error(`timeout waiting ${pathname}`));
          setTimeout(tick, 250);
        });
    };
    tick();
  });
}

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rifad-final-closure-'));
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
  NGINX_PORT: '',
  APP_URL: base,
  BIND_HOST: '127.0.0.1',
  SESSION_SECRET: 'rifad-final-closure-secret-32char',
  SERVE_FRONTEND: 'true',
  AI_PROVIDER: 'mock',
  AI_ASSISTANT_ENABLED: 'false',
  DEMO_ACCOUNTS: 'false',
  TRUST_PROXY: '0',
};

const child = spawn(process.execPath, ['--import', 'tsx', 'server.ts'], { cwd: ROOT, env, stdio: 'ignore' });
const tasmem4Dir = process.env.TASMEM4_DIR || 'C:\\Users\\nrdan\\Desktop\\Tasmem4-integration-temp';
let tasmem4Child = null;
const tasmem4Port = process.env.TASMEM4_PORT ? Number(process.env.TASMEM4_PORT) : 4178;

try {
  await waitHttp(port, '/api/v1/live');
  fs.mkdirSync(ART, { recursive: true });

  const steps = [
    ['mobile-ux', 'scripts/rifad-final-design-mobile-ux.mjs'],
    ['axe', 'scripts/rifad-final-design-axe.mjs'],
    ['visual-matrix', 'scripts/rifad-final-design-visual-matrix.mjs'],
  ];

  const outcomes = {};
  for (const [name, script] of steps) {
    const r = spawnSync(process.execPath, [script], {
      cwd: ROOT,
      env: { ...env, APP_BASE_URL: base },
      encoding: 'utf8',
    });
    outcomes[name] = { status: r.status ?? 1, stdout: (r.stdout || '').slice(-2000), stderr: (r.stderr || '').slice(-500) };
  }

  if (process.env.SKIP_TASMEM4_COMPARE !== '1') {
    tasmem4Child = spawn(
      process.execPath,
      ['./node_modules/vite/bin/vite.js', '--port', String(tasmem4Port), '--host', '127.0.0.1'],
      { cwd: tasmem4Dir, env: { ...process.env, DISABLE_HMR: 'true' }, stdio: 'ignore' },
    );
    try {
      await waitHttp(tasmem4Port, '/', 200);
      const r = spawnSync(process.execPath, ['scripts/rifad-final-design-tasmem4-compare.mjs'], {
        cwd: ROOT,
        env: {
          ...env,
          APP_BASE_URL: base,
          TASMEM4_BASE_URL: `http://127.0.0.1:${tasmem4Port}`,
        },
        encoding: 'utf8',
      });
      outcomes.tasmem4 = { status: r.status ?? 1, stdout: (r.stdout || '').slice(-2000) };
    } catch (e) {
      outcomes.tasmem4 = { status: 1, error: String(e) };
    }
  }

  fs.writeFileSync(path.join(ART, 'closure-runner.json'), JSON.stringify({ base, port, outcomes }, null, 2));
  console.log(JSON.stringify({ ok: Object.values(outcomes).every((o) => o.status === 0), outcomes }, null, 2));
  const failed = Object.values(outcomes).some((o) => o.status !== 0);
  process.exit(failed ? 1 : 0);
} finally {
  child.kill('SIGTERM');
  tasmem4Child?.kill('SIGTERM');
}
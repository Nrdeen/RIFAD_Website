#!/usr/bin/env node
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const shots = path.join(ROOT, 'docs', 'audit', 'remediation', 'phase-05a', 'screenshots');

async function freePort() {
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

function seed(dataDir) {
  const code = `
    import { seedSyntheticJsonStore } from './tests/helpers/isolatedMirbahHarness.ts';
    await seedSyntheticJsonStore(process.env.MIRBAH_SEED_DIR);
  `;
  const r = spawnSync(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', code], {
    cwd: ROOT,
    env: { ...process.env, MIRBAH_SEED_DIR: dataDir },
    encoding: 'utf8',
  });
  if (r.status !== 0) throw new Error(r.stderr || r.stdout);
}

async function runScenario(name, envExtra) {
  const port = await freePort();
  const dataDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), `mirbah-p05a-${name}-`));
  seed(dataDir);
  const env = {
    ...process.env,
    NODE_ENV: 'development',
    STORAGE_BACKEND: 'json',
    RATE_LIMIT_BACKEND: 'json',
    PGHOST: '',
    PGPORT: '',
    PGDATABASE: '',
    PGUSER: '',
    PGPASSWORD: '',
    DATABASE_URL: '',
    DATA_DIR: dataDir,
    PORT: String(port),
    APP_PORT: String(port),
    NGINX_PORT: '',
    BIND_HOST: '127.0.0.1',
    DEMO_ACCOUNTS: 'false',
    AI_ASSISTANT_ENABLED: 'true',
    AI_PROVIDER: 'mock',
    GEMINI_API_KEY: '',
    SESSION_SECRET: 'phase05a-playwright-secret-32chars!!',
    SERVE_FRONTEND: 'true',
    ...envExtra,
  };
  const child = spawn(process.execPath, ['--import', 'tsx', 'server.ts'], { cwd: ROOT, env, stdio: 'inherit' });
  await waitLive(port);
  const base = `http://127.0.0.1:${port}`;
  for (const locale of ['ar', 'en']) {
    const pw = spawnSync(
      process.execPath,
      ['scripts/playwright-phase05a-ai.mjs'],
      {
        cwd: ROOT,
        env: {
          ...env,
          APP_BASE_URL: base,
          PHASE05A_SHOTS_DIR: shots,
          PHASE05A_SERVER_MODE: name,
          PHASE05A_LOCALE: locale,
        },
        encoding: 'utf8',
      }
    );
    if (pw.status !== 0) {
      child.kill('SIGTERM');
      throw new Error(`playwright ${name}/${locale} failed: ${pw.stderr || pw.stdout}`);
    }
  }
  child.kill('SIGTERM');
  return { port, dataDir };
}

fs.mkdirSync(shots, { recursive: true });
await runScenario('dev_guest', { AI_ALLOW_GUEST: 'true' });
// Guest restriction without booting full production (STORAGE_BACKEND=postgres); policy via AI_ALLOW_GUEST=false.
await runScenario('prod_guest', { AI_ALLOW_GUEST: 'false' });
console.log(JSON.stringify({ ok: true, shots }, null, 2));
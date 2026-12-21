#!/usr/bin/env node
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'docs', 'audit', 'remediation', 'phase-05', '10_PHASE_05_VERIFICATION_RESULTS.json');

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
  if (r.status !== 0) throw new Error(r.stderr || r.stdout);
}

const port = await freePort();
const isolatedData = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'mirbah-phase05-'));
seedSyntheticJson(isolatedData);

const env = {
  ...process.env,
  NODE_ENV: 'development',
  STORAGE_BACKEND: 'json',
  RATE_LIMIT_BACKEND: 'json',
  DATA_DIR: isolatedData,
  PORT: String(port),
  APP_PORT: String(port),
  BIND_HOST: '127.0.0.1',
  DEMO_ACCOUNTS: 'false',
  AI_ASSISTANT_ENABLED: 'true',
  AI_PROVIDER: 'mock',
  GEMINI_API_KEY: '',
  AI_ALLOW_GUEST: 'true',
  SESSION_SECRET: 'phase05-playwright-secret-32chars!!',
  SERVE_FRONTEND: 'true',
  PGHOST: '',
  DATABASE_URL: '',
};

const child = spawn(process.execPath, ['--import', 'tsx', 'server.ts'], {
  cwd: ROOT,
  env,
  stdio: 'inherit',
});
await waitLive(port);
const base = `http://127.0.0.1:${port}`;

const testRun = spawnSync(
  'npm',
  ['test'],
  { cwd: ROOT, env: { ...process.env, GEMINI_API_KEY: '' }, shell: true, encoding: 'utf8' }
);

const pw = spawnSync(process.execPath, ['scripts/playwright-phase05-ai.mjs'], {
  cwd: ROOT,
  env: {
    ...env,
    APP_BASE_URL: base,
    PHASE05_SHOTS_DIR: path.join(ROOT, 'docs', 'audit', 'remediation', 'phase-05', 'screenshots'),
  },
  encoding: 'utf8',
});

child.kill('SIGTERM');

const payload = {
  generatedAt: new Date().toISOString(),
  isolatedDataDir: isolatedData,
  npmTestExitCode: testRun.status,
  npmTestTail: (testRun.stdout || '').split('\n').slice(-8).join('\n'),
  playwrightExitCode: pw.status,
  playwrightStdout: pw.stdout || '',
  playwrightStderr: pw.stderr || '',
  note: 'Real Gemini NOT TESTED — mock provider only in harness.',
};

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(payload, null, 2));
console.log(JSON.stringify(payload, null, 2));
process.exit(testRun.status === 0 && pw.status === 0 ? 0 : 1);
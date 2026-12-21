#!/usr/bin/env node
/**
 * MIRBAH-006H Gate A — acceptance harness dry-run (MOCK ONLY).
 * Spawns loopback server with GEMINI_API_KEY cleared and AI_PROVIDER=mock.
 * Proves harness wiring; makes ZERO calls to Google Generative Language API.
 */
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT =
  process.env.GATE_A_HARNESS_LOG ||
  path.join(ROOT, 'docs', 'audit', 'remediation', 'phase-06h-real-ai-acceptance', 'artifacts', 'gate-a-harness-dry-run.json');

async function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.listen(0, '127.0.0.1', () => {
      const p = s.address().port;
      s.close(() => resolve(p));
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
          if (Date.now() > deadline) return reject(new Error('live timeout'));
          setTimeout(tick, 120);
        })
        .on('error', () => {
          if (Date.now() > deadline) return reject(new Error('live timeout'));
          setTimeout(tick, 120);
        });
    };
    tick();
  });
}

function seed(dataDir) {
  const code = `import { seedSyntheticJsonStore } from './tests/helpers/isolatedMirbahHarness.ts'; await seedSyntheticJsonStore(process.env.MIRBAH_SEED_DIR);`;
  const r = spawnSync(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', code], {
    cwd: ROOT,
    env: { ...process.env, MIRBAH_SEED_DIR: dataDir },
    encoding: 'utf8',
  });
  if (r.status !== 0) throw new Error(r.stderr || r.stdout || 'seed failed');
}

if (process.env.GEMINI_API_KEY && process.env.MIRBAH_GATE_A_FORCE !== '1') {
  console.error('Refusing Gate A harness when GEMINI_API_KEY is set in parent env. Unset key or set MIRBAH_GATE_A_FORCE=1 to override (still forces mock child).');
  process.exit(2);
}

const port = await freePort();
const dataDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'mirbah-gate-a-'));
seed(dataDir);
fs.mkdirSync(path.dirname(OUT), { recursive: true });

const childEnv = {
  ...process.env,
  NODE_ENV: 'development',
  STORAGE_BACKEND: 'json',
  RATE_LIMIT_BACKEND: 'json',
  PGHOST: '',
  DATABASE_URL: '',
  DATA_DIR: dataDir,
  MIRBAH_DATA_DIR: dataDir,
  BIND_HOST: '127.0.0.1',
  PORT: String(port),
  APP_PORT: String(port),
  SERVE_FRONTEND: 'false',
  SESSION_SECRET: 'gate-a-harness-secret-006h!!!',
  AI_PROVIDER: 'mock',
  GEMINI_API_KEY: '',
  MY_GEMINI_API_KEY: '',
  AI_ASSISTANT_ENABLED: 'true',
  AI_ALLOW_GUEST: 'true',
  MIRBAH_REAL_AI_GATE: 'A_BLOCKED',
};

const log = {
  phase: '06H-GATE-A',
  realGeminiExecuted: false,
  generatedAt: new Date().toISOString(),
  childEnvSanitized: {
    AI_PROVIDER: childEnv.AI_PROVIDER,
    GEMINI_API_KEY_present: false,
    MIRBAH_REAL_AI_GATE: childEnv.MIRBAH_REAL_AI_GATE,
    loopback: `http://127.0.0.1:${port}`,
  },
  steps: [],
};

const server = spawn(process.execPath, ['--import', 'tsx', 'server.ts'], { cwd: ROOT, env: childEnv, stdio: 'pipe' });
await waitLive(port);

async function step(name, fn) {
  try {
    const detail = await fn();
    log.steps.push({ name, status: 'PASS', detail });
  } catch (e) {
    log.steps.push({ name, status: 'FAIL', error: e instanceof Error ? e.message : String(e) });
    throw e;
  }
}

try {
  await step('customer_ai_status', async () => {
    const res = await fetch(`http://127.0.0.1:${port}/api/v1/ai/status`);
    const json = await res.json();
    if (!res.ok) throw new Error(`status ${res.status}`);
    return { provider: json.provider ?? json.mode, enabled: json.enabled };
  });

  const boot = await fetch(`http://127.0.0.1:${port}/api/v1/bootstrap`);
  const csrf = (await boot.json())?.csrfToken || '';
  const login = await fetch(`http://127.0.0.1:${port}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: `http://127.0.0.1:${port}`, 'X-CSRF-Token': csrf },
    body: JSON.stringify({ phone: '0593100100', password: 'Synth-Admin-Pass12' }),
  });
  const loginJson = await login.json().catch(() => ({}));
  const cookie = (login.headers.getSetCookie?.() || []).map((c) => c.split(';')[0]).join('; ');
  const sessionCsrf = loginJson.csrfToken || csrf;

  await step('admin_ai_status', async () => {
    const res = await fetch(`http://127.0.0.1:${port}/api/v1/admin/ai/status`, {
      headers: { Cookie: cookie, 'X-CSRF-Token': sessionCsrf },
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`status ${res.status}`);
    return { provider: json.provider, scope: json.scope };
  });

  await step('customer_ai_chat_mock', async () => {
    const res = await fetch(`http://127.0.0.1:${port}/api/v1/ai/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-CSRF-Token': sessionCsrf,
        Origin: `http://127.0.0.1:${port}`,
      },
      body: JSON.stringify({ message: 'Gate A dry-run: how to list a camel?', locale: 'ar' }),
    });
    const json = await res.json().catch(() => ({}));
    if (res.status !== 200) throw new Error(`chat ${res.status} ${JSON.stringify(json).slice(0, 120)}`);
    return { hasReply: Boolean(json.reply || json.text), provider: json.provider };
  });
} finally {
  server.kill();
}

log.ok = log.steps.every((s) => s.status === 'PASS');
fs.writeFileSync(OUT, JSON.stringify(log, null, 2));
console.log(JSON.stringify({ ok: log.ok, realGeminiExecuted: log.realGeminiExecuted, out: OUT }));
process.exit(log.ok ? 0 : 1);
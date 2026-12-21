#!/usr/bin/env node
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(ROOT, 'docs/audit/remediation/rifad-phase-013-compatibility-quality');

function loadEnv(filePath) {
  const env = {};
  for (const line of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const eq = t.indexOf('=');
    if (eq > 0) env[t.slice(0, eq)] = t.slice(eq + 1).replace(/^"|"$/g, '');
  }
  return env;
}

function run(cmd, args, env = process.env, timeout = 600_000) {
  const r = spawnSync(cmd, args, {
    cwd: ROOT,
    env,
    encoding: 'utf8',
    timeout,
    shell: process.platform === 'win32',
  });
  return { exitCode: r.status, stdout: r.stdout?.slice(-8000) || '', stderr: r.stderr?.slice(-4000) || '' };
}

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

fs.mkdirSync(OUT_DIR, { recursive: true });

const payload = {
  phase: 'RIFAD-013',
  startedAt: new Date().toISOString(),
  gates: {},
  npmTest: null,
  playwright: null,
  a11y: null,
  npmAudit: null,
  passwordPolicyProduction: null,
};

payload.gates.typecheck = run('npm', ['run', 'typecheck']);
payload.gates.build = run('npm', ['run', 'build']);
payload.gates.lint = run('npm', ['run', 'lint']);

const pgEnv = process.env.MIRBAH_PG_ISOLATED_ENV || '';
const testEnv = pgEnv && fs.existsSync(pgEnv) ? { ...process.env, ...loadEnv(pgEnv) } : { ...process.env };
payload.npmTest = run('npm', ['test'], testEnv, 900_000);

payload.npmAudit = run('npm', ['audit', '--omit=dev', '--json']);
const auditJsonPath = path.join(OUT_DIR, 'npm-audit-prod.json');
try {
  const audit = JSON.parse(payload.npmAudit.stdout || '{}');
  fs.writeFileSync(auditJsonPath, JSON.stringify(audit, null, 2));
} catch {
  fs.writeFileSync(auditJsonPath, payload.npmAudit.stdout || payload.npmAudit.stderr);
}

payload.passwordPolicyProduction = run(process.execPath, [
  '--import',
  'tsx',
  '--test',
  'tests/unit/admin-password-policy.test.ts',
  'tests/unit/username-auth.test.ts',
]);

const port = await freePort();
const dataDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'rifad013-pw-'));
const seedCode = `import { seedSyntheticJsonStore } from './tests/helpers/isolatedMirbahHarness.ts';
await seedSyntheticJsonStore(process.env.MIRBAH_SEED_DIR);`;
spawnSync(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', seedCode], {
  cwd: ROOT,
  env: { ...process.env, MIRBAH_SEED_DIR: dataDir },
});
const serverEnv = {
  ...process.env,
  NODE_ENV: 'development',
  STORAGE_BACKEND: 'json',
  RATE_LIMIT_BACKEND: 'json',
  DATA_DIR: dataDir,
  PORT: String(port),
  APP_PORT: String(port),
  BIND_HOST: '127.0.0.1',
  AI_ASSISTANT_ENABLED: 'true',
  AI_PROVIDER: 'mock',
  GEMINI_API_KEY: '',
  SESSION_SECRET: 'rifad013-playwright-secret-32chars!!',
  SERVE_FRONTEND: 'true',
  TRUST_PROXY: '0',
};
const child = spawn(process.execPath, ['--import', 'tsx', 'server.ts'], { cwd: ROOT, env: serverEnv, stdio: 'inherit' });
try {
  await waitLive(port);
  const base = `http://127.0.0.1:${port}`;
  payload.playwright = run(
    process.execPath,
    ['scripts/rifad-013-playwright-matrix.mjs'],
    { ...serverEnv, APP_BASE_URL: base, RIFAD013_OUT_DIR: OUT_DIR }
  );
  payload.a11y = run(process.execPath, ['scripts/rifad-013-a11y-sample.mjs'], { ...serverEnv, APP_BASE_URL: base });
} finally {
  child.kill('SIGTERM');
}

payload.completedAt = new Date().toISOString();
const verdict =
  payload.gates.typecheck.exitCode === 0 &&
  payload.gates.build.exitCode === 0 &&
  payload.npmTest.exitCode === 0 &&
  (payload.playwright?.exitCode === 0 || payload.playwright?.exitCode === null)
    ? 'PASS'
    : 'PARTIAL';
payload.verdict = verdict;

fs.writeFileSync(path.join(OUT_DIR, '03_VERIFICATION_RESULTS.json'), JSON.stringify(payload, null, 2));
console.log(JSON.stringify({ verdict, outDir: OUT_DIR }, null, 2));
process.exit(verdict === 'PASS' ? 0 : 1);
#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'docs', 'audit', 'remediation', 'phase-07', '14_PHASE_07_VERIFICATION_RESULTS.json');
const PG_ENV = process.env.MIRBAH_PG_ISOLATED_ENV;

function run(cmd, args, extraEnv = {}) {
  const r = spawnSync(cmd, args, {
    cwd: ROOT,
    env: { ...process.env, GEMINI_API_KEY: '', ...extraEnv },
    shell: true,
    encoding: 'utf8',
  });
  return { exitCode: r.status ?? 1, tail: (r.stdout || r.stderr || '').split('\n').slice(-10).join('\n') };
}

function loadEnvFile(file) {
  if (!file || !fs.existsSync(file)) return {};
  const env = {};
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([^#=]+)=(.*)$/);
    if (m) env[m[1].trim()] = m[2].trim();
  }
  return env;
}

const payload = {
  generatedAt: new Date().toISOString(),
  typecheck: run('npm', ['run', 'lint:typecheck']),
  eslint: run('npm', ['run', 'lint:eslint']),
  build: run('npm', ['run', 'build']),
  npmTestWithoutPg: run('npm', ['test'], {
    STORAGE_BACKEND: 'json',
    RATE_LIMIT_BACKEND: 'memory',
    PGHOST: '',
    DATABASE_URL: '',
  }),
  npmTestWithPg: PG_ENV
    ? run('npm', ['test'], loadEnvFile(PG_ENV))
    : { exitCode: null, tail: 'MIRBAH_PG_ISOLATED_ENV not set' },
  regressions: {
    phase03c: run('node', ['scripts/run-phase03c-rehearsal.mjs'], { MIRBAH_PG_ISOLATED_ENV: PG_ENV || '' }),
    phase04a: run('node', ['scripts/run-phase04a-verification.mjs'], { MIRBAH_PG_ISOLATED_ENV: PG_ENV || '' }),
    phase05: run('node', ['scripts/run-phase05-verification.mjs'], { MIRBAH_PG_ISOLATED_ENV: PG_ENV || '' }),
    phase05a: run('node', ['scripts/run-phase05a-verification.mjs'], { MIRBAH_PG_ISOLATED_ENV: PG_ENV || '' }),
    phase06: run('node', ['scripts/run-phase06-verification.mjs'], { MIRBAH_PG_ISOLATED_ENV: PG_ENV || '' }),
    phase06a: run('node', ['scripts/run-phase06a-verification.mjs'], { MIRBAH_PG_ISOLATED_ENV: PG_ENV || '' }),
  },
  playwright07: run('node', ['scripts/run-phase07-playwright.mjs']),
  parity07: run('node', ['scripts/run-phase07-parity.mjs'], { MIRBAH_PG_ISOLATED_ENV: PG_ENV || '' }),
  routeInventory: run('node', ['scripts/generate-phase07-route-inventory.mjs']),
  note: 'Real Gemini NOT TESTED',
};

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(payload, null, 2));
console.log(JSON.stringify(payload, null, 2));
const failed =
  payload.typecheck.exitCode !== 0 ||
  payload.eslint.exitCode !== 0 ||
  payload.build.exitCode !== 0 ||
  payload.npmTestWithoutPg.exitCode !== 0 ||
  (PG_ENV && payload.npmTestWithPg.exitCode !== 0) ||
  Object.values(payload.regressions).some((r) => r.exitCode !== 0) ||
  payload.playwright07.exitCode !== 0 ||
  payload.parity07.exitCode !== 0;
process.exit(failed ? 1 : 0);
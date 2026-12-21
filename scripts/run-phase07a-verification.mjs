#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(ROOT, 'docs', 'audit', 'remediation', 'phase-07a');
const OUT = path.join(OUT_DIR, '13_VERIFICATION_RESULTS.json');
const PG_ENV = process.env.MIRBAH_PG_ISOLATED_ENV;
const HARNESS_DIR = process.env.MIRBAH_HARNESS_DOC_DIR || path.join(OUT_DIR);

function run(cmd, args, extraEnv = {}, captureFile) {
  const r = spawnSync(cmd, args, {
    cwd: ROOT,
    env: { ...process.env, GEMINI_API_KEY: '', ...extraEnv },
    shell: true,
    encoding: 'utf8',
    maxBuffer: 20 * 1024 * 1024,
  });
  const combined = `${r.stdout || ''}${r.stderr || ''}`;
  if (captureFile) fs.writeFileSync(captureFile, combined, 'utf8');
  const passMatch = combined.match(/ℹ pass (\d+)/);
  const skipMatch = combined.match(/ℹ skipped (\d+)/);
  const failMatch = combined.match(/ℹ fail (\d+)/);
  return {
    exitCode: r.status ?? 1,
    pass: passMatch ? Number(passMatch[1]) : null,
    skipped: skipMatch ? Number(skipMatch[1]) : null,
    fail: failMatch ? Number(failMatch[1]) : null,
    tail: combined.split('\n').slice(-15).join('\n'),
  };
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

function ensureFreshHarness() {
  const manifestPath = path.join(HARNESS_DIR, 'harness-manifest.json');
  if (PG_ENV && fs.existsSync(PG_ENV)) return { envFile: PG_ENV, manifestPath, fresh: false };
  const init = run(
    'node',
    ['scripts/pg17-isolated-harness.mjs', 'init'],
    { MIRBAH_HARNESS_DOC_DIR: HARNESS_DIR }
  );
  if (init.exitCode !== 0) return { error: init.tail, fresh: false };
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const migrate = run(
    process.execPath,
    ['--import', 'tsx', 'scripts/run-drizzle-migrate.ts', '--apply'],
    loadEnvFile(manifest.envFile)
  );
  return { envFile: manifest.envFile, manifestPath, migrateExit: migrate.exitCode, fresh: true };
}

fs.mkdirSync(OUT_DIR, { recursive: true });
const harness = ensureFreshHarness();
const pgEnvFile = harness.envFile || PG_ENV;
const testNoPgPath = path.join(OUT_DIR, '05_NPM_TEST_WITHOUT_PG_RAW.txt');
const testPgPath = path.join(OUT_DIR, '05_NPM_TEST_WITH_PG17_RAW.txt');

const payload = {
  generatedAt: new Date().toISOString(),
  harness,
  typecheck: run('npm', ['run', 'lint:typecheck']),
  eslint: run('npm', ['run', 'lint:eslint']),
  build: run('npm', ['run', 'build']),
  npmTestWithoutPg: run(
    'npm',
    ['test'],
    { STORAGE_BACKEND: 'json', RATE_LIMIT_BACKEND: 'memory', PGHOST: '', DATABASE_URL: '' },
    testNoPgPath
  ),
  npmTestWithPg: pgEnvFile
    ? run('npm', ['test'], loadEnvFile(pgEnvFile), testPgPath)
    : { exitCode: null, note: 'no pg env' },
  rootCauseCapture: run('node', ['scripts/phase07a-breeders-root-cause.mjs']),
  playwright07a: run('node', ['scripts/run-phase07a-playwright.mjs']),
  parity07a: run('node', ['scripts/run-phase07a-parity.mjs'], { MIRBAH_PG_ISOLATED_ENV: pgEnvFile || '' }),
  regressions: {
    phase03c: run('node', ['scripts/run-phase03c-rehearsal.mjs'], {
      MIRBAH_PG_ISOLATED_ENV: pgEnvFile || '',
      MIRBAH_HARNESS_MANIFEST: harness.manifestPath || path.join(HARNESS_DIR, 'harness-manifest.json'),
    }),
    phase04a: run('node', ['scripts/run-phase04a-verification.mjs'], { MIRBAH_PG_ISOLATED_ENV: pgEnvFile || '' }),
    phase05: run('node', ['scripts/run-phase05-verification.mjs'], { MIRBAH_PG_ISOLATED_ENV: pgEnvFile || '' }),
    phase05a: run('node', ['scripts/run-phase05a-verification.mjs'], { MIRBAH_PG_ISOLATED_ENV: pgEnvFile || '' }),
    phase06: run('node', ['scripts/run-phase06-verification.mjs'], { MIRBAH_PG_ISOLATED_ENV: pgEnvFile || '' }),
    phase06a: run('node', ['scripts/run-phase06a-verification.mjs'], { MIRBAH_PG_ISOLATED_ENV: pgEnvFile || '' }),
  },
  playwrightBrowserInstall: run('npx', ['playwright', 'install', 'chromium', 'firefox', 'webkit'], {}, null),
  note: 'Real Gemini NOT TESTED',
};

fs.writeFileSync(OUT, JSON.stringify(payload, null, 2));
console.log(JSON.stringify(payload, null, 2));
const failed =
  payload.typecheck.exitCode !== 0 ||
  payload.eslint.exitCode !== 0 ||
  payload.build.exitCode !== 0 ||
  payload.npmTestWithoutPg.exitCode !== 0 ||
  payload.npmTestWithPg.exitCode !== 0 ||
  payload.playwright07a.exitCode !== 0 ||
  payload.parity07a.exitCode !== 0;
process.exit(failed ? 1 : 0);
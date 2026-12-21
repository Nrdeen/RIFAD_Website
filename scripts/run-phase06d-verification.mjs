#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(ROOT, 'docs', 'audit', 'remediation', 'phase-06d-intelligent-reports-center');
const RESULTS = path.join(OUT_DIR, '24_VERIFICATION_RESULTS.json');
const HARNESS_DIR = path.join(OUT_DIR, 'isolated-harness');

function run(cmd, args, extraEnv = {}, captureFile) {
  const r = spawnSync(cmd, args, {
    cwd: ROOT,
    env: { ...process.env, GEMINI_API_KEY: '', ...extraEnv },
    shell: true,
    encoding: 'utf8',
    maxBuffer: 30 * 1024 * 1024,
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
    tail: combined.split('\n').slice(-20).join('\n'),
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

fs.mkdirSync(OUT_DIR, { recursive: true });
const init = run('node', ['scripts/pg17-isolated-harness.mjs', 'init'], {
  MIRBAH_HARNESS_DOC_DIR: HARNESS_DIR,
});
let pgEnv = {};
let manifestPath = path.join(HARNESS_DIR, 'harness-manifest.json');
if (init.exitCode === 0 && fs.existsSync(manifestPath)) {
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  pgEnv = loadEnvFile(manifest.envFile);
  run(process.execPath, ['--import', 'tsx', 'scripts/run-drizzle-migrate.ts', '--apply'], pgEnv);
}

const testPgPath = path.join(OUT_DIR, 'raw-test-logs', '02_NPM_TEST_WITH_PG17_RAW.txt');
fs.mkdirSync(path.dirname(testPgPath), { recursive: true });

const payload = {
  phase: '06D-INTELLIGENT-REPORTS-CENTER',
  generatedAt: new Date().toISOString(),
  harnessInitExitCode: init.exitCode,
  typecheck: run('npm', ['run', 'lint:typecheck']),
  eslint: run('npm', ['run', 'lint:eslint']),
  build: run('npm', ['run', 'build']),
  npmTestWithPg17: run('npm', ['test'], pgEnv, testPgPath),
  playwright: run('node', ['scripts/run-phase06d-playwright.mjs'], {
    MIRBAH_PHASE06D_DOC_DIR: OUT_DIR,
  }),
  baselinePreserved: { expectedMinPass: 137, priorBaseline: 127, phase06dSuite: 'phase06d-intelligent-reports.test.ts' },
  realGeminiTested: false,
  phase006EStarted: false,
};

const pg = payload.npmTestWithPg17;
const pw = payload.playwright;
let verdict = 'FAIL';
if (
  (pg.fail === 0 || pg.fail === null) &&
  pg.pass !== null &&
  pg.pass >= 137 &&
  payload.typecheck.exitCode === 0 &&
  payload.build.exitCode === 0 &&
  pw.exitCode === 0
) {
  verdict = 'PASS';
} else if (pg.pass !== null && pg.pass >= 127 && pw.exitCode === 0) {
  verdict = 'PARTIAL';
}
payload.verdict = verdict;

fs.writeFileSync(RESULTS, JSON.stringify(payload, null, 2), 'utf8');
console.log(JSON.stringify({ verdict, npmPass: pg.pass, npmFail: pg.fail, playwright: pw.exitCode }));
process.exit(verdict === 'FAIL' ? 1 : 0);
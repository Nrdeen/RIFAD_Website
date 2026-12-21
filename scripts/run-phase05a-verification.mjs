#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'docs', 'audit', 'remediation', 'phase-05a', '08_PHASE_05A_VERIFICATION_RESULTS.json');
const PG_ENV = process.env.MIRBAH_PG_ISOLATED_ENV;

function loadEnvFile(file) {
  if (!file || !fs.existsSync(file)) return {};
  const env = {};
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([^#=]+)=(.*)$/);
    if (m) env[m[1].trim()] = m[2].trim();
  }
  return env;
}

function npmTest(extraEnv) {
  return spawnSync('npm', ['test'], {
    cwd: ROOT,
    env: { ...process.env, GEMINI_API_KEY: '', ...extraEnv },
    shell: true,
    encoding: 'utf8',
  });
}

const withoutPg = npmTest({ STORAGE_BACKEND: 'json', RATE_LIMIT_BACKEND: 'memory', PGHOST: '', DATABASE_URL: '' });
const withPg = PG_ENV ? npmTest(loadEnvFile(PG_ENV)) : { status: null, stdout: 'PG_ENV not set', stderr: '' };

const payload = {
  generatedAt: new Date().toISOString(),
  withoutPg: { exitCode: withoutPg.status, tail: (withoutPg.stdout || '').split('\n').slice(-10).join('\n') },
  withPg: { exitCode: withPg.status, envFile: PG_ENV || null, tail: (withPg.stdout || '').split('\n').slice(-10).join('\n') },
  note: 'Real Gemini NOT TESTED',
};

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(payload, null, 2));
console.log(JSON.stringify(payload, null, 2));
process.exit(withPg.status === 0 && withoutPg.status === 0 ? 0 : 1);
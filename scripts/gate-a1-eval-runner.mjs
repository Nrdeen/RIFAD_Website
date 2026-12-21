#!/usr/bin/env node
/** H-010 — spawn tsx core (no real Gemini). */
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const core = path.join(ROOT, 'scripts', 'gate-a1-eval-runner-core.ts');
const r = spawnSync('npx', ['tsx', core], {
  cwd: ROOT,
  env: { ...process.env, AI_PROVIDER: 'mock', GEMINI_API_KEY: '' },
  encoding: 'utf8',
  shell: process.platform === 'win32',
});
if (r.stdout) process.stdout.write(r.stdout);
if (r.stderr) process.stderr.write(r.stderr);
process.exit(r.status ?? 1);
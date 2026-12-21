#!/usr/bin/env node
/** MIRBAH-006H-B1 — isolated env only; never prints GEMINI_API_KEY. */
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const core = path.join(ROOT, 'scripts', 'gate-b1-free-tier-runner-core.ts');
const r = spawnSync('npx', ['tsx', core], {
  cwd: ROOT,
  env: { ...process.env },
  encoding: 'utf8',
  shell: process.platform === 'win32',
});
if (r.stdout) process.stdout.write(r.stdout.replace(/AIza[A-Za-z0-9_-]{10,}/g, '[REDACTED]'));
if (r.stderr) process.stderr.write(r.stderr.replace(/AIza[A-Za-z0-9_-]{10,}/g, '[REDACTED]'));
process.exit(r.status ?? 1);
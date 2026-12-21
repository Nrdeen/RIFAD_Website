#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const core = path.join(ROOT, 'scripts', 'gate-b1-final-admin-closure-core.ts');
const redact = (s) => s.replace(/AIza[A-Za-z0-9_-]{10,}/g, '[REDACTED]');
const r = spawnSync('npx', ['tsx', core], {
  cwd: ROOT,
  env: { ...process.env },
  encoding: 'utf8',
  shell: process.platform === 'win32',
});
if (r.stdout) process.stdout.write(redact(r.stdout));
if (r.stderr) process.stderr.write(redact(r.stderr));
process.exit(r.status ?? 1);
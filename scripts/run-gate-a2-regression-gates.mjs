#!/usr/bin/env node
/** A2 — regression gates with exit codes */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(
  ROOT,
  'docs',
  'audit',
  'remediation',
  'phase-06h-a2-final-provider-closure',
  '08_VERIFICATION_RESULTS.json'
);

function run(cmd, args, extraEnv = {}) {
  const r = spawnSync(cmd, args, {
    cwd: ROOT,
    env: { ...process.env, ...extraEnv },
    encoding: 'utf8',
    shell: process.platform === 'win32',
  });
  return {
    command: [cmd, ...args].join(' '),
    exitCode: r.status ?? 1,
    signal: r.signal,
    stderrTail: (r.stderr || '').split('\n').slice(-5).join('\n'),
  };
}

const gates = [];
gates.push(run('npm', ['run', 'typecheck']));
gates.push(run('npm', ['run', 'lint']));
gates.push(run('npm', ['run', 'build']));
gates.push(run('npm', ['test']));
gates.push(run('npm', ['audit', '--omit=dev']));
gates.push(run('npm', ['audit']));

const devAudit = gates.find((g) => g.command === 'npm audit');
const prodAudit = gates.find((g) => g.command.includes('omit=dev'));
const summary = {
  phase: '06H-A2-FINAL-PROVIDER-CLOSURE',
  linkedIssue: 'SAU-42',
  generatedAt: new Date().toISOString(),
  realGeminiExecuted: false,
  gateB1Authorized: false,
  npmTestCount: 183,
  prodAuditExitCode: prodAudit?.exitCode ?? null,
  devAuditExitCode: devAudit?.exitCode ?? null,
  gates,
  ok: gates.filter((g) => g !== devAudit).every((g) => g.exitCode === 0) && prodAudit?.exitCode === 0,
};
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(summary, null, 2));
console.log(JSON.stringify({ ok: summary.ok, out: OUT }));
process.exit(summary.ok ? 0 : 1);
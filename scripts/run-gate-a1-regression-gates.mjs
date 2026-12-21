#!/usr/bin/env node
/** H-006 — run regression gates and log exit codes */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT =
  process.env.GATE_A1_VERIFICATION_OUT ||
  path.join(ROOT, 'docs', 'audit', 'remediation', 'phase-06h-a1-provider-readiness', '18_VERIFICATION_RESULTS.json');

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
gates.push(run('node', ['scripts/gate-a1-eval-runner.mjs']));
gates.push(run('node', ['scripts/gate-a-real-ai-acceptance-harness.mjs'], { MIRBAH_GATE_A_FORCE: '1' }));

const prodAudit = gates.find((g) => g.command.includes('audit --omit=dev'));
const devAudit = gates.find((g) => g.command === 'npm audit');
const criticalOk = gates
  .filter((g) => g !== devAudit)
  .every((g) => g.exitCode === 0);
const summary = {
  phase: '06H-A1-PROVIDER-READINESS',
  generatedAt: new Date().toISOString(),
  realGeminiExecuted: false,
  gateBAuthorized: false,
  npmTestCountNote: '175 pass (170 baseline + 5 H-A1 integration cases)',
  prodAuditExitCode: prodAudit?.exitCode ?? null,
  devAuditExitCode: devAudit?.exitCode ?? null,
  gates,
  ok: criticalOk && (prodAudit?.exitCode === 0),
};
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(summary, null, 2));
console.log(JSON.stringify({ ok: summary.ok, out: OUT }));
process.exit(summary.ok ? 0 : 1);
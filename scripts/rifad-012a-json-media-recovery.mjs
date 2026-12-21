#!/usr/bin/env node
/** Synthetic JSON + media path recovery rehearsal (temp dirs only). */
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(
  ROOT,
  'docs/audit/remediation/rifad-phase-012-reliability-disaster-recovery/15a_JSON_MEDIA_RECOVERY_EVIDENCE.json'
);

const stamp = crypto.randomBytes(4).toString('hex');
const work = path.join(os.tmpdir(), `rifad012a-json-${stamp}`);
const backupRoot = path.join(work, 'backup');
const restoreRoot = path.join(work, 'restore');
fs.mkdirSync(backupRoot, { recursive: true });
fs.mkdirSync(restoreRoot, { recursive: true });

const synthetic = {
  version: 1,
  users: [{ id: 'usr_syn_01', phone: '0500000099', role: 'buyer', createdAt: new Date().toISOString() }],
  listings: [{ id: 'lst_syn_01', title: 'Synthetic listing', status: 'active' }],
};
const storePath = path.join(backupRoot, 'store.json');
fs.writeFileSync(storePath, JSON.stringify(synthetic, null, 2));
const mediaDir = path.join(backupRoot, 'uploads', 'reports');
fs.mkdirSync(mediaDir, { recursive: true });
const artifact = path.join(mediaDir, 'private-report-syn.txt');
fs.writeFileSync(artifact, 'synthetic private report artifact', 'utf8');

function copyTree(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) copyTree(s, d);
    else fs.copyFileSync(s, d);
  }
}

const t0 = Date.now();
copyTree(backupRoot, restoreRoot);
const elapsedMs = Date.now() - t0;

const restoredStore = JSON.parse(fs.readFileSync(path.join(restoreRoot, 'store.json'), 'utf8'));
const restoredArtifact = fs.readFileSync(path.join(restoreRoot, 'uploads', 'reports', 'private-report-syn.txt'), 'utf8');

const payload = {
  phase: 'RIFAD-012A',
  ok:
    restoredStore.users?.length === 1 &&
    restoredStore.listings?.length === 1 &&
    restoredArtifact.includes('synthetic'),
  workDir: work,
  copyElapsedMs: elapsedMs,
  storeHashMatch: fs.readFileSync(storePath).equals(fs.readFileSync(path.join(restoreRoot, 'store.json'))),
  mediaBytes: fs.statSync(artifact).size,
};

fs.writeFileSync(OUT, JSON.stringify(payload, null, 2));
console.log(JSON.stringify(payload, null, 2));
try {
  fs.rmSync(work, { recursive: true, force: true });
} catch {
  /* best-effort cleanup */
}
process.exit(payload.ok ? 0 : 1);
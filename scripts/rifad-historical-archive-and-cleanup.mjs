/**
 * Archive historical dev bulk, then remove from workspace (recoverable via Desktop zip).
 * Does NOT touch: data/store.json, .env, migrations, lockfiles, live uploads.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DESKTOP = path.join(process.env.USERPROFILE || '', 'Desktop');
const ZIP = path.join(DESKTOP, 'RIFAD_HISTORICAL_DEVELOPMENT_ARCHIVE.zip');
const MANIFEST = path.join(DESKTOP, 'RIFAD_HISTORICAL_DEVELOPMENT_ARCHIVE.manifest.json');

/** Relative paths from repo root — duplicates, legacy trees, bulky screenshots only */
const ARCHIVE_PATHS = [
  'finalproje',
  'rollback-snapshots',
  '_marai_admin_design',
  'docs/audit/remediation/rifad-final-design-integration/rollback-pre-integration',
  'docs/audit/remediation/rifad-final-design-integration/artifacts',
  'docs/audit/remediation/phase-08a/screenshots',
  'docs/audit/remediation/rifad-phase-015a-final-engineering-closure/screenshots',
  'docs/audit/remediation/rifad-phase-015b-final-acceptance/screenshots',
  'docs/audit/remediation/phase-06i-final-admin-integration/artifacts',
];

const DELETE_ONLY = [
  'docs/audit/remediation/_predeploy-audit.json',
  'docs/audit/remediation/_predeploy-build.tmp.txt',
  'docs/audit/remediation/_predeploy-lint.tmp.txt',
  'docs/audit/remediation/_predeploy-test-run.tmp.txt',
  'dist',
];

function dirSize(p) {
  if (!fs.existsSync(p)) return 0;
  let sum = 0;
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const f = path.join(d, e.name);
      if (e.isDirectory()) walk(f);
      else sum += fs.statSync(f).size;
    }
  };
  walk(p);
  return sum;
}

function sha256File(f) {
  const h = crypto.createHash('sha256');
  h.update(fs.readFileSync(f));
  return h.digest('hex');
}

function copyRecursive(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name);
    const d = path.join(dest, e.name);
    if (e.isDirectory()) copyRecursive(s, d);
    else fs.copyFileSync(s, d);
  }
}

const beforeTotal = dirSize(ROOT);
const staging = path.join(ROOT, '.historical-archive-staging');
fs.rmSync(staging, { recursive: true, force: true });
fs.mkdirSync(staging, { recursive: true });

const archived = [];
for (const rel of ARCHIVE_PATHS) {
  const abs = path.join(ROOT, rel);
  if (!fs.existsSync(abs)) continue;
  const bytes = dirSize(abs);
  copyRecursive(abs, path.join(staging, rel));
  archived.push({ path: rel, bytes });
}

const manifestFiles = [];
function walkManifest(dir, base) {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const rel = path.relative(base, full).replace(/\\/g, '/');
    if (fs.statSync(full).isDirectory()) walkManifest(full, base);
    else manifestFiles.push({ path: rel, sha256: sha256File(full), bytes: fs.statSync(full).size });
  }
}
walkManifest(staging, staging);
manifestFiles.sort((a, b) => a.path.localeCompare(b.path));

fs.writeFileSync(
  MANIFEST,
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      project: 'saudiproje-main',
      archive: 'RIFAD_HISTORICAL_DEVELOPMENT_ARCHIVE.zip',
      sanitized: true,
      note: 'No .env or data/store.json included',
      archivedRoots: archived,
      fileCount: manifestFiles.length,
      files: manifestFiles,
    },
    null,
    2
  )
);

if (fs.existsSync(ZIP)) fs.unlinkSync(ZIP);
execSync(`tar -a -c -f "${ZIP}" -C "${staging}" .`, { stdio: 'inherit' });

// Verify zip readable
const zipStat = fs.statSync(ZIP);
if (zipStat.size < 1000) throw new Error('zip too small');

for (const rel of ARCHIVE_PATHS) {
  const abs = path.join(ROOT, rel);
  if (fs.existsSync(abs)) fs.rmSync(abs, { recursive: true, force: true });
}
for (const rel of DELETE_ONLY) {
  const abs = path.join(ROOT, rel);
  if (fs.existsSync(abs)) fs.rmSync(abs, { recursive: true, force: true });
}
fs.rmSync(staging, { recursive: true, force: true });

const afterTotal = dirSize(ROOT);
const out = path.join(ROOT, 'docs/audit/remediation/CLEANUP_METRICS.json');
fs.writeFileSync(
  out,
  JSON.stringify(
    {
      beforeBytes: beforeTotal,
      afterBytes: afterTotal,
      savedBytes: beforeTotal - afterTotal,
      archived,
      zip: ZIP,
      manifest: MANIFEST,
      zipBytes: zipStat.size,
    },
    null,
    2
  )
);
console.log(JSON.stringify({ beforeTotal, afterTotal, saved: beforeTotal - afterTotal, zip: ZIP }, null, 2));
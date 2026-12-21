/**
 * Archive bulky docs trees to Desktop zip, then remove from repo (RIPP-43).
 * Preserves harness manifests, security audit stubs, indexes, small JSON fixtures.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DOCS = path.join(ROOT, 'docs');
const DESKTOP = path.join(process.env.USERPROFILE || '', 'Desktop');
const ZIP = path.join(DESKTOP, 'RIFAD_DOCS_HISTORICAL_ARCHIVE.zip');
const MANIFEST = path.join(DESKTOP, 'RIFAD_DOCS_HISTORICAL_ARCHIVE.manifest.json');

const DROP_DIR_NAMES = new Set([
  'screenshots',
  'rollback-pre-edit',
  'rollback-snapshots',
  'samples',
  'rollback-pre-integration',
]);

function shouldArchiveDir(absDir, name) {
  if (DROP_DIR_NAMES.has(name)) return true;
  if (name === 'artifacts' && absDir.replace(/\\/g, '/').includes('/docs/audit/remediation/')) return true;
  if (name === 'evidence' && absDir.replace(/\\/g, '/').includes('rifad-dynamic-cms-owner-management')) return true;
  if (absDir.replace(/\\/g, '/').endsWith('docs/rifad-rebranding')) return true;
  return false;
}

function collectArchiveRoots() {
  const roots = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!e.isDirectory()) continue;
      const full = path.join(dir, e.name);
      const rel = path.relative(ROOT, full).replace(/\\/g, '/');
      if (rel.includes('harness-manifest')) continue;
      if (shouldArchiveDir(full, e.name)) {
        roots.push(rel);
      } else {
        walk(full);
      }
    }
  };
  walk(DOCS);
  return [...new Set(roots)].sort();
}

function dirSize(p) {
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

function copyRecursive(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name);
    const d = path.join(dest, e.name);
    if (e.isDirectory()) copyRecursive(s, d);
    else fs.copyFileSync(s, d);
  }
}

const roots = collectArchiveRoots();
const staging = path.join(DESKTOP, '.rifad-docs-archive-staging');
fs.rmSync(staging, { recursive: true, force: true });
const archived = [];
for (const rel of roots) {
  const abs = path.join(ROOT, rel);
  if (!fs.existsSync(abs)) continue;
  archived.push({ path: rel, bytes: dirSize(abs) });
  copyRecursive(abs, path.join(staging, rel));
}

if (archived.length === 0) {
  console.log(JSON.stringify({ message: 'nothing to archive' }));
  process.exit(0);
}

if (fs.existsSync(ZIP)) fs.unlinkSync(ZIP);
execSync(`tar -a -c -f "${ZIP}" -C "${staging}" .`, { stdio: 'inherit' });
const zipBytes = fs.statSync(ZIP).size;
const zipSha256 = crypto.createHash('sha256').update(fs.readFileSync(ZIP)).digest('hex');

for (const rel of roots) {
  fs.rmSync(path.join(ROOT, rel), { recursive: true, force: true });
}
fs.rmSync(staging, { recursive: true, force: true });

const docsAfter = dirSize(DOCS);
fs.writeFileSync(
  MANIFEST,
  JSON.stringify({ generatedAt: new Date().toISOString(), zip: ZIP, zipBytes, zipSha256, archived, docsBytesAfter: docsAfter }, null, 2)
);
console.log(JSON.stringify({ zip: ZIP, zipBytes, zipSha256, roots: roots.length, docsBytesAfter: docsAfter }, null, 2));
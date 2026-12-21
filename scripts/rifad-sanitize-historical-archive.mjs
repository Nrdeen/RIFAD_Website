/**
 * Build RIFAD_HISTORICAL_DEVELOPMENT_ARCHIVE_SANITIZED.zip (keeps original archive).
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const DESKTOP = path.join(process.env.USERPROFILE || '', 'Desktop');
const SRC_ZIP = path.join(DESKTOP, 'RIFAD_HISTORICAL_DEVELOPMENT_ARCHIVE.zip');
const OUT_ZIP = path.join(DESKTOP, 'RIFAD_HISTORICAL_DEVELOPMENT_ARCHIVE_SANITIZED.zip');
const MANIFEST = path.join(DESKTOP, 'RIFAD_HISTORICAL_DEVELOPMENT_ARCHIVE_SANITIZED.manifest.json');
const staging = path.join(DESKTOP, '.rifad-sanitize-staging');

const EXACT_DROP = new Set([
  'finalproje/.env',
  'finalproje/.env.oci',
  'finalproje/data/store.json',
]);

function dropPath(rel) {
  const n = rel.replace(/\\/g, '/').replace(/^\.\//, '');
  if (EXACT_DROP.has(n)) return true;
  if (n === 'finalproje/node_modules' || n.startsWith('finalproje/node_modules/')) return true;
  if (/\/\.env$/i.test(n) && !/\.example$/i.test(n) && !/\.template$/i.test(n)) return true;
  if (/\/store\.json$/i.test(n) && n.includes('data/')) return true;
  return false;
}

fs.rmSync(staging, { recursive: true, force: true });
fs.mkdirSync(staging, { recursive: true });
execSync(`tar -xf "${SRC_ZIP}" -C "${staging}"`, { stdio: 'inherit' });

const removed = [];
function walkDrop(dir, base) {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const rel = path.relative(base, full).replace(/\\/g, '/');
    if (fs.statSync(full).isDirectory()) {
      if (dropPath(rel)) {
        fs.rmSync(full, { recursive: true, force: true });
        removed.push(rel + '/');
      } else walkDrop(full, base);
    } else if (dropPath(rel)) {
      fs.unlinkSync(full);
      removed.push(rel);
    }
  }
}
walkDrop(staging, staging);

if (fs.existsSync(OUT_ZIP)) fs.unlinkSync(OUT_ZIP);
execSync(`tar -a -c -f "${OUT_ZIP}" -C "${staging}" .`, { stdio: 'inherit' });
const zipBytes = fs.statSync(OUT_ZIP).size;
const zipSha256 = crypto.createHash('sha256').update(fs.readFileSync(OUT_ZIP)).digest('hex');
let extractedBytes = 0;
for (const walk of [
  () => {
    const go = (d) => {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        const f = path.join(d, e.name);
        if (e.isDirectory()) go(f);
        else extractedBytes += fs.statSync(f).size;
      }
    };
    go(staging);
  },
]) walk();

fs.writeFileSync(
  MANIFEST,
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      sourceArchive: SRC_ZIP,
      sanitizedArchive: OUT_ZIP,
      zipBytes,
      zipSha256,
      extractedBytes,
      removedPathsCount: removed.length,
      removedPathsSample: removed.slice(0, 50),
      policy:
        'Dropped legacy .env/store.json, all finalproje/node_modules, and any other data/**/store.json or non-example .env paths.',
    },
    null,
    2
  )
);
fs.rmSync(staging, { recursive: true, force: true });
console.log(JSON.stringify({ OUT_ZIP, zipBytes, zipSha256, removed: removed.length }, null, 2));
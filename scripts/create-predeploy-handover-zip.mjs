import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const AUDIT = path.join(ROOT, 'docs/audit/remediation/rifad-final-predeployment-master-audit');
const OUT_ZIP = path.join(process.env.USERPROFILE || '', 'Desktop', 'RIFAD_PREDEPLOY_FINAL_HANDOVER.zip');
const MANIFEST = path.join(AUDIT, 'MANIFEST.sha256.json');

function sha256File(filePath) {
  const h = crypto.createHash('sha256');
  h.update(fs.readFileSync(filePath));
  return h.digest('hex');
}

function walkFiles(dir, base = dir) {
  const out = [];
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const st = fs.statSync(full);
    if (st.isDirectory()) out.push(...walkFiles(full, base));
    else out.push(path.relative(base, full).replace(/\\/g, '/'));
  }
  return out.sort();
}

const files = walkFiles(AUDIT).filter(
  (f) => !f.endsWith('.zip') && f !== 'MANIFEST.sha256.json'
);
const entries = files.map((rel) => {
  const full = path.join(AUDIT, rel);
  return { path: rel, sha256: sha256File(full), bytes: fs.statSync(full).size };
});
const manifest = {
  generatedAt: new Date().toISOString(),
  project: 'saudiproje-main',
  archive: 'RIFAD_PREDEPLOY_FINAL_HANDOVER.zip',
  sanitized: true,
  excluded: ['.env', 'data/store.json', 'credentials'],
  files: entries,
};
fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2));

// PowerShell Compress-Archive
import { execSync } from 'node:child_process';
const staging = path.join(AUDIT, '_zip_staging');
fs.rmSync(staging, { recursive: true, force: true });
fs.mkdirSync(staging, { recursive: true });
for (const rel of files) {
  const dest = path.join(staging, rel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(path.join(AUDIT, rel), dest);
}
fs.copyFileSync(MANIFEST, path.join(staging, 'MANIFEST.sha256.json'));
if (fs.existsSync(OUT_ZIP)) fs.unlinkSync(OUT_ZIP);
execSync(
  `powershell -NoProfile -Command "Compress-Archive -Path '${staging.replace(/'/g, "''")}\\*' -DestinationPath '${OUT_ZIP.replace(/'/g, "''")}' -CompressionLevel Optimal"`,
  { stdio: 'inherit' }
);
fs.rmSync(staging, { recursive: true, force: true });
console.log('Wrote', OUT_ZIP, 'files:', entries.length + 1);
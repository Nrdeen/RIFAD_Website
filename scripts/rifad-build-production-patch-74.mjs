/**
 * Task 74 — minimal production patch (changed sources + rebuilt dist only).
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DESKTOP = path.join(process.env.USERPROFILE || '', 'Desktop');
const ZIP = path.join(DESKTOP, 'RIFAD_PRODUCTION_PATCH_74.zip');

const PATCH_FILES = [
  'src/App.tsx',
  'src/components/admin/AdminLoginPortal.tsx',
  'src/lib/api.ts',
  'server/auth/routes.ts',
  'server/auth/username.ts',
];

const PATCH_DOC = `# RIFAD production patch 74 — admin username login restoration

## Apply on /opt/rifad (API stopped recommended)

\`\`\`bash
cd /opt/rifad
cp -a dist dist.backup-$(date +%Y%m%d%H%M)
unzip -o ~/RIFAD_PRODUCTION_PATCH_74.zip
npm start
\`\`\`

## Rollback

\`\`\`bash
cd /opt/rifad
rm -rf dist
mv dist.backup-YYYYMMDDHHMM dist   # use the backup folder name from apply step
# restore patched src/server files from git or prior backup if kept
sudo systemctl restart rifad
\`\`\`

No server .env changes required. Turnstile behavior from patch 73 is preserved.
`;

function copyFile(rel) {
  const src = path.join(ROOT, rel);
  const dest = path.join(staging, rel);
  if (!fs.existsSync(src)) throw new Error(`Missing patch file: ${rel}`);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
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

const staging = path.join(ROOT, '.production-patch-74-staging');
fs.rmSync(staging, { recursive: true, force: true });
fs.mkdirSync(staging, { recursive: true });

for (const f of PATCH_FILES) copyFile(f);
const distSrc = path.join(ROOT, 'dist');
if (!fs.existsSync(distSrc)) {
  throw new Error('Run npm run build before packaging patch 74');
}
copyRecursive(distSrc, path.join(staging, 'dist'));
fs.writeFileSync(path.join(staging, 'PATCH_74_DEPLOY.md'), PATCH_DOC);

if (fs.existsSync(ZIP)) fs.unlinkSync(ZIP);
execSync(`tar -a -c -f "${ZIP}" -C "${staging}" .`, { stdio: 'inherit' });
const zipBytes = fs.statSync(ZIP).size;
const zipSha256 = crypto.createHash('sha256').update(fs.readFileSync(ZIP)).digest('hex');
fs.rmSync(staging, { recursive: true, force: true });
console.log(JSON.stringify({ zip: ZIP, zipBytes, zipSha256 }, null, 2));
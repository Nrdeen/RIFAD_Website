/**
 * Assemble RIFAD_PRODUCTION_PACKAGE.zip on Desktop (no node_modules, secrets, or local DB).
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DESKTOP = path.join(process.env.USERPROFILE || '', 'Desktop');
const ZIP = path.join(DESKTOP, 'RIFAD_PRODUCTION_PACKAGE.zip');
const MANIFEST = path.join(DESKTOP, 'RIFAD_PRODUCTION_PACKAGE.manifest.json');

/** `public/` omitted: Vite copies all 190 public files into `dist/`; `npm start` serves `dist` only. */
const COPY_DIRS = ['src', 'server', 'drizzle', 'dist', 'deploy'];
const COPY_FILES = [
  'package.json',
  'package-lock.json',
  'tsconfig.json',
  'vite.config.ts',
  'server.ts',
  'index.html',
  'drizzle.config.ts',
  'Dockerfile',
  'docker-compose.yml',
  '.env.example',
  '.gitignore',
];

const COPY_SCRIPTS = [
  'scripts/start-production.ts',
  'scripts/start-production.mjs',
];

const DEPLOY_DOC = `# RIFAD production package

## Target
Linux x86_64 or **ARM64** (aarch64). Do **not** copy \`node_modules\` from Windows.

## Install
\`\`\`bash
export NODE_ENV=production
cp .env.example .env   # fill secrets on the host only
npm ci                 # includes tsx (devDependency) required by \`npm start\`
npm run build          # skip if \`dist/\` was built on CI for this CPU arch
npm start              # tsx scripts/start-production.ts
\`\`\`

## Database
- Set \`STORAGE_BACKEND=postgres\` and a reachable \`DATABASE_URL\`.
- Apply Drizzle migrations from \`drizzle/\` using your CI migration step (\`drizzle-kit\` is dev-only).

## Static / reverse proxy
- See \`deploy/nginx.oci.conf\` and \`deploy/nginx.conf.example\`.
- Serve \`dist/\` and proxy API to the Node listener.

## Omitted by design
\`public/\` (already embedded in \`dist/\` — restore from source to run \`npm run build\`), \`node_modules/\`, \`.git/\`, \`data/\`, \`.env\`, \`tests/\`, audit evidence under \`docs/\`.
`;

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

function copyRecursive(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name);
    const d = path.join(dest, e.name);
    if (e.isDirectory()) copyRecursive(s, d);
    else fs.copyFileSync(s, d);
  }
}

const staging = path.join(ROOT, '.production-package-staging');
fs.rmSync(staging, { recursive: true, force: true });
fs.mkdirSync(staging, { recursive: true });

for (const d of COPY_DIRS) {
  const abs = path.join(ROOT, d);
  if (fs.existsSync(abs)) copyRecursive(abs, path.join(staging, d));
}
for (const f of COPY_FILES) {
  const abs = path.join(ROOT, f);
  if (fs.existsSync(abs)) {
    fs.mkdirSync(path.dirname(path.join(staging, f)), { recursive: true });
    fs.copyFileSync(abs, path.join(staging, f));
  }
}
fs.mkdirSync(path.join(staging, 'scripts'), { recursive: true });
for (const s of COPY_SCRIPTS) {
  const abs = path.join(ROOT, s);
  if (fs.existsSync(abs)) fs.copyFileSync(abs, path.join(staging, s));
}
fs.writeFileSync(path.join(staging, 'PRODUCTION_DEPLOY.md'), DEPLOY_DOC);

const extractedBytes = dirSize(staging);
if (fs.existsSync(ZIP)) fs.unlinkSync(ZIP);
execSync(`tar -a -c -f "${ZIP}" -C "${staging}" .`, { stdio: 'inherit' });
const zipBytes = fs.statSync(ZIP).size;
const zipSha256 = crypto.createHash('sha256').update(fs.readFileSync(ZIP)).digest('hex');

fs.writeFileSync(
  MANIFEST,
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      zip: ZIP,
      zipBytes,
      zipSha256,
      extractedBytes,
      omitted: ['node_modules', '.git', 'data', '.env', 'tests', 'docs'],
    },
    null,
    2
  )
);
fs.rmSync(staging, { recursive: true, force: true });
console.log(JSON.stringify({ zip: ZIP, zipBytes, extractedBytes, zipSha256 }, null, 2));
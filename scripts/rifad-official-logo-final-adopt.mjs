#!/usr/bin/env node
/**
 * Promote owner-approved unified horizontal lockup to official brand paths.
 * Regenerates PNG/WebP (preserve aspect) + symbol-derived favicon/PWA icons.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BRAND = path.join(ROOT, 'public/assets/brand');
const AUDIT = path.join(ROOT, 'docs/audit/remediation/rifad-official-logo-final-adoption');
const TRIAL_MASTER = path.join(BRAND, 'trial/rifad-logo-unified-trimmed.png');

function sha256(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

if (!fs.existsSync(TRIAL_MASTER)) {
  console.error('Missing trial master:', TRIAL_MASTER);
  process.exit(2);
}

const masterOut = path.join(BRAND, 'rifad-official-logo-master.png');
fs.copyFileSync(TRIAL_MASTER, masterOut);

const meta = await sharp(masterOut).metadata();
const mw = meta.width;
const mh = meta.height;

async function exportHorizontal(maxW, baseName) {
  const scale = Math.min(1, maxW / mw);
  const nw = Math.max(1, Math.round(mw * scale));
  const nh = Math.max(1, Math.round(mh * scale));
  const pngPath = path.join(BRAND, `${baseName}.png`);
  await sharp(masterOut)
    .resize(nw, nh, { fit: 'inside', withoutEnlargement: true })
    .png()
    .toFile(pngPath);
  await sharp(pngPath).webp({ quality: 92, alphaQuality: 100 }).toFile(path.join(BRAND, `${baseName}.webp`));
  return { pngPath, nw, nh };
}

const horizontalSizes = [
  { maxW: 640, name: 'rifad-official-logo-640' },
  { maxW: 512, name: 'rifad-official-logo-512' },
  { maxW: 384, name: 'rifad-official-logo-384' },
  { maxW: 256, name: 'rifad-official-logo-256' },
  { maxW: 128, name: 'rifad-official-logo-128' },
];

const exported = [];
for (const { maxW, name } of horizontalSizes) {
  exported.push({ name, ...(await exportHorizontal(maxW, name)) });
}

/** Symbol = right-hand animal medallion cluster (not full horizontal squeeze). */
const symbolRaw = await sharp(masterOut)
  .extract({ left: 1060, top: 0, width: Math.min(640, mw - 1060), height: mh })
  .trim()
  .toBuffer({ resolveWithObject: true });

const symbolMaster = path.join(BRAND, 'rifad-official-symbol-master.png');
await sharp(symbolRaw.data).png().toFile(symbolMaster);

const symbolSquare = await sharp(symbolRaw.data)
  .resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
  .png()
  .toBuffer();

for (const size of [128, 256]) {
  const name = `rifad-official-symbol-${size}`;
  await sharp(symbolSquare).resize(size, size, { fit: 'contain' }).png().toFile(path.join(BRAND, `${name}.png`));
  await sharp(path.join(BRAND, `${name}.png`))
    .webp({ quality: 92, alphaQuality: 100 })
    .toFile(path.join(BRAND, `${name}.webp`));
}

const iconTargets = [
  { name: 'favicon-16', size: 16 },
  { name: 'favicon-32', size: 32 },
  { name: 'apple-touch-icon-180', size: 180 },
  { name: 'pwa-512', size: 512 },
];

const icons = [];
for (const t of iconTargets) {
  const out = path.join(BRAND, `${t.name}.png`);
  await sharp(symbolSquare).resize(t.size, t.size, { fit: 'contain' }).png().toFile(out);
  icons.push(t.name);
}

fs.mkdirSync(AUDIT, { recursive: true });
const checksums = {};
for (const f of fs.readdirSync(BRAND)) {
  if (!f.endsWith('.png') && !f.endsWith('.webp')) continue;
  checksums[f] = sha256(path.join(BRAND, f));
}

const report = {
  ok: true,
  promotedFrom: TRIAL_MASTER,
  master: { width: mw, height: mh, aspect: Number((mw / mh).toFixed(4)), sha256: sha256(masterOut) },
  symbolMaster: { path: 'rifad-official-symbol-master.png', sha256: sha256(symbolMaster) },
  horizontalExports: exported.map((e) => e.name),
  iconFiles: icons,
  checksums,
};

fs.writeFileSync(path.join(AUDIT, 'MASTER_CHECKSUM.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ ok: true, master: report.master, icons }, null, 2));
#!/usr/bin/env node
/** @deprecated Use `python scripts/rifad-official-logo-final-adopt.py` (horizontal + symbol icons). */
/** Legacy square resize from master — kept for rollback docs only. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BRAND = path.join(ROOT, 'public/assets/brand');
const master = path.join(BRAND, 'rifad-official-logo-master.png');
if (!fs.existsSync(master)) {
  console.error('Missing master:', master);
  process.exit(2);
}

const variants = [
  { name: 'rifad-official-logo-512.png', size: 512 },
  { name: 'rifad-official-logo-256.png', size: 256 },
  { name: 'rifad-official-logo-128.png', size: 128 },
  { name: 'favicon-32.png', size: 32 },
  { name: 'favicon-16.png', size: 16 },
  { name: 'apple-touch-icon-180.png', size: 180 },
  { name: 'pwa-512.png', size: 512 },
];

for (const v of variants) {
  const out = path.join(BRAND, v.name);
  await sharp(master).resize(v.size, v.size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toFile(out);
}

for (const size of [128, 256, 512]) {
  await sharp(master)
    .resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .webp({ quality: 92, alphaQuality: 100 })
    .toFile(path.join(BRAND, `rifad-official-logo-${size}.webp`));
}

const meta = await sharp(master).metadata();
console.log(
  JSON.stringify(
    {
      ok: true,
      master: { width: meta.width, height: meta.height, hasAlpha: meta.hasAlpha },
      outDir: BRAND,
      files: fs.readdirSync(BRAND),
    },
    null,
    2
  )
);
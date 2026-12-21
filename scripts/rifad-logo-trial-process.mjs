#!/usr/bin/env node
/** Trim transparent padding only, then emit trial PNG/WebP derivatives. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = path.join(ROOT, 'public/assets/brand/trial/rifad-logo-trial-source.png');
const outDir = path.join(ROOT, 'public/assets/brand/trial');

if (!fs.existsSync(source)) {
  console.error('Missing trial source:', source);
  process.exit(2);
}

const trimmedBuf = await sharp(source).ensureAlpha().trim().png().toBuffer();
const masterOut = path.join(outDir, 'rifad-logo-trial-master-trimmed.png');
await fs.promises.writeFile(masterOut, trimmedBuf);

const meta = await sharp(trimmedBuf).metadata();
for (const size of [512, 256, 128]) {
  const pngOut = path.join(outDir, `rifad-logo-trial-${size}.png`);
  const webpOut = path.join(outDir, `rifad-logo-trial-${size}.webp`);
  const base = sharp(trimmedBuf).resize(size, size, {
    fit: 'contain',
    background: { r: 0, g: 0, b: 0, alpha: 0 },
  });
  await base.clone().png().toFile(pngOut);
  await base.webp({ quality: 92, alphaQuality: 100 }).toFile(webpOut);
}

const report = {
  ok: true,
  trimmed: { width: meta.width, height: meta.height, hasAlpha: meta.hasAlpha },
  outputs: fs.readdirSync(outDir).filter((f) => f.startsWith('rifad-logo-trial-')),
};
const auditDir = path.join(ROOT, 'docs/audit/remediation/rifad-logo-visual-trial');
fs.mkdirSync(auditDir, { recursive: true });
fs.writeFileSync(path.join(auditDir, '01_IMAGE_PROCESSING.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
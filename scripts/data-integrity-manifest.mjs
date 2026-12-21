#!/usr/bin/env node
/**
 * Read-only integrity manifest for live data/ (no secrets).
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const dataDir = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(root, 'data');
const files = [
  'store.json',
  'inquiries.json',
  'newsletter-subscribers.json',
  'ai-conversations.json',
  '.store.lock',
];

const manifest = { dataDir, generatedAt: new Date().toISOString(), files: {} };
for (const name of files) {
  const p = path.join(dataDir, name);
  if (!fs.existsSync(p)) {
    manifest.files[name] = { present: false };
    continue;
  }
  const buf = fs.readFileSync(p);
  manifest.files[name] = {
    present: true,
    bytes: buf.length,
    sha256: crypto.createHash('sha256').update(buf).digest('hex').toUpperCase(),
  };
}
console.log(JSON.stringify(manifest, null, 2));
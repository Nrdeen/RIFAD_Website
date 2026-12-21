#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.APP_BASE_URL || 'http://127.0.0.1:3002';
const OUT = path.join(
  ROOT,
  'docs/audit/remediation/rifad-homepage-promo-banner/screenshots',
);
const phase = process.env.BANNER_CAPTURE_PHASE || 'after';

fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const ctx = await browser.newContext();
const page = await ctx.newPage();

for (const [lang, w, tag] of [
  ['ar', 1280, 'desktop'],
  ['en', 1280, 'desktop'],
  ['ar', 390, 'mobile'],
  ['en', 390, 'mobile'],
]) {
  await page.setViewportSize({ width: w, height: w < 500 ? 844 : 900 });
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle', timeout: 120_000 });
  await page.evaluate((lc) => {
    localStorage.setItem('souq-lang', lc);
  }, lang);
  await page.reload({ waitUntil: 'networkidle' });
  const region = page.getByRole('region', {
    name: lang === 'ar' ? 'إعلان ترويجي' : 'Promotional announcement',
  });
  const file = `${phase}-${tag}-${lang}-${w}.png`;
  if ((await region.count()) > 0) {
    await region.screenshot({ path: path.join(OUT, file) });
  } else {
    await page.locator('#header').screenshot({ path: path.join(OUT, file) });
  }
}

await browser.close();
console.log('Wrote', OUT, phase);
#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.APP_BASE_URL || 'http://127.0.0.1:3002';
const OUT = path.join(ROOT, 'docs/audit/remediation/rifad-contact-page-remove-map/screenshots');
const WIDTHS = [390, 768, 1280];

fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const ctx = await browser.newContext();
const page = await ctx.newPage();
const meta = { mapIframes: [], googleRequests: [] };

page.on('request', (req) => {
  const u = req.url();
  if (/google\.com\/maps|maps\.google|maps\.gstatic/i.test(u)) {
    meta.googleRequests.push(u);
  }
});

for (const lang of ['ar', 'en']) {
  for (const w of WIDTHS) {
    meta.googleRequests.length = 0;
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto(`${BASE}/contact`, { waitUntil: 'networkidle', timeout: 120_000 });
    await page.evaluate((lc) => localStorage.setItem('souq-lang', lc), lang);
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    const iframeCount = await page.locator('iframe[src*="maps"]').count();
    meta.mapIframes.push({ lang, w, iframeCount, googleRequests: [...meta.googleRequests] });
    await page.screenshot({
      path: path.join(OUT, `contact-no-map-${lang}-vw${w}.png`),
      fullPage: true,
    });
  }
}

fs.writeFileSync(path.join(OUT, 'network-check.json'), JSON.stringify(meta.mapIframes, null, 2));
await browser.close();
console.log('Wrote', OUT);
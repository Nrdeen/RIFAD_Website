#!/usr/bin/env node
/**
 * Side-by-side captures: production (real API) vs Tasmem4 Vite mock preview.
 * Requires TASMEM4_BASE_URL (e.g. http://127.0.0.1:4178) and APP_BASE_URL.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createHash } from 'node:crypto';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PROD = process.env.APP_BASE_URL;
const MOCK = process.env.TASMEM4_BASE_URL;
const OUT = path.join(
  ROOT,
  'docs/audit/remediation/rifad-final-design-integration/artifacts/tasmem4-compare',
);

if (!PROD || !MOCK) {
  console.error('APP_BASE_URL and TASMEM4_BASE_URL required');
  process.exit(2);
}

const PAIRS = [
  { path: '/', id: 'home' },
  { path: '/login', id: 'login' },
  { path: '/listings', id: 'listings' },
  { path: '/pricing', id: 'pricing' },
  { path: '/breeders', id: 'breeders' },
];
const VIEWPORTS = [
  { id: '390', width: 390, height: 844 },
  { id: '1280', width: 1280, height: 800 },
];

fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const rows = [];

for (const vp of VIEWPORTS) {
  for (const pair of PAIRS) {
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      locale: 'ar-SA',
    });
    const page = await context.newPage();
    await page.addInitScript(() => {
      localStorage.setItem('souq-lang', 'ar');
      localStorage.setItem('souq-theme', 'light');
    });
    const prodPath = path.join(OUT, `prod-${pair.id}-${vp.id}.png`);
    const mockPath = path.join(OUT, `tasmem4-${pair.id}-${vp.id}.png`);
    try {
      await page.goto(`${PROD}${pair.path}`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
      await page.waitForTimeout(800);
      const prodBuf = await page.screenshot({ path: prodPath });
      await page.goto(`${MOCK}${pair.path}`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
      await page.waitForTimeout(800);
      const mockBuf = await page.screenshot({ path: mockPath });
      const prodHash = createHash('sha256').update(prodBuf).digest('hex').slice(0, 16);
      const mockHash = createHash('sha256').update(mockBuf).digest('hex').slice(0, 16);
      rows.push({
        route: pair.path,
        viewport: vp.id,
        prodSha256_16: prodHash,
        tasmem4Sha256_16: mockHash,
        pixelsMatch: prodHash === mockHash,
        note: 'Mock data/API differs; structural QA uses side-by-side PNGs, not identity hash',
        prodPath: path.relative(ROOT, prodPath),
        mockPath: path.relative(ROOT, mockPath),
      });
    } catch (e) {
      rows.push({ route: pair.path, viewport: vp.id, status: 'fail', error: String(e).slice(0, 200) });
    }
    await context.close();
  }
}
await browser.close();

const summary = {
  scannedAt: new Date().toISOString(),
  prod: PROD,
  tasmem4: MOCK,
  pairs: rows,
};
fs.writeFileSync(path.join(OUT, 'comparison.json'), JSON.stringify(summary, null, 2));
console.log(JSON.stringify({ ok: !rows.some((r) => r.status === 'fail'), ...summary }, null, 2));
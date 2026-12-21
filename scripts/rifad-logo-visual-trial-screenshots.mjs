import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.APP_BASE_URL || 'http://127.0.0.1:3095';
const OUT = path.join(ROOT, 'docs/audit/remediation/rifad-logo-visual-trial/screenshots');

/** Viewport width -> expected header mark size (px) per trial CSS */
const CAPTURES = [
  { width: 360, height: 800, expectPx: 40, label: 'mobile-40' },
  { width: 390, height: 800, expectPx: 48, label: 'mobile-48' },
  { width: 768, height: 900, expectPx: 56, label: 'desktop-56' },
  { width: 1024, height: 900, expectPx: 64, label: 'desktop-64' },
  { width: 1280, height: 900, expectPx: 72, label: 'desktop-72' },
  { width: 1920, height: 1080, expectPx: 72, label: 'desktop-72-wide' },
];

fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage();

const log = [];

for (const cap of CAPTURES) {
  await page.setViewportSize({ width: cap.width, height: cap.height });
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle', timeout: 90_000 });
  const box = await page.locator('.souq-brand-mark').first().boundingBox();
  const actual = box ? Math.round(box.width) : null;
  const id = `header-logo-${cap.label}-vw${cap.width}`;
  await page.locator('#header').screenshot({ path: path.join(OUT, `${id}.png`) });
  log.push({
    file: `${id}.png`,
    viewportWidth: cap.width,
    expectedMarkPx: cap.expectPx,
    measuredMarkPx: actual,
    status: actual === cap.expectPx ? 'PASS' : 'PARTIAL',
  });
}

fs.writeFileSync(path.join(OUT, 'capture-log.json'), JSON.stringify(log, null, 2));
await browser.close();
console.log(JSON.stringify(log, null, 2));
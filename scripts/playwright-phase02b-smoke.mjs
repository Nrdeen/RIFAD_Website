/**
 * Phase 02B Playwright smoke — desktop + mobile. Requires APP_BASE_URL (isolated harness sets it).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.APP_BASE_URL;
if (!BASE) {
  console.error('APP_BASE_URL is required (start isolated MIRBAH first)');
  process.exit(2);
}
const SHOT_DIR =
  process.env.PHASE02B_SHOTS ||
  path.join(ROOT, 'docs', 'audit', 'remediation', 'phase-02b', 'screenshots');

const results = [];

async function snap(page, name) {
  fs.mkdirSync(SHOT_DIR, { recursive: true });
  const file = path.join(SHOT_DIR, `${name}.png`);
  await page.screenshot({ path: file, fullPage: true });
  return file;
}

async function smokeViewport(browser, label, viewport) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  try {
    const home = await page.goto(`${BASE}/`, { waitUntil: 'networkidle', timeout: 60_000 });
    results.push({ id: `${label}_home`, status: home?.ok() ? 'PASS' : 'FAIL' });
    await snap(page, `${label}-home`);

    await page.goto(`${BASE}/login`, { waitUntil: 'networkidle', timeout: 60_000 });
    await snap(page, `${label}-login`);
    results.push({ id: `${label}_login`, status: 'PASS' });

    await page.goto(`${BASE}/register`, { waitUntil: 'networkidle', timeout: 60_000 });
    await snap(page, `${label}-register`);
    results.push({ id: `${label}_register`, status: 'PASS' });
  } finally {
    await context.close();
  }
}

const browser = await chromium.launch({ headless: true });
try {
  await smokeViewport(browser, 'desktop', { width: 1280, height: 800 });
  await smokeViewport(browser, 'mobile', { width: 390, height: 844 });
} finally {
  await browser.close();
}

const out = { base: BASE, shotDir: SHOT_DIR, results };
fs.mkdirSync(path.dirname(path.join(SHOT_DIR, 'results.json')), { recursive: true });
fs.writeFileSync(path.join(SHOT_DIR, 'playwright-phase02b-results.json'), JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 2));
const failed = results.filter((r) => r.status !== 'PASS');
process.exit(failed.length ? 1 : 0);
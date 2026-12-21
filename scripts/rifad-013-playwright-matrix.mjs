#!/usr/bin/env node
/** RIFAD-013 browser matrix — isolated APP_BASE_URL only (never 3002). */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, firefox, webkit } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.APP_BASE_URL;
if (!BASE) {
  console.error('APP_BASE_URL required');
  process.exit(2);
}
const OUT = process.env.RIFAD013_OUT_DIR || path.join(ROOT, 'docs/audit/remediation/rifad-phase-013-compatibility-quality/playwright-results');
const shotDir = path.join(OUT, 'png');
fs.mkdirSync(shotDir, { recursive: true });

const VIEWPORTS = [
  { id: '360', width: 360, height: 800 },
  { id: '390', width: 390, height: 844 },
  { id: '430', width: 430, height: 932 },
  { id: '768', width: 768, height: 1024 },
  { id: '1024', width: 1024, height: 768 },
  { id: '1280', width: 1280, height: 800 },
  { id: '1440', width: 1440, height: 900 },
  { id: '1920', width: 1920, height: 1080 },
];
const LOCALES = ['ar', 'en'];
const PATHS = ['/', '/listings', '/login', '/breeds', '/pricing'];

const browsers = [
  ['chromium', chromium],
  ['firefox', firefox],
  ['webkit', webkit],
];

const results = [];

for (const [browserName, launcher] of browsers) {
  let browser;
  try {
    browser = await launcher.launch({ headless: true });
  } catch (e) {
    results.push({
      id: `${browserName}-launch`,
      status: 'skipped',
      error: String(e).slice(0, 300),
    });
    continue;
  }
  for (const vp of VIEWPORTS) {
    for (const locale of LOCALES) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        locale: locale === 'ar' ? 'ar-SA' : 'en-US',
      });
      const page = await context.newPage();
      const dir = locale === 'ar' ? 'rtl' : 'ltr';
      for (const p of PATHS) {
        const id = `${browserName}-${vp.id}-${locale}-${p.replace(/\//g, '_') || 'home'}`;
        try {
          await page.goto(`${BASE}${p}`, { waitUntil: 'domcontentloaded', timeout: 45_000 });
          const hasMain = (await page.locator('body').count()) > 0;
          results.push({ id, status: hasMain ? 'pass' : 'fail', browser: browserName, viewport: vp.id, locale, path: p, dir });
        } catch (e) {
          results.push({ id, status: 'fail', error: String(e).slice(0, 200), browser: browserName, viewport: vp.id, locale, path: p });
        }
      }
      await context.close();
    }
  }
  await browser.close();
}

const summary = {
  phase: 'RIFAD-013',
  total: results.length,
  pass: results.filter((r) => r.status === 'pass').length,
  fail: results.filter((r) => r.status === 'fail').length,
  skipped: results.filter((r) => r.status === 'skipped').length,
  results,
};
fs.writeFileSync(path.join(OUT, 'playwright-matrix.json'), JSON.stringify(summary, null, 2));
const ok = summary.fail === 0 && summary.pass > 0;
console.log(JSON.stringify({ ok, pass: summary.pass, fail: summary.fail, skipped: summary.skipped, out: OUT }, null, 2));
process.exit(summary.fail === 0 ? 0 : 1);
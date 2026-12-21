#!/usr/bin/env node
/* eslint-disable no-undef */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.APP_BASE_URL || 'http://127.0.0.1:3098';
const OUT = path.join(
  ROOT,
  'docs/audit/remediation/rifad-phase-015a-final-engineering-closure/screenshots',
);
fs.mkdirSync(OUT, { recursive: true });

const shots = [
  { route: '/', name: 'contrast-home-ar-mobile-after.png', locale: 'ar', w: 390, h: 844 },
  { route: '/pricing', name: 'contrast-pricing-en-desktop-after.png', locale: 'en', w: 1280, h: 800 },
];

const browser = await chromium.launch();
const context = await browser.newContext();
for (const s of shots) {
  const page = await context.newPage();
  await page.setViewportSize({ width: s.w, height: s.h });
  await page.goto(`${BASE}${s.route}`, { waitUntil: 'networkidle', timeout: 90_000 });
  await page.evaluate((lc) => {
    localStorage.setItem('mirbah_lang', lc);
    document.documentElement.lang = lc === 'en' ? 'en' : 'ar';
    document.documentElement.dir = lc === 'en' ? 'ltr' : 'rtl';
  }, s.locale);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('#main-content', { timeout: 30_000 }).catch(() => {});
  await page.screenshot({ path: path.join(OUT, s.name), fullPage: false });
  await page.close();
}
await browser.close();
console.log(JSON.stringify({ ok: true, out: OUT }, null, 2));
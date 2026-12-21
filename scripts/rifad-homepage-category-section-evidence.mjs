#!/usr/bin/env node
/* eslint-disable no-undef -- browser globals inside page.evaluate() */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.APP_BASE_URL || 'http://127.0.0.1:3002';
const PHASE = process.env.HOME_CAT_CAPTURE_PHASE || 'after';
const OUT = path.join(
  ROOT,
  'docs/audit/remediation/rifad-homepage-category-section-redesign/screenshots',
);
const WIDTHS = process.env.HOME_CAT_WIDTHS
  ? process.env.HOME_CAT_WIDTHS.split(',').map((w) => Number(w.trim()))
  : [360, 390, 430, 768, 1024, 1280, 1440, 1920];

fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const ctx = await browser.newContext();
const page = await ctx.newPage();

for (const lang of ['ar', 'en']) {
  for (const w of WIDTHS) {
    await page.setViewportSize({ width: w, height: Math.min(1200, w + 700) });
    await page.goto(`${BASE}/`, { waitUntil: 'networkidle', timeout: 120_000 });
    await page.evaluate((lc) => {
      localStorage.setItem('souq-lang', lc);
    }, lang);
    await page.reload({ waitUntil: 'networkidle' });
    const section = page.locator('#categories');
    await section.scrollIntoViewIfNeeded();
    await page.waitForTimeout(200);
    const file = `${PHASE}-home-categories-${lang}-vw${w}.png`;
    await section.screenshot({ path: path.join(OUT, file) });
  }
}

const linkLog = [];
if (process.env.HOME_CAT_TEST_LINKS === '1') {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle', timeout: 120_000 });
  await page.evaluate(() => localStorage.setItem('souq-lang', 'ar'));
  await page.reload({ waitUntil: 'networkidle' });
  await page.locator('#categories').scrollIntoViewIfNeeded();
  const tiles = page.locator('#categories .home-cat-tile');
  const n = await tiles.count();
  for (let i = 0; i < n; i++) {
    await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await page.locator('#categories').scrollIntoViewIfNeeded();
    await tiles.nth(i).click();
    await page.waitForTimeout(400);
    linkLog.push({ tile: i, url: page.url() });
  }
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await page.locator('#categories .home-cat-cta-btn').click();
  await page.waitForTimeout(400);
  linkLog.push({ tile: 'browse-all', url: page.url() });
  fs.writeFileSync(path.join(OUT, 'link-check.json'), JSON.stringify(linkLog, null, 2));
}

const metrics = [];
for (const w of [390, 1280, 1440, 1920]) {
  await page.setViewportSize({ width: w, height: 900 });
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle', timeout: 120_000 });
  await page.evaluate(() => localStorage.setItem('souq-lang', 'ar'));
  await page.reload({ waitUntil: 'networkidle' });
  await page.locator('#categories').scrollIntoViewIfNeeded();
  const m = await page.evaluate(() => {
    const section = document.querySelector('#categories');
    const circle = document.querySelector('.home-cat-medallion');
    const row = document.querySelector('.home-cat-showcase');
    const heading = document.querySelector('.home-cat-main-heading');
    const title = document.querySelector('.home-cat-tile__title');
    const count = document.querySelector('.home-cat-tile__count');
    const btn = document.querySelector('.home-cat-cta-btn');
    const rect = (el) => (el ? Math.round(el.getBoundingClientRect().width) : null);
    const rectH = (el) => (el ? Math.round(el.getBoundingClientRect().height) : null);
    return {
      sectionHeight: rectH(section),
      rowWidth: rect(row),
      circleWidth: rect(circle),
      circleHeight: rectH(circle),
      headingPx: heading ? Math.round(parseFloat(getComputedStyle(heading).fontSize)) : null,
      titlePx: title ? Math.round(parseFloat(getComputedStyle(title).fontSize)) : null,
      countPx: count ? Math.round(parseFloat(getComputedStyle(count).fontSize)) : null,
      ctaW: rect(btn),
      ctaH: rectH(btn),
    };
  });
  metrics.push({ viewport: w, ...m });
  const tag = process.env.HOME_CAT_CAPTURE_PHASE || 'compact';
  await page.locator('#categories').screenshot({
    path: path.join(OUT, `${tag}-dims-ar-vw${w}.png`),
  });
}

fs.writeFileSync(path.join(OUT, 'computed-dimensions.json'), JSON.stringify(metrics, null, 2));

await browser.close();
console.log('Wrote', OUT, PHASE);
#!/usr/bin/env node
/**
 * RIFAD-016B mobile/desktop visual evidence (synthetic, no auth secrets).
 * Usage: APP_BASE_URL=http://127.0.0.1:3002 node scripts/rifad-016b-mobile-screenshots.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(
  root,
  'docs/audit/remediation/rifad-phase-016b-mobile-app-experience/screenshots',
);
const base = (process.env.APP_BASE_URL || 'http://127.0.0.1:3002').replace(/\/$/, '');

const viewports = [
  { id: 'mobile-ar', width: 390, height: 844, locale: 'ar', path: '/login' },
  { id: 'mobile-en', width: 390, height: 844, locale: 'en', path: '/login' },
  { id: 'tablet-ar', width: 834, height: 1112, locale: 'ar', path: '/' },
  { id: 'desktop-ar', width: 1440, height: 900, locale: 'ar', path: '/' },
];

fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch();
for (const vp of viewports) {
  const ctx = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    locale: vp.locale === 'en' ? 'en-US' : 'ar-SA',
  });
  const page = await ctx.newPage();
  await page.goto(`${base}${vp.path}`, { waitUntil: 'networkidle', timeout: 60_000 });
  if (vp.locale === 'en') {
    const langBtn = page.locator('button[aria-label*="English"], button:has-text("EN")').first();
    if (await langBtn.count()) await langBtn.click({ timeout: 3000 }).catch(() => {});
    await page.waitForTimeout(400);
  }
  const file = path.join(outDir, `016b-${vp.id}.png`);
  await page.screenshot({ path: file, fullPage: false });
  await ctx.close();
  console.log('wrote', file);
}
await browser.close();
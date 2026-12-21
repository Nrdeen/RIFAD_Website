#!/usr/bin/env node
/** Post-integration screenshots — APP_BASE_URL default owner preview :3002 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(
  root,
  'docs/audit/remediation/rifad-final-design-integration/screenshots',
);
const base = (process.env.APP_BASE_URL || 'http://127.0.0.1:3002').replace(/\/$/, '');

const shots = [
  { id: 'home-mobile-ar', w: 390, h: 844, loc: 'ar-SA', path: '/' },
  { id: 'home-desktop-ar', w: 1440, h: 900, loc: 'ar-SA', path: '/' },
  { id: 'listings-mobile-ar', w: 390, h: 844, loc: 'ar-SA', path: '/listings' },
  { id: 'login-mobile-en', w: 390, h: 844, loc: 'en-US', path: '/login' },
  { id: 'pricing-tablet-ar', w: 834, h: 1112, loc: 'ar-SA', path: '/pricing' },
];

fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch();
for (const s of shots) {
  const ctx = await browser.newContext({
    viewport: { width: s.w, height: s.h },
    locale: s.loc,
  });
  const page = await ctx.newPage();
  await page.goto(`${base}${s.path}`, { waitUntil: 'domcontentloaded', timeout: 90_000 });
  await page.waitForTimeout(1200);
  const file = path.join(outDir, `integration-${s.id}.png`);
  await page.screenshot({ path: file });
  console.log('wrote', file);
  await ctx.close();
}
await browser.close();
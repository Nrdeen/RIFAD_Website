import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const base = 'http://127.0.0.1:3002';
const outDir = path.resolve('C:/Users/nrdan/Desktop/RIFAD_BREEDERS_SCREENSHOTS_AFTER');
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch();
const contexts = [
  { name: 'desktop-ar-light', viewport: { width: 1280, height: 900 }, locale: 'ar-SA', colorScheme: 'light' },
  { name: 'mobile-ar-light', viewport: { width: 390, height: 844 }, locale: 'ar-SA', colorScheme: 'light' },
  { name: 'tablet-en-dark', viewport: { width: 834, height: 1112 }, locale: 'en-US', colorScheme: 'dark' },
];

for (const cfg of contexts) {
  const ctx = await browser.newContext({
    viewport: cfg.viewport,
    locale: cfg.locale,
    colorScheme: cfg.colorScheme,
  });
  const page = await ctx.newPage();
  await page.goto(`${base}/breeders`, { waitUntil: 'networkidle', timeout: 60000 });
  await page.locator('#verified-deals').scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await page.screenshot({
    path: path.join(outDir, `breeders-${cfg.name}.png`),
    fullPage: true,
  });
  await ctx.close();
}

await browser.close();
console.log('Screenshots written to', outDir);
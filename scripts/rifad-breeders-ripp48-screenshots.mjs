/* eslint-disable no-undef -- browser globals inside Playwright init scripts */
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const base = 'http://127.0.0.1:3002';
const outDir = path.resolve('C:/Users/nrdan/Desktop/RIFAD_BREEDERS_RIPP48_SCREENSHOTS');
fs.mkdirSync(outDir, { recursive: true });

const shots = [
  { name: 'desktop-ar-light', viewport: { width: 1280, height: 900 }, lang: 'ar', colorScheme: 'light' },
  { name: 'desktop-en-light', viewport: { width: 1280, height: 900 }, lang: 'en', colorScheme: 'light' },
  { name: 'mobile-ar-light', viewport: { width: 390, height: 844 }, lang: 'ar', colorScheme: 'light' },
  { name: 'mobile-en-light', viewport: { width: 390, height: 844 }, lang: 'en', colorScheme: 'light' },
  { name: 'tablet-ar-dark', viewport: { width: 834, height: 1112 }, lang: 'ar', colorScheme: 'dark' },
  { name: 'tablet-en-dark', viewport: { width: 834, height: 1112 }, lang: 'en', colorScheme: 'dark' },
];

const browser = await chromium.launch();
const headerChecks = [];

for (const cfg of shots) {
  const ctx = await browser.newContext({
    viewport: cfg.viewport,
    locale: cfg.lang === 'en' ? 'en-US' : 'ar-SA',
    colorScheme: cfg.colorScheme,
  });
  await ctx.addInitScript((lang) => {
    window.localStorage.setItem('souq-lang', lang);
    if (lang === 'en') {
      document.documentElement.lang = 'en';
      document.documentElement.dir = 'ltr';
    }
  }, cfg.lang);

  const page = await ctx.newPage();
  await page.goto(`${base}/breeders`, { waitUntil: 'networkidle', timeout: 90000 });
  await page.waitForTimeout(600);

  const metrics = await page.evaluate(() => {
    const header = document.getElementById('header');
    const rect = header?.getBoundingClientRect();
    const ann = document.querySelector('[data-testid="site-announcement-banner"]');
    const annH = ann?.getBoundingClientRect().height ?? 0;
    return {
      scrollY: window.scrollY,
      headerTop: rect?.top ?? null,
      annHeight: annH,
      htmlDir: document.documentElement.dir,
      htmlLang: document.documentElement.lang,
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    };
  });
  headerChecks.push({ ...cfg, ...metrics });

  await page.screenshot({ path: path.join(outDir, `breeders-${cfg.name}-pagetop.png`), fullPage: false });
  const deal = page.locator('#verified-deals');
  if (await deal.count()) {
    await deal.scrollIntoViewIfNeeded();
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(outDir, `breeders-${cfg.name}-showcase.png`), fullPage: false });
  }
  await ctx.close();
}

fs.writeFileSync(path.join(outDir, 'header-metrics.json'), JSON.stringify(headerChecks, null, 2));
console.log('Wrote screenshots + header-metrics.json to', outDir);
await browser.close();
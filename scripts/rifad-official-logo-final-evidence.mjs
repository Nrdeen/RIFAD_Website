/* eslint-disable no-undef -- page.evaluate browser globals */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.APP_BASE_URL || 'http://127.0.0.1:3002';
const OUT = path.join(ROOT, 'docs/audit/remediation/rifad-official-logo-final-adoption/screenshots');
const WIDTHS = [390, 1280, 1440, 1920];

fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage();
const log = [];

async function setLang(lang) {
  await page.evaluate((lc) => {
    localStorage.setItem('souq-lang', lc);
    document.documentElement.lang = lc === 'en' ? 'en' : 'ar';
    document.documentElement.dir = lc === 'en' ? 'ltr' : 'rtl';
  }, lang);
}

for (const phase of ['after']) {
  for (const lang of ['ar', 'en']) {
    for (const w of WIDTHS) {
      await page.setViewportSize({ width: w, height: 900 });
      await page.goto(`${BASE}/`, { waitUntil: 'networkidle', timeout: 120_000 });
      await setLang(lang);
      await page.reload({ waitUntil: 'networkidle' });
      const dupTitle = await page.locator('.souq-brand-title').count();
      const footerDup = await page.locator('.rifad-footer-brand-btn .souq-brand-title').count();
      const mark = await page.locator('.souq-brand-mark img').first();
      const markBox = await page.locator('.souq-brand-mark').first().boundingBox();
      const nat = await mark.evaluate((img) => ({
        nw: img.naturalWidth,
        nh: img.naturalHeight,
        src: img.currentSrc || img.src,
      }));
      const stretched = nat.nw > 0 && nat.nh > 0 && markBox
        ? Math.abs(markBox.width / markBox.height - nat.nw / nat.nh) > 0.35
        : false;
      const headerFile = `${phase}-header-${lang}-vw${w}.png`;
      await page.locator('#header').screenshot({ path: path.join(OUT, headerFile) });
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await page.waitForTimeout(300);
      const footFile = `${phase}-footer-${lang}-vw${w}.png`;
      await page.locator('footer').first().screenshot({ path: path.join(OUT, footFile) });
      log.push({
        headerFile,
        footFile,
        lang,
        w,
        dupTitle,
        footerDup,
        markBox,
        natural: nat,
        stretched,
        pass: dupTitle === 0 && !stretched,
      });
    }
  }
}

await page.goto(`${BASE}/auth`, { waitUntil: 'networkidle', timeout: 120_000 });
await setLang('ar');
await page.reload({ waitUntil: 'networkidle' });
await page.screenshot({ path: path.join(OUT, 'after-auth-ar.png'), fullPage: false });

fs.writeFileSync(path.join(OUT, 'capture-log.json'), JSON.stringify(log, null, 2));
await browser.close();
console.log('Wrote', OUT, log.length, 'rows');
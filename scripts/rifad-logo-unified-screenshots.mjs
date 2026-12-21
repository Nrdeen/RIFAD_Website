/* eslint-disable no-undef -- browser globals inside page.evaluate() */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.APP_BASE_URL || 'http://127.0.0.1:3095';
const OUT = path.join(ROOT, 'docs/audit/remediation/rifad-logo-unified-visual-trial/screenshots');
const WIDTHS = [360, 390, 430, 768, 1024, 1280, 1440, 1920];

fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage();
const log = [];

for (const lang of ['ar', 'en']) {
  for (const w of WIDTHS) {
    await page.setViewportSize({ width: w, height: Math.min(1080, w + 600) });
    await page.goto(`${BASE}/`, { waitUntil: 'networkidle', timeout: 90_000 });
    await page.evaluate((lc) => {
      localStorage.setItem('mirbah_lang', lc);
      document.documentElement.lang = lc === 'en' ? 'en' : 'ar';
      document.documentElement.dir = lc === 'en' ? 'ltr' : 'rtl';
    }, lang);
    await page.reload({ waitUntil: 'networkidle' });
    const dupTitle = await page.locator('.souq-brand-title').count();
    const markBox = await page.locator('.souq-brand-mark').first().boundingBox();
    const headerBox = await page.locator('#header .souq-header-inner').first().boundingBox();
    const overflow =
      markBox && headerBox ? markBox.x + markBox.width > headerBox.x + headerBox.width + 2 : false;
    const file = `unified-header-${lang}-vw${w}.png`;
    await page.locator('#header').screenshot({ path: path.join(OUT, file) });
    if (w <= 767) {
      const menuBtn = page.getByRole('button', { name: /القائمة|Menu/i }).first();
      if (await menuBtn.isVisible().catch(() => false)) {
        await menuBtn.click();
        await page.waitForTimeout(400);
        await page.screenshot({
          path: path.join(OUT, `unified-mobile-nav-${lang}-vw${w}.png`),
          fullPage: false,
        });
        await menuBtn.click().catch(() => {});
      }
    }
    log.push({
      file,
      lang,
      viewportWidth: w,
      duplicateWordmarkNodes: dupTitle,
      markWidthPx: markBox ? Math.round(markBox.width) : null,
      markHeightPx: markBox ? Math.round(markBox.height) : null,
      headerOverflow: overflow,
      status:
        dupTitle === 0 && !overflow && markBox && markBox.width > 0 ? 'PASS' : 'PARTIAL',
    });
  }
}

fs.writeFileSync(path.join(OUT, 'capture-log.json'), JSON.stringify(log, null, 2));
await browser.close();
console.log(JSON.stringify(log, null, 2));
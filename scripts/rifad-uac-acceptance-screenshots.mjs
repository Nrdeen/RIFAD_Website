/* eslint-disable no-undef -- browser globals inside page.evaluate() */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.APP_BASE_URL || 'http://127.0.0.1:3095';
const OUT = path.join(
  ROOT,
  'docs/audit/remediation/rifad-auth-canonical-reconciliation/20_ACCOUNT_CENTER_SCREENSHOTS_COMPLETE'
);
const WIDTHS = [360, 390, 430, 768, 1280, 1920];
const PAGES = [
  { path: '/account/profile', slug: 'profile' },
  { path: '/account/settings', slug: 'settings' },
];

fs.mkdirSync(OUT, { recursive: true });

const phoneDigits = String(Date.now()).slice(-7);
const phoneNational = `5${phoneDigits}`;
const password = 'SynthUacPw88';
const name = 'UAC Closure User';

async function register(base) {
  const res = await fetch(`${base}/api/v1/auth/register`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: base,
      Referer: `${base}/register`,
    },
    body: JSON.stringify({
      name,
      phone: phoneNational,
      phoneCountry: 'SA',
      password,
      role: 'buyer',
    }),
  });
  return res.status;
}

const regStatus = await register(BASE);
const meta = { regStatus, phone: `+966${phoneNational}`, password: '(synthetic)' };
fs.writeFileSync(path.join(OUT, 'synthetic-account.json'), JSON.stringify(meta, null, 2));

const browser = await chromium.launch();
const context = await browser.newContext();
const setupPage = await context.newPage();
await setupPage.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
await setupPage.locator('#auth-phone').fill(phoneNational);
await setupPage.locator('#auth-password').fill(password);
await setupPage.getByRole('region').getByRole('button', { name: 'تسجيل الدخول' }).click();
await setupPage.waitForTimeout(2500);

for (const lang of ['ar', 'en']) {
  for (const w of WIDTHS) {
    await setupPage.setViewportSize({ width: w, height: Math.min(1200, w * 2) });
    if (lang === 'en') {
      await setupPage.evaluate(() => {
        localStorage.setItem('mirbah_lang', 'en');
        document.documentElement.lang = 'en';
        document.documentElement.dir = 'ltr';
      });
    } else {
      await setupPage.evaluate(() => {
        localStorage.setItem('mirbah_lang', 'ar');
        document.documentElement.lang = 'ar';
        document.documentElement.dir = 'rtl';
      });
    }
    for (const pg of PAGES) {
      await setupPage.goto(`${BASE}${pg.path}`, { waitUntil: 'networkidle', timeout: 90_000 });
      const file = `uac-${pg.slug}-${lang}-vw${w}.png`;
      await setupPage.screenshot({ path: path.join(OUT, file), fullPage: true });
    }
  }
}

await browser.close();
console.log('UAC screenshots written to', OUT);
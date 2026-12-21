/* eslint-disable no-undef -- browser globals inside page.evaluate() */
/**
 * RIFAD auth reconciliation UI evidence (isolated port — do not use owner port 3002).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.APP_BASE_URL || 'http://127.0.0.1:3095';
const OUT = path.join(
  ROOT,
  'docs',
  'audit',
  'remediation',
  'rifad-auth-canonical-reconciliation',
  'screenshots'
);

const WIDTHS = [360, 390, 430, 768, 1280, 1920];
const routes = [
  { name: 'login-ar', path: '/login', lang: 'ar' },
  { name: 'register-ar', path: '/register', lang: 'ar' },
  { name: 'login-en', path: '/login', lang: 'en' },
  { name: 'register-en', path: '/register', lang: 'en' },
];

async function setLang(page, lang) {
  if (lang === 'en') {
    await page.evaluate(() => {
      localStorage.setItem('mirbah_lang', 'en');
      document.documentElement.lang = 'en';
      document.documentElement.dir = 'ltr';
    });
  }
}

async function capture(page, id) {
  fs.mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: path.join(OUT, `${id}.png`), fullPage: true });
}

const browser = await chromium.launch();
const context = await browser.newContext();
const page = await context.newPage();

for (const route of routes) {
  for (const w of WIDTHS) {
    await page.setViewportSize({ width: w, height: Math.min(1200, w * 2) });
    await page.goto(`${BASE}${route.path}`, { waitUntil: 'networkidle', timeout: 90_000 });
    await setLang(page, route.lang);
    await page.reload({ waitUntil: 'networkidle' });
    await capture(page, `${route.name}-${w}`);
  }
}

// Country selector open (register, desktop)
await page.setViewportSize({ width: 1280, height: 900 });
await page.goto(`${BASE}/register`, { waitUntil: 'networkidle' });
await page.getByRole('button', { name: /رمز الدولة|Country code/i }).click();
await capture(page, 'country-selector-open-1280-ar');

// Recovery panel
await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
await page.getByRole('button', { name: /نسيت|Forgot/i }).click();
await capture(page, 'password-recovery-panel-1280-ar');

await browser.close();
console.log('Screenshots written to', OUT);
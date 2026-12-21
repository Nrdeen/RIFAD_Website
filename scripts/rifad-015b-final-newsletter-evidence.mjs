#!/usr/bin/env node
/** Screenshots + axe — requires running APP_BASE_URL (isolated, not 3002). */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.APP_BASE_URL;
if (!BASE) {
  console.error('APP_BASE_URL required');
  process.exit(2);
}
const OUT = path.join(ROOT, 'docs/audit/remediation/rifad-phase-015b-final-acceptance/screenshots');
fs.mkdirSync(OUT, { recursive: true });

const widths = [360, 390, 768, 1024, 1280, 1920];
const paths = [
  { p: '/', id: 'home' },
  { p: '/login', id: 'login' },
  { p: '/newsletter?token=demo', id: 'newsletter-confirm' },
  { p: '/admin', id: 'admin-newsletter', hash: '#newsletter-campaigns' },
];

const axeResults = [];

const browser = await chromium.launch({ headless: true });
const loginRes = await fetch(`${BASE}/api/v1/auth/login`, {
  method: 'POST',
  headers: { Origin: BASE, 'Content-Type': 'application/json' },
  body: JSON.stringify({ phone: '0593100100', password: 'Synth-Admin-Pass12' }),
});
const adminCookie = (loginRes.headers.get('set-cookie') || '').split(';')[0];

for (const w of widths) {
  for (const locale of ['ar', 'en']) {
    const ctx = await browser.newContext({
      viewport: { width: w, height: Math.round(w * 1.6) },
      locale: locale === 'ar' ? 'ar-SA' : 'en-US',
    });
    if (adminCookie) await ctx.addCookies([{ name: 'sid', value: adminCookie.split('=')[1] || '', domain: '127.0.0.1', path: '/' }]);
    const page = await ctx.newPage();
    await page.addInitScript((loc) => {
      localStorage.setItem('mirbah.locale', loc);
    }, locale);
    for (const item of paths) {
      const url = `${BASE}${item.p}${item.hash || ''}`;
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60_000 });
      const file = path.join(OUT, `${item.id}_${locale}_${w}.png`);
      await page.screenshot({ path: file, fullPage: true });
      if (item.id === 'admin-newsletter' && w === 1280) {
        const axe = await new AxeBuilder({ page }).analyze();
        axeResults.push({ url, violations: axe.violations.length, ids: axe.violations.map((v) => v.id).slice(0, 10) });
      }
    }
    await ctx.close();
  }
}
await browser.close();

fs.writeFileSync(path.join(OUT, 'axe-summary.json'), JSON.stringify(axeResults, null, 2));
console.log('Screenshots in', OUT);
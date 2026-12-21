#!/usr/bin/env node
/* eslint-disable no-undef */
/** Mobile/tablet UX spot checks — overflow, bottom nav, touch targets. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.APP_BASE_URL;
const OUT = path.join(
  ROOT,
  'docs/audit/remediation/rifad-final-design-integration/artifacts/mobile-ux.json',
);

if (!BASE) {
  console.error('APP_BASE_URL required');
  process.exit(2);
}

const PAGES = [
  { path: '/', name: 'home' },
  { path: '/listings', name: 'listings' },
  { path: '/login', name: 'login' },
  { path: '/breeders', name: 'breeders' },
  { path: '/messages', name: 'messages_guest' },
];

const VIEWPORTS = [
  { id: '320', width: 320, height: 700 },
  { id: '390', width: 390, height: 844 },
  { id: '768', width: 768, height: 1024 },
  { id: '1024', width: 1024, height: 768 },
];

const findings = [];
const browser = await chromium.launch();

for (const vp of VIEWPORTS) {
  for (const pg of PAGES) {
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      locale: 'ar-SA',
    });
    const page = await context.newPage();
    await page.addInitScript(() => {
      localStorage.setItem('souq-lang', 'ar');
      localStorage.setItem('souq-theme', 'light');
    });
    try {
      await page.goto(`${BASE}${pg.path}`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
      if (pg.path === '/' && vp.width < 768) {
        await page.waitForSelector('[data-testid="mobile-bottom-nav"]', { timeout: 15_000 }).catch(() => undefined);
      }
      await page.waitForTimeout(600);
      const metrics = await page.evaluate(() => {
        const doc = document.documentElement;
        const overflowX = doc.scrollWidth > window.innerWidth + 2;
        const bottomNav = document.querySelector('[data-testid="mobile-bottom-nav"]');
        let minTouch = null;
        if (bottomNav) {
          const links = bottomNav.querySelectorAll('a, button');
          const sizes = [...links].map((el) => {
            const r = el.getBoundingClientRect();
            return Math.min(r.width, r.height);
          });
          minTouch = sizes.length ? Math.min(...sizes) : null;
        }
        const header = document.querySelector('.souq-header, header');
        const headerH = header ? header.getBoundingClientRect().height : null;
        return { overflowX, minTouch, headerH };
      });
      const issues = [];
      if (metrics.overflowX && vp.width < 768) issues.push('horizontal_overflow');
      if (metrics.minTouch != null && metrics.minTouch < 40 && vp.width < 768) issues.push('bottom_nav_touch_small');
      findings.push({
        page: pg.name,
        path: pg.path,
        viewport: vp.id,
        ...metrics,
        issues,
        status: issues.length ? 'warn' : 'pass',
      });
    } catch (e) {
      findings.push({ page: pg.name, viewport: vp.id, status: 'fail', error: String(e).slice(0, 160) });
    }
    await context.close();
  }
}
await browser.close();

const payload = {
  scannedAt: new Date().toISOString(),
  base: BASE,
  pass: findings.filter((f) => f.status === 'pass').length,
  warn: findings.filter((f) => f.status === 'warn').length,
  fail: findings.filter((f) => f.status === 'fail').length,
  findings,
};
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(payload, null, 2));
console.log(JSON.stringify({ ok: payload.fail === 0, ...payload }, null, 2));
process.exit(payload.fail > 0 ? 1 : 0);
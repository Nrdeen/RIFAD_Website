#!/usr/bin/env node
/* eslint-disable no-undef */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.APP_BASE_URL || 'http://127.0.0.1:3098';
const OUT = path.join(
  ROOT,
  'docs/audit/remediation/rifad-phase-015a-final-engineering-closure/screenshots',
);
const WIDTHS = process.env.RIFAD015A_QUICK
  ? [360, 1280]
  : [360, 390, 430, 768, 1024, 1280, 1440, 1920];
const LOCALES = ['ar', 'en'];
const SKIP_PUBLIC = process.env.RIFAD015A_SKIP_PUBLIC === '1';
const PUBLIC_ONLY = process.env.RIFAD015A_PUBLIC_ONLY === '1';

const PUBLIC = [
  { path: '/', slug: 'home' },
  { path: '/listings', slug: 'marketplace' },
  { path: '/login', slug: 'auth-login' },
  { path: '/register', slug: 'auth-register' },
  { path: '/breeders', slug: 'breeders' },
  { path: '/breeds', slug: 'categories' },
  { path: '/services', slug: 'services' },
  { path: '/weights', slug: 'calc-weights' },
  { path: '/pricing', slug: 'pricing' },
];

const UAC = [
  '/account/overview',
  '/account/profile',
  '/account/messages',
  '/account/favorites',
  '/account/halali',
  '/account/seller',
  '/account/reports',
  '/account/subscription',
  '/account/dues',
  '/account/notifications',
  '/account/settings',
];

const ADMIN_SECTIONS = [
  'overview',
  'listings',
  'catalog',
  'users',
  'verification',
  'moderation',
  'commissions',
  'content',
  'design',
  'inquiries',
  'audit',
  'monitoring-risk',
  'decision-intelligence',
  'intelligent-reports',
  'ai-command',
];

fs.mkdirSync(OUT, { recursive: true });
const consoleLog = [];

async function setLocale(page, locale) {
  await page.evaluate((lc) => {
    localStorage.setItem('mirbah_lang', lc);
    document.documentElement.lang = lc === 'en' ? 'en' : 'ar';
    document.documentElement.dir = lc === 'en' ? 'ltr' : 'rtl';
  }, locale);
}

async function shot(page, file, fullPage = true) {
  await page.screenshot({ path: path.join(OUT, file), fullPage });
}

async function loginApi(request, origin, phone, password) {
  const res = await request.post(`${BASE}/api/v1/auth/login`, {
    headers: { Origin: origin, 'Content-Type': 'application/json' },
    data: { phone, password },
  });
  return res.ok();
}

const browser = await chromium.launch();
let listingDetailPath = '/listings';
try {
  const res = await fetch(`${BASE}/api/v1/listings?limit=1`);
  const json = await res.json();
  const id = json?.items?.[0]?.id || json?.listings?.[0]?.id;
  if (id) listingDetailPath = `/listings/${id}`;
} catch {
  // ignore
}

for (const locale of LOCALES) {
  for (const w of WIDTHS) {
    const ctx = await browser.newContext({ viewport: { width: w, height: Math.min(1400, w * 2) } });
    const page = await ctx.newPage();
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleLog.push({ locale, w, text: msg.text().slice(0, 200) });
    });

    if (!SKIP_PUBLIC || PUBLIC_ONLY) {
      for (const route of PUBLIC) {
        await page.goto(`${BASE}${route.path}`, { waitUntil: 'networkidle', timeout: 120_000 }).catch(() => {});
        await setLocale(page, locale);
        await page.reload({ waitUntil: 'networkidle' }).catch(() => {});
        await shot(page, `public-${route.slug}-${locale}-vw${w}.png`);
      }

      if (listingDetailPath.includes('/')) {
        await page.goto(`${BASE}${listingDetailPath}`, { waitUntil: 'networkidle', timeout: 120_000 }).catch(() => {});
        await setLocale(page, locale);
        await page.reload({ waitUntil: 'networkidle' }).catch(() => {});
        await shot(page, `listing-detail-${locale}-vw${w}.png`);
      }
    }

    await ctx.close();

    if (PUBLIC_ONLY) {
      continue;
    }

    const sellerCtx = await browser.newContext({ viewport: { width: w, height: Math.min(1400, w * 2) } });
    if (await loginApi(sellerCtx.request, BASE, '0598880204', 'MirbahDemo2025!Commission')) {
      const page = await sellerCtx.newPage();
      for (const route of UAC) {
        await page.goto(`${BASE}${route}`, { waitUntil: 'networkidle', timeout: 120_000 }).catch(() => {});
        await setLocale(page, locale);
        await page.reload({ waitUntil: 'networkidle' }).catch(() => {});
        const slug = route.split('/').pop();
        await shot(page, `uac-${slug}-${locale}-vw${w}.png`);
      }
      await page.goto(`${BASE}/messages`, { waitUntil: 'networkidle', timeout: 120_000 }).catch(() => {});
      await setLocale(page, locale);
      await shot(page, `messages-${locale}-vw${w}.png`);
    }
    await sellerCtx.close();

    const adminCtx = await browser.newContext({ viewport: { width: w, height: Math.min(1400, w * 2) } });
    if (await loginApi(adminCtx.request, BASE, '0593100100', 'Synth-Admin-Pass12')) {
      const page = await adminCtx.newPage();
      for (const section of ADMIN_SECTIONS) {
        await page.goto(`${BASE}/admin/${section}`, { waitUntil: 'networkidle', timeout: 120_000 }).catch(() => {});
        await setLocale(page, locale);
        await shot(page, `admin-${section}-${locale}-vw${w}.png`);
      }
    }
    await adminCtx.close();
  }
}

await browser.close();
fs.writeFileSync(path.join(OUT, 'console-errors.json'), JSON.stringify(consoleLog.slice(0, 200), null, 2));
fs.writeFileSync(
  path.join(OUT, 'SCREENSHOTS_INDEX.json'),
  JSON.stringify({ base: BASE, widths: WIDTHS, locales: LOCALES, capturedAt: new Date().toISOString() }, null, 2),
);
console.log(JSON.stringify({ ok: true, out: OUT, consoleErrors: consoleLog.length }, null, 2));
#!/usr/bin/env node
/* eslint-disable no-undef -- page.evaluate browser globals */
/** RIFAD-014C — axe matrix (014A/014B methodology) + UAC routes. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { AxeBuilder } from '@axe-core/playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.APP_BASE_URL;
const OUT_DIR = path.join(ROOT, 'docs/audit/remediation/rifad-phase-014c-quality-closure');
const OUT_FILE = process.env.A11Y_OUT_FILE || path.join(OUT_DIR, '02_A11Y_MATRIX.json');

if (!BASE) {
  console.error('APP_BASE_URL required');
  process.exit(2);
}

const PUBLIC_ROUTES = ['/', '/listings', '/login', '/register', '/breeders', '/pricing', '/how-it-works'];
const UAC_ROUTES = [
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
const AUTH_LOGIN = {
  seller: { phone: '0598880204', password: 'MirbahDemo2025!Commission' },
  admin: { phone: '0593100100', password: 'Synth-Admin-Pass12' },
};
const VIEWPORTS = [
  { id: 'mobile', width: 390, height: 844 },
  { id: 'desktop', width: 1280, height: 800 },
];
const LOCALES = ['ar', 'en'];
const BASELINE_014B = 60;

async function login(request, origin, phone, password) {
  const res = await request.post(`${BASE}/api/v1/auth/login`, {
    headers: { Origin: origin, 'Content-Type': 'application/json' },
    data: { phone, password },
  });
  return res.ok();
}

async function setLocale(page, locale) {
  await page.evaluate((lc) => {
    localStorage.setItem('mirbah_lang', lc);
    document.documentElement.lang = lc === 'en' ? 'en' : 'ar';
    document.documentElement.dir = lc === 'en' ? 'ltr' : 'rtl';
  }, locale);
}

const findings = [];
const contrastRows = [];
const browser = await chromium.launch({ headless: true });

for (const locale of LOCALES) {
  for (const vp of VIEWPORTS) {
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      locale: locale === 'ar' ? 'ar-SA' : 'en-US',
    });
    const page = await context.newPage();
    for (const route of PUBLIC_ROUTES) {
      await page.goto(`${BASE}${route}`, { waitUntil: 'networkidle', timeout: 90_000 });
      await setLocale(page, locale);
      await page.reload({ waitUntil: 'networkidle' }).catch(() => {});
      await page.waitForSelector('#main-content', { timeout: 30_000 }).catch(() => {});
      const axe = await new AxeBuilder({ page }).analyze();
      for (const v of axe.violations.filter((x) => x.id === 'color-contrast')) {
        for (const node of v.nodes) {
          contrastRows.push({ route, locale, viewport: vp.id, html: node.html?.slice(0, 120) });
        }
      }
      findings.push({
        id: `public-${locale}-${vp.id}-${route.replace(/\//g, '_') || 'home'}`,
        surface: 'public',
        route,
        locale,
        viewport: vp.id,
        violationCount: axe.violations.length,
        violations: axe.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })),
      });
    }
    await context.close();

    const uacCtx = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      locale: locale === 'ar' ? 'ar-SA' : 'en-US',
    });
  if (await login(uacCtx.request, BASE, AUTH_LOGIN.seller.phone, AUTH_LOGIN.seller.password)) {
      const uacPage = await uacCtx.newPage();
      for (const route of UAC_ROUTES) {
        await uacPage.goto(`${BASE}${route}`, { waitUntil: 'networkidle', timeout: 90_000 });
        await setLocale(uacPage, locale);
        await uacPage.reload({ waitUntil: 'networkidle' }).catch(() => {});
        await uacPage.waitForSelector('#main-content, [data-account-center]', { timeout: 30_000 }).catch(() => {});
        const axe = await new AxeBuilder({ page: uacPage }).analyze();
        findings.push({
          id: `uac-${locale}-${vp.id}-${route.replace(/\//g, '_')}`,
          surface: 'uac',
          route,
          locale,
          viewport: vp.id,
          violationCount: axe.violations.length,
          violations: axe.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })),
        });
      }
      const adminOk = await login(uacCtx.request, BASE, AUTH_LOGIN.admin.phone, AUTH_LOGIN.admin.password);
      if (adminOk) {
        const adminPage = await uacCtx.newPage();
        await adminPage.goto(`${BASE}/admin`, { waitUntil: 'networkidle', timeout: 90_000 });
        const axe = await new AxeBuilder({ page: adminPage }).analyze();
        findings.push({
          id: `admin-${locale}-${vp.id}`,
          surface: 'admin',
          route: '/admin',
          locale,
          viewport: vp.id,
          violationCount: axe.violations.length,
          violations: axe.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })),
        });
      }
    }
    await uacCtx.close();
  }
}

await browser.close();

const total = findings.reduce((s, f) => s + f.violationCount, 0);
const report = {
  phase: 'RIFAD-014C',
  scannedAt: new Date().toISOString(),
  methodology: 'networkidle + #main-content (014A/014B parity)',
  baseline014bTotal: BASELINE_014B,
  totalViolations: total,
  deltaFrom014b: total - BASELINE_014B,
  findings,
  contrastSampleCount: contrastRows.length,
};
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(OUT_FILE, JSON.stringify(report, null, 2));
fs.writeFileSync(path.join(OUT_DIR, '03_CONTRAST_INVENTORY.json'), JSON.stringify(contrastRows, null, 2));
console.log(JSON.stringify({ totalViolations: total, scans: findings.length, out: OUT_FILE }, null, 2));
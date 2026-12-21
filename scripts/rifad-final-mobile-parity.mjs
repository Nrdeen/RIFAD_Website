#!/usr/bin/env node
/* eslint-disable no-undef */
/**
 * RIFAD final mobile/tablet parity — side-by-side prod vs Tasmem4 reference.
 * APP_BASE_URL=http://127.0.0.1:3002 TASMEM4_BASE_URL=http://127.0.0.1:4178
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PROD = process.env.APP_BASE_URL;
const MOCK = process.env.TASMEM4_BASE_URL;
const OUT = path.join(
  ROOT,
  'docs/audit/remediation/rifad-final-design-integration/artifacts/mobile-parity',
);

if (!PROD || !MOCK) {
  console.error('APP_BASE_URL and TASMEM4_BASE_URL required');
  process.exit(2);
}

const VIEWPORTS = [
  { id: '320', width: 320, height: 700 },
  { id: '360', width: 360, height: 800 },
  { id: '390', width: 390, height: 844 },
  { id: '430', width: 430, height: 932 },
  { id: '768', width: 768, height: 1024 },
  { id: '1024', width: 1024, height: 768 },
];

const GUEST_ROUTES = [
  { path: '/', id: 'home' },
  { path: '/listings', id: 'listings' },
  { path: '/login', id: 'login' },
  { path: '/breeders', id: 'breeders' },
  { path: '/pricing', id: 'pricing' },
  { path: '/weights', id: 'tools-weights' },
  { path: '/help', id: 'help' },
];

const USER_ROUTES = [{ path: '/dashboard', id: 'dashboard' }, { path: '/messages', id: 'messages' }];
const ADMIN_ROUTES = [{ path: '/admin', id: 'admin' }];

fs.mkdirSync(OUT, { recursive: true });

async function loginSession(context, base, phone, password) {
  const body = JSON.stringify({ phone, password });
  const u = new URL(`${base}/api/v1/auth/login`);
  const setCookies = await new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: u.hostname,
        port: u.port,
        path: u.pathname,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body),
          Origin: base,
          Referer: `${base}/login`,
        },
      },
      (res) => {
        res.resume();
        resolve(res.headers['set-cookie'] || []);
      },
    );
    req.on('error', reject);
    req.write(body);
    req.end();
  });
  if (!setCookies.length) return false;
  const cookies = setCookies.map((line) => {
    const [pair] = line.split(';');
    const eq = pair.indexOf('=');
    return { name: pair.slice(0, eq), value: pair.slice(eq + 1), url: base };
  });
  await context.addCookies(cookies);
  return true;
}

async function shot(page, url, file) {
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.waitForTimeout(900);
  const buf = await page.screenshot({ path: file });
  return createHash('sha256').update(buf).digest('hex').slice(0, 16);
}

const browser = await chromium.launch({ headless: true });
const rows = [];
const checks = [];

for (const vp of VIEWPORTS) {
  for (const locale of ['ar', 'en']) {
    for (const theme of ['light', 'dark']) {
      const init = { lc: locale, th: theme };
      for (const route of GUEST_ROUTES) {
        const context = await browser.newContext({
          viewport: { width: vp.width, height: vp.height },
          locale: locale === 'ar' ? 'ar-SA' : 'en-US',
        });
        const page = await context.newPage();
        await page.addInitScript(({ lc, th }) => {
          localStorage.setItem('souq-lang', lc);
          localStorage.setItem('souq-theme', th);
          document.documentElement.classList.toggle('dark', th === 'dark');
        }, init);

        const prodFile = path.join(OUT, `prod-${route.id}-${vp.id}-${locale}-${theme}.png`);
        const mockFile = path.join(OUT, `tasmem4-${route.id}-${vp.id}-${locale}-${theme}.png`);
        try {
          const prodHash = await shot(page, `${PROD}${route.path}`, prodFile);
          const mockHash = await shot(page, `${MOCK}${route.path}`, mockFile);
          const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 2);
          rows.push({
            route: route.path,
            viewport: vp.id,
            locale,
            theme,
            role: 'guest',
            prodHash,
            mockHash,
            layoutHashMatch: prodHash === mockHash,
            prodOverflow: overflow && vp.width < 768,
          });
          if (vp.id === '390' && locale === 'ar' && theme === 'light') {
            const hasBottomNav = await page.locator('[data-testid="mobile-bottom-nav"]').count();
            checks.push({
              area: route.id,
              bottomNav: hasBottomNav > 0 || vp.width >= 768,
              mobileHeader: (await page.locator('.souq-header').count()) > 0,
            });
          }
        } catch (e) {
          rows.push({
            route: route.path,
            viewport: vp.id,
            locale,
            theme,
            role: 'guest',
            status: 'fail',
            error: String(e).slice(0, 180),
          });
        }
        await context.close();
      }
    }
  }
}

for (const role of [
  { name: 'user', phone: '0598880204', password: 'MirbahDemo2025!Commission', routes: USER_ROUTES },
  { name: 'admin', phone: '0593100100', password: 'Synth-Admin-Pass12', routes: ADMIN_ROUTES },
]) {
  for (const vp of VIEWPORTS.filter((v) => v.id === '390' || v.id === '768')) {
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      locale: 'ar-SA',
    });
    const page = await context.newPage();
    await page.addInitScript(() => {
      localStorage.setItem('souq-lang', 'ar');
      localStorage.setItem('souq-theme', 'light');
    });
    const okProd = await loginSession(context, PROD, role.phone, role.password);
  const okMock = okProd ? await loginSession(context, MOCK, role.phone, role.password) : false;
    for (const route of role.routes) {
      if (!okProd) {
        rows.push({ route: route.path, viewport: vp.id, role: role.name, status: 'skip', detail: 'login_prod_failed' });
        continue;
      }
      const prodFile = path.join(OUT, `prod-${route.id}-${vp.id}-ar-auth.png`);
      const mockFile = path.join(OUT, `tasmem4-${route.id}-${vp.id}-ar-auth.png`);
      try {
        const prodHash = await shot(page, `${PROD}${route.path}`, prodFile);
        let mockHash = null;
        if (okMock) mockHash = await shot(page, `${MOCK}${route.path}`, mockFile);
        rows.push({
          route: route.path,
          viewport: vp.id,
          locale: 'ar',
          theme: 'light',
          role: role.name,
          prodHash,
          mockHash,
          layoutHashMatch: mockHash ? prodHash === mockHash : null,
        });
      } catch (e) {
        rows.push({ route: route.path, viewport: vp.id, role: role.name, status: 'fail', error: String(e).slice(0, 180) });
      }
    }
    await context.close();
  }
}

await browser.close();

const summary = {
  scannedAt: new Date().toISOString(),
  prod: PROD,
  tasmem4: MOCK,
  capturePairs: rows.filter((r) => r.prodHash).length,
  hashMatch: rows.filter((r) => r.layoutHashMatch === true).length,
  hashMismatchExpected: rows.filter((r) => r.layoutHashMatch === false).length,
  prodOverflowMobile: rows.filter((r) => r.prodOverflow).length,
  fails: rows.filter((r) => r.status === 'fail').length,
  skips: rows.filter((r) => r.status === 'skip').length,
  structuralChecks390ArLight: checks,
  rows,
};
fs.writeFileSync(path.join(OUT, 'mobile-parity.json'), JSON.stringify(summary, null, 2));
console.log(
  JSON.stringify({
    ok: summary.fails === 0,
    pairs: summary.capturePairs,
    overflow: summary.prodOverflowMobile,
    out: OUT,
  }),
);
process.exit(summary.fails > 0 ? 1 : 0);
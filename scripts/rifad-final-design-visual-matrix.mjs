#!/usr/bin/env node
/* eslint-disable no-undef */
/**
 * RIFAD final design — visual/route matrix (isolated APP_BASE_URL only).
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.APP_BASE_URL;
const OUT_DIR =
  process.env.RIFAD_FINAL_MATRIX_OUT ||
  path.join(ROOT, 'docs/audit/remediation/rifad-final-design-integration/artifacts');
const SHOT_DIR = path.join(OUT_DIR, 'matrix-png');

if (!BASE) {
  console.error('APP_BASE_URL required');
  process.exit(2);
}

const VIEWPORTS = [
  { id: '320', width: 320, height: 700 },
  { id: '360', width: 360, height: 800 },
  { id: '375', width: 375, height: 812 },
  { id: '390', width: 390, height: 844 },
  { id: '414', width: 414, height: 896 },
  { id: '430', width: 430, height: 932 },
  { id: '768', width: 768, height: 1024 },
  { id: '1024', width: 1024, height: 768 },
  { id: '1280', width: 1280, height: 800 },
  { id: '1440', width: 1440, height: 900 },
  { id: '1920', width: 1920, height: 1080 },
];

const PUBLIC_ROUTES = [
  '/',
  '/listings',
  '/login',
  '/register',
  '/services',
  '/breeds',
  '/breeders',
  '/pricing',
  '/commission',
  '/weights',
  '/gestation-calculator',
  '/feast',
  '/transport-calculator',
  '/feed-calculator',
  '/occasions',
  '/how',
  '/help',
  '/about',
  '/rules',
  '/privacy',
  '/terms',
  '/contact',
];

const USER_ROUTES = ['/dashboard', '/profile', '/messages'];
const ADMIN_ROUTES = ['/admin', '/admin/overview'];
const LOCALES = ['ar', 'en'];
const THEMES = ['light', 'dark'];
const compactVp = VIEWPORTS.filter((v) => v.id === '390' || v.id === '1280');

fs.mkdirSync(SHOT_DIR, { recursive: true });

async function bootPage(browser, vp, locale, theme) {
  const context = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    locale: locale === 'ar' ? 'ar-SA' : 'en-US',
  });
  const page = await context.newPage();
  await page.addInitScript(
    ({ lc, th }) => {
      try {
        localStorage.setItem('souq-lang', lc);
        localStorage.setItem('souq-theme', th);
        if (th === 'dark') document.documentElement.classList.add('dark');
        else document.documentElement.classList.remove('dark');
      } catch {
        /* browser */
      }
    },
    { lc: locale, th: theme },
  );
  return { context, page };
}

async function loginSession(context, phone, password) {
  const body = JSON.stringify({ phone, password });
  const u = new URL(`${BASE}/api/v1/auth/login`);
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
          Origin: BASE,
          Referer: `${BASE}/login`,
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
    return {
      name: pair.slice(0, eq),
      value: pair.slice(eq + 1),
      url: BASE,
    };
  });
  await context.addCookies(cookies);
  return true;
}

async function probe(page, route, vp) {
  const res = await page.goto(`${BASE}${route}`, { waitUntil: 'domcontentloaded', timeout: 45_000 });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
  const hasBody = (await page.locator('body').count()) > 0;
  const dir = await page.evaluate(() => document.documentElement.getAttribute('dir') || 'ltr');
  const okHttp = res && res.status() < 400;
  let status = 'pass';
  let detail = '';
  if (!okHttp || !hasBody) {
    status = 'fail';
    detail = `http=${res?.status()}`;
  } else if (overflow && vp.width < 768) {
    status = 'warn';
    detail = 'horizontal_overflow';
  }
  return { status, detail, http: res?.status(), actualDir: dir };
}

const results = [];
const browser = await chromium.launch({ headless: true });

for (const vp of VIEWPORTS) {
  for (const locale of LOCALES) {
    for (const theme of THEMES) {
      const { context, page } = await bootPage(browser, vp, locale, theme);
      for (const route of PUBLIC_ROUTES) {
        const row = { route, viewport: vp.id, locale, theme, role: 'guest' };
        try {
          const out = await probe(page, route, vp);
          results.push({ ...row, dir: locale === 'ar' ? 'rtl' : 'ltr', ...out });
          if (route === '/' && vp.id === '390' && out.status === 'pass') {
            await page.screenshot({
              path: path.join(SHOT_DIR, `sample-${locale}-${theme}-${vp.id}.png`),
            });
          }
        } catch (e) {
          results.push({ ...row, status: 'fail', detail: String(e).slice(0, 160) });
        }
      }
      await context.close();
    }
  }
}

for (const role of [
  { name: 'user', phone: '0598880204', password: 'MirbahDemo2025!Commission', routes: USER_ROUTES },
  { name: 'admin', phone: '0593100100', password: 'Synth-Admin-Pass12', routes: ADMIN_ROUTES },
]) {
  for (const vp of compactVp) {
    for (const locale of LOCALES) {
      for (const theme of THEMES) {
        const { context, page } = await bootPage(browser, vp, locale, theme);
        const ok = await loginSession(context, role.phone, role.password);
        if (!ok) {
          for (const route of role.routes) {
            results.push({ route, viewport: vp.id, locale, theme, role: role.name, status: 'skip', detail: 'login_failed' });
          }
          await context.close();
          continue;
        }
        for (const route of role.routes) {
          const row = { route, viewport: vp.id, locale, theme, role: role.name };
          try {
            const out = await probe(page, route, vp);
            results.push({ ...row, dir: locale === 'ar' ? 'rtl' : 'ltr', ...out });
          } catch (e) {
            results.push({ ...row, status: 'fail', detail: String(e).slice(0, 160) });
          }
        }
        await context.close();
      }
    }
  }
}

await browser.close();

const summary = {
  scannedAt: new Date().toISOString(),
  base: BASE,
  total: results.length,
  pass: results.filter((r) => r.status === 'pass').length,
  warn: results.filter((r) => r.status === 'warn').length,
  fail: results.filter((r) => r.status === 'fail').length,
  skip: results.filter((r) => r.status === 'skip').length,
  results,
};
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(path.join(OUT_DIR, 'visual-matrix.json'), JSON.stringify(summary, null, 2));
console.log(
  JSON.stringify({ ok: summary.fail === 0, pass: summary.pass, warn: summary.warn, fail: summary.fail, total: summary.total }, null, 2),
);
process.exit(summary.fail > 0 ? 1 : 0);
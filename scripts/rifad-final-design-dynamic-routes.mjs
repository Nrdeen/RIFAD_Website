#!/usr/bin/env node
/* eslint-disable no-undef */
/** Targeted dynamic-route probes (isolated server, synthetic auth). */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.APP_BASE_URL;
const OUT = path.join(
  ROOT,
  'docs/audit/remediation/rifad-final-design-integration/artifacts/dynamic-routes.json',
);

if (!BASE) {
  console.error('APP_BASE_URL required');
  process.exit(2);
}

async function httpLogin(phone, password) {
  const body = JSON.stringify({ phone, password });
  const u = new URL(`${BASE}/api/v1/auth/login`);
  return new Promise((resolve, reject) => {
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
        let data = '';
        res.on('data', (c) => {
          data += c;
        });
        res.on('end', () =>
          resolve({
            status: res.statusCode,
            cookies: res.headers['set-cookie'] || [],
            json: data ? JSON.parse(data) : null,
          }),
        );
      },
    );
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

function cookiesForContext(setCookie) {
  return setCookie.map((line) => {
    const [pair] = line.split(';');
    const eq = pair.indexOf('=');
    return { name: pair.slice(0, eq), value: pair.slice(eq + 1), url: BASE };
  });
}

async function waitShell(page) {
  await page.waitForFunction(
    () => document.querySelectorAll('main').length === 1 && Boolean(document.querySelector('h1')),
    { timeout: 60_000 },
  );
}

const VIEWPORTS = [
  { id: 'mobile', width: 390, height: 844 },
  { id: 'desktop', width: 1280, height: 800 },
];
const THEMES = ['light', 'dark'];
const LOCALES = ['ar', 'en'];

const probes = [];
const browser = await chromium.launch({ headless: true });

for (const locale of LOCALES) {
  for (const theme of THEMES) {
    for (const vp of VIEWPORTS) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        locale: locale === 'ar' ? 'ar-SA' : 'en-US',
      });
      const page = await context.newPage();
      await page.addInitScript(
        ({ lc, th }) => {
          localStorage.setItem('souq-lang', lc);
          localStorage.setItem('souq-theme', th);
          if (th === 'dark') document.documentElement.classList.add('dark');
          else document.documentElement.classList.remove('dark');
        },
        { lc: locale, th: theme },
      );

      const sellerLogin = await httpLogin('0598880204', 'MirbahDemo2025!Commission');
      if (sellerLogin.status === 200) {
        await context.addCookies(cookiesForContext(sellerLogin.cookies));
        const cases = [
          { id: 'add-listing', path: '/add' },
          { id: 'dashboard-profile', path: '/dashboard/profile' },
          { id: 'messages', path: '/messages' },
        ];
        for (const c of cases) {
          try {
            await page.goto(`${BASE}${c.path}`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
            await waitShell(page);
            const overflow = await page.evaluate(
              () => document.documentElement.scrollWidth > window.innerWidth + 2,
            );
            probes.push({
              id: `${c.id}-${locale}-${theme}-${vp.id}`,
              path: c.path,
              role: 'seller',
              status: overflow && vp.width < 768 ? 'warn' : 'pass',
              detail: overflow ? 'overflow_x' : '',
            });
          } catch (e) {
            probes.push({ id: c.id, status: 'fail', detail: String(e).slice(0, 160) });
          }
        }

        const bootRes = await page.request.get(`${BASE}/api/v1/bootstrap`);
        const bootJson = bootRes.ok() ? await bootRes.json() : null;
        const breederId = bootJson?.sellers?.[0]?.userId;
        if (breederId) {
          try {
            await page.goto(`${BASE}/sellers/${encodeURIComponent(breederId)}`, {
              waitUntil: 'domcontentloaded',
              timeout: 60_000,
            });
            await waitShell(page);
            probes.push({
              id: `breeder-profile-${locale}-${theme}-${vp.id}`,
              path: `/sellers/${breederId}`,
              status: 'pass',
            });
          } catch (e) {
            probes.push({
              id: 'breeder-profile',
              status: 'fail',
              detail: String(e).slice(0, 160),
            });
          }
        } else {
          probes.push({ id: 'breeder-profile', status: 'skip', detail: 'no_sellers_in_seed' });
        }

        const listingsRes = await page.request.get(`${BASE}/api/v1/listings?limit=1`);
        const listingsJson = listingsRes.ok() ? await listingsRes.json() : null;
        const firstId =
          listingsJson?.listings?.[0]?.id ?? listingsJson?.items?.[0]?.id;
        if (firstId) {
          try {
            await page.goto(`${BASE}/listings/${encodeURIComponent(firstId)}`, {
              waitUntil: 'domcontentloaded',
              timeout: 60_000,
            });
            await waitShell(page);
            probes.push({
              id: `listing-detail-${locale}-${theme}-${vp.id}`,
              path: `/listings/${firstId}`,
              status: 'pass',
            });
          } catch (e) {
            probes.push({ id: 'listing-detail', status: 'fail', detail: String(e).slice(0, 160) });
          }
        } else {
          probes.push({ id: 'listing-detail', status: 'skip', detail: 'no_published_listings_in_seed' });
        }
      }

      await context.clearCookies();
      const adminLogin = await httpLogin('0593100100', 'Synth-Admin-Pass12');
      if (adminLogin.status === 200) {
        await context.addCookies(cookiesForContext(adminLogin.cookies));
        for (const adminPath of ['/admin/overview', '/admin/listings']) {
          try {
            await page.goto(`${BASE}${adminPath}`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
            await waitShell(page);
            probes.push({
              id: `${adminPath}-${locale}-${theme}-${vp.id}`,
              path: adminPath,
              role: 'admin',
              status: 'pass',
            });
          } catch (e) {
            probes.push({ id: adminPath, status: 'fail', detail: String(e).slice(0, 160) });
          }
        }
      }

      await context.close();
    }
  }
}

await browser.close();

const summary = {
  scannedAt: new Date().toISOString(),
  base: BASE,
  pass: probes.filter((p) => p.status === 'pass').length,
  warn: probes.filter((p) => p.status === 'warn').length,
  fail: probes.filter((p) => p.status === 'fail').length,
  skip: probes.filter((p) => p.status === 'skip').length,
  probes,
};
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary, null, 2));
process.exit(summary.fail > 0 ? 1 : 0);
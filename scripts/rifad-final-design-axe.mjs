#!/usr/bin/env node
/* eslint-disable no-undef -- page.evaluate / waitForFunction browser globals */
/** Expanded axe matrix for final design closure (isolated server). */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { AxeBuilder } from '@axe-core/playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.APP_BASE_URL;
const OUT = path.join(
  ROOT,
  'docs/audit/remediation/rifad-final-design-integration/artifacts/a11y-axe.json',
);

if (!BASE) {
  console.error('APP_BASE_URL required');
  process.exit(2);
}

const ROUTES = process.env.RIFAD_AXE_CORE
  ? ['/', '/listings', '/login', '/pricing', '/contact', '/dashboard', '/admin/overview']
  : [
      '/',
      '/listings',
      '/login',
      '/register',
      '/breeders',
      '/pricing',
      '/contact',
      '/dashboard',
      '/admin/overview',
    ];
const VIEWPORTS = process.env.RIFAD_AXE_CORE
  ? [
      { id: 'mobile', width: 390, height: 844 },
      { id: 'desktop', width: 1280, height: 800 },
    ]
  : [
      { id: 'mobile', width: 390, height: 844 },
      { id: 'tablet', width: 768, height: 1024 },
      { id: 'desktop', width: 1280, height: 800 },
    ];
const LOCALES = ['ar', 'en'];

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
        resolve({ cookies: res.headers['set-cookie'] || [], status: res.statusCode });
      },
    );
    req.on('error', reject);
    req.write(body);
    req.end();
  });
  if (setCookies.status !== 200 || !setCookies.cookies.length) return false;
  await context.addCookies(
    setCookies.cookies.map((line) => {
      const [pair] = line.split(';');
      const eq = pair.indexOf('=');
      return { name: pair.slice(0, eq), value: pair.slice(eq + 1), url: BASE };
    }),
  );
  return true;
}

const findings = [];
const browser = await chromium.launch({ headless: true });

for (const locale of LOCALES) {
  for (const vp of VIEWPORTS) {
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      locale: locale === 'ar' ? 'ar-SA' : 'en-US',
    });
    const page = await context.newPage();
    await page.addInitScript(
      ({ lc }) => {
        try {
          localStorage.setItem('souq-lang', lc);
        } catch {
          /* browser */
        }
      },
      { lc: locale },
    );
    for (const route of ROUTES) {
      const id = `${locale}-${vp.id}-${route.replace(/\//g, '_') || 'home'}`;
      try {
        if (route.startsWith('/dashboard') || route.startsWith('/admin')) {
          const cred =
            route.startsWith('/admin')
              ? { phone: '0593100100', password: 'Synth-Admin-Pass12' }
              : { phone: '0598880204', password: 'MirbahDemo2025!Commission' };
          await loginSession(context, cred.phone, cred.password);
        }
        await page.goto(`${BASE}${route}`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
        try {
          await page.waitForFunction(
            () =>
              document.querySelectorAll('main').length === 1 &&
              Boolean(document.querySelector('h1')),
            { timeout: 60_000 },
          );
        } catch {
          /* analyze anyway to surface remaining gaps */
        }
        const axe = await Promise.race([
          new AxeBuilder({ page }).analyze(),
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error('axe_analyze_timeout')), 25_000),
          ),
        ]);
        findings.push({
          id,
          route,
          locale,
          viewport: vp.id,
          violationCount: axe.violations.length,
          violations: axe.violations.map((v) => ({
            id: v.id,
            impact: v.impact,
            help: v.help,
            nodes: v.nodes.length,
          })),
        });
      } catch (e) {
        findings.push({ id, route, locale, viewport: vp.id, error: String(e).slice(0, 200) });
      }
    }
    await context.close();
  }
}
await browser.close();

const payload = {
  scannedAt: new Date().toISOString(),
  base: BASE,
  mode: process.env.RIFAD_AXE_CORE ? 'core' : 'full',
  note: 'Not a WCAG conformance claim. Integration-related fixes tracked separately from legacy violations.',
  totalViolations: findings.reduce((n, f) => n + (f.violationCount || 0), 0),
  findings,
};
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(payload, null, 2));
console.log(JSON.stringify({ ok: true, totalViolations: payload.totalViolations, out: OUT }, null, 2));
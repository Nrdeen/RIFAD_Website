#!/usr/bin/env node
/** RIFAD-014B — axe matrix (014A methodology) + contrast inventory only. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { AxeBuilder } from '@axe-core/playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.APP_BASE_URL;
const OUT_DIR = path.join(ROOT, 'docs/audit/remediation/rifad-phase-014b-final-quality-closure');
const OUT_MATRIX = path.join(OUT_DIR, '02_A11Y_MATRIX.json');
const OUT_CONTRAST = path.join(OUT_DIR, '03_CONTRAST_INVENTORY.json');

if (!BASE) {
  console.error('APP_BASE_URL required');
  process.exit(2);
}

const PUBLIC_ROUTES = ['/', '/listings', '/login', '/register', '/breeders', '/pricing'];
const AUTH_ROUTES = [
  { path: '/profile', role: 'buyer', phone: '0593100199', password: 'Synth-Incident-P12' },
  { path: '/dashboard/my-listings', role: 'seller', phone: '0598880204', password: 'MirbahDemo2025!Commission' },
  { path: '/admin', role: 'admin', phone: '0593100100', password: 'Synth-Admin-Pass12' },
];
const VIEWPORTS = [
  { id: 'desktop', width: 1280, height: 800 },
  { id: 'mobile', width: 390, height: 844 },
];
const LOCALES = ['ar', 'en'];
const BASELINE_014A = 48;

async function login(request, origin, phone, password) {
  const res = await request.post(`${BASE}/api/v1/auth/login`, {
    headers: { Origin: origin, 'Content-Type': 'application/json' },
    data: { phone, password },
  });
  return res.ok();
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
      const id = `public-${locale}-${vp.id}-${route.replace(/\//g, '_') || 'home'}`;
      await page.goto(`${BASE}${route}`, { waitUntil: 'networkidle', timeout: 90_000 });
      await page.waitForSelector('#main-content', { timeout: 30_000 }).catch(() => {});
      const axe = await new AxeBuilder({ page }).analyze();
      for (const v of axe.violations.filter((x) => x.id === 'color-contrast')) {
        for (const node of v.nodes) {
          contrastRows.push({
            route,
            locale,
            viewport: vp.id,
            html: node.html?.slice(0, 120),
            failureSummary: node.failureSummary,
          });
        }
      }
      findings.push({
        id,
        surface: 'public',
        route,
        locale,
        viewport: vp.id,
        violationCount: axe.violations.length,
        violations: axe.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })),
      });
    }

    for (const auth of AUTH_ROUTES) {
      const authed = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        locale: locale === 'ar' ? 'ar-SA' : 'en-US',
      });
      const ap = await authed.newPage();
      if (!(await login(authed.request, BASE, auth.phone, auth.password))) {
        await authed.close();
        continue;
      }
      const id = `auth-${auth.role}-${locale}-${vp.id}-${auth.path.replace(/\//g, '_')}`;
      await ap.goto(`${BASE}${auth.path}`, { waitUntil: 'networkidle', timeout: 90_000 });
      await ap.waitForSelector('#main-content, [data-testid="marai-admin-main-scroll"]', { timeout: 30_000 }).catch(() => {});
      const axe = await new AxeBuilder({ page: ap }).analyze();
      for (const v of axe.violations.filter((x) => x.id === 'color-contrast')) {
        for (const node of v.nodes) {
          contrastRows.push({
            route: auth.path,
            locale,
            viewport: vp.id,
            role: auth.role,
            html: node.html?.slice(0, 120),
            failureSummary: node.failureSummary,
          });
        }
      }
      findings.push({
        id,
        surface: auth.role,
        route: auth.path,
        locale,
        viewport: vp.id,
        violationCount: axe.violations.length,
        violations: axe.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })),
      });
      await authed.close();
    }

    await context.close();
  }
}
await browser.close();

const totalViolations = findings.reduce((n, f) => n + f.violationCount, 0);
const ruleInventory = {};
for (const f of findings) {
  for (const v of f.violations) {
    ruleInventory[v.id] = (ruleInventory[v.id] || 0) + v.nodes;
  }
}

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(
  OUT_MATRIX,
  JSON.stringify(
    {
      phase: 'RIFAD-014B',
      scannedAt: new Date().toISOString(),
      methodology: 'networkidle + #main-content (same as 014A)',
      baseline014aTotal: BASELINE_014A,
      totalViolations,
      deltaFrom014a: totalViolations - BASELINE_014A,
      findings,
      ruleInventory,
    },
    null,
    2
  ),
  'utf8'
);
fs.writeFileSync(
  OUT_CONTRAST,
  JSON.stringify(
    {
      phase: 'RIFAD-014B',
      note: 'Inventory only — no token changes applied',
      uniqueNodes: contrastRows.length,
      samples: contrastRows.slice(0, 80),
    },
    null,
    2
  ),
  'utf8'
);
console.log(JSON.stringify({ ok: true, totalViolations, contrastSamples: contrastRows.length, out: OUT_MATRIX }, null, 2));
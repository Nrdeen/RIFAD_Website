#!/usr/bin/env node
/** RIFAD-013 Part A — axe matrix on isolated server (no port 3002). */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { AxeBuilder } from '@axe-core/playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.APP_BASE_URL;
const OUT = path.join(ROOT, 'docs/audit/remediation/rifad-phase-013-compatibility-quality/a11y-axe-matrix.json');

if (!BASE) {
  console.error('APP_BASE_URL required');
  process.exit(2);
}

const ROUTES = [
  '/',
  '/listings',
  '/login',
  '/breeders',
  '/pricing',
];
const VIEWPORTS = [
  { id: 'desktop', width: 1280, height: 800 },
  { id: 'mobile', width: 390, height: 844 },
];
const LOCALES = ['ar', 'en'];

const findings = [];
const browser = await chromium.launch({ headless: true });

for (const locale of LOCALES) {
  for (const vp of VIEWPORTS) {
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      locale: locale === 'ar' ? 'ar-SA' : 'en-US',
    });
    const page = await context.newPage();
    for (const route of ROUTES) {
      const id = `${locale}-${vp.id}-${route.replace(/\//g, '_') || 'home'}`;
      await page.goto(`${BASE}${route}`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
      const axe = await new AxeBuilder({ page }).analyze();
      findings.push({
        id,
        route,
        locale,
        viewport: vp.id,
        violationCount: axe.violations.length,
        violations: axe.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })),
      });
    }
    await context.close();
  }
}
await browser.close();

const payload = {
  phase: 'RIFAD-013-A2',
  scannedAt: new Date().toISOString(),
  note: 'Sample matrix only — not a WCAG conformance claim',
  totalViolations: findings.reduce((n, f) => n + f.violationCount, 0),
  findings,
};
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(payload, null, 2));
console.log(JSON.stringify({ ok: true, totalViolations: payload.totalViolations, out: OUT }, null, 2));
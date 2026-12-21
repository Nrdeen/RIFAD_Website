#!/usr/bin/env node
/** RIFAD-014A — detailed axe matrix + inventory for 014a deliverables. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { AxeBuilder } from '@axe-core/playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.APP_BASE_URL;
const OUT_DIR = path.join(ROOT, 'docs/audit/remediation/rifad-phase-014a-advanced-verification');
const OUT = path.join(OUT_DIR, '10_A11Y_BEFORE_AFTER_MATRIX.json');

if (!BASE) {
  console.error('APP_BASE_URL required');
  process.exit(2);
}

const ROUTES = ['/', '/listings', '/login', '/breeders', '/pricing'];
const VIEWPORTS = [
  { id: 'desktop', width: 1280, height: 800 },
  { id: 'mobile', width: 390, height: 844 },
];
const LOCALES = ['ar', 'en'];

const WCAG_HINT = {
  'landmark-one-main': '1.3.1 Info and Relationships',
  'page-has-heading-one': '2.4.6 Headings and Labels',
  region: '1.3.1 Info and Relationships',
};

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
      await page.goto(`${BASE}${route}`, { waitUntil: 'networkidle', timeout: 90_000 });
      await page.waitForSelector('#main-content', { timeout: 30_000 }).catch(() => {});
      const axe = await new AxeBuilder({ page }).analyze();
      findings.push({
        id,
        route,
        locale,
        viewport: vp.id,
        violationCount: axe.violations.length,
        violations: axe.violations.map((v) => ({
          id: v.id,
          impact: v.impact,
          nodes: v.nodes.length,
          wcag: WCAG_HINT[v.id] || 'see axe rule',
          fixClass: 'semantic-html-non-visual',
        })),
      });
    }
    await context.close();
  }
}
await browser.close();

const totalViolations = findings.reduce((n, f) => n + f.violationCount, 0);
const inventory = {};
for (const f of findings) {
  for (const v of f.violations) {
    inventory[v.id] = (inventory[v.id] || 0) + v.nodes;
  }
}

fs.mkdirSync(OUT_DIR, { recursive: true });
const payload = {
  phase: 'RIFAD-014A',
  scannedAt: new Date().toISOString(),
  baselineTotalViolations: 43,
  totalViolations,
  deltaFromBaseline: totalViolations - 43,
  findings,
  ruleInventory: inventory,
};
fs.writeFileSync(OUT, JSON.stringify(payload, null, 2), 'utf8');
console.log(JSON.stringify({ ok: true, totalViolations, out: OUT }, null, 2));
#!/usr/bin/env node
/** axe sample on isolated server — defects logged, no UI fixes. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.APP_BASE_URL;
const OUT = path.join(ROOT, 'docs/audit/remediation/rifad-phase-013-compatibility-quality/a11y-axe-sample.json');

if (!BASE) {
  console.error('APP_BASE_URL required');
  process.exit(2);
}

let AxeBuilder;
let axeLoadError = null;
try {
  const mod = await import('@axe-core/playwright');
  AxeBuilder = mod.AxeBuilder;
} catch (e) {
  axeLoadError = String(e);
}

const pages = ['/', '/login'];
const findings = [];

if (!AxeBuilder) {
  const payload = { ok: false, skipped: true, reason: 'axe_core_playwright_not_installed', axeLoadError };
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(payload, null, 2));
  console.log(JSON.stringify(payload, null, 2));
  process.exit(0);
}

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ locale: 'ar-SA' });
const page = await context.newPage();

for (const p of pages) {
  await page.goto(`${BASE}${p}`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  const results = await new AxeBuilder({ page }).analyze();
  findings.push({
    path: p,
    violations: results.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.length })),
  });
}

await browser.close();

const payload = {
  ok: true,
  scannedAt: new Date().toISOString(),
  pages: findings,
  violationCount: findings.reduce((n, f) => n + f.violations.length, 0),
};
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(payload, null, 2));
console.log(JSON.stringify({ ok: true, violationCount: payload.violationCount }, null, 2));
process.exit(0);
/**
 * Targeted a11y scan on :3002 admin surfaces (acceptance closure §10).
 */
import { chromium } from 'playwright';
import { AxeBuilder } from '@axe-core/playwright';
import fs from 'node:fs';
import path from 'node:path';

const BASE = process.env.ACCEPTANCE_AXE_BASE || 'http://127.0.0.1:3002';
const OUT = path.join(
  process.cwd(),
  'docs/audit/remediation/rifad-final-admin-management-and-branding/evidence/axe-admin-20261221.json'
);

const DEMO = { phone: '0598880103', password: 'MirbahDemo2025!Admin' };

async function login(ctx: import('playwright').BrowserContext) {
  const res = await fetch(`${BASE}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: BASE },
    body: JSON.stringify(DEMO),
  });
  const cookies = res.headers.getSetCookie().map((line) => {
    const [pair, ...rest] = line.split(';');
    const eq = pair.indexOf('=');
    return {
      name: pair.slice(0, eq).trim(),
      value: pair.slice(eq + 1).trim(),
      domain: '127.0.0.1',
      path: '/',
      httpOnly: line.toLowerCase().includes('httponly'),
      secure: false,
      sameSite: 'Lax' as const,
    };
  });
  await ctx.addCookies(cookies);
}

async function scan(page: import('playwright').Page, label: string) {
  await page.goto(`${BASE}/admin`, { waitUntil: 'domcontentloaded', timeout: 120_000 });
  const results = await new AxeBuilder({ page }).analyze();
  return {
    label,
    url: page.url(),
  violationCount: results.violations.length,
    violations: results.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })),
  };
}

async function main() {
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await login(ctx);
  const page = await ctx.newPage();
  const routes: Array<[string, string]> = [
    ['cms-hub', '/admin/design'],
    ['admin-access', '/admin/admin-access'],
    ['newsletter', '/admin/newsletter-campaigns'],
    ['overview', '/admin/overview'],
  ];
  type PageScan = Awaited<ReturnType<typeof scan>>;
  const report: { base: string; scannedAt: string; pages: PageScan[] } = {
    base: BASE,
    scannedAt: new Date().toISOString(),
    pages: [],
  };
  for (const [label, route] of routes) {
    await page.goto(`${BASE}${route}`, { waitUntil: 'networkidle', timeout: 120_000 });
    report.pages.push(await scan(page, label));
  }
  await page.goto(`${BASE}/admin/overview`, { waitUntil: 'networkidle' });
  await page.getByTestId('admin-sidebar-collapse-toggle').click().catch(() => {});
  report.pages.push(await scan(page, 'sidebar-collapsed'));
  await page.getByTestId('admin-sidebar-collapse-toggle').click().catch(() => {});
  report.pages.push(await scan(page, 'sidebar-expanded'));
  await browser.close();
  fs.writeFileSync(OUT, JSON.stringify(report, null, 2));
  const total = report.pages.reduce((s, p) => s + p.violationCount, 0);
  console.log(JSON.stringify({ out: OUT, totalViolations: total, pages: report.pages }, null, 2));
  if (total > 0) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
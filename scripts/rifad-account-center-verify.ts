import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const BASE = process.env.RIFAD_E2E_BASE_URL ?? 'http://127.0.0.1:3002';
const DEMO = { phone: '0598880103', password: 'MirbahDemo2025!Admin' };
const ROUTES = [
  '/profile',
  '/dashboard/overview',
  '/dashboard/messages',
  '/dashboard/favorites',
  '/dashboard/my-listings',
  '/dashboard/analytics',
  '/dashboard/subscription',
  '/dashboard/settings',
  '/dashboard/notifications',
  '/dashboard/command',
  '/dashboard/financials',
];

async function main() {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext();
  const loginRes = await fetch(`${BASE}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: BASE },
    body: JSON.stringify(DEMO),
  });
  if (!loginRes.ok) throw new Error(`login ${loginRes.status}`);
  await ctx.addCookies(
    loginRes.headers.getSetCookie().map((line) => {
      const [pair] = line.split(';');
      const eq = pair.indexOf('=');
      return {
        name: pair.slice(0, eq),
        value: pair.slice(eq + 1),
        domain: '127.0.0.1',
        path: '/',
      };
    }),
  );
  const page = await ctx.newPage();
  const results: Array<{ path: string; ok: boolean; heading: string }> = [];
  for (const route of ROUTES) {
    await page.goto(`${BASE}${route}`, { waitUntil: 'networkidle', timeout: 120_000 });
    const root = await page.locator('.account-center-root').count();
    const heading = await page.locator('main h1, main h2').first().innerText().catch(() => '');
    results.push({ path: route, ok: root === 1 && heading.length > 0, heading: heading.slice(0, 80) });
  }
  const outDir = path.join('docs', 'audit', 'remediation', 'rifad-account-center-final-fix', 'evidence');
  mkdirSync(outDir, { recursive: true });
  writeFileSync(path.join(outDir, 'account-center-route-matrix.json'), JSON.stringify({ base: BASE, at: new Date().toISOString(), results }, null, 2));
  console.log(JSON.stringify(results, null, 2));
  await browser.close();
  if (results.some((r) => !r.ok)) process.exit(1);
}

main();
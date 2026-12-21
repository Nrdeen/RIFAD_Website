import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const BASE = 'http://127.0.0.1:3002';
const OUT = path.join(
  process.cwd(),
  'docs/audit/remediation/rifad-final-admin-management-and-branding/evidence/visual'
);
const DEMO = { phone: '0598880103', password: 'MirbahDemo2025!Admin' };

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const login = await fetch(`${BASE}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: BASE },
    body: JSON.stringify(DEMO),
  });
  await ctx.addCookies(
    login.headers.getSetCookie().map((line) => {
      const [pair] = line.split(';');
      const eq = pair.indexOf('=');
      return { name: pair.slice(0, eq), value: pair.slice(eq + 1), domain: '127.0.0.1', path: '/' };
    })
  );
  const page = await ctx.newPage();
  const shots = [
    ['admin-access-ar', '/admin/admin-access'],
    ['cms-design-ar', '/admin/design'],
    ['newsletter-ar', '/admin/newsletter-campaigns'],
  ];
  for (const [name, route] of shots) {
    await page.goto(`${BASE}${route}`, { waitUntil: 'networkidle', timeout: 120_000 });
    const bg = await page.evaluate(() => {
      const el = document.querySelector('[data-mirbah-admin]');
      return el ? getComputedStyle(el).backgroundColor : null;
    });
    await page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: false });
    fs.writeFileSync(
      path.join(OUT, `${name}-background.json`),
      JSON.stringify({ route, backgroundColor: bg, expectedToken: 'rgb(247, 248, 246) or dark equivalent' }, null, 2)
    );
  }
  await page.goto(`${BASE}/admin/overview`, { waitUntil: 'networkidle' });
  await page.getByTestId('admin-sidebar-collapse-toggle').click();
  await page.screenshot({ path: path.join(OUT, 'sidebar-collapsed.png') });
  await browser.close();
  console.log('wrote', OUT);
}

main();
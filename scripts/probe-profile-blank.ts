import { chromium } from 'playwright';

const BASE = 'http://127.0.0.1:3002';
const DEMO = { phone: '0598880103', password: 'MirbahDemo2025!Admin' };

async function main() {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext();
  const res = await fetch(`${BASE}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: BASE },
    body: JSON.stringify(DEMO),
  });
  await ctx.addCookies(
    res.headers.getSetCookie().map((line) => {
      const [pair] = line.split(';');
      const eq = pair.indexOf('=');
      return { name: pair.slice(0, eq), value: pair.slice(eq + 1), domain: '127.0.0.1', path: '/' };
    })
  );
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto(`${BASE}/profile`, { waitUntil: 'networkidle', timeout: 120_000 });
  await page.waitForTimeout(2000);
  const root = await page.locator('.account-center-root').count();
  const mainText = await page.locator('main').innerText().catch(() => '');
  const profileHeading = await page
    .getByRole('heading', { name: /Profile|الملف الشخصي/i })
    .count();
  console.log(
    JSON.stringify(
      {
        url: page.url(),
        root,
        profileHeading,
        mainTextLen: mainText.length,
        mainSample: mainText.slice(0, 300),
        errors: errors.slice(0, 10),
      },
      null,
      2
    )
  );
  await browser.close();
}

main();
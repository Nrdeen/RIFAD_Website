/**
 * TASK 4 — admin newsletter UI stability (Playwright, :3002 or NEWSLETTER_STABILITY_BASE).
 * Tabs, refresh, slow poll — asserts no reload loops / unhandled page errors.
 */
import { chromium } from 'playwright';

const BASE = process.env.NEWSLETTER_STABILITY_BASE || 'http://127.0.0.1:3002';
const DEMO = { phone: '0598880103', password: 'MirbahDemo2025!Admin' };
const OBSERVE_MS = Number(process.env.NEWSLETTER_STABILITY_MS || 90_000);

async function seedAdminSession(ctx: import('playwright').BrowserContext) {
  const res = await fetch(`${BASE}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: BASE },
    body: JSON.stringify(DEMO),
  });
  if (res.status !== 200) throw new Error(`admin login failed: ${res.status}`);
  const cookies = res.headers.getSetCookie().map((line) => {
    const [pair, ...rest] = line.split(';');
    const eq = pair.indexOf('=');
    const pathAttr = rest.find((p) => p.trim().toLowerCase().startsWith('path='));
    return {
      name: pair.slice(0, eq).trim(),
      value: pair.slice(eq + 1).trim(),
      domain: '127.0.0.1',
      path: pathAttr ? pathAttr.split('=')[1].trim() : '/',
      httpOnly: line.toLowerCase().includes('httponly'),
      secure: false,
      sameSite: 'Lax' as const,
    };
  });
  await ctx.addCookies(cookies);
}

async function main() {
  const errors: string[] = [];
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ar-SA' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const t = msg.text();
    if (/vite|websocket|hmr|5173|@vite\/client/i.test(t)) return;
    if (/Failed to load resource.*403/.test(t)) return;
    errors.push(`console: ${t}`);
  });

  await seedAdminSession(ctx);
  await page.goto(`${BASE}/admin/newsletter-campaigns`, { waitUntil: 'networkidle', timeout: 120_000 });
  await page.waitForSelector('[data-testid="newsletter-admin"]', { timeout: 60_000 });

  const tabs = ['Overview', 'Subscribers', 'Campaigns', 'Templates', 'Delivery', 'Settings'];
  const tabAr = ['نظرة عامة', 'المشتركون', 'الحملات', 'القوالب', 'سجل التسليم', 'الإعدادات'];
  const started = Date.now();
  let iterations = 0;
  while (Date.now() - started < OBSERVE_MS) {
    for (const label of tabAr) {
      await page.getByRole('button', { name: label, exact: true }).click();
      await page.waitForTimeout(800);
    }
    await page.getByTestId('newsletter-admin').getByRole('button', { name: 'تحديث', exact: true }).click();
    await page.waitForTimeout(1500);
    const text = await page.getByTestId('newsletter-admin').innerText();
    if (/Failed to fetch/i.test(text)) errors.push('visible Failed to fetch in UI');
    iterations++;
  }

  await browser.close();
  const report = { base: BASE, observeMs: OBSERVE_MS, iterations, errors };
  console.log(JSON.stringify(report, null, 2));
  if (errors.length) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
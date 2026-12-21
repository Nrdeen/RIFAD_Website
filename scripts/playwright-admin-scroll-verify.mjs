/**
 * Verifies /admin main pane scroll (not document) at multiple viewports.
 */
import { chromium } from 'playwright';
import { DEMO } from './seed-mirbah-demo-accounts.mjs';

const BASE = process.env.APP_BASE_URL || process.env.MIRBAH_BASE_URL;
if (!BASE) {
  console.error('APP_BASE_URL required');
  process.exit(2);
}
const SECTIONS = [
  'overview',
  'listings',
  'catalog',
  'users',
  'verification',
  'moderation',
  'commissions',
  'content',
  'design',
  'inquiries',
  'audit',
];

async function loginAdmin() {
  const res = await fetch(`${BASE}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: BASE, Referer: `${BASE}/` },
    body: JSON.stringify({ phone: DEMO.admin.phone, password: DEMO.admin.password }),
  });
  if (res.status !== 200) throw new Error(`admin login ${res.status}`);
  await res.json();
  const cookies = res.headers.getSetCookie().map((line) => {
    const [pair, ...rest] = line.split(';');
    const [name, value] = pair.split('=');
    const pathAttr = rest.find((p) => p.trim().startsWith('Path='));
    return {
      name,
      value,
      domain: '127.0.0.1',
      path: pathAttr ? pathAttr.split('=')[1] : '/',
      httpOnly: line.toLowerCase().includes('httponly'),
      secure: false,
      sameSite: 'Lax',
    };
  });
  return cookies;
}

async function assessMainScroll(page) {
  // Browser context (Playwright evaluate); not Node globals.
  return page.locator('[data-testid="marai-admin-main-scroll"]').evaluate((el) => {
    const before = el.scrollTop;
    const maxScroll = el.scrollHeight - el.clientHeight;
    el.scrollTop = el.scrollHeight;
    const after = el.scrollTop;
    el.scrollTop = before;
    const docScroll = document.documentElement.scrollHeight - window.innerHeight;
    const mainOverflowX = el.scrollWidth > el.clientWidth + 1;
    return {
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
      maxScroll,
      scrollMoved: after > before + 1 || (maxScroll > 8 && after >= maxScroll - 2),
      scrollable: maxScroll > 8,
      docCanScroll: docScroll > 4,
      mainOverflowX,
      scrollbarOnLeft: el.scrollLeft === 0,
    };
  });
}

async function wheelScrollMain(page) {
  const main = page.locator('[data-testid="marai-admin-main-scroll"]');
  const box = await main.boundingBox();
  if (!box) return { wheelWorked: false };
  const before = await main.evaluate((el) => el.scrollTop);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, 800);
  await page.waitForTimeout(200);
  const after = await main.evaluate((el) => el.scrollTop);
  return { wheelWorked: after > before + 1 };
}

async function runViewport(viewport) {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport,
    locale: 'ar-SA',
  });
  await context.addCookies(await loginAdmin());
  const page = await context.newPage();
  const results = [];

  for (const section of SECTIONS) {
    await page.goto(`${BASE}/admin/${section}`, { waitUntil: 'networkidle', timeout: 60_000 });
    await page.waitForSelector('[data-testid="marai-admin-main-scroll"]', { timeout: 15_000 });
    const metrics = await assessMainScroll(page);
    let wheel = { wheelWorked: true };
    if (metrics.scrollable) {
      wheel = await wheelScrollMain(page);
    }
    const reachBottom = metrics.scrollable ? metrics.scrollMoved : true;
    const noDoubleScroll = !metrics.docCanScroll;
    const pass = reachBottom && noDoubleScroll && !metrics.mainOverflowX && (!metrics.scrollable || wheel.wheelWorked);
    results.push({
      section,
      viewport: `${viewport.width}x${viewport.height}`,
      status: pass ? 'PASS' : 'FAIL',
      ...metrics,
      wheelWorked: wheel.wheelWorked,
    });
  }

  await browser.close();
  return results;
}

const viewports = [
  { width: 1920, height: 1080 },
  { width: 1366, height: 768 },
];

const all = [];
for (const vp of viewports) {
  all.push(...(await runViewport(vp)));
}

const failures = all.filter((r) => r.status === 'FAIL');
const out = {
  baseUrl: BASE,
  total: all.length,
  passed: all.length - failures.length,
  failed: failures.length,
  status: failures.length === 0 ? 'PASS' : 'FAIL',
  results: all,
  generatedAt: new Date().toISOString(),
};
console.log(JSON.stringify(out, null, 2));
process.exit(failures.length === 0 ? 0 : 1);
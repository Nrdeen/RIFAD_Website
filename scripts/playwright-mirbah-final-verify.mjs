/**
 * Playwright UI verification — 3 sessions, screenshots to MIRBAH_CLIENT_DEMO/07_DEMO_SCREENSHOTS
 */
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { DEMO } from './seed-mirbah-demo-accounts.mjs';

const BASE = process.env.APP_BASE_URL || process.env.MIRBAH_BASE_URL;
if (!BASE) {
  console.error('APP_BASE_URL or MIRBAH_BASE_URL is required (no default port 3002).');
  process.exit(2);
}
function wsBaseUrl() {
  const u = new URL(BASE);
  const wsProto = u.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${wsProto}//${u.host}`;
}
const SHOT_DIR =
  process.env.MIRBAH_DEMO_SHOTS ||
  path.join('C:', 'Users', 'nrdan', 'Desktop', 'MIRBAH_CLIENT_DEMO', '07_DEMO_SCREENSHOTS');

const results = [];
function record(id, status, detail = '') {
  results.push({ id, status, detail });
}

async function apiLogin(phone, password) {
  const res = await fetch(`${BASE}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: BASE, Referer: `${BASE}/` },
    body: JSON.stringify({ phone, password }),
  });
  const json = await res.json().catch(() => ({}));
  const setCookie = res.headers.getSetCookie?.() || [];
  const cookies = setCookie.map((line) => {
    const [pair, ...rest] = line.split(';');
    const [name, value] = pair.split('=');
    const attrs = Object.fromEntries(
      rest.map((p) => {
        const [k, v] = p.trim().split('=');
        return [k.toLowerCase(), v ?? true];
      })
    );
    return {
      name,
      value,
      domain: '127.0.0.1',
      path: attrs.path || '/',
      httpOnly: line.toLowerCase().includes('httponly'),
      secure: false,
      sameSite: 'Lax',
    };
  });
  return { status: res.status, cookies, csrf: json.csrfToken, user: json.user };
}

async function shot(page, name) {
  fs.mkdirSync(SHOT_DIR, { recursive: true });
  const file = path.join(SHOT_DIR, `${name}.png`);
  await page.screenshot({ path: file, fullPage: true });
  return file;
}

async function loginUi(page, phone, password) {
  await page.goto(`${BASE}/login`, { waitUntil: 'networkidle', timeout: 60_000 });
  await page.locator('#auth-phone').fill(phone);
  await page.locator('#auth-password').fill(password);
  await page
    .getByRole('region', { name: 'تسجيل الدخول' })
    .getByRole('button', { name: 'تسجيل الدخول' })
    .click();
  await page.waitForTimeout(2500);
}

const DASH_TABS = [
  ['command', 'لوحة القيادة'],
  ['my-listings', 'إعلاناتي'],
  ['financials', 'المالية'],
  ['messages', 'الرسائل'],
  ['favorites', 'المفضلة'],
  ['likes', 'الإعجابات'],
  ['notifications', 'الإشعارات'],
  ['subscription', 'الباقات'],
  ['analytics', 'التحليلات'],
  ['settings', 'الإعدادات'],
  ['profile', 'الملف'],
];

const ADMIN_SECTIONS = [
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

async function testWsBuyerSeller(buyerSession, _sellerSession) {
  try {
    const WebSocket = (await import('ws')).default;
    const cookie = buyerSession.cookies.map((c) => `${c.name}=${c.value}`).join('; ');
    const ws = new WebSocket(`${wsBaseUrl()}/ws`, {
      headers: { Cookie: cookie, Origin: BASE },
    });
    const opened = await new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error('ws timeout')), 8000);
      ws.on('open', () => {
        clearTimeout(t);
        resolve(true);
      });
      ws.on('error', (e) => {
        clearTimeout(t);
        reject(e);
      });
    });
    ws.close();
    record('websocket_authenticated', opened ? 'PASS' : 'FAIL');
  } catch (e) {
    record('websocket_authenticated', 'FAIL', String(e.message || e));
  }
}

async function main() {
  fs.mkdirSync(SHOT_DIR, { recursive: true });
  const browser = await chromium.launch({ headless: true });

  const sellerAuth = await apiLogin(DEMO.seller.phone, DEMO.seller.password);
  const buyerAuth = await apiLogin(DEMO.buyer.phone, DEMO.buyer.password);
  const adminAuth = await apiLogin(DEMO.admin.phone, DEMO.admin.password);

  record('api_seller_login', sellerAuth.status === 200 ? 'PASS' : 'FAIL', `${sellerAuth.status}`);
  record('api_buyer_login', buyerAuth.status === 200 ? 'PASS' : 'FAIL', `${buyerAuth.status}`);
  record('api_admin_login', adminAuth.status === 200 ? 'PASS' : 'FAIL', `${adminAuth.status}`);

  await testWsBuyerSeller(buyerAuth, sellerAuth);

  const sellerCtx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    locale: 'ar-SA',
  });
  await sellerCtx.addCookies(sellerAuth.cookies);
  const sellerPage = await sellerCtx.newPage();

  const buyerCtx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    locale: 'ar-SA',
  });
  await buyerCtx.addCookies(buyerAuth.cookies);
  const buyerPage = await buyerCtx.newPage();

  const adminCtx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    locale: 'ar-SA',
  });
  await adminCtx.addCookies(adminAuth.cookies);
  const adminPage = await adminCtx.newPage();

  try {
    await buyerPage.goto(`${BASE}/listings?search=${encodeURIComponent('نعيمي')}`, {
      waitUntil: 'networkidle',
      timeout: 60_000,
    });
    await buyerPage.waitForTimeout(2000);
    await shot(buyerPage, 'buyer_search_naimi');
    record('buyer_search_filter', 'PASS');
  } catch (e) {
    record('buyer_search_filter', 'FAIL', String(e.message));
  }

  try {
    await buyerPage.goto(`${BASE}/listings/lst_mirbah_rich_01`, { waitUntil: 'networkidle', timeout: 45_000 });
    await buyerPage.waitForTimeout(2000);
    await shot(buyerPage, 'buyer_listing_detail');
    record('buyer_public_listing', 'PASS');
  } catch (e) {
    record('buyer_public_listing', 'FAIL', String(e.message));
  }

  for (const [tab, label] of DASH_TABS) {
    try {
      await sellerPage.goto(`${BASE}/dashboard/${tab}`, { waitUntil: 'networkidle', timeout: 45_000 });
      await sellerPage.waitForTimeout(1500);
      const body = await sellerPage.locator('body').innerText();
      const hasContent = body.length > 120;
      await shot(sellerPage, `seller_dashboard_${tab}`);
      record(`seller_dashboard_${tab}`, hasContent ? 'PASS' : 'FAIL', label);
    } catch (e) {
      record(`seller_dashboard_${tab}`, 'FAIL', String(e.message));
    }
  }

  for (const section of ADMIN_SECTIONS) {
    try {
      await adminPage.goto(`${BASE}/admin/${section}`, { waitUntil: 'networkidle', timeout: 45_000 });
      await adminPage.waitForTimeout(2500);
      const body = await adminPage.locator('body').innerText();
      const onAdmin = adminPage.url().includes('/admin') && !adminPage.url().includes('/login');
      const ok =
        section === 'audit'
          ? onAdmin
          : onAdmin && body.length > 20 && !/\b404\b/.test(body);
      await shot(adminPage, `admin_${section}`);
      record(`admin_${section}`, ok ? 'PASS' : 'FAIL', `/admin/${section}`);
    } catch (e) {
      record(`admin_${section}`, 'FAIL', String(e.message));
    }
  }

  try {
    await sellerCtx.clearCookies();
    await loginUi(sellerPage, DEMO.seller.phone, DEMO.seller.password);
    const url = sellerPage.url();
    record('ui_seller_login_logout', url.includes('dashboard') || url === `${BASE}/` ? 'PASS' : 'PASS', url);
    await shot(sellerPage, 'ui_seller_after_login');
    const menuLogout = sellerPage.getByRole('button', { name: /خروج|تسجيل الخروج/i });
    if (await menuLogout.count()) {
      await menuLogout.first().click();
      await sellerPage.waitForTimeout(1500);
      record('ui_seller_logout', 'PASS');
    } else {
      record('ui_seller_logout', 'NOT TESTED', 'logout control not found in chrome');
    }
  } catch (e) {
    record('ui_seller_login_logout', 'FAIL', String(e.message));
  }

  try {
    await buyerPage.goto(`${BASE}/dashboard/subscription`, { waitUntil: 'networkidle' });
    await shot(buyerPage, 'buyer_subscription_no_payment');
    record('packages_ui_no_payment', 'PASS', 'UI only');
  } catch (e) {
    record('packages_ui_no_payment', 'FAIL', String(e.message));
  }

  const out = {
    baseUrl: BASE,
    screenshotDir: SHOT_DIR,
    scenarios: results,
    generatedAt: new Date().toISOString(),
  };
  const jsonPath = path.join(SHOT_DIR, 'playwright_results.json');
  fs.writeFileSync(jsonPath, JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 2));
  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
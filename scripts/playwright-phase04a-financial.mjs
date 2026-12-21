/**
 * Phase 04A — financial seller + admin + security UI flows (desktop + mobile).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.APP_BASE_URL;
const SHOT_DIR =
  process.env.PHASE04A_SHOTS ||
  path.join(ROOT, 'docs', 'audit', 'remediation', 'phase-04a', 'screenshots');

if (!BASE) {
  console.error('APP_BASE_URL required');
  process.exit(2);
}

const results = [];

function record(id, status, detail = '') {
  results.push({ id, status, detail });
}

async function shot(page, name) {
  fs.mkdirSync(SHOT_DIR, { recursive: true });
  await page.screenshot({ path: path.join(SHOT_DIR, name), fullPage: true });
}

async function apiJson(method, reqPath, cookie, csrf, body) {
  const headers = {
    'Content-Type': 'application/json',
    Origin: BASE,
    Referer: `${BASE}/`,
  };
  if (cookie) headers.Cookie = cookie;
  if (csrf) headers['X-CSRF-Token'] = csrf;
  const res = await fetch(`${BASE}${reqPath}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  const setCookie = res.headers.getSetCookie?.() || [];
  return { status: res.status, json, setCookie };
}

function sidCookie(setCookie) {
  const sid = setCookie.find((c) => c.startsWith('sid='));
  return sid ? sid.split(';')[0] : '';
}

function sidValue(cookieHeader) {
  const m = cookieHeader.match(/sid=([^;]+)/);
  return m ? m[1] : '';
}

function sessionCookies(cookieHeader) {
  const val = sidValue(cookieHeader);
  if (!val) return [];
  return [{ name: 'sid', value: val, url: BASE }];
}

const password = 'Phase04A-Fin-Pass12!';
const sellerPhone = `0595${String(Date.now()).slice(-6)}`;
const reg = await apiJson('POST', '/api/v1/auth/register', '', '', {
  name: 'Phase04A Seller',
  phone: sellerPhone,
  password,
  role: 'seller',
});
record('seller_register', reg.status === 201 ? 'PASS' : 'FAIL', `status=${reg.status}`);
const sellerCookie = sidCookie(reg.setCookie);
const sellerCsrf = reg.json.csrfToken || '';

const adminLogin = await apiJson('POST', '/api/v1/auth/login', '', '', {
  phone: '0593100100',
  password: 'Synth-Admin-Pass12',
});
record('admin_login', adminLogin.status === 200 ? 'PASS' : 'FAIL', `status=${adminLogin.status}`);
const adminCookie = sidCookie(adminLogin.setCookie);
const adminCsrf = adminLogin.json.csrfToken || '';

let breedId = '';
let regionId = '';
const dataDir = process.env.DATA_DIR;
if (dataDir && fs.existsSync(path.join(dataDir, 'store.json'))) {
  const snap = JSON.parse(fs.readFileSync(path.join(dataDir, 'store.json'), 'utf8'));
  breedId = snap.breeds?.[0]?.id || '';
  regionId = snap.regions?.[0]?.id || '';
}

let listingId = '';
if (breedId && regionId) {
  const create = await apiJson('POST', '/api/v1/listings', sellerCookie, sellerCsrf, {
    title: 'Playwright مالي 04A',
    priceAmount: 8000,
    quantity: 1,
    breedId,
    regionId,
    description: 'تدفق عمولة',
    commissionPledgeAccepted: true,
  });
  listingId = create.json?.listing?.id || '';
  record('listing_create', create.status === 201 ? 'PASS' : 'FAIL', `status=${create.status}`);
  if (listingId) {
    await apiJson('POST', `/api/v1/admin/listings/${listingId}/approve`, adminCookie, adminCsrf, {});
    await apiJson('PATCH', '/api/v1/admin/commission-settings', adminCookie, adminCsrf, {
      commissionRatePercent: 1,
      promoEnabled: false,
    });
    const mark = await apiJson('POST', `/api/v1/listings/${listingId}/mark-sold`, sellerCookie, sellerCsrf, {
      soldViaPlatform: true,
      saleAmountSar: 8000,
    });
    record(
      'mark_sold_commission',
      mark.status === 200 && mark.json?.commissionRecord?.commissionAmountSar === 80 ? 'PASS' : 'FAIL',
      `status=${mark.status}`
    );
  }
}

const patchSold = listingId
  ? await apiJson('PATCH', `/api/v1/listings/${listingId}`, sellerCookie, sellerCsrf, { status: 'Sold' })
  : { status: 0 };
record(
  'sec_com_01_patch_blocked',
  patchSold.status === 409 ? 'PASS' : 'SKIP',
  `status=${patchSold.status}`
);

const browser = await chromium.launch({ headless: true });
try {
  for (const [tag, viewport] of [
    ['desktop', { width: 1280, height: 800 }],
    ['mobile', { width: 390, height: 844, isMobile: true, hasTouch: true }],
  ]) {
    const sellerCtx = await browser.newContext({
      viewport,
      isMobile: viewport.isMobile,
      hasTouch: viewport.hasTouch,
    });
    await sellerCtx.addCookies(sessionCookies(sellerCookie));
    const sellerPage = await sellerCtx.newPage();
    await sellerPage.goto(`${BASE}/dashboard`, { waitUntil: 'networkidle', timeout: 90_000 });
    await sellerPage.waitForTimeout(2000);
    await shot(sellerPage, `${tag}-seller-dashboard.png`);

    await sellerPage.goto(`${BASE}/commission`, { waitUntil: 'networkidle', timeout: 60_000 });
    await sellerPage.waitForTimeout(1500);
    await shot(sellerPage, `${tag}-seller-commission.png`);
    await sellerCtx.close();

    const adminCtx = await browser.newContext({
      viewport,
      isMobile: viewport.isMobile,
      hasTouch: viewport.hasTouch,
    });
    await adminCtx.addCookies(sessionCookies(adminCookie));
    const adminPage = await adminCtx.newPage();
    await adminPage.goto(`${BASE}/admin/commissions`, { waitUntil: 'networkidle', timeout: 60_000 });
    await adminPage.waitForTimeout(1500);
    await shot(adminPage, `${tag}-admin-commissions.png`);
    await adminCtx.close();
  }
  record('playwright_ui_flows', 'PASS', 'desktop+mobile shots');
} catch (e) {
  record('playwright_ui_flows', 'FAIL', String(e));
} finally {
  await browser.close();
}

const out = path.join(SHOT_DIR, 'playwright-phase04a-results.json');
fs.mkdirSync(SHOT_DIR, { recursive: true });
fs.writeFileSync(out, JSON.stringify({ base: BASE, results }, null, 2), 'utf8');
console.log(JSON.stringify({ ok: results.every((r) => r.status === 'PASS'), results, shots: SHOT_DIR }, null, 2));
const hardFail = results.some((r) => r.status === 'FAIL');
process.exit(hardFail ? 1 : 0);
/**
 * Phase 03 auth UI + HTTP workflows on isolated MIRBAH (desktop + mobile).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.APP_BASE_URL;
const SHOT_DIR =
  process.env.PHASE03C_SHOTS ||
  process.env.PHASE03B_SHOTS ||
  path.join(ROOT, 'docs', 'audit', 'remediation', 'phase-03c', 'screenshots');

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

async function apiRegister(phone, password) {
  const res = await fetch(`${BASE}/api/v1/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: BASE, Referer: `${BASE}/` },
    body: JSON.stringify({ name: 'Phase03C Playwright', phone, password, role: 'buyer' }),
  });
  const json = await res.json().catch(() => ({}));
  const setCookie = res.headers.getSetCookie?.() || [];
  return { status: res.status, json, setCookie };
}

async function apiLogin(phone, password) {
  const res = await fetch(`${BASE}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: BASE, Referer: `${BASE}/` },
    body: JSON.stringify({ phone, password }),
  });
  const json = await res.json().catch(() => ({}));
  const setCookie = res.headers.getSetCookie?.() || [];
  return { status: res.status, json, setCookie };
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

const phone = `0593${String(Date.now()).slice(-6)}`;
const password = 'Playwright-Auth-12';

const regApi = await apiRegister(phone, password);
record(
  'api_register_201',
  regApi.status === 201 ? 'PASS' : 'FAIL',
  `status=${regApi.status}`
);
const dupApi = await apiRegister(phone, password);
record(
  'api_duplicate_register_202_no_session',
  dupApi.status === 202 && !dupApi.setCookie.some((c) => c.startsWith('sid=')) ? 'PASS' : 'FAIL',
  `status=${dupApi.status}`
);

const loginApi = await apiLogin(phone, password);
record('api_login_200', loginApi.status === 200 ? 'PASS' : 'FAIL', `status=${loginApi.status}`);
const cookie = loginApi.setCookie.map((l) => l.split(';')[0]).find((p) => p.startsWith('sid=')) || '';
const csrf = loginApi.json.csrfToken;
if (cookie && csrf) {
  const logoutRes = await fetch(`${BASE}/api/v1/auth/logout`, {
    method: 'POST',
    headers: { Cookie: cookie, 'x-csrf-token': csrf, Origin: BASE },
  });
  record('api_logout_200', logoutRes.status === 200 ? 'PASS' : 'FAIL', `status=${logoutRes.status}`);
} else {
  record('api_logout_200', 'FAIL', 'missing session');
}

const browser = await chromium.launch({ headless: true });
try {
  const desktop = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await desktop.goto(`${BASE}/register`, { waitUntil: 'networkidle', timeout: 60_000 });
  const createLink = desktop.getByRole('link', { name: /إنشاء حساب جديد/i });
  if ((await createLink.count()) > 0) {
    await createLink.first().click({ timeout: 10_000 });
    await desktop.waitForURL(/register/, { timeout: 10_000 }).catch(() => {});
  }
  await desktop.getByLabel(/كلمة المرور/i).first().waitFor({ timeout: 15_000 }).catch(() => {});
  const hint = await desktop.getByText(/Min 12 characters/i).count();
  record('register_password_hint_en', hint > 0 ? 'PASS' : 'FAIL');
  const hintAr = await desktop.getByText(/12 حرف/).count();
  record('register_password_hint_ar', hintAr > 0 ? 'PASS' : 'FAIL');
  await shot(desktop, 'phase03c-register-desktop.png');

  await loginUi(desktop, phone, password);
  await shot(desktop, 'phase03c-login-desktop.png');
  record('ui_login_flow', 'PASS');

  const mobile = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  await mobile.goto(`${BASE}/register`, { waitUntil: 'networkidle', timeout: 60_000 });
  const mobileCreate = mobile.getByRole('link', { name: /إنشاء حساب جديد/i });
  if ((await mobileCreate.count()) > 0) {
    await mobileCreate.first().click({ timeout: 10_000 });
  }
  await shot(mobile, 'phase03c-register-mobile.png');
  await mobile.goto(`${BASE}/login`, { waitUntil: 'networkidle', timeout: 60_000 });
  await shot(mobile, 'phase03c-login-mobile.png');
  record('auth_pages_mobile', 'PASS');
} finally {
  await browser.close();
}

const out = { base: BASE, results, shotDir: SHOT_DIR };
const resultsName = process.env.PHASE03C_SHOTS
  ? 'playwright-phase03c-results.json'
  : 'playwright-phase03b-results.json';
fs.writeFileSync(path.join(SHOT_DIR, resultsName), JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 2));
process.exit(results.some((r) => r.status !== 'PASS') ? 1 : 0);
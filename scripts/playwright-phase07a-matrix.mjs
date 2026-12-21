#!/usr/bin/env node
/**
 * Phase 07A — Playwright matrix (166 cases, strict breeders, WS delivery).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, firefox, webkit } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.APP_BASE_URL;
if (!BASE) {
  console.error('APP_BASE_URL required');
  process.exit(2);
}
const OUT =
  process.env.PHASE07A_OUT_DIR ||
  path.join(ROOT, 'docs', 'audit', 'remediation', 'phase-07a', 'screenshots');
const shotDir = path.join(OUT, 'png');
fs.mkdirSync(shotDir, { recursive: true });

const VIEWPORTS = [
  { id: '1920', width: 1920, height: 1080 },
  { id: '1366', width: 1366, height: 768 },
  { id: '768', width: 768, height: 1024 },
  { id: '390', width: 390, height: 844 },
  { id: '360', width: 360, height: 800 },
];
const LOCALES = ['ar', 'en'];

const PUBLIC_PATHS = [
  '/',
  '/listings',
  '/breeds',
  '/breeders',
  '/pricing',
  '/commission',
  '/weights',
  '/gestation-calculator',
  '/feast',
  '/transport-calculator',
  '/feed-calculator',
  '/occasions',
  '/help',
  '/contact',
  '/login',
];

const results = [];
const layoutNotes = [];

const DATA_DIR = process.env.MIRBAH_DATA_DIR || '';

function record(id, status, detail = {}) {
  results.push({ id, status, ...detail, at: new Date().toISOString() });
}

function backdateSellerCreatedAt(userId, daysAgo = 120) {
  if (!DATA_DIR || !userId) return false;
  const storePath = path.join(DATA_DIR, 'store.json');
  if (!fs.existsSync(storePath)) return false;
  const store = JSON.parse(fs.readFileSync(storePath, 'utf8'));
  const user = (store.users || []).find((u) => u.id === userId);
  if (!user) return false;
  user.createdAt = new Date(Date.now() - daysAgo * 86_400_000).toISOString();
  fs.writeFileSync(storePath, `${JSON.stringify(store, null, 2)}\n`, 'utf8');
  return true;
}

async function apiJson(method, urlPath, { cookie, csrf, body } = {}) {
  const headers = { Origin: BASE, Referer: `${BASE}/` };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (cookie) headers.Cookie = cookie;
  if (csrf) headers['X-CSRF-Token'] = csrf;
  const res = await fetch(`${BASE}${urlPath}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { _raw: text.slice(0, 200) };
  }
  return { status: res.status, json, headers: res.headers };
}

function cookiesFrom(res) {
  const setCookie = res.headers.getSetCookie?.() || [];
  return setCookie.map((l) => l.split(';')[0]).join('; ');
}

async function assertPublicPage(page, vpId, locale, routePath) {
  const id = `public_${vpId}_${locale}_${routePath.replace(/[/?=&]/g, '_') || 'home'}`;
  const pageErrors = [];
  const onErr = (e) => pageErrors.push(String(e));
  page.on('pageerror', onErr);
  if (locale === 'en') {
    await page.addInitScript(() => {
      try {
        globalThis.localStorage?.setItem('mirbah_locale', 'en');
      } catch {}
    });
  }
  const res = await page.goto(`${BASE}${routePath}`, { waitUntil: 'domcontentloaded', timeout: 90_000 });
  await page.waitForTimeout(routePath === '/breeders' ? 2500 : 1200);
  page.off('pageerror', onErr);
  const ok = res?.ok() ?? false;
  const bodyLen = await page
    .locator('#root, [data-testid="app-root"], main')
    .first()
    .innerText()
    .then((t) => t.length)
    .catch(async () => page.locator('body').innerText().then((t) => t.length).catch(() => 0));
  const hasNav =
    (await page.locator('header, nav, [role="banner"], a[href*="/listings"]').count()) > 0;
  const mainText = await page.locator('main, [role="main"], body').first().innerText().catch(() => '');
  if (routePath === '/' && bodyLen < 80) {
    layoutNotes.push({ id, issue: 'homepage_low_text', bodyLen, sample: mainText.slice(0, 120) });
  }
  if (routePath === '/breeders' && (bodyLen < 80 || pageErrors.length)) {
    layoutNotes.push({ id, issue: 'breeders_dom', bodyLen, pageErrors });
  }
  const footer = await page.locator('footer, [role="contentinfo"]').count();
  if (routePath === '/' && footer === 0) {
    layoutNotes.push({ id, issue: 'homepage_no_footer landmark', vpId, locale });
  }
  const breedersApiOk =
    routePath === '/breeders'
      ? await page
          .request.get(`${BASE}/api/v1/bootstrap`)
          .then((r) => r.ok())
          .catch(() => false)
      : true;
  const breedersUiOk =
    routePath === '/breeders'
      ? (await page.locator('input[type="search"]').count()) > 0 &&
        (await page.getByRole('heading', { level: 2 }).count()) > 0
      : true;
  const pass =
    routePath === '/breeders'
      ? ok &&
        breedersApiOk &&
        bodyLen > 200 &&
        hasNav &&
        pageErrors.length === 0 &&
        breedersUiOk
      : ok && bodyLen > 80 && hasNav;
  record(id, pass ? 'PASS' : 'FAIL', {
    httpOk: ok,
    bodyLen,
    hasNav,
    footerCount: footer,
    breedersApiOk,
    pageErrors: pageErrors.slice(0, 3),
  });
  if (vpId === '1920' && locale === 'ar' && routePath === '/') {
    await page.screenshot({ path: path.join(shotDir, 'home-desktop-ar.png'), fullPage: false });
  }
}

async function runBrowserMatrix(browserType, browserName) {
  let browser;
  try {
    browser = await browserType.launch({ headless: true });
  } catch (e) {
    record(`browser_${browserName}_launch`, 'SKIP', { error: String(e.message || e) });
    return;
  }
  try {
    for (const vp of VIEWPORTS.slice(0, browserName === 'chromium' ? 5 : 2)) {
      for (const locale of LOCALES) {
        const context = await browser.newContext({
          viewport: { width: vp.width, height: vp.height },
          locale: locale === 'en' ? 'en-US' : 'ar-SA',
        });
        const page = await context.newPage();
        for (const p of PUBLIC_PATHS.slice(0, browserName === 'chromium' ? PUBLIC_PATHS.length : 4)) {
          await assertPublicPage(page, vp.id, locale, p);
        }
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
}

async function sellerBuyerFlows() {
  const phoneS = `05${String(Date.now()).slice(-8)}`;
  const phoneB = `05${String(Date.now() + 1).slice(-8)}`;
  const regS = await apiJson('POST', '/api/v1/auth/register', {
    body: { name: 'Phase07 Seller', phone: phoneS, password: 'Phase07Pass!xy', role: 'seller' },
  });
  record('auth_register_seller', regS.status === 200 || regS.status === 201 ? 'PASS' : 'FAIL', {
    httpStatus: regS.status,
  });
  const regB = await apiJson('POST', '/api/v1/auth/register', {
    body: { name: 'Phase07 Buyer', phone: phoneB, password: 'Phase07Pass!xy', role: 'buyer' },
  });
  record('auth_register_buyer', regB.status === 200 || regB.status === 201 ? 'PASS' : 'FAIL', {
    httpStatus: regB.status,
  });

  const sellerUserId = regS.json?.user?.id;
  backdateSellerCreatedAt(sellerUserId, 120);

  const loginS = await apiJson('POST', '/api/v1/auth/login', {
    body: { phone: phoneS, password: 'Phase07Pass!xy' },
  });
  const cookieS = cookiesFrom(loginS);
  const csrfS = loginS.json?.csrfToken;
  record('auth_login_seller', loginS.status === 200 ? 'PASS' : 'FAIL');

  const adminLogin = await apiJson('POST', '/api/v1/auth/login', {
    body: { phone: '0593100100', password: 'Synth-Admin-Pass12' },
  });
  const cookieA = cookiesFrom(adminLogin);
  const csrfA = adminLogin.json?.csrfToken;
  if (adminLogin.status === 200) {
    await apiJson('PATCH', '/api/v1/admin/commission-settings', {
      cookie: cookieA,
      csrf: csrfA,
      body: {
        commissionRatePercent: 1,
        promoEnabled: false,
        bankName: 'مصرف',
        accountHolderName: 'مِرباح',
        iban: 'SA1234567890123456789012',
      },
    });
  }

  const listingBody = {
    title: 'Phase07 نعيمي اختبار',
    description: 'إعلان اختبار المرحلة 07',
    breedId: 'brd_naimi',
    categoryId: 'cat_sheep',
    subCategoryId: 'sub_slaughter',
    regionId: 'reg_riyadh',
    city: 'الرياض',
    priceAmount: 1400,
    sex: 'ذكر',
    ageMonths: 8,
    weightKg: 40,
    quantity: 1,
    isNegotiable: true,
    allowPriceOffers: true,
    vaccinated: true,
    commissionPledgeAccepted: true,
    status: 'Pending',
    imageUrls: [],
  };
  const created = await apiJson('POST', '/api/v1/listings', {
    cookie: cookieS,
    csrf: csrfS,
    body: listingBody,
  });
  const listingId = created.json?.listing?.id;
  record('seller_create_listing', created.status === 201 && listingId ? 'PASS' : 'FAIL', { listingId });

  if (listingId && adminLogin.status === 200) {
    const appr = await apiJson('POST', `/api/v1/admin/listings/${listingId}/approve`, {
      cookie: cookieA,
      csrf: csrfA,
      body: {},
    });
    record('admin_approve_listing', appr.status === 200 ? 'PASS' : 'FAIL');
  }

  const loginB = await apiJson('POST', '/api/v1/auth/login', {
    body: { phone: phoneB, password: 'Phase07Pass!xy' },
  });
  const cookieB = cookiesFrom(loginB);
  const csrfB = loginB.json?.csrfToken;

  if (listingId) {
    const search = await apiJson('GET', `/api/v1/listings?search=${encodeURIComponent('Phase07')}`);
    const found = (search.json?.listings || []).some((l) => l.id === listingId);
    record('buyer_search_listing', found ? 'PASS' : 'FAIL');

    const conv = await apiJson('POST', '/api/v1/conversations', {
      cookie: cookieB,
      csrf: csrfB,
      body: { listingId, initialMessage: 'مرحبا' },
    });
    record('buyer_start_conversation', conv.status === 200 || conv.status === 201 ? 'PASS' : 'FAIL');
    const convId = conv.json?.conversation?.id;
    if (convId && cookieS && cookieB) {
      try {
        const { default: WebSocket } = await import('ws');
        const origin = new URL(BASE).origin;
        const port = new URL(BASE).port;
        const eventType = await new Promise((resolve, reject) => {
          const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`, {
            headers: { Cookie: cookieB, Origin: origin, Host: `127.0.0.1:${port}` },
          });
          const timer = setTimeout(() => {
            ws.close();
            reject(new Error('ws delivery timeout'));
          }, 15_000);
          ws.on('message', (data) => {
            try {
              const msg = JSON.parse(String(data));
              if (msg.type === 'conversation:updated' || msg.type === 'notification:new') {
                clearTimeout(timer);
                ws.close();
                resolve(msg.type);
              }
            } catch {
              // ignore
            }
          });
          ws.on('open', () => {
            void apiJson('POST', `/api/v1/conversations/${convId}/messages`, {
              cookie: cookieS,
              csrf: csrfS,
              body: { body: 'Phase07A تسليم رسالة WebSocket' },
            });
          });
          ws.on('error', (err) => {
            clearTimeout(timer);
            reject(err);
          });
        });
        record('messaging_ws_two_context_delivery', 'PASS', { eventType });
      } catch (e) {
        record('messaging_ws_two_context_delivery', 'FAIL', { error: String(e.message || e) });
      }
    }

    const sold = await apiJson('POST', `/api/v1/listings/${listingId}/mark-sold`, {
      cookie: cookieS,
      csrf: csrfS,
      body: { soldViaPlatform: true, saleAmountSar: 1400, soldQuantity: 1 },
    });
    const comm = sold.json?.commissionRecord?.commissionAmountSar;
    const exempt = sold.json?.commissionRecord?.isExempt;
    record('financial_new_seller_mark_sold', sold.status === 200 ? 'PASS' : 'FAIL', { comm, exempt });
    record('financial_1400_commission_14', sold.status === 200 && comm === 14 && !exempt ? 'PASS' : 'FAIL', {
      comm,
      exempt,
    });
  }

  const npromoLogin = await apiJson('POST', '/api/v1/auth/login', {
    body: { phone: '0598880204', password: 'MirbahDemo2025!Commission' },
  });
  if (npromoLogin.status === 200) {
    const npCookie = cookiesFrom(npromoLogin);
    const npCsrf = npromoLogin.json?.csrfToken;
    const npList = await apiJson('POST', '/api/v1/listings', {
      cookie: npCookie,
      csrf: npCsrf,
      body: {
        ...listingBody,
        title: 'Phase07 npromo commission 1400',
        priceAmount: 1400,
      },
    });
    const npId = npList.json?.listing?.id;
    if (npId && adminLogin.status === 200) {
      await apiJson('POST', `/api/v1/admin/listings/${npId}/approve`, {
        cookie: cookieA,
        csrf: csrfA,
        body: {},
      });
      const npSold = await apiJson('POST', `/api/v1/listings/${npId}/mark-sold`, {
        cookie: npCookie,
        csrf: npCsrf,
        body: { soldViaPlatform: true, saleAmountSar: 1400, soldQuantity: 1 },
      });
      const npComm = npSold.json?.commissionRecord?.commissionAmountSar;
      record(
        'financial_npromo_seed_1400_to_14',
        npSold.status === 200 && npComm === 14 ? 'PASS' : 'FAIL',
        { npComm }
      );
    }
  } else {
    record('financial_npromo_seed_1400_to_14', 'SKIP', { reason: 'npromo seller not in isolated seed' });
  }

  const aiStatus = await apiJson('GET', '/api/v1/ai/status');
  record('ai_status_mock', aiStatus.status === 200 ? 'PASS' : 'FAIL', {
    mode: aiStatus.json?.mode,
    provider: aiStatus.json?.provider,
  });
  const aiChat = await apiJson('POST', '/api/v1/ai/chat', {
    body: { message: 'test', history: [] },
  });
  record('ai_guest_or_auth_policy', aiChat.status === 200 || aiChat.status === 401 ? 'PASS' : 'FAIL', {
    httpStatus: aiChat.status,
  });

  const storeProbe = await apiJson('GET', '/data/store.json');
  record('security_store_json_not_served', storeProbe.status !== 200 ? 'PASS' : 'FAIL', {
    httpStatus: storeProbe.status,
  });

  try {
    const { default: WebSocket } = await import('ws');
    await new Promise((resolve, reject) => {
      const origin = new URL(BASE).origin;
      const port = new URL(BASE).port;
      const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`, {
        headers: { Cookie: cookieB, Origin: origin, Host: `127.0.0.1:${port}` },
      });
      const timer = setTimeout(() => {
        ws.close();
        reject(new Error('ws timeout'));
      }, 8000);
      ws.on('open', () => {
        clearTimeout(timer);
        ws.close();
        resolve();
      });
      ws.on('error', (err) => {
        clearTimeout(timer);
        reject(err);
      });
    });
    record('messaging_ws_buyer_handshake', cookieB ? 'PASS' : 'SKIP');
  } catch (e) {
    record('messaging_ws_buyer_handshake', 'FAIL', { error: String(e.message || e) });
  }
}

await runBrowserMatrix(chromium, 'chromium');
await runBrowserMatrix(firefox, 'firefox');
await runBrowserMatrix(webkit, 'webkit');
await sellerBuyerFlows();

const summary = {
  base: BASE,
  total: results.length,
  passed: results.filter((r) => r.status === 'PASS').length,
  failed: results.filter((r) => r.status === 'FAIL').length,
  skipped: results.filter((r) => r.status === 'SKIP').length,
  layoutNotes,
  results,
  finishedAt: new Date().toISOString(),
};
const jsonPath = path.join(OUT, 'playwright-phase07a-results.json');
fs.writeFileSync(jsonPath, JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary, null, 2));
process.exit(summary.failed > 0 ? 1 : 0);
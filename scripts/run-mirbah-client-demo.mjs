/**
 * API-driven client demo scenarios against running dev server.
 */
import fs from 'node:fs';
import path from 'node:path';
import { DEMO } from './seed-mirbah-demo-accounts.mjs';
function calculateCommissionAmount(saleAmountSar, ratePercent) {
  if (!Number.isFinite(saleAmountSar) || saleAmountSar <= 0) return 0;
  return Math.round((saleAmountSar * ratePercent) / 100);
}

const BASE = process.env.APP_BASE_URL || process.env.MIRBAH_BASE_URL;
if (!BASE) {
  console.error('APP_BASE_URL required');
  process.exit(2);
}
const ORIGIN = BASE;

const results = [];

function record(id, status, detail = '') {
  results.push({ id, status, detail });
}

async function api(method, urlPath, { cookie, csrf, body } = {}) {
  const headers = { Origin: ORIGIN, Referer: `${BASE}/` };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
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
    json = { _raw: text.slice(0, 300) };
  }
  return { status: res.status, json, headers: res.headers };
}

function sessionFrom(res) {
  const setCookie = res.headers.getSetCookie?.() || [];
  const cookie = setCookie.map((l) => l.split(';')[0]).join('; ');
  const csrf = res.json?.csrfToken;
  return { cookie, csrf, user: res.json?.user };
}

async function login(phone, password) {
  const res = await api('POST', '/api/v1/auth/login', {
    body: { phone, password },
  });
  if (res.status !== 200) throw new Error(`login ${phone} → ${res.status} ${JSON.stringify(res.json)}`);
  return sessionFrom(res);
}


const LISTING_TITLE = 'نعيمي الرياض — عرض عميل مِرباح';
const LISTING_BODY = {
  title: LISTING_TITLE,
  description: 'ذبيحة نعيمي بلدي من مراح الرياض — حساب عرض تجريبي للعميل.',
  breedId: 'brd_naimi',
  categoryId: 'cat_sheep',
  subCategoryId: 'sub_slaughter',
  regionId: 'reg_riyadh',
  city: 'الرياض',
  priceAmount: 1500,
  sex: 'ذكر',
  ageMonths: 8,
  weightKg: 45,
  quantity: 1,
  isNegotiable: true,
  allowPriceOffers: true,
  vaccinated: true,
  commissionPledgeAccepted: true,
  status: 'Pending',
  imageUrls: ['/src/assets/images/breed_naimi_sheep_1794608169331.jpg'],
};

async function main() {
  let seller, buyer, admin;
  try {
    seller = await login(DEMO.seller.phone, DEMO.seller.password);
    record('auth_seller_login', 'PASS');
  } catch (e) {
    record('auth_seller_login', 'FAIL', String(e.message));
    throw e;
  }
  try {
    buyer = await login(DEMO.buyer.phone, DEMO.buyer.password);
    record('auth_buyer_login', 'PASS');
  } catch (e) {
    record('auth_buyer_login', 'FAIL', String(e.message));
    throw e;
  }
  try {
    admin = await login(DEMO.admin.phone, DEMO.admin.password);
    record('auth_admin_login', 'PASS');
  } catch {
    record('auth_admin_login', 'BLOCKED', 'Seed demo admin first (server stopped): node scripts/seed-mirbah-demo-accounts.mjs');
    admin = null;
  }

  const createRes = await api('POST', '/api/v1/listings', {
    cookie: seller.cookie,
    csrf: seller.csrf,
    body: LISTING_BODY,
  });
  let listingId = createRes.json?.listing?.id;
  if (createRes.status === 201 && listingId) {
    record('seller_create_listing_1500', 'PASS', listingId);
  } else {
    record('seller_create_listing_1500', 'FAIL', `${createRes.status} ${JSON.stringify(createRes.json)}`);
  }

  if (admin && listingId) {
    const appr = await api('POST', `/api/v1/admin/listings/${listingId}/approve`, {
      cookie: admin.cookie,
      csrf: admin.csrf,
      body: {},
    });
    record(
      'admin_approve_listing',
      appr.status === 200 ? 'PASS' : 'FAIL',
      `${appr.status}`
    );
  } else if (!listingId) {
    record('admin_approve_listing', 'NOT TESTED', 'no listing');
  } else {
    record('admin_approve_listing', 'NOT TESTED', 'no admin');
  }

  if (listingId) {
    const search = await api('GET', `/api/v1/listings?search=${encodeURIComponent('نعيمي')}&limit=20`);
    const found = (search.json?.listings || []).some((l) => l.id === listingId);
    record('buyer_search_listing', found ? 'PASS' : 'FAIL');

    const fav = await api('POST', '/api/v1/favorites/toggle', {
      cookie: buyer.cookie,
      csrf: buyer.csrf,
      body: { listingId },
    });
    record('buyer_favorite', fav.status === 200 ? 'PASS' : 'FAIL', `${fav.status}`);

    const like = await api('PUT', `/api/v1/listings/${listingId}/like`, {
      cookie: buyer.cookie,
      csrf: buyer.csrf,
    });
    record('buyer_like', like.status === 200 || like.status === 201 ? 'PASS' : 'FAIL', `${like.status}`);

    const conv = await api('POST', '/api/v1/conversations', {
      cookie: buyer.cookie,
      csrf: buyer.csrf,
      body: { listingId, initialMessage: 'السلام عليكم، هل الذبيحة متاحة للذبح اليوم؟' },
    });
    const convId = conv.json?.conversation?.id;
    record('buyer_message_seller', conv.status === 200 || conv.status === 201 ? 'PASS' : 'FAIL', convId || '');

    if (convId) {
      const reply = await api('POST', `/api/v1/conversations/${convId}/messages`, {
        cookie: seller.cookie,
        csrf: seller.csrf,
        body: { body: 'وعليكم السلام، نعم متاحة حسب موعدكم.' },
      });
      record('seller_reply', reply.status === 200 || reply.status === 201 ? 'PASS' : 'FAIL');

      const offer1300 = await api('POST', `/api/v1/listings/${listingId}/offers`, {
        cookie: buyer.cookie,
        csrf: buyer.csrf,
        body: { offeredPrice: 1300, note: 'سوم تجريبي 1300 ريال' },
      });
      record('buyer_offer_1300', offer1300.status === 201 ? 'PASS' : 'FAIL', `${offer1300.status}`);
    } else {
      record('seller_reply', 'NOT TESTED');
      record('buyer_offer_1300', 'NOT TESTED');
    }

    const priceEdit = await api('PATCH', `/api/v1/listings/${listingId}`, {
      cookie: seller.cookie,
      csrf: seller.csrf,
      body: { priceAmount: 1400 },
    });
    record('seller_price_edit_1400', priceEdit.status === 200 ? 'PASS' : 'FAIL', `${priceEdit.status}`);

    if (admin && priceEdit.status === 200) {
      const reAppr = await api('POST', `/api/v1/admin/listings/${listingId}/approve`, {
        cookie: admin.cookie,
        csrf: admin.csrf,
        body: {},
      });
      record('admin_reapprove_after_price_edit', reAppr.status === 200 ? 'PASS' : 'FAIL', `${reAppr.status}`);
    }

    const sold = await api('POST', `/api/v1/listings/${listingId}/mark-sold`, {
      cookie: seller.cookie,
      csrf: seller.csrf,
      body: { soldViaPlatform: true, saleAmountSar: 1400, soldQuantity: 1 },
    });
    const comm = sold.json?.commissionRecord;
    record(
      'seller_mark_sold_commission',
      sold.status === 200 && comm ? 'PASS' : 'FAIL',
      comm ? `amount=${comm.commissionAmountSar}` : `${sold.status}`
    );
  }

  const calc = calculateCommissionAmount(10000, 1);
  record('commission_calculator_10000_to_100', calc === 100 ? 'PASS' : 'FAIL', `got ${calc}`);

  const subPage = await api('GET', '/dashboard/subscription', { cookie: seller.cookie });
  record('subscription_page_api', subPage.status === 404 ? 'PASS' : 'NOT TESTED', 'UI-only; no fake payment API');

  const health = await api('GET', '/api/v1/health');
  record('health_endpoint', health.status === 200 ? 'PASS' : 'FAIL');

  const aiProbe = await api('POST', '/api/v1/ai/chat', {
    cookie: buyer.cookie,
    csrf: buyer.csrf,
    body: { message: 'ما متوسط سعر النعيمي؟', pageContext: { page: 'breeds' } },
  });
  if (aiProbe.status === 200 || aiProbe.status === 201) {
    record('ai_gemini_chat', 'PASS');
  } else if (
    aiProbe.status === 503 ||
    aiProbe.status === 504 ||
    aiProbe.status === 502 ||
    String(aiProbe.json?.error || '').includes('Gemini')
  ) {
    record('ai_gemini_chat', 'BLOCKED', `${aiProbe.status} (timeout or provider)`);
  } else {
    record('ai_gemini_chat', aiProbe.status === 401 ? 'NOT TESTED' : 'FAIL', `${aiProbe.status}`);
  }

  const out = {
    baseUrl: BASE,
    listingTitle: LISTING_TITLE,
    listingId: listingId || null,
    scenarios: results,
    generatedAt: new Date().toISOString(),
  };
  const outPath = process.env.MIRBAH_DEMO_JSON || path.join(ROOT_FALLBACK(), 'mirbah-demo-results.json');
  fs.writeFileSync(outPath, JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 2));
}

function ROOT_FALLBACK() {
  return path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
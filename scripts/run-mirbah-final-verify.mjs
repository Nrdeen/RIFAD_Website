/**
 * API scenarios for final verify: promo vs non-promo commission, offers, Gemini probe.
 */
import fs from 'node:fs';
import path from 'node:path';
import { DEMO } from './seed-mirbah-demo-accounts.mjs';

const BASE = process.env.APP_BASE_URL || process.env.MIRBAH_BASE_URL;
if (!BASE) {
  console.error('APP_BASE_URL required');
  process.exit(2);
}
const OUT_DIR =
  process.env.MIRBAH_DEMO_DIR ||
  path.join('C:', 'Users', 'nrdan', 'Desktop', 'MIRBAH_CLIENT_DEMO');

const results = [];
function record(id, status, detail = '') {
  results.push({ id, status, detail });
}

async function api(method, urlPath, { cookie, csrf, body } = {}) {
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
    json = { _raw: text.slice(0, 400) };
  }
  return { status: res.status, json, headers: res.headers };
}

function sessionFrom(res) {
  const setCookie = res.headers.getSetCookie?.() || [];
  const cookie = setCookie.map((l) => l.split(';')[0]).join('; ');
  return { cookie, csrf: res.json?.csrfToken, user: res.json?.user };
}

async function login(phone, password) {
  const res = await api('POST', '/api/v1/auth/login', { body: { phone, password } });
  if (res.status !== 200) throw new Error(`login ${phone} → ${res.status}`);
  return sessionFrom(res);
}

async function main() {
  const promoSeller = await login(DEMO.seller.phone, DEMO.seller.password);
  const npromo = await login(DEMO.npromoSeller.phone, DEMO.npromoSeller.password);
  const admin = await login(DEMO.admin.phone, DEMO.admin.password);
  const buyer = await login(DEMO.buyer.phone, DEMO.buyer.password);

  record('auth_all_demo_roles', 'PASS');

  const aiStatus = await api('GET', '/api/v1/ai/status', { cookie: buyer.cookie });
  record(
    'ai_status_endpoint',
    aiStatus.status === 200 ? 'PASS' : 'FAIL',
    JSON.stringify(aiStatus.json?.provider || aiStatus.json)?.slice(0, 200)
  );

  const aiChat = await api('POST', '/api/v1/ai/chat', {
    cookie: buyer.cookie,
    csrf: buyer.csrf,
    body: { message: 'ما معنى مؤشر الأسعار؟', pageContext: { page: 'breeds' } },
  });
  if (aiChat.status === 200) {
    record('ai_gemini_chat', 'PASS');
  } else if (aiChat.status === 504 || aiChat.status === 502 || aiChat.status === 503) {
    record(
      'ai_gemini_chat',
      'BLOCKED',
      `${aiChat.status} — زِد AI_TIMEOUT_MS في .env المحلي (حتى 90000) أو تحقق من GEMINI_API_KEY والشبكة`
    );
  } else {
    record('ai_gemini_chat', 'FAIL', `${aiChat.status} ${JSON.stringify(aiChat.json)}`.slice(0, 200));
  }

  const offerListing = await api('GET', '/api/v1/listings?search=' + encodeURIComponent('[عرض مِرباح]') + '&limit=5');
  const list = offerListing.json?.listings || [];
  const pendingListing =
    list.find(
      (l) =>
        l.status === 'Published' &&
        l.allowPriceOffers &&
        l.sellerId === DEMO.seller.id &&
        l.id?.startsWith('lst_mirbah_rich')
    ) || list.find((l) => l.status === 'Published' && l.allowPriceOffers && l.sellerId === DEMO.seller.id);
  let offerId = null;
  if (pendingListing) {
    const cur = await api('GET', `/api/v1/listings/${pendingListing.id}/offers`, { cookie: buyer.cookie });
    const highest = Number(cur.json?.summary?.highestBid) || 0;
    const base = Math.max(highest, pendingListing.priceAmount || 0);
    const off = await api('POST', `/api/v1/listings/${pendingListing.id}/offers`, {
      cookie: buyer.cookie,
      csrf: buyer.csrf,
      body: { offeredPrice: base + 50, note: 'سوم تحقق نهائي' },
    });
    offerId = off.json?.offer?.id;
    record('buyer_create_sowm', off.status === 201 ? 'PASS' : 'FAIL', offerId || `${off.status}`);
    if (offerId) {
      const owner =
        pendingListing.sellerId === DEMO.npromoSeller.id
          ? npromo
          : pendingListing.sellerId === DEMO.seller.id
            ? promoSeller
            : npromo;
      const accept = await api('POST', `/api/v1/offers/${offerId}/respond`, {
        cookie: owner.cookie,
        csrf: owner.csrf,
        body: { status: 'accepted' },
      });
      record('seller_accept_sowm', accept.status === 200 ? 'PASS' : 'FAIL', `${accept.status}`);
    }
  } else {
    record('buyer_create_sowm', 'NOT TESTED', 'no published demo listing');
  }

  const npromoBody = {
    title: '[عرض مِرباح] عمولة 1% — تحقق 1400',
    description: 'إعلان تحقق عمولة غير معفاة — عرض تجريبي.',
    breedId: 'brd_naimi',
    categoryId: 'cat_sheep',
    subCategoryId: 'sub_slaughter',
    regionId: 'reg_qassim',
    city: 'بريدة',
    priceAmount: 1400,
    sex: 'ذكر',
    ageMonths: 8,
    weightKg: 44,
    quantity: 1,
    isNegotiable: true,
    allowPriceOffers: false,
    vaccinated: true,
    commissionPledgeAccepted: true,
    status: 'Pending',
    imageUrls: ['/src/assets/images/breed_naimi_sheep_1794608169331.jpg'],
  };
  const created = await api('POST', '/api/v1/listings', {
    cookie: npromo.cookie,
    csrf: npromo.csrf,
    body: npromoBody,
  });
  const commListingId = created.json?.listing?.id;
  if (commListingId) {
    await api('POST', `/api/v1/admin/listings/${commListingId}/approve`, {
      cookie: admin.cookie,
      csrf: admin.csrf,
      body: {},
    });
    const sold = await api('POST', `/api/v1/listings/${commListingId}/mark-sold`, {
      cookie: npromo.cookie,
      csrf: npromo.csrf,
      body: { soldViaPlatform: true, saleAmountSar: 1400, soldQuantity: 1 },
    });
    const amt = sold.json?.commissionRecord?.commissionAmountSar;
    const exempt = sold.json?.commissionRecord?.isExempt;
    record(
      'npromo_mark_sold_14_sar',
      sold.status === 200 && amt === 14 && !exempt ? 'PASS' : 'FAIL',
      `amount=${amt} exempt=${exempt}`
    );
    const boot = await api('GET', '/api/v1/bootstrap', { cookie: npromo.cookie });
    const mine = (boot.json?.myCommissionRecords || []).find((r) => r.listingId === commListingId);
    record(
      'npromo_seller_financials',
      mine && mine.commissionAmountSar === 14 && mine.status === 'pending_payment' ? 'PASS' : 'FAIL',
      mine ? `amount=${mine.commissionAmountSar} status=${mine.status}` : 'no record'
    );
    const adminComm = await api('GET', '/api/v1/admin/commissions?limit=5', {
      cookie: admin.cookie,
    });
    const found = (adminComm.json?.records || []).some(
      (r) => r.listingId === commListingId && r.commissionAmountSar === 14
    );
    record('admin_commissions_14_sar', found ? 'PASS' : 'FAIL');
  } else {
    record('npromo_mark_sold_14_sar', 'FAIL', `create ${created.status}`);
  }

  const promoSold = await api('POST', '/api/v1/listings', {
    cookie: promoSeller.cookie,
    csrf: promoSeller.csrf,
    body: { ...npromoBody, title: '[عرض مِرباح] بيع معفى — عرض الإطلاق', priceAmount: 1200 },
  });
  const promoId = promoSold.json?.listing?.id;
  if (promoId) {
    await api('POST', `/api/v1/admin/listings/${promoId}/approve`, {
      cookie: admin.cookie,
      csrf: admin.csrf,
      body: {},
    });
    const soldP = await api('POST', `/api/v1/listings/${promoId}/mark-sold`, {
      cookie: promoSeller.cookie,
      csrf: promoSeller.csrf,
      body: { soldViaPlatform: true, saleAmountSar: 1200, soldQuantity: 1 },
    });
    const exempt = soldP.json?.commissionRecord?.isExempt;
    const amt = soldP.json?.commissionRecord?.commissionAmountSar;
    record(
      'promo_seller_exempt_commission',
      soldP.status === 200 && exempt && amt === 0 ? 'PASS' : 'FAIL',
      `exempt=${exempt} amount=${amt}`
    );
  }

  const health = await api('GET', '/api/v1/health');
  record('health', health.status === 200 ? 'PASS' : 'FAIL');

  const out = { baseUrl: BASE, scenarios: results, generatedAt: new Date().toISOString() };
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(path.join(OUT_DIR, '06_scenario_results.json'), JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
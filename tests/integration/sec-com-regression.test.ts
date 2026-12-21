import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { test } from 'node:test';
import { loadStore } from '../../server/domain/marketplace';
import { startIsolatedMirbah } from '../helpers/isolatedMirbahHarness';

const PASSWORD = 'SecCom-Test-Pass12!';

interface ApiRes {
  status: number;
  json: Record<string, unknown> | null;
  rawText: string;
  headers: http.IncomingHttpHeaders;
}

async function api(
  port: number,
  origin: string,
  method: string,
  path: string,
  cookie: string,
  csrf: string,
  body?: unknown
): Promise<ApiRes> {
  const payload = body === undefined ? undefined : JSON.stringify(body);
  return new Promise((resolve, reject) => {
    const headers: Record<string, string> = {
      Host: `127.0.0.1:${port}`,
      Origin: origin,
      Cookie: cookie,
      'X-CSRF-Token': csrf,
    };
    if (payload !== undefined) {
      headers['Content-Type'] = 'application/json';
      headers['Content-Length'] = String(Buffer.byteLength(payload));
    }
    const req = http.request(
      { hostname: '127.0.0.1', port, path, method, headers },
      (res) => {
        let rawText = '';
        res.on('data', (c) => (rawText += c));
        res.on('end', () => {
          let json: Record<string, unknown> | null = null;
          try {
            json = rawText ? JSON.parse(rawText) : null;
          } catch {
            json = null;
          }
          resolve({ status: res.statusCode || 0, json, rawText, headers: res.headers });
        });
      }
    );
    req.on('error', reject);
    if (payload !== undefined) req.write(payload);
    req.end();
  });
}

function sessionFromRegister(res: ApiRes, setCookie: string | string[] | undefined) {
  const list = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [];
  const sid = list.find((c) => c.startsWith('sid='));
  const cookie = sid ? sid.split(';')[0] : '';
  const csrf = String((res.json as { csrfToken?: string })?.csrfToken || '');
  return { cookie, csrf };
}

async function register(
  port: number,
  origin: string,
  name: string,
  phone: string,
  role: string
): Promise<{ cookie: string; csrf: string }> {
  const res = await api(port, origin, 'POST', '/api/v1/auth/register', '', '', {
    name,
    phone,
    password: PASSWORD,
    role,
  });
  assert.equal(res.status, 201, res.rawText);
  return sessionFromRegister(res, res.headers['set-cookie']);
}

async function login(
  port: number,
  origin: string,
  phone: string,
  password: string
): Promise<{ cookie: string; csrf: string }> {
  const res = await api(port, origin, 'POST', '/api/v1/auth/login', '', '', { phone, password });
  assert.equal(res.status, 200, res.rawText);
  return sessionFromRegister(res, res.headers['set-cookie']);
}

test('SEC-COM-01 owner PATCH Sold blocked; mark-sold creates commission', { timeout: 120_000 }, async () => {
  const isolated = await startIsolatedMirbah({ seedSynthetic: true });
  try {
    const { port, origin, dataDir } = isolated;
    const seller = await register(port, origin, 'COM Seller', '0594100001', 'seller');
    const admin = await login(port, origin, '0593100100', 'Synth-Admin-Pass12');

    const store = loadStore({ dataDir, storePath: `${dataDir}/store.json`, uploadsDir: `${dataDir}/uploads` });
    const breedId = store.breeds[0]?.id;
    const regionId = store.regions[0]?.id;
    assert.ok(breedId && regionId);

    const createRes = await api(port, origin, 'POST', '/api/v1/listings', seller.cookie, seller.csrf, {
      title: 'نعجة حري للبيع',
      priceAmount: 5000,
      quantity: 1,
      breedId,
      regionId,
      description: 'اختبار عمولة',
      commissionPledgeAccepted: true,
    });
    assert.equal(createRes.status, 201, createRes.rawText);
    const listingId = String((createRes.json as { listing: { id: string } }).listing.id);
    assert.equal(
      (await api(port, origin, 'POST', `/api/v1/admin/listings/${listingId}/approve`, admin.cookie, admin.csrf, {}))
        .status,
      200
    );
    await api(port, origin, 'PATCH', '/api/v1/admin/commission-settings', admin.cookie, admin.csrf, {
      commissionRatePercent: 1,
      promoEnabled: false,
      bankName: 'مصرف',
      accountHolderName: 'رِفاد',
      iban: 'SA1234567890123456789012',
    });

    const patchSold = await api(port, origin, 'PATCH', `/api/v1/listings/${listingId}`, seller.cookie, seller.csrf, {
      status: 'Sold',
    });
    assert.equal(patchSold.status, 409);
    assert.equal(patchSold.json?.code, 'sale_completion_required');

    const snapshot = JSON.parse(fs.readFileSync(`${dataDir}/store.json`, 'utf8'));
    const row = snapshot.listings.find((l: { id: string }) => l.id === listingId);
    assert.equal(row.status, 'Published');

    const markSold = await api(port, origin, 'POST', `/api/v1/listings/${listingId}/mark-sold`, seller.cookie, seller.csrf, {
      soldViaPlatform: true,
      saleAmountSar: 5000,
    });
    assert.equal(markSold.status, 200, markSold.rawText);
    const body = markSold.json as {
      listing: { status: string };
      commissionRecord: { commissionAmountSar: number; status: string };
    };
    assert.equal(body.listing.status, 'Sold');
    assert.equal(body.commissionRecord.commissionAmountSar, 50);
    assert.equal(body.commissionRecord.status, 'pending_payment');
  } finally {
    await isolated.close();
  }
});

test('SEC-COM-02 abusive amount and accepted-offer channel enforcement', { timeout: 120_000 }, async () => {
  const isolated = await startIsolatedMirbah({ seedSynthetic: true });
  try {
    const { port, origin } = isolated;
    const buyer = await register(port, origin, 'Buyer', '0594200001', 'buyer');
    const seller = await register(port, origin, 'Seller2', '0594200002', 'seller');
    const admin = await login(port, origin, '0593100100', 'Synth-Admin-Pass12');
    const store = loadStore({
      dataDir: isolated.dataDir,
      storePath: `${isolated.dataDir}/store.json`,
      uploadsDir: `${isolated.dataDir}/uploads`,
    });
    const breedId = store.breeds[0]?.id;
    const regionId = store.regions[0]?.id;

    await api(port, origin, 'PATCH', '/api/v1/admin/commission-settings', admin.cookie, admin.csrf, {
      commissionRatePercent: 1,
      promoEnabled: false,
    });

    const offerListingRes = await api(port, origin, 'POST', '/api/v1/listings', seller.cookie, seller.csrf, {
      title: 'ماعز سومة',
      priceAmount: 20000,
      quantity: 1,
      breedId,
      regionId,
      description: 'اختبار قناة البيع',
      allowPriceOffers: true,
      commissionPledgeAccepted: true,
    });
    const offerListingId = String((offerListingRes.json as { listing: { id: string } }).listing.id);
    await api(
      port,
      origin,
      'POST',
      `/api/v1/admin/listings/${offerListingId}/approve`,
      admin.cookie,
      admin.csrf,
      {}
    );

    const offerRes = await api(
      port,
      origin,
      'POST',
      `/api/v1/listings/${offerListingId}/offers`,
      buyer.cookie,
      buyer.csrf,
      { offeredPrice: 18000, quantity: 1 }
    );
    assert.equal(offerRes.status, 201, offerRes.rawText);
    const offerId = String((offerRes.json as { offer: { id: string } }).offer.id);
    await api(port, origin, 'POST', `/api/v1/offers/${offerId}/respond`, seller.cookie, seller.csrf, {
      status: 'accepted',
    });

    const outside = await api(
      port,
      origin,
      'POST',
      `/api/v1/listings/${offerListingId}/mark-sold`,
      seller.cookie,
      seller.csrf,
      { soldViaPlatform: false, saleAmountSar: 18000 }
    );
    assert.equal(outside.status, 400);
    assert.equal(outside.json?.code, 'accepted_offer_requires_platform_sale');

    const anomalyListingRes = await api(port, origin, 'POST', '/api/v1/listings', seller.cookie, seller.csrf, {
      title: 'ماعز انحراف مبلغ',
      priceAmount: 20000,
      quantity: 1,
      breedId,
      regionId,
      description: 'اختبار إشارة إدارية',
      commissionPledgeAccepted: true,
    });
    const anomalyListingId = String((anomalyListingRes.json as { listing: { id: string } }).listing.id);
    await api(
      port,
      origin,
      'POST',
      `/api/v1/admin/listings/${anomalyListingId}/approve`,
      admin.cookie,
      admin.csrf,
      {}
    );

    const lowAmount = await api(
      port,
      origin,
      'POST',
      `/api/v1/listings/${anomalyListingId}/mark-sold`,
      seller.cookie,
      seller.csrf,
      { soldViaPlatform: true, saleAmountSar: 1 }
    );
    assert.equal(lowAmount.status, 200, lowAmount.rawText);
    const lowBody = lowAmount.json as {
      commissionRecord: { status: string; reviewNote: string | null; commissionAmountSar: number };
    };
    assert.equal(lowBody.commissionRecord.status, 'pending_payment');
    assert.ok(lowBody.commissionRecord.reviewNote);
    assert.equal(lowBody.commissionRecord.commissionAmountSar, 0.01);
  } finally {
    await isolated.close();
  }
});

test('partial sale retains Published listing and computes commission on partial amount', { timeout: 120_000 }, async () => {
  const isolated = await startIsolatedMirbah({ seedSynthetic: true });
  try {
    const { port, origin } = isolated;
    const seller = await register(port, origin, 'Partial Seller', '0594300001', 'seller');
    const admin = await login(port, origin, '0593100100', 'Synth-Admin-Pass12');
    const store = loadStore({
      dataDir: isolated.dataDir,
      storePath: `${isolated.dataDir}/store.json`,
      uploadsDir: `${isolated.dataDir}/uploads`,
    });
    const breedId = store.breeds[0]?.id;
    const regionId = store.regions[0]?.id;

    const createRes = await api(port, origin, 'POST', '/api/v1/listings', seller.cookie, seller.csrf, {
      title: 'قطيع جزئي',
      priceAmount: 1000,
      quantity: 5,
      breedId,
      regionId,
      description: 'بيع جزئي',
      commissionPledgeAccepted: true,
    });
    const listingId = String((createRes.json as { listing: { id: string } }).listing.id);
    await api(port, origin, 'POST', `/api/v1/admin/listings/${listingId}/approve`, admin.cookie, admin.csrf, {});
    await api(port, origin, 'PATCH', '/api/v1/admin/commission-settings', admin.cookie, admin.csrf, {
      commissionRatePercent: 1,
      promoEnabled: false,
    });

    const markPartial = await api(
      port,
      origin,
      'POST',
      `/api/v1/listings/${listingId}/mark-sold`,
      seller.cookie,
      seller.csrf,
      { soldViaPlatform: true, soldQuantity: 2, saleAmountSar: 2000 }
    );
    assert.equal(markPartial.status, 200, markPartial.rawText);
    const body = markPartial.json as {
      listing: { status: string; quantity: number };
      commissionRecord: { saleAmountSar: number; commissionAmountSar: number; isPartialSale?: boolean };
    };
    assert.equal(body.listing.status, 'Published');
    assert.equal(body.listing.quantity, 3);
    assert.equal(body.commissionRecord.saleAmountSar, 2000);
    assert.equal(body.commissionRecord.commissionAmountSar, 20);
    assert.equal(body.commissionRecord.isPartialSale, true);
  } finally {
    await isolated.close();
  }
});

test('admin commissions list requires admin role', { timeout: 120_000 }, async () => {
  const isolated = await startIsolatedMirbah({ seedSynthetic: true });
  try {
    const { port, origin } = isolated;
    const seller = await register(port, origin, 'No Admin', '0594400001', 'seller');
    const admin = await login(port, origin, '0593100100', 'Synth-Admin-Pass12');

    const denySeller = await api(port, origin, 'GET', '/api/v1/admin/commissions', seller.cookie, seller.csrf);
    assert.equal(denySeller.status, 403);

    const allowAdmin = await api(port, origin, 'GET', '/api/v1/admin/commissions', admin.cookie, admin.csrf);
    assert.equal(allowAdmin.status, 200, allowAdmin.rawText);
  } finally {
    await isolated.close();
  }
});
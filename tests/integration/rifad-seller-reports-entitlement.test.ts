import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { hashPassword } from '../../server/auth/password';
import { DEFAULT_SUBSCRIPTION_PLANS } from '../../server/financial/subscriptionPlans';
import { startIsolatedMirbah } from '../helpers/isolatedMirbahHarness';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

async function seedSeller(
  dataDir: string,
  opts: {
    id: string;
    phone: string;
    password: string;
    subscriptionPlanId: string;
    archiveBreederPlus?: boolean;
  }
) {
  const storePath = path.join(dataDir, 'store.json');
  const store = JSON.parse(fs.readFileSync(storePath, 'utf8'));
  const now = new Date().toISOString();
  store.users.push({
    id: opts.id,
    phone: opts.phone,
    name: 'Synth Seller Reports',
    role: 'seller',
    status: 'active',
    subscriptionPlanId: opts.subscriptionPlanId,
    createdAt: now,
    phoneVerifiedAt: now,
  });
  store.credentials.push({
    userId: opts.id,
    passwordHash: await hashPassword(opts.password),
    updatedAt: now,
  });
  if (opts.archiveBreederPlus) {
    store.subscriptionPlans = DEFAULT_SUBSCRIPTION_PLANS.map((p) =>
      p.id === 'breeder_plus' ? { ...p, archived: true, updatedAt: now } : { ...p }
    );
  }
  fs.writeFileSync(storePath, JSON.stringify(store, null, 2));
}

async function sellerLogin(baseUrl: string, phone: string, password: string) {
  const login = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: baseUrl },
    body: JSON.stringify({ phone, password }),
  });
  assert.equal(login.status, 200, await login.text());
  return (login.headers.get('set-cookie') || '').split(';')[0];
}

test('seller reports: basic plan halali OK, analytics 403', { timeout: 120_000 }, async () => {
  const sellerId = 'usr_synth_seller_reports';
  const phone = '0593100444';
  const password = 'Synth-Seller-Rep12';
  const handle = await startIsolatedMirbah({
    seedSynthetic: true,
    serveFrontend: false,
    afterDataDirReady: async (dataDir) => {
      await seedSeller(dataDir, {
        id: sellerId,
        phone,
        password,
        subscriptionPlanId: 'basic',
      });
    },
  });
  try {
    const cookie = await sellerLogin(handle.baseUrl, phone, password);

    const halali = await fetch(`${handle.baseUrl}/api/v1/seller/reports/halali`, {
      headers: { Cookie: cookie, Origin: handle.origin },
    });
    assert.equal(halali.status, 200);
    const halaliJson = (await halali.json()) as { analyticsTier: string; series: unknown };
    assert.equal(halaliJson.analyticsTier, 'basic');
    assert.ok(halaliJson.series);

    const analytics = await fetch(`${handle.baseUrl}/api/v1/seller/reports/analytics`, {
      headers: { Cookie: cookie, Origin: handle.origin },
    });
    assert.equal(analytics.status, 403);
    const denied = (await analytics.json()) as { code: string };
    assert.equal(denied.code, 'subscription_analytics_tier');
  } finally {
    await handle.close();
  }
});

test('seller reports: breeder_plus analytics allowed', { timeout: 120_000 }, async () => {
  const phone = '0593100666';
  const password = 'Synth-Seller-Adv12';
  const handle = await startIsolatedMirbah({
    seedSynthetic: true,
    serveFrontend: false,
    afterDataDirReady: async (dataDir) => {
      await seedSeller(dataDir, {
        id: 'usr_synth_seller_adv',
        phone,
        password,
        subscriptionPlanId: 'breeder_plus',
      });
    },
  });
  try {
    const cookie = await sellerLogin(handle.baseUrl, phone, password);
    const analytics = await fetch(`${handle.baseUrl}/api/v1/seller/reports/analytics`, {
      headers: { Cookie: cookie, Origin: handle.origin },
    });
    assert.equal(analytics.status, 200);
  } finally {
    await handle.close();
  }
});

test('seller reports: archived plan downgrades to basic tier', { timeout: 120_000 }, async () => {
  const phone = '0593100555';
  const password = 'Synth-Seller-Arch12';
  const handle = await startIsolatedMirbah({
    seedSynthetic: true,
    serveFrontend: false,
    afterDataDirReady: async (dataDir) => {
      await seedSeller(dataDir, {
        id: 'usr_synth_seller_archived',
        phone,
        password,
        subscriptionPlanId: 'breeder_plus',
        archiveBreederPlus: true,
      });
    },
  });
  try {
    const cookie = await sellerLogin(handle.baseUrl, phone, password);
    const analytics = await fetch(`${handle.baseUrl}/api/v1/seller/reports/analytics`, {
      headers: { Cookie: cookie, Origin: handle.origin },
    });
    assert.equal(analytics.status, 403);
  } finally {
    await handle.close();
  }
});
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { chromium } from 'playwright';
import { writeStoreFile, loadStore } from '../../server/domain/marketplace';
import {
  assertIsolatedDataDir,
  liveDataDir,
  startIsolatedMirbah,
} from '../helpers/isolatedMirbahHarness';

/** Isolated harness synthetic admin only — never khaled.admin, never live demo phone. */
const SYNTH_ADMIN_LOGIN = { phone: '0593100100', password: 'Synth-Admin-Pass12' };

const PLATFORM_DEMO_LISTING = {
  id: 'lst_rifad_platform_demo',
  sellerId: 'usr_synth_platform_demo_owner',
  categoryId: 'cat_sheep',
  subCategoryId: 'sub_slaughter',
  breedId: 'brd_naimi',
  regionId: 'reg_riyadh',
  city: 'الرياض — عرض تجريبي',
  title: 'نعيمي تجريبي — عرض المنصة | RIFAD Platform Demo',
  slug: 'rifad-platform-demo-listing-isolated',
  description:
    '【AR】إعلان تجريبي لاختبار العزل فقط.\n\n【EN】Isolated copy for admin delete test.',
  priceAmount: 1500,
  expectedPrice: null,
  currency: 'SAR',
  sex: 'ذكر',
  ageMonths: 10,
  weightKg: 42,
  quantity: 1,
  isNegotiable: false,
  allowPriceOffers: false,
  vaccinated: true,
  status: 'Published',
  publishedAt: new Date().toISOString(),
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  isFeatured: false,
  commissionPledgeAccepted: true,
  featuredRequested: false,
  likesCount: 0,
  viewsCount: 0,
  images: [{ id: 'img_rifad_demo_1', url: '/src/assets/images/breed_naimi_sheep_1794608169331.jpg', position: 1 }],
} as const;

function sessionCookies(setCookie: string[], baseUrl: string) {
  const host = new URL(baseUrl).hostname;
  return setCookie.map((line) => {
    const [pair] = line.split(';');
    const eq = pair.indexOf('=');
    return {
      name: pair.slice(0, eq),
      value: pair.slice(eq + 1),
      domain: host,
      path: '/',
    };
  });
}

async function synthAdminLogin(baseUrl: string) {
  const loginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: baseUrl },
    body: JSON.stringify(SYNTH_ADMIN_LOGIN),
  });
  assert.equal(loginRes.status, 200, 'isolated synthetic admin login');
  const body = (await loginRes.json()) as { csrfToken?: string };
  const setCookie = loginRes.headers.getSetCookie();
  const cookieHeader = setCookie.map((c) => c.split(';')[0]).join('; ');
  return { setCookie, cookieHeader, csrf: body.csrfToken || '' };
}

describe('RIFAD account center profile (Playwright, isolated + Vite)', { concurrency: 1 }, () => {
  it('serves accountCenter/data modules and renders profile shell', async () => {
    const handle = await startIsolatedMirbah({ serveFrontend: true, seedSynthetic: true });
    try {
      const { baseUrl } = handle;
      assertIsolatedDataDir(handle.dataDir);
      assert.notEqual(path.resolve(handle.dataDir), path.resolve(liveDataDir));

      const formatRes = await fetch(`${baseUrl}/src/components/accountCenter/catalog/format.ts`);
      assert.equal(
        formatRes.status,
        200,
        'accountCenter/catalog/format.ts must be served by Vite (outside fs.deny data/**)',
      );

      const { setCookie } = await synthAdminLogin(baseUrl);
      const browser = await chromium.launch({ headless: true });
      const ctx = await browser.newContext();
      await ctx.addCookies(sessionCookies(setCookie, baseUrl));

      const page = await ctx.newPage();
      const moduleErrors: string[] = [];
      page.on('pageerror', (e) => {
        if (/AccountCenterView|accountCenter\/data/.test(e.message)) moduleErrors.push(e.message);
      });

      await page.goto(`${baseUrl}/profile`, { waitUntil: 'networkidle', timeout: 120_000 });
      assert.equal(await page.locator('.account-center-root').count(), 1, 'account center root');
      assert.ok(
        (await page.getByRole('heading', { name: /Profile|الملف الشخصي/i }).count()) >= 1,
        'profile heading visible',
      );
      assert.equal(moduleErrors.length, 0, moduleErrors.join('; ') || 'no module load errors');

      await page.getByRole('button', { name: /account|حساب|menu/i }).first().click().catch(() => {});
      const dropdownText = await page.locator('[data-testid="account-menu-panel"], nav').first().innerText().catch(() => '');
      if (dropdownText) {
        assert.doesNotMatch(dropdownText, /مركز قيادة حلالي|Herd Command Center/i);
        assert.doesNotMatch(dropdownText, /لوحة البائع|Seller Dashboard/i);
      }

      await browser.close();
    } finally {
      await handle.close();
    }
  });

  it('admin can delete platform demo listing on isolated copy only', async () => {
    const handle = await startIsolatedMirbah({
      serveFrontend: false,
      seedSynthetic: true,
      afterDataDirReady: async (dataDir) => {
        const paths = {
          dataDir,
          storePath: path.join(dataDir, 'store.json'),
          uploadsDir: path.join(dataDir, 'uploads'),
        };
        const store = loadStore(paths);
        if (!store.users.some((u) => u.id === PLATFORM_DEMO_LISTING.sellerId)) {
          store.users.push({
            id: PLATFORM_DEMO_LISTING.sellerId,
            phone: '0593100888',
            email: 'platform-demo@example.invalid',
            name: 'Platform Demo Showcase',
            role: 'seller',
            status: 'active',
            createdAt: new Date().toISOString(),
            phoneVerifiedAt: null,
            isDemo: true,
          });
        }
        store.sellers = store.sellers || [];
        if (!store.sellers.some((s) => s.userId === PLATFORM_DEMO_LISTING.sellerId)) {
          store.sellers.push({
            userId: PLATFORM_DEMO_LISTING.sellerId,
            displayName: 'رفاد — عرض المنصة (عزل)',
            bio: 'عزل',
            regionId: 'reg_riyadh',
            city: 'الرياض',
            phone: null,
            whatsapp: null,
            verificationStatus: 'None',
            rating: 0,
            ratingCount: 0,
            totalSales: 0,
          });
        }
        store.listings = store.listings || [];
        if (!store.listings.some((l) => l.id === PLATFORM_DEMO_LISTING.id)) {
          store.listings.push({ ...PLATFORM_DEMO_LISTING });
        }
        writeStoreFile(paths, store);
      },
    });
    try {
      const { baseUrl } = handle;
      const { cookieHeader, csrf } = await synthAdminLogin(baseUrl);

      const before = await fetch(`${baseUrl}/api/v1/listings/${PLATFORM_DEMO_LISTING.id}`);
      assert.equal(before.status, 200, 'demo listing visible before delete');

      const del = await fetch(`${baseUrl}/api/v1/admin/listings/${PLATFORM_DEMO_LISTING.id}`, {
        method: 'DELETE',
        headers: {
          Cookie: cookieHeader,
          Origin: baseUrl,
          'x-csrf-token': csrf,
        },
      });
      assert.equal(del.status, 200, 'admin delete listing');

      const after = await fetch(`${baseUrl}/api/v1/listings/${PLATFORM_DEMO_LISTING.id}`);
      assert.equal(after.status, 404, 'demo listing removed on isolated store');
    } finally {
      await handle.close();
    }
  });
});

describe('RIFAD platform demo listing (live store read-only)', () => {
  it('active app retains lst_rifad_platform_demo with safe public fields', () => {
    const liveStore = path.join(liveDataDir, 'store.json');
    assert.ok(fs.existsSync(liveStore), 'live store.json');
    const store = JSON.parse(fs.readFileSync(liveStore, 'utf8'));
    const listing = store.listings?.find((l: { id: string }) => l.id === 'lst_rifad_platform_demo');
    assert.ok(listing, 'platform demo listing present in active store');
    assert.equal(listing.priceAmount, 1500);
    assert.equal(listing.allowPriceOffers, false);
    assert.equal(listing.isNegotiable, false);
    assert.match(String(listing.title), /تجريبي|Demo/i);
    assert.match(String(listing.description), /【AR】/);
    assert.match(String(listing.description), /【EN】/);

    const seller = store.sellers?.find((s: { userId: string }) => s.userId === listing.sellerId);
    assert.ok(seller, 'seller profile exists');
    assert.notEqual(seller.verificationStatus, 'Verified');
    assert.equal(seller.phone, null);
    assert.equal(seller.whatsapp, null);
    assert.match(String(seller.displayName || ''), /رفاد|RIFAD|عرض المنصة|Platform/i);
    const owner = store.users?.find((u: { id: string }) => u.id === listing.sellerId);
    if (owner) {
      assert.equal(owner.phone, null, 'no owner private phone on public seller card');
      assert.ok(owner.username === 'khaled.admin' || seller.userId !== owner.id);
    }
  });
});
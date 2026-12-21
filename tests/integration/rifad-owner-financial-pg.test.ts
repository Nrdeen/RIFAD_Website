import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { sql } from 'drizzle-orm';
import { resolvePostgresConfigFromEnv } from '../../server/config';
import { applyMigrationsSql, createDb, createPgPool } from '../../server/db/client';
import { loadEnvForEntryPoint } from '../../server/env';
import { startIsolatedMirbah } from '../helpers/isolatedMirbahHarness';
import { createAdminEnterpriseStore } from '../../server/adminEnterprise/enterpriseStore';

loadEnvForEntryPoint();
const pgCfg = resolvePostgresConfigFromEnv(process.env, false);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

async function provisionSynthSuperAdminPg(db: Awaited<ReturnType<typeof createDb>>) {
  const store = createAdminEnterpriseStore({
    dataDir: path.join(ROOT, 'data'),
    db,
    storageBackend: 'postgres',
    isProd: false,
  });
  await store.upsertStaff({
    userId: 'usr_synth_admin',
    staffRole: 'super_admin',
    status: 'active',
    ownerProtected: false,
    mustChangePassword: false,
    mfaEnabled: false,
    updatedAt: new Date().toISOString(),
  });
}

async function adminLogin(baseUrl: string) {
  const login = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: baseUrl },
    body: JSON.stringify({ phone: '0593100100', password: 'Synth-Admin-Pass12' }),
  });
  assert.equal(login.status, 200);
  const body = (await login.json()) as { csrfToken?: string };
  const setCookie = login.headers.get('set-cookie') || '';
  return { cookie: setCookie.split(';')[0], csrf: body.csrfToken || '' };
}

test('PG migration 0020/0021 — subscription plan CRUD + revision history', { skip: !pgCfg, timeout: 180_000 }, async () => {
  const pool = createPgPool(pgCfg!);
  const db = createDb(pool);
  const m20 = fs.readFileSync(path.join(ROOT, 'drizzle/0020_financial_admin_config.sql'), 'utf8');
  const m21 = fs.readFileSync(path.join(ROOT, 'drizzle/0021_subscription_plan_revisions.sql'), 'utf8');
  await applyMigrationsSql(db, [m20, m21]);
  const { upsertSubscriptionPlanPg, listSubscriptionPlanRevisionsPg } = await import(
    '../../server/financial/pgFinancialConfig'
  );
  const plans = await upsertSubscriptionPlanPg(
    db,
    {
      id: 'basic',
      nameAr: 'الأساسية',
      nameEn: 'Basic',
      descriptionAr: '',
      descriptionEn: '',
      monthlyPriceSar: 0,
      annualPriceSar: 0,
      annualDiscountPercent: 0,
      sortOrder: 10,
      recommended: false,
      archived: false,
      activeListingsLimit: 5,
      featuredCreditsPerMonth: 1,
      analyticsTier: 'basic',
      updatedAt: new Date().toISOString(),
    },
    'usr_test'
  );
  assert.equal(plans.find((p) => p.id === 'basic')?.activeListingsLimit, 5);
  const revs = await listSubscriptionPlanRevisionsPg(db, 'basic', 5);
  assert.ok(revs.length >= 1);
  await pool.end();
});

test('PG isolated server — admin subscription PATCH', { skip: !pgCfg, timeout: 180_000 }, async () => {
  const m20 = fs.readFileSync(path.join(ROOT, 'drizzle/0020_financial_admin_config.sql'), 'utf8');
  const m21 = fs.readFileSync(path.join(ROOT, 'drizzle/0021_subscription_plan_revisions.sql'), 'utf8');
  const handle = await startIsolatedMirbah({
    seedSynthetic: true,
    serveFrontend: false,
    env: {
      STORAGE_BACKEND: 'postgres',
      RATE_LIMIT_BACKEND: 'postgres',
      PGHOST: process.env.PGHOST || '',
      PGPORT: process.env.PGPORT || '',
      PGDATABASE: process.env.PGDATABASE || '',
      PGUSER: process.env.PGUSER || '',
      PGPASSWORD: process.env.PGPASSWORD || '',
      DATABASE_URL: process.env.DATABASE_URL || '',
    },
    afterDataDirReady: async () => {
      const pool = createPgPool(pgCfg!);
      const db = createDb(pool);
      await applyMigrationsSql(db, [
        fs.readFileSync(path.join(ROOT, 'drizzle/0016_admin_enterprise_security.sql'), 'utf8'),
        m20,
        m21,
      ]);
      await provisionSynthSuperAdminPg(db);
      await pool.end();
    },
  });
  try {
    const { cookie, csrf } = await adminLogin(handle.baseUrl);
    const patch = await fetch(`${handle.baseUrl}/api/v1/admin/subscription-plans`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-CSRF-Token': csrf,
        Origin: handle.origin,
      },
      body: JSON.stringify({
        plan: {
          id: 'breeder_plus',
          nameAr: 'المربي بلس',
          nameEn: 'Breeder Plus',
          descriptionAr: '',
          descriptionEn: '',
          monthlyPriceSar: 99,
          annualPriceSar: 990,
          annualDiscountPercent: 17,
          sortOrder: 20,
          recommended: true,
          archived: false,
          activeListingsLimit: 25,
          featuredCreditsPerMonth: 4,
          analyticsTier: 'advanced',
        },
      }),
    });
    assert.equal(patch.status, 200, await patch.text());
    const pub = await fetch(`${handle.baseUrl}/api/v1/subscription-plans`);
    assert.equal(pub.status, 200);
    const pubJson = (await pub.json()) as { plans: Array<{ id: string; monthlyPriceSar: number }> };
    assert.equal(pubJson.plans.find((p) => p.id === 'breeder_plus')?.monthlyPriceSar, 99);
  } finally {
    await handle.close();
  }
});

test('PG commission settings versions persist on PATCH', { skip: !pgCfg, timeout: 180_000 }, async () => {
  const m20 = fs.readFileSync(path.join(ROOT, 'drizzle/0020_financial_admin_config.sql'), 'utf8');
  const handle = await startIsolatedMirbah({
    seedSynthetic: true,
    serveFrontend: false,
    env: {
      STORAGE_BACKEND: 'postgres',
      RATE_LIMIT_BACKEND: 'postgres',
      PGHOST: process.env.PGHOST || '',
      PGPORT: process.env.PGPORT || '',
      PGDATABASE: process.env.PGDATABASE || '',
      PGUSER: process.env.PGUSER || '',
      PGPASSWORD: process.env.PGPASSWORD || '',
      DATABASE_URL: process.env.DATABASE_URL || '',
    },
    afterDataDirReady: async () => {
      const pool = createPgPool(pgCfg!);
      const db = createDb(pool);
      await applyMigrationsSql(db, [
        fs.readFileSync(path.join(ROOT, 'drizzle/0016_admin_enterprise_security.sql'), 'utf8'),
        m20,
      ]);
      await db.execute(sql`DELETE FROM commission_settings_versions`);
      await provisionSynthSuperAdminPg(db);
      await pool.end();
    },
  });
  try {
    const { cookie, csrf } = await adminLogin(handle.baseUrl);
    await fetch(`${handle.baseUrl}/api/v1/admin/commission-settings`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-CSRF-Token': csrf,
        Origin: handle.origin,
      },
      body: JSON.stringify({ promoFreeDays: 31, note: 'pg synth' }),
    });
    const versions = await fetch(`${handle.baseUrl}/api/v1/admin/commission-settings/versions`, {
      headers: { Cookie: cookie, Origin: handle.origin },
    });
    assert.equal(versions.status, 200);
    const vJson = (await versions.json()) as { versions: unknown[] };
    assert.ok(vJson.versions.length >= 1);
  } finally {
    await handle.close();
  }
});
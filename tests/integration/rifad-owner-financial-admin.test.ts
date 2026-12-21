import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { createAdminEnterpriseStore } from '../../server/adminEnterprise/enterpriseStore';
import { startIsolatedMirbah } from '../helpers/isolatedMirbahHarness';

async function adminLogin(baseUrl: string, phone: string, password: string) {
  const login = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: baseUrl },
    body: JSON.stringify({ phone, password }),
  });
  assert.equal(login.status, 200);
  const body = (await login.json()) as { csrfToken?: string; mustChangePassword?: boolean };
  const setCookie = login.headers.get('set-cookie') || '';
  return { cookie: setCookie.split(';')[0], csrf: body.csrfToken || '', body };
}

test('commission settings versioning + preview (synthetic)', { timeout: 120_000 }, async () => {
  const handle = await startIsolatedMirbah({ seedSynthetic: true, serveFrontend: false });
  try {
    const store = createAdminEnterpriseStore({
      dataDir: handle.dataDir,
      storageBackend: 'json',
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
    const { cookie, csrf } = await adminLogin(handle.baseUrl, '0593100100', 'Synth-Admin-Pass12');
    const preview = await fetch(`${handle.baseUrl}/api/v1/admin/commission-settings/preview`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-CSRF-Token': csrf,
        Origin: handle.origin,
      },
      body: JSON.stringify({ commissionRatePercent: 1.25 }),
    });
    assert.equal(preview.status, 200);
    const previewJson = (await preview.json()) as { changedFields: string[] };
    assert.ok(previewJson.changedFields.includes('commissionRatePercent'));

    const scheduledAt = new Date(Date.now() + 7 * 24 * 3600_000).toISOString();
    const patch = await fetch(`${handle.baseUrl}/api/v1/admin/commission-settings`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-CSRF-Token': csrf,
        Origin: handle.origin,
      },
      body: JSON.stringify({ commissionRatePercent: 1.25, effectiveAt: scheduledAt, note: 'synth schedule' }),
    });
    assert.equal(patch.status, 200);
    const patchJson = (await patch.json()) as { scheduled?: boolean };
    assert.equal(patchJson.scheduled, true);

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

test('khaled.admin owner cannot transfer ownership', { timeout: 120_000 }, async () => {
  const handle = await startIsolatedMirbah({
    seedSynthetic: true,
    serveFrontend: false,
    afterDataDirReady: (dataDir) => {
      const storePath = path.join(dataDir, 'store.json');
      const store = JSON.parse(fs.readFileSync(storePath, 'utf8')) as {
        users: Array<{ id: string; username?: string }>;
      };
      const admin = store.users.find((u) => u.id === 'usr_synth_admin');
      if (admin) admin.username = 'khaled.admin';
      fs.writeFileSync(storePath, JSON.stringify(store, null, 2));
    },
  });
  try {
    const store = createAdminEnterpriseStore({
      dataDir: handle.dataDir,
      storageBackend: 'json',
      isProd: false,
    });
    await store.upsertStaff({
      userId: 'usr_synth_admin',
      staffRole: 'super_admin',
      status: 'active',
      ownerProtected: true,
      mustChangePassword: false,
      mfaEnabled: false,
      updatedAt: new Date().toISOString(),
    });
    const { cookie, csrf } = await adminLogin(handle.baseUrl, '0593100100', 'Synth-Admin-Pass12');
    const res = await fetch(`${handle.baseUrl}/api/v1/admin/enterprise/ownership/transfer`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-CSRF-Token': csrf,
        Origin: handle.origin,
      },
      body: JSON.stringify({ targetUserId: 'usr_synth_seller', totpToken: '000000' }),
    });
    assert.notEqual(res.status, 200);
  } finally {
    await handle.close();
  }
});

test('public subscription plans endpoint returns authoritative catalog', { timeout: 120_000 }, async () => {
  const handle = await startIsolatedMirbah({ seedSynthetic: true, serveFrontend: false });
  try {
    const res = await fetch(`${handle.baseUrl}/api/v1/subscription-plans`);
    assert.equal(res.status, 200);
    const json = (await res.json()) as { plans: Array<{ id: string }> };
    assert.ok(json.plans.some((p) => p.id === 'basic'));
  } finally {
    await handle.close();
  }
});
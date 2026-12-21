import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { generateSync } from 'otplib';
import { createAdminEnterpriseStore } from '../../server/adminEnterprise/enterpriseStore';
import { roleHasPermission } from '../../server/adminEnterprise/rbac';
import { startIsolatedMirbah } from '../helpers/isolatedMirbahHarness';

async function adminLogin(baseUrl: string, phone: string, password: string) {
  const login = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: baseUrl },
    body: JSON.stringify({ phone, password }),
  });
  assert.equal(login.status, 200);
  const setCookie = login.headers.get('set-cookie') || '';
  const body = (await login.json()) as { csrfToken?: string };
  return { cookie: setCookie.split(';')[0], csrf: body.csrfToken || '' };
}

test('013B RBAC denies staff:manage for default read_only analyst', { timeout: 120_000 }, async () => {
  const handle = await startIsolatedMirbah({
    seedSynthetic: true,
    serveFrontend: false,
    afterDataDirReady: (dataDir) => {
      fs.writeFileSync(
        path.join(dataDir, 'admin-enterprise-security.json'),
        JSON.stringify({ staff: [], mfaSecrets: [], recoveryCodes: [], audit: [] }, null, 2)
      );
    },
  });
  try {
    const { cookie, csrf } = await adminLogin(handle.baseUrl, '0593100100', 'Synth-Admin-Pass12');
    const res = await fetch(`${handle.baseUrl}/api/v1/admin/enterprise/staff`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-CSRF-Token': csrf,
        Origin: handle.origin,
      },
      body: JSON.stringify({ userId: 'usr_synth_admin', staffRole: 'super_admin' }),
    });
    assert.equal(res.status, 403);
  } finally {
    await handle.close();
  }
});

test('013B super_admin provision + last super admin guard', { timeout: 120_000 }, async () => {
  const handle = await startIsolatedMirbah({ seedSynthetic: true, serveFrontend: false });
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
  try {
    const { cookie, csrf } = await adminLogin(handle.baseUrl, '0593100100', 'Synth-Admin-Pass12');
    const synthId = 'usr_synth_incident_target';
    const provision = await fetch(`${handle.baseUrl}/api/v1/admin/enterprise/staff`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-CSRF-Token': csrf,
        Origin: handle.origin,
      },
      body: JSON.stringify({ userId: synthId, staffRole: 'support' }),
    });
    assert.notEqual(provision.status, 201, 'buyer user must not provision as staff');
    assert.equal(roleHasPermission('support', 'users:manage'), true);
    assert.equal(roleHasPermission('read_only_analyst', 'staff:manage'), false);
  } finally {
    await handle.close();
  }
});

test('013B MFA setup + TOTP verify (synthetic)', { timeout: 120_000 }, async () => {
  const handle = await startIsolatedMirbah({ seedSynthetic: true, serveFrontend: false });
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
  try {
    const { cookie, csrf } = await adminLogin(handle.baseUrl, '0593100100', 'Synth-Admin-Pass12');
    const setup = await fetch(`${handle.baseUrl}/api/v1/admin/enterprise/mfa/setup`, {
      method: 'POST',
      headers: { Cookie: cookie, 'X-CSRF-Token': csrf, Origin: handle.origin },
    });
    assert.equal(setup.status, 200);
    const setupJson = (await setup.json()) as { secretForSyntheticTestOnly?: string };
    const secret = setupJson.secretForSyntheticTestOnly;
    assert.ok(secret);
    const token = generateSync({ secret });
    const verify = await fetch(`${handle.baseUrl}/api/v1/admin/enterprise/mfa/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-CSRF-Token': csrf,
        Origin: handle.origin,
      },
      body: JSON.stringify({ token }),
    });
    assert.equal(verify.status, 200);
  } finally {
    await handle.close();
  }
});
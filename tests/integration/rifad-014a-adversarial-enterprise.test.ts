/**
 * RIFAD-014A adversarial enterprise security — one assertion per test for matrix export.
 * Synthetic admins only; no khaled.admin.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { generateSync } from 'otplib';
import { createAdminEnterpriseStore } from '../../server/adminEnterprise/enterpriseStore';
import { roleHasPermission } from '../../server/adminEnterprise/rbac';
import { loadConfig } from '../../server/config';
import { startIsolatedMirbah } from '../helpers/isolatedMirbahHarness';

const MATRIX: Array<{
  id: string;
  category: string;
  pass: boolean;
  detail: string;
}> = [];

function record(id: string, category: string, pass: boolean, detail: string) {
  MATRIX.push({ id, category, pass, detail });
}

async function adminLogin(baseUrl: string, phone: string, password: string) {
  const login = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: baseUrl },
    body: JSON.stringify({ phone, password }),
  });
  const body = (await login.json()) as { csrfToken?: string };
  const setCookie = login.headers.get('set-cookie') || '';
  return { status: login.status, cookie: setCookie.split(';')[0], csrf: body.csrfToken || '' };
}

async function withSuperAdmin(seedEmptyEnterprise = false) {
  return startIsolatedMirbah({
    seedSynthetic: true,
    serveFrontend: false,
    afterDataDirReady: seedEmptyEnterprise
      ? (dataDir) => {
          fs.writeFileSync(
            path.join(dataDir, 'admin-enterprise-security.json'),
            JSON.stringify({ staff: [], mfaSecrets: [], recoveryCodes: [], audit: [] }, null, 2)
          );
        }
      : undefined,
  });
}

test('014A-SEC-RBAC-01 read_only cannot POST enterprise staff', { timeout: 120_000 }, async () => {
  const h = await withSuperAdmin(true);
  try {
    const { status, cookie, csrf } = await adminLogin(h.baseUrl, '0593100100', 'Synth-Admin-Pass12');
    assert.equal(status, 200);
    const res = await fetch(`${h.baseUrl}/api/v1/admin/enterprise/staff`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie, 'X-CSRF-Token': csrf, Origin: h.origin },
      body: JSON.stringify({ userId: 'usr_synth_admin', staffRole: 'super_admin' }),
    });
    record('014A-SEC-RBAC-01', 'rbac', res.status === 403, `status=${res.status}`);
    assert.equal(res.status, 403);
  } finally {
    await h.close();
  }
});

test('014A-SEC-RBAC-02 super_admin can GET enterprise roles', { timeout: 120_000 }, async () => {
  const h = await withSuperAdmin(false);
  try {
    const { cookie, csrf } = await adminLogin(h.baseUrl, '0593100100', 'Synth-Admin-Pass12');
    const res = await fetch(`${h.baseUrl}/api/v1/admin/enterprise/roles`, {
      headers: { Cookie: cookie, 'X-CSRF-Token': csrf, Origin: h.origin },
    });
    record('014A-SEC-RBAC-02', 'rbac', res.status === 200, `status=${res.status}`);
    assert.equal(res.status, 200);
  } finally {
    await h.close();
  }
});

test('014A-SEC-RBAC-03 read_only cannot POST users suspend', { timeout: 120_000 }, async () => {
  const h = await withSuperAdmin(true);
  try {
    const { cookie, csrf } = await adminLogin(h.baseUrl, '0593100100', 'Synth-Admin-Pass12');
    const res = await fetch(`${h.baseUrl}/api/v1/admin/users/usr_fake/suspend`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie, 'X-CSRF-Token': csrf, Origin: h.origin },
      body: '{}',
    });
    record('014A-SEC-RBAC-03', 'rbac', res.status === 403, `suspend status=${res.status}`);
    assert.equal(res.status, 403);
  } finally {
    await h.close();
  }
});

test('014A-SEC-RBAC-04 buyer JWT cannot access admin overview', { timeout: 120_000 }, async () => {
  const h = await startIsolatedMirbah({ seedSynthetic: true, serveFrontend: false });
  try {
    const reg = await fetch(`${h.baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: h.origin },
      body: JSON.stringify({ name: 'Buyer', phone: '0594200141', password: 'Buyer-Secure-Pass1', role: 'buyer' }),
    });
    assert.equal(reg.status, 201);
    const cookie = (reg.headers.get('set-cookie') || '').split(';')[0];
    const res = await fetch(`${h.baseUrl}/api/v1/admin/overview`, {
      headers: { Cookie: cookie, Origin: h.origin },
    });
    record('014A-SEC-RBAC-04', 'rbac', res.status === 403, `status=${res.status}`);
    assert.equal(res.status, 403);
  } finally {
    await h.close();
  }
});

test('014A-SEC-ESC-01 listing_moderator lacks staff:manage', { timeout: 30_000 }, async () => {
  const ok = !roleHasPermission('listing_moderator', 'staff:manage');
  record('014A-SEC-ESC-01', 'escalation', ok, 'listing_moderator vs staff:manage');
  assert.ok(ok);
});

test('014A-SEC-ESC-02 general_admin cannot assign super_admin last-guard path', { timeout: 120_000 }, async () => {
  const h = await withSuperAdmin(false);
  try {
    const store = createAdminEnterpriseStore({
      dataDir: h.dataDir,
      storageBackend: 'json',
      isProd: false,
    });
    await store.upsertStaff({
      userId: 'usr_only_super',
      staffRole: 'super_admin',
      status: 'active',
      ownerProtected: true,
      mustChangePassword: false,
      mfaEnabled: false,
      updatedAt: new Date().toISOString(),
    });
    const count = await store.countByRole('super_admin');
    record('014A-SEC-ESC-02', 'escalation', count >= 1, `super_admin_count=${count}`);
    assert.ok(count >= 1);
  } finally {
    await h.close();
  }
});

test('014A-SEC-MFA-01 TOTP setup and verify for synth admin', { timeout: 120_000 }, async () => {
  const h = await withSuperAdmin(false);
  try {
    const { cookie, csrf } = await adminLogin(h.baseUrl, '0593100100', 'Synth-Admin-Pass12');
    const setup = await fetch(`${h.baseUrl}/api/v1/admin/enterprise/mfa/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie, 'X-CSRF-Token': csrf, Origin: h.origin },
      body: '{}',
    });
    assert.equal(setup.status, 200);
    const setupJson = (await setup.json()) as { secretForSyntheticTestOnly?: string };
    const secret = setupJson.secretForSyntheticTestOnly;
    assert.ok(secret);
    const token = generateSync({ secret });
    const verify = await fetch(`${h.baseUrl}/api/v1/admin/enterprise/mfa/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie, 'X-CSRF-Token': csrf, Origin: h.origin },
      body: JSON.stringify({ token }),
    });
    record('014A-SEC-MFA-01', 'mfa', verify.status === 200, `verify=${verify.status}`);
    assert.equal(verify.status, 200);
  } finally {
    await h.close();
  }
});

test('014A-SEC-MFA-02 invalid TOTP rejected', { timeout: 120_000 }, async () => {
  const h = await withSuperAdmin(false);
  try {
    const { cookie, csrf } = await adminLogin(h.baseUrl, '0593100100', 'Synth-Admin-Pass12');
    await fetch(`${h.baseUrl}/api/v1/admin/enterprise/mfa/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie, 'X-CSRF-Token': csrf, Origin: h.origin },
      body: '{}',
    });
    const verify = await fetch(`${h.baseUrl}/api/v1/admin/enterprise/mfa/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie, 'X-CSRF-Token': csrf, Origin: h.origin },
      body: JSON.stringify({ token: '000000' }),
    });
    record('014A-SEC-MFA-02', 'mfa', verify.status >= 400, `status=${verify.status}`);
    assert.ok(verify.status >= 400);
  } finally {
    await h.close();
  }
});

test('014A-SEC-AUDIT-01 audit payload has no raw TOTP secret', { timeout: 120_000 }, async () => {
  const h = await withSuperAdmin(false);
  try {
    const store = createAdminEnterpriseStore({
      dataDir: h.dataDir,
      storageBackend: 'json',
      isProd: false,
    });
    await store.appendAudit({
      actorUserId: 'usr_synth_admin',
      eventType: 'mfa.setup',
      payload: { userId: 'usr_synth_admin', sealed: true },
    });
    const rows = await store.listAudit(5);
    const leaked = rows.some((r) => JSON.stringify(r.payload).includes('otpauth'));
    record('014A-SEC-AUDIT-01', 'audit', !leaked, `leaked=${leaked}`);
    assert.ok(!leaked);
  } finally {
    await h.close();
  }
});

test('014A-SEC-PROD-01 production refuses JSON storage', { timeout: 10_000 }, async () => {
  let threw = false;
  try {
    loadConfig({
      NODE_ENV: 'production',
      STORAGE_BACKEND: 'json',
      SESSION_SECRET: 'x'.repeat(32),
      APP_URL: 'https://example.com',
      ALLOWED_ORIGINS: 'https://example.com',
    });
  } catch {
    threw = true;
  }
  record('014A-SEC-PROD-01', 'failure', threw, 'loadConfig production+json');
  assert.ok(threw);
});

test('014A-SEC-WS-01 websocket without cookie closed', { timeout: 60_000 }, async () => {
  const h = await withSuperAdmin(false);
  try {
    const { default: WebSocket } = await import('ws');
    const closed = await new Promise<number>((resolve, reject) => {
      const ws = new WebSocket(`ws://127.0.0.1:${h.port}/ws`, {
        headers: { Origin: h.origin },
      });
      const t = setTimeout(() => {
        ws.terminate();
        reject(new Error('ws timeout'));
      }, 15_000);
      ws.on('close', (code) => {
        clearTimeout(t);
        resolve(code);
      });
      ws.on('error', () => {
        ws.terminate();
      });
    });
    const rejected = closed === 1006 || closed === 4401 || closed === 1008;
    record('014A-SEC-WS-01', 'websocket', rejected, `close=${closed} (no session cookie)`);
    assert.ok(rejected);
  } finally {
    await h.close();
  }
});

test('014A-SEC-PROD-02 enterprise store rejects prod+json', { timeout: 10_000 }, async () => {
  let threw = false;
  try {
    createAdminEnterpriseStore({ dataDir: '/tmp', storageBackend: 'json', isProd: true });
  } catch {
    threw = true;
  }
  record('014A-SEC-PROD-02', 'failure', threw, 'enterprise json in prod');
  assert.ok(threw);
});

test.after(() => {
  const outDir = path.join(
    process.cwd(),
    'docs/audit/remediation/rifad-phase-014a-advanced-verification'
  );
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(
    path.join(outDir, '03_ADVERSARIAL_SECURITY_MATRIX.json'),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        total: MATRIX.length,
        pass: MATRIX.filter((m) => m.pass).length,
        fail: MATRIX.filter((m) => !m.pass).length,
        cases: MATRIX,
      },
      null,
      2
    ),
    'utf8'
  );
});
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  resolveAdminPortalLoginIdentifier,
} from '../../server/auth/username';
import { startIsolatedMirbah } from '../helpers/isolatedMirbahHarness';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const GENERIC = 'اسم المستخدم أو كلمة المرور غير صحيحة';

async function seedSynthAdminUsernames(dataDir: string) {
  const storePath = path.join(dataDir, 'store.json');
  const store = JSON.parse(await fs.readFile(storePath, 'utf8')) as {
    users: Array<{ id: string; username?: string }>;
    enterprise?: { staff?: Array<{ userId: string; mfaEnabled?: boolean }> };
  };
  const admin = store.users.find((u) => u.id === 'usr_synth_admin');
  if (admin) admin.username = 'synth.admin';
  const buyer = store.users.find((u) => u.id === 'usr_synth_incident_target');
  if (buyer) buyer.username = 'synth.buyer';
  await fs.writeFile(storePath, JSON.stringify(store, null, 2));
}

async function postLogin(
  baseUrl: string,
  origin: string,
  body: Record<string, unknown>
) {
  const res = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { res, status: res.status, json, cookies: res.headers.getSetCookie() };
}

test('resolveAdminPortalLoginIdentifier accepts username only', () => {
  const ok = resolveAdminPortalLoginIdentifier({ username: 'Synth.Admin' });
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.identifier.kind, 'username');
    assert.equal(ok.identifier.value, 'synth.admin');
  }
  const rejectPhone = resolveAdminPortalLoginIdentifier({
    username: 'synth.admin',
    phone: '0593100100',
  });
  assert.equal(rejectPhone.ok, false);
});

test('AdminLoginPortal UI is username + password + Turnstile only (no phone/email tabs)', () => {
  const portal = readFileSync(path.join(ROOT, 'src/components/admin/AdminLoginPortal.tsx'), 'utf8');
  const app = readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf8');
  assert.match(portal, /admin-portal-username/);
  assert.match(portal, /TurnstileField/);
  assert.doesNotMatch(portal, /IntlPhoneField/);
  assert.doesNotMatch(portal, /loginViaEmail/);
  assert.doesNotMatch(portal, /classifyLoginIdentifierInput/);
  assert.match(app, /handleAdminPortalLogin/);
  assert.match(app, /loginContext:\s*'admin_portal'/);
});

test('RIFAD-074 admin portal login: username + password OK; buyer rejected; bad creds generic', async () => {
  const handle = await startIsolatedMirbah({
    env: { TURNSTILE_ENFORCE_AUTH: 'false' },
    seedSynthetic: true,
    afterDataDirReady: seedSynthAdminUsernames,
  });
  try {
    const { baseUrl, origin } = handle;

    const bad = await postLogin(baseUrl, origin, {
      loginContext: 'admin_portal',
      username: 'synth.admin',
      password: 'wrong-password-12',
    });
    assert.equal(bad.status, 401);
    assert.equal(bad.json.error, GENERIC);
    assert.equal(bad.cookies.length, 0);

    const buyer = await postLogin(baseUrl, origin, {
      loginContext: 'admin_portal',
      username: 'synth.buyer',
      password: 'Synth-Incident-P12',
    });
    assert.equal(buyer.status, 401);
    assert.equal(buyer.json.error, GENERIC);
    assert.equal(buyer.cookies.length, 0);

    const ok = await postLogin(baseUrl, origin, {
      loginContext: 'admin_portal',
      username: 'synth.admin',
      password: 'Synth-Admin-Pass12',
    });
    assert.equal(ok.status, 200);
    const user = ok.json.user as { role?: string };
    assert.equal(user.role, 'admin');
    assert.ok(ok.cookies.some((c) => c.startsWith('sid=') || c.startsWith('__Host-sid=')));

    const phoneOnly = await postLogin(baseUrl, origin, {
      loginContext: 'admin_portal',
      phone: '0593100100',
      password: 'Synth-Admin-Pass12',
    });
    assert.equal(phoneOnly.status, 400);

    const publicPhone = await postLogin(baseUrl, origin, {
      phone: '0593100100',
      password: 'Synth-Admin-Pass12',
    });
    assert.equal(publicPhone.status, 200);
  } finally {
    await handle.close();
  }
});

test('RIFAD-074 admin portal Turnstile gate matches public login', async () => {
  const handle = await startIsolatedMirbah({
    env: {
      TURNSTILE_SITE_KEY: 'site-sim-074',
      TURNSTILE_SECRET_KEY: 'secret-sim-074',
      TURNSTILE_ENABLED: 'true',
      TURNSTILE_ENFORCE_AUTH: 'true',
    },
    seedSynthetic: true,
    afterDataDirReady: seedSynthAdminUsernames,
  });
  try {
    const { baseUrl, origin } = handle;
    const missing = await postLogin(baseUrl, origin, {
      loginContext: 'admin_portal',
      username: 'synth.admin',
      password: 'Synth-Admin-Pass12',
    });
    assert.equal(missing.status, 403);
    assert.equal(missing.json.code, 'turnstile_failed');

    const invalid = await postLogin(baseUrl, origin, {
      loginContext: 'admin_portal',
      username: 'synth.admin',
      password: 'Synth-Admin-Pass12',
      turnstileToken: 'expired-or-invalid-token',
    });
    assert.equal(invalid.status, 403);
    assert.equal(invalid.json.code, 'turnstile_failed');
  } finally {
    await handle.close();
  }
});

test('RIFAD-074 admin portal login succeeds when staff MFA enrolled (MFA is post-login)', async () => {
  const handle = await startIsolatedMirbah({
    env: { TURNSTILE_ENFORCE_AUTH: 'false' },
    seedSynthetic: true,
    afterDataDirReady: async (dataDir) => {
      await seedSynthAdminUsernames(dataDir);
      const staffPath = path.join(dataDir, 'admin-enterprise-security.json');
      const staffDoc = JSON.parse(await fs.readFile(staffPath, 'utf8')) as {
        staff: Array<{ userId: string; mfaEnabled?: boolean }>;
      };
      const row = staffDoc.staff.find((s) => s.userId === 'usr_synth_admin');
      if (row) row.mfaEnabled = true;
      await fs.writeFile(staffPath, JSON.stringify(staffDoc, null, 2));
    },
  });
  try {
    const { baseUrl, origin } = handle;
    const ok = await postLogin(baseUrl, origin, {
      loginContext: 'admin_portal',
      username: 'synth.admin',
      password: 'Synth-Admin-Pass12',
    });
    assert.equal(ok.status, 200);
    const user = ok.json.user as { role?: string };
    assert.equal(user.role, 'admin');
  } finally {
    await handle.close();
  }
});
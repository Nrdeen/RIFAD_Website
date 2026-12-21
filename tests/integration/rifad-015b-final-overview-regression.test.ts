import assert from 'node:assert/strict';
import { test } from 'node:test';
import { startIsolatedMirbah } from '../helpers/isolatedMirbahHarness';
import { NEWSLETTER_POLICY_VERSION } from '../../server/newsletter/types';

async function adminSession(baseUrl: string, origin: string) {
  const login = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone: '0593100100', password: 'Synth-Admin-Pass12' }),
  });
  assert.equal(login.status, 200);
  const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
  const body = (await login.json()) as { csrfToken?: string };
  return { cookie, csrf: body.csrfToken || '' };
}

test('RIFAD-015B-FINAL admin newsletter overview never 500 with seeded subscribers', { timeout: 120_000 }, async () => {
  const handle = await startIsolatedMirbah({
    env: { MARKETING_EMAIL_PROVIDER: 'mock' },
    seedSynthetic: true,
    serveFrontend: false,
  });
  try {
    const { baseUrl, origin } = handle;
    for (let i = 0; i < 12; i++) {
      await fetch(`${baseUrl}/api/v1/newsletter`, {
        method: 'POST',
        headers: { Origin: origin, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: `ov-reg-${i}@example.com`,
          consent: true,
          policyVersion: NEWSLETTER_POLICY_VERSION,
        }),
      });
    }
    const { cookie } = await adminSession(baseUrl, origin);
    const res = await fetch(`${baseUrl}/api/v1/admin/newsletter/overview`, {
      headers: { Cookie: cookie },
    });
    assert.equal(res.status, 200, 'overview must not return HTTP 500');
    const json = await res.json();
    assert.ok(json.overview?.subscribers);
    assert.equal(typeof json.overview.subscribers.pending, 'number');
  } finally {
    await handle.close();
  }
});

test('RIFAD-015B-FINAL unauthorized overview returns 401', async () => {
  const handle = await startIsolatedMirbah({
    env: {},
    seedSynthetic: true,
    serveFrontend: false,
  });
  try {
    const res = await fetch(`${handle.baseUrl}/api/v1/admin/newsletter/overview`);
    assert.equal(res.status, 401);
  } finally {
    await handle.close();
  }
});
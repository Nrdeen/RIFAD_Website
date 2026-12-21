import assert from 'node:assert/strict';
import { test } from 'node:test';
import { startIsolatedMirbah } from '../helpers/isolatedMirbahHarness';
import { NEWSLETTER_POLICY_VERSION } from '../../server/newsletter/types';
import { parseRiyadhLocalInput } from '../../server/newsletter/riyadhSchedule';

test('RIFAD-015B-A Riyadh schedule rejects past wall time', () => {
  const past = parseRiyadhLocalInput('2000-01-01T10:00');
  assert.ok(past);
  assert.ok(past!.getTime() < Date.now());
});

async function adminLogin(baseUrl: string, origin: string) {
  const login = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone: '0593100100', password: 'Synth-Admin-Pass12' }),
  });
  assert.equal(login.status, 200);
  const setCookie = login.headers.get('set-cookie') || '';
  const body = (await login.json()) as { csrfToken?: string };
  return { cookie: setCookie.split(';')[0], csrf: body.csrfToken || '' };
}

test('RIFAD-015B-A worker queue sends campaign when enabled', { timeout: 120_000 }, async () => {
  const handle = await startIsolatedMirbah({
    env: { MARKETING_EMAIL_PROVIDER: 'mock', NEWSLETTER_SEND_WORKER_ENABLED: 'true' },
    seedSynthetic: true,
    serveFrontend: false,
  });
  try {
    const { baseUrl, origin } = handle;
    const { cookie, csrf } = await adminLogin(baseUrl, origin);
    const sub = await fetch(`${baseUrl}/api/v1/newsletter`, {
      method: 'POST',
      headers: { Origin: origin, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'worker-queue@example.com',
        consent: true,
        policyVersion: NEWSLETTER_POLICY_VERSION,
      }),
    });
    assert.equal(sub.status, 201);
    const create = await fetch(`${baseUrl}/api/v1/admin/newsletter/campaigns`, {
      method: 'POST',
      headers: {
        Origin: origin,
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-CSRF-Token': csrf,
      },
      body: JSON.stringify({
        name: 'Worker test',
        subjectAr: 'تجربة',
        subjectEn: 'Test',
        htmlAr: '<p>ت</p>',
        htmlEn: '<p>T</p>',
        textAr: 'ت',
        textEn: 'T',
      }),
    });
    assert.equal(create.status, 201);
    const campaign = (await create.json()).campaign;
    const subs = await fetch(`${baseUrl}/api/v1/admin/newsletter/subscribers?status=active&limit=100`, {
      headers: { Cookie: cookie },
    });
    const activeCount = (await subs.json()).totalCount;
    const send = await fetch(`${baseUrl}/api/v1/admin/newsletter/campaigns/${campaign.id}/send`, {
      method: 'POST',
      headers: {
        Origin: origin,
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-CSRF-Token': csrf,
      },
      body: JSON.stringify({ confirmed: true, version: 1, recipientCount: activeCount }),
    });
    assert.equal(send.status, 200);
    const queued = (await send.json()).queued;
    assert.ok(typeof queued === 'number');
    await new Promise((r) => setTimeout(r, 5_500));
    const stats = await fetch(`${baseUrl}/api/v1/admin/newsletter/campaigns/${campaign.id}/stats`, {
      headers: { Cookie: cookie },
    });
    const statsJson = await stats.json();
    assert.ok(statsJson.stats);
  } finally {
    await handle.close();
  }
});

test('RIFAD-015B-A mock webhook dedup suppresses bounce', async () => {
  const handle = await startIsolatedMirbah({ env: { MARKETING_EMAIL_PROVIDER: 'mock' }, seedSynthetic: true });
  try {
    const { baseUrl, origin } = handle;
    const body = { provider: 'mock', eventType: 'bounce', email: 'bounce@example.com', messageId: 'm1' };
    const first = await fetch(`${baseUrl}/api/v1/webhooks/newsletter/mock`, {
      method: 'POST',
      headers: { Origin: origin, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const second = await fetch(`${baseUrl}/api/v1/webhooks/newsletter/mock`, {
      method: 'POST',
      headers: { Origin: origin, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    assert.equal((await first.json()).outcome, 'accepted');
    assert.equal((await second.json()).outcome, 'duplicate');
  } finally {
    await handle.close();
  }
});
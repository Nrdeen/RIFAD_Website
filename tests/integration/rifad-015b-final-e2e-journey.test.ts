import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { startIsolatedMirbah } from '../helpers/isolatedMirbahHarness';
import { NEWSLETTER_POLICY_VERSION } from '../../server/newsletter/types';

test('RIFAD-015B-FINAL 13-step newsletter journey (API + mock transport)', { timeout: 180_000 }, async () => {
  const handle = await startIsolatedMirbah({
    env: {
      MARKETING_EMAIL_PROVIDER: 'mock',
      NEWSLETTER_SEND_WORKER_ENABLED: 'false',
    },
    seedSynthetic: true,
    serveFrontend: false,
  });
  try {
    const { baseUrl, origin, dataDir } = handle;
    // 1 policy
    const policy = await fetch(`${baseUrl}/api/v1/newsletter/policy`);
    assert.equal(policy.status, 200);
    // 2 subscribe no consent -> 400
    const noConsent = await fetch(`${baseUrl}/api/v1/newsletter`, {
      method: 'POST',
      headers: { Origin: origin, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'journey@example.com', consent: false, policyVersion: NEWSLETTER_POLICY_VERSION }),
    });
    assert.equal(noConsent.status, 400);
    // 3 subscribe ok
    const sub = await fetch(`${baseUrl}/api/v1/newsletter`, {
      method: 'POST',
      headers: { Origin: origin, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'journey@example.com', consent: true, policyVersion: NEWSLETTER_POLICY_VERSION }),
    });
    assert.equal(sub.status, 201);
    // 4 mock outbox
    const outbox = path.join(dataDir, 'mock-email-outbox');
    assert.ok(fs.readdirSync(outbox).some((f) => f.endsWith('.json')));
    // 5 confirm
    const msg = JSON.parse(fs.readFileSync(path.join(outbox, fs.readdirSync(outbox)[0]!), 'utf8'));
    const token = String(msg.html).match(/token=([^"&]+)/)?.[1];
    assert.ok(token);
    const confirm = await fetch(`${baseUrl}/api/v1/newsletter/confirm?token=${decodeURIComponent(token)}`);
    assert.equal((await confirm.json()).confirmed, true);
    // 6 admin login
    const login = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { Origin: origin, 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: '0593100100', password: 'Synth-Admin-Pass12' }),
    });
    const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
    const csrf = ((await login.json()) as { csrfToken?: string }).csrfToken || '';
    // 7 overview
    assert.equal((await fetch(`${baseUrl}/api/v1/admin/newsletter/overview`, { headers: { Cookie: cookie } })).status, 200);
    // 8 create campaign
    const camp = await fetch(`${baseUrl}/api/v1/admin/newsletter/campaigns`, {
      method: 'POST',
      headers: { Origin: origin, Cookie: cookie, 'X-CSRF-Token': csrf, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Journey',
        subjectAr: 'ت',
        subjectEn: 'T',
        htmlAr: '<p>ت</p>',
        htmlEn: '<p>T</p>',
        textAr: 'ت',
        textEn: 'T',
      }),
    });
    const campaign = (await camp.json()).campaign;
    // 9 recipient count
    const rc = await fetch(`${baseUrl}/api/v1/admin/newsletter/recipients/count`, { headers: { Cookie: cookie } });
    const activeCount = (await rc.json()).activeCount;
    // 10 send with confirm
    const send = await fetch(`${baseUrl}/api/v1/admin/newsletter/campaigns/${campaign.id}/send`, {
      method: 'POST',
      headers: { Origin: origin, Cookie: cookie, 'X-CSRF-Token': csrf, 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirmed: true, version: 1, recipientCount: activeCount }),
    });
    assert.equal(send.status, 200, JSON.stringify(await send.json().catch(() => ({}))));
  // 11 schedule past rejected — create second campaign
    const camp2 = (await (
      await fetch(`${baseUrl}/api/v1/admin/newsletter/campaigns`, {
        method: 'POST',
        headers: { Origin: origin, Cookie: cookie, 'X-CSRF-Token': csrf, 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'J2', subjectAr: 'a', subjectEn: 'b', htmlAr: '<p>a</p>', htmlEn: '<p>b</p>', textAr: 'a', textEn: 'b' }),
      })
    ).json()).campaign;
    const badSched = await fetch(`${baseUrl}/api/v1/admin/newsletter/campaigns/${camp2.id}/schedule`, {
      method: 'POST',
      headers: { Origin: origin, Cookie: cookie, 'X-CSRF-Token': csrf, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        confirmed: true,
        version: 1,
        recipientCount: activeCount,
        scheduledAtRiyadh: '2000-01-01T10:00',
      }),
    });
    assert.ok(badSched.status === 400 || badSched.status === 409, await badSched.text());
    // 12 unauth overview
    assert.equal((await fetch(`${baseUrl}/api/v1/admin/newsletter/overview`)).status, 401);
    // 13 webhook bounce
    const wh = await fetch(`${baseUrl}/api/v1/webhooks/newsletter/mock`, {
      method: 'POST',
      headers: { Origin: origin, 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider: 'mock', eventType: 'bounce', email: 'journey@example.com' }),
    });
    assert.equal((await wh.json()).outcome, 'accepted');
  } finally {
    await handle.close();
  }
});
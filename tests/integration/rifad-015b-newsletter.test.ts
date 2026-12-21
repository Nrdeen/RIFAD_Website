import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { startIsolatedMirbah } from '../helpers/isolatedMirbahHarness';
import { NEWSLETTER_POLICY_VERSION } from '../../server/newsletter/types';

async function postJson(
  baseUrl: string,
  origin: string,
  route: string,
  body: unknown,
  cookie?: string
) {
  const res = await fetch(`${baseUrl}${route}`, {
    method: 'POST',
    headers: {
      Origin: origin,
      'Content-Type': 'application/json',
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

async function getJson(baseUrl: string, route: string) {
  const res = await fetch(`${baseUrl}${route}`);
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

test('RIFAD-015B public subscribe requires consent and double opt-in mock email', async () => {
  const handle = await startIsolatedMirbah({
    env: { MARKETING_EMAIL_PROVIDER: 'mock' },
    seedSynthetic: true,
  });
  try {
    const { baseUrl, origin, dataDir } = handle;

    const noConsent = await postJson(baseUrl, origin, '/api/v1/newsletter', {
      email: 'subscriber@example.com',
      consent: false,
      policyVersion: NEWSLETTER_POLICY_VERSION,
    });
    assert.equal(noConsent.status, 400);

    const created = await postJson(baseUrl, origin, '/api/v1/newsletter', {
      email: 'subscriber@example.com',
      consent: true,
      policyVersion: NEWSLETTER_POLICY_VERSION,
      source: 'test',
    });
    assert.equal(created.status, 201);
    assert.equal(created.json.pendingConfirmation, true);

    const outbox = path.join(dataDir, 'mock-email-outbox');
    const files = fs.readdirSync(outbox).filter((f) => f.endsWith('.json'));
    assert.ok(files.length >= 1);
    const msg = JSON.parse(fs.readFileSync(path.join(outbox, files[0]!), 'utf8'));
    assert.match(msg.html, /newsletter\/confirm/);

    const dup = await postJson(baseUrl, origin, '/api/v1/newsletter', {
      email: 'subscriber@example.com',
      consent: true,
      policyVersion: NEWSLETTER_POLICY_VERSION,
    });
    assert.equal(dup.status, 200);
    assert.equal(dup.json.alreadySubscribed, true);

    const tokenMatch = String(msg.html).match(/token=([^"&]+)/);
    assert.ok(tokenMatch?.[1]);
    const confirmed = await getJson(
      baseUrl,
      `/api/v1/newsletter/confirm?token=${decodeURIComponent(tokenMatch![1])}`
    );
    assert.equal(confirmed.json.confirmed, true);

    const storePath = path.join(dataDir, 'newsletter-campaign-store.json');
    const storeAfter = JSON.parse(fs.readFileSync(storePath, 'utf8'));
    const active = storeAfter.subscribers.find(
      (s: { email: string }) => s.email === 'subscriber@example.com'
    );
    assert.equal(active.status, 'active');
    assert.ok(active.confirmedAt);

    const unsubUrl = String(msg.listUnsubscribeUrl || msg.html);
    const unsubMatch = unsubUrl.match(/token=([^"&]+)/);
    assert.ok(unsubMatch?.[1]);
    const unsubPreview = await getJson(
      baseUrl,
      `/api/v1/newsletter/unsubscribe?token=${decodeURIComponent(unsubMatch![1])}`
    );
    assert.equal(unsubPreview.status, 200);
    assert.equal(unsubPreview.json.unsubscribed, false);
    assert.notEqual(unsubPreview.json.tokenValid, undefined);
  const unsub = await postJson(baseUrl, origin, '/api/v1/newsletter/unsubscribe', {
    token: decodeURIComponent(unsubMatch![1]),
  });
    assert.equal(unsub.json.unsubscribed, true);

    const resub = await postJson(baseUrl, origin, '/api/v1/newsletter', {
      email: 'subscriber@example.com',
      consent: true,
      policyVersion: NEWSLETTER_POLICY_VERSION,
    });
    assert.equal(resub.status, 201);
    assert.equal(resub.json.pendingConfirmation, true);
  } finally {
    await handle.close();
  }
});

test('RIFAD-015B email transport fail-closed without mock provider', async () => {
  const handle = await startIsolatedMirbah({
    env: { MARKETING_EMAIL_PROVIDER: 'smtp-real-blocked' },
    seedSynthetic: true,
  });
  try {
    const { baseUrl, origin } = handle;
    const res = await postJson(baseUrl, origin, '/api/v1/newsletter', {
      email: 'fail@example.com',
      consent: true,
      policyVersion: NEWSLETTER_POLICY_VERSION,
    });
    assert.equal(res.status, 503);
    assert.equal(res.json.code, 'email_unavailable');
  } finally {
    await handle.close();
  }
});
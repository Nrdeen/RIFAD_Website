import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { startIsolatedMirbah } from '../helpers/isolatedMirbahHarness';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

test('AdminLoginPortal includes Turnstile widget and token on login payload', () => {
  const src = readFileSync(path.join(ROOT, 'src/components/admin/AdminLoginPortal.tsx'), 'utf8');
  assert.match(src, /TurnstileField/);
  assert.match(src, /turnstileToken/);
  assert.match(src, /turnstile_failed/);
  assert.match(src, /integrations\/public/);
  assert.match(src, /admin-portal-username/);
  assert.doesNotMatch(src, /IntlPhoneField/);
});

test('RIFAD-073 admin login uses same auth Turnstile gate as public login', async () => {
  const handle = await startIsolatedMirbah({
    env: {
      TURNSTILE_SITE_KEY: 'site-sim-073',
      TURNSTILE_SECRET_KEY: 'secret-sim-073',
      TURNSTILE_ENABLED: 'true',
      TURNSTILE_ENFORCE_AUTH: 'true',
    },
    seedSynthetic: true,
  });
  try {
    const { baseUrl, origin } = handle;
    const missing = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { Origin: origin, 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'khaled.admin', password: 'wrong-pass-12' }),
    });
    const missingJson = (await missing.json()) as { code?: string };
    assert.equal(missing.status, 403);
    assert.equal(missingJson.code, 'turnstile_failed');

    const invalid = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { Origin: origin, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'khaled.admin',
        password: 'wrong-pass-12',
        turnstileToken: 'expired-or-invalid-token',
      }),
    });
    const invalidJson = (await invalid.json()) as { code?: string };
    assert.equal(invalid.status, 403);
    assert.equal(invalidJson.code, 'turnstile_failed');
  } finally {
    await handle.close();
  }
});
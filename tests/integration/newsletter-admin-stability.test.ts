import assert from 'node:assert/strict';
import { test } from 'node:test';
import { login } from '../helpers/cmsTestKit';
import { startIsolatedMirbah } from '../helpers/isolatedMirbahHarness';

test('newsletter admin APIs tolerate concurrent overview loads (no 5xx)', { timeout: 120_000 }, async () => {
  const handle = await startIsolatedMirbah();
  try {
    const session = await login(handle.baseUrl, { phone: '0593100100', password: 'Synth-Admin-Pass12' });
    const headers = { Cookie: session.cookie, Origin: handle.baseUrl };
    const paths = [
      '/api/v1/admin/newsletter/overview',
      '/api/v1/admin/newsletter/campaigns',
      '/api/v1/admin/newsletter/templates',
      '/api/v1/admin/newsletter/deliveries?limit=80',
      '/api/v1/admin/newsletter/recipients/count',
      '/api/v1/admin/newsletter/subscribers?limit=25&offset=0',
    ];
    const bursts = await Promise.all(
      Array.from({ length: 3 }, () =>
        Promise.all(
          paths.map((p) => fetch(`${handle.baseUrl}${p}`, { headers }).then((r) => ({ p, status: r.status })))
        )
      )
    );
    for (const batch of bursts) {
      for (const row of batch) {
        assert.ok(row.status < 500, `${row.p} -> ${row.status}`);
        assert.notEqual(row.status, 429);
      }
    }
  } finally {
    await handle.close();
  }
});

test('buyer blocked from newsletter admin overview', { timeout: 120_000 }, async () => {
  const handle = await startIsolatedMirbah();
  try {
    const buyer = await login(handle.baseUrl, { phone: '0593100199', password: 'Synth-Incident-P12' });
    const res = await fetch(`${handle.baseUrl}/api/v1/admin/newsletter/overview`, {
      headers: { Cookie: buyer.cookie, Origin: handle.baseUrl },
    });
    assert.equal(res.status, 403);
  } finally {
    await handle.close();
  }
});
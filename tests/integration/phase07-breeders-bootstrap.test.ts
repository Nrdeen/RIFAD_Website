import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { startIsolatedMirbah } from '../helpers/isolatedMirbahHarness.ts';

describe('Phase 07 breeders bootstrap', () => {
  let isolated: Awaited<ReturnType<typeof startIsolatedMirbah>>;

  before(async () => {
    isolated = await startIsolatedMirbah({ serveFrontend: true });
  });

  after(async () => {
    await isolated.close();
  });

  test('bootstrap exposes sellers for breeders directory', async () => {
    const res = await fetch(`${isolated.baseUrl}/api/v1/bootstrap`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as { sellers?: Array<{ userId: string }> };
    assert.ok(Array.isArray(body.sellers));
    assert.ok(body.sellers.length >= 1, 'expected synthetic npromo seller');
  });

  test('GET /breeders serves SPA shell', async () => {
    const res = await fetch(`${isolated.baseUrl}/breeders`, {
      headers: { Accept: 'text/html' },
    });
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /id="root"/);
  });
});
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { freeLoopbackPort, startIsolatedMirbah } from '../helpers/isolatedMirbahHarness.ts';

describe('Crawler header is not authorization', () => {
  let isolated: Awaited<ReturnType<typeof startIsolatedMirbah>>;

  before(async () => {
    const port = await freeLoopbackPort();
    if (port === 3002) throw new Error('refuse 3002');
    isolated = await startIsolatedMirbah({ serveFrontend: false, env: { PORT: String(port) } });
  });

  after(async () => {
    await isolated.close();
  });

  test('X-Seo-Crawler does not bypass /api/v1/admin', async () => {
    const res = await fetch(`${isolated.baseUrl}/api/v1/admin/overview`, {
      headers: { 'X-Seo-Crawler': '1' },
    });
    assert.ok(res.status === 401 || res.status === 403);
  });

  test('legacy /listing/:id redirects to /listings/:id', async () => {
    const listings = await fetch(`${isolated.baseUrl}/api/v1/listings?limit=1`);
    const data = (await listings.json()) as { listings?: { id: string }[] };
    const id = data.listings?.[0]?.id;
    if (!id) return;
    const res = await fetch(`${isolated.baseUrl}/listing/${encodeURIComponent(id)}`, {
      redirect: 'manual',
    });
    assert.equal(res.status, 301);
    assert.match(res.headers.get('location') || '', /\/listings\//);
  });

  test('crawler shell omits phone patterns on published listing', async () => {
    const listings = await fetch(`${isolated.baseUrl}/api/v1/listings?limit=1`);
    const data = (await listings.json()) as { listings?: { id: string }[] };
    const id = data.listings?.[0]?.id;
    if (!id) return;
    const res = await fetch(`${isolated.baseUrl}/listings/${encodeURIComponent(id)}`, {
      headers: { 'X-Seo-Crawler': '1', Accept: 'text/html' },
    });
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.doesNotMatch(html, /05\d{8}/);
    assert.doesNotMatch(html, /password|csrf/i);
  });
});
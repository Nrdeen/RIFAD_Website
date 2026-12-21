import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { freeLoopbackPort, startIsolatedMirbah } from '../helpers/isolatedMirbahHarness.ts';

describe('RIFAD-010 SEO routes (isolated)', () => {
  let isolated: Awaited<ReturnType<typeof startIsolatedMirbah>>;
  let appUrl: string;

  before(async () => {
    const port = await freeLoopbackPort();
    if (port === 3002) throw new Error('refuse owner port 3002');
    appUrl = `http://127.0.0.1:${port}`;
    isolated = await startIsolatedMirbah({
      serveFrontend: false,
      env: {
        PORT: String(port),
        APP_URL: appUrl,
        ALLOWED_ORIGINS: appUrl,
      },
    });
  });

  after(async () => {
    await isolated.close();
  });

  test('GET /robots.txt returns disallow rules and sitemap line', async () => {
    const res = await fetch(`${isolated.baseUrl}/robots.txt`);
    assert.equal(res.status, 200);
    const body = await res.text();
    assert.match(body, /Disallow: \/api\//);
    assert.match(body, /Sitemap:/);
  });

  test('GET /sitemap.xml returns sitemap index when APP_URL set', async () => {
    const res = await fetch(`${isolated.baseUrl}/sitemap.xml`);
    assert.equal(res.status, 200);
    const body = await res.text();
    assert.match(body, /sitemapindex/);
    assert.match(body, /sitemap-static\.xml/);
  });

  test('crawler HTML shell via X-Seo-Crawler header', async () => {
    const listings = await fetch(`${isolated.baseUrl}/api/v1/listings?limit=1`);
    const data = (await listings.json()) as { listings?: { id: string }[] };
    const id = data.listings?.[0]?.id;
    if (!id) return;
    const res = await fetch(`${isolated.baseUrl}/listings/${encodeURIComponent(id)}`, {
      headers: { 'X-Seo-Crawler': '1', Accept: 'text/html' },
    });
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /<title>/);
    assert.match(html, /application\/ld\+json|عرض الإعلان/);
  });

  test('GET /api/v1/seo/public-config', async () => {
    const res = await fetch(`${isolated.baseUrl}/api/v1/seo/public-config`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as { publicOrigin: string; sitemapEnabled: boolean };
    assert.equal(body.publicOrigin, appUrl);
    assert.equal(body.sitemapEnabled, true);
  });
});
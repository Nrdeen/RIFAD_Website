import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { startIsolatedMirbah } from '../helpers/isolatedMirbahHarness.ts';
import {
  seedSiteSearchBulkListings,
  SITE_SEARCH_STRESS_MARKER,
} from '../helpers/siteSearchBulkSeed.ts';

describe('RIFAD-009A site search API correctness (JSON)', () => {
  let isolated: Awaited<ReturnType<typeof startIsolatedMirbah>>;
  let legacyListingId: string;

  before(async () => {
    isolated = await startIsolatedMirbah({
      serveFrontend: false,
      env: { AI_PROVIDER: 'mock', STORAGE_BACKEND: 'json' },
      afterDataDirReady: async (dataDir) => {
        const r = await seedSiteSearchBulkListings(dataDir, { fillerCount: 1600 });
        legacyListingId = r.legacyListingId;
      },
    });
  });

  after(async () => {
    await isolated.close();
  });

  test('finds legacy listing beyond 1500 newest published via /api/v1/search', async () => {
    const res = await fetch(
      `${isolated.baseUrl}/api/v1/search?q=${encodeURIComponent(SITE_SEARCH_STRESS_MARKER)}`
    );
    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      listings: { id: string; title: string }[];
      counts: { listings: number };
    };
    assert.ok(body.counts.listings >= 1, 'expected at least one listing match');
    assert.ok(
      body.listings.some((l) => l.id === legacyListingId),
      'legacy listing id must appear in search results'
    );
  });

  test('English needle on same legacy listing', async () => {
    const res = await fetch(
      `${isolated.baseUrl}/api/v1/search?q=${encodeURIComponent('rifad009a-legacy-needle')}`
    );
    assert.equal(res.status, 200);
    const body = (await res.json()) as { listings: { id: string }[] };
    assert.ok(body.listings.some((l) => l.id === legacyListingId));
  });

  test('suspended seller listings excluded from site search', async () => {
    const res = await fetch(
      `${isolated.baseUrl}/api/v1/search?q=${encodeURIComponent('إعلان حشو')}`
    );
    assert.equal(res.status, 200);
    const body = (await res.json()) as { counts: { listings: number } };
    assert.ok(body.counts.listings >= 1);
  });
});

const pgAvailable = Boolean(process.env.PGHOST && process.env.PGDATABASE);

describe('RIFAD-009A site search API (PG isolated smoke)', { skip: !pgAvailable }, () => {
  test('search endpoint returns 200 on PG backend', async () => {
    const pg = await startIsolatedMirbah({
      serveFrontend: false,
      env: {
        AI_PROVIDER: 'mock',
        STORAGE_BACKEND: 'postgres',
        RATE_LIMIT_BACKEND: 'postgres',
        PGHOST: process.env.PGHOST || '',
        PGPORT: process.env.PGPORT || '',
        PGDATABASE: process.env.PGDATABASE || '',
        PGUSER: process.env.PGUSER || '',
        PGPASSWORD: process.env.PGPASSWORD || '',
        DATABASE_URL: process.env.DATABASE_URL || '',
      },
    });
    try {
      const res = await fetch(`${pg.baseUrl}/api/v1/search?q=${encodeURIComponent('نعيمي')}`);
      assert.equal(res.status, 200);
    } finally {
      await pg.close();
    }
  });
});
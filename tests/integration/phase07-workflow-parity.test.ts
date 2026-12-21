import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { startIsolatedMirbah } from '../helpers/isolatedMirbahHarness.ts';

const pgAvailable = Boolean(process.env.PGHOST && process.env.PGDATABASE);

describe('Phase 07 workflow parity (JSON baseline)', () => {
  let json: Awaited<ReturnType<typeof startIsolatedMirbah>>;

  before(async () => {
    json = await startIsolatedMirbah({
      serveFrontend: false,
      env: { AI_ASSISTANT_ENABLED: 'true', AI_PROVIDER: 'mock' },
    });
  });

  after(async () => {
    await json.close();
  });

  test('health and listings search respond on JSON isolated', async () => {
    const health = await fetch(`${json.baseUrl}/api/v1/health`);
    assert.equal(health.status, 200);
    const listings = await fetch(`${json.baseUrl}/api/v1/listings?limit=5`);
    assert.equal(listings.status, 200);
    const body = (await listings.json()) as { listings?: unknown[] };
    assert.ok(Array.isArray(body.listings));
  });
});

describe('Phase 07 workflow parity (PG isolated)', { skip: !pgAvailable }, () => {
  test('health and listings search respond on PG isolated harness', async () => {
    const pg = await startIsolatedMirbah({
      serveFrontend: false,
      env: {
        AI_ASSISTANT_ENABLED: 'true',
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
      const health = await fetch(`${pg.baseUrl}/api/v1/health`);
      assert.equal(health.status, 200);
      const listings = await fetch(`${pg.baseUrl}/api/v1/listings?limit=5`);
      assert.equal(listings.status, 200);
    } finally {
      await pg.close();
    }
  });
});
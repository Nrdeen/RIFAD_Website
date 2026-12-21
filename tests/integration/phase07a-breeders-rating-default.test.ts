import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { loadStore } from '../../server/domain/marketplace.ts';
import { startIsolatedMirbah } from '../helpers/isolatedMirbahHarness.ts';

describe('Phase 07A breeders rating defaults', () => {
  test('loadStore assigns default rating when seller has no reviews', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'p07a-store-'));
    const storePath = path.join(dir, 'store.json');
    fs.writeFileSync(
      storePath,
      JSON.stringify({
        users: [],
        sellers: [
          {
            userId: 'usr_no_rating',
            displayName: 'بدون تقييم',
            city: 'الرياض',
            specialty: 'نعيمي',
            bio: 'اختبار',
            verificationStatus: 'Verified',
          },
        ],
        listings: [],
        credentials: [],
        categories: [],
        breeds: [],
        regions: [],
        sellerReviews: [],
      }),
      'utf8'
    );
    const store = loadStore({ dataDir: dir, storePath, uploadsDir: path.join(dir, 'uploads') });
    const row = store.sellers.find((s) => s.userId === 'usr_no_rating');
    assert.ok(row);
    assert.equal(row!.rating, 0);
    assert.equal(row!.ratingCount, 0);
    assert.equal(row!.totalSales, 0);
  });

  let isolated: Awaited<ReturnType<typeof startIsolatedMirbah>>;
  before(async () => {
    isolated = await startIsolatedMirbah({ serveFrontend: true });
  });
  after(async () => {
    await isolated.close();
  });

  test('GET /breeders returns SPA after synthetic seed', async () => {
    const res = await fetch(`${isolated.baseUrl}/breeders`, { headers: { Accept: 'text/html' } });
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /id="root"/);
  });
});
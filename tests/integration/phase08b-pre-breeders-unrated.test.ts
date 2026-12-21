import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, test } from 'node:test';
import { loadStore } from '../../server/domain/marketplace.ts';
import { startIsolatedMirbah } from '../helpers/isolatedMirbahHarness.ts';

describe('Phase 08B-PRE unrated breeder metrics', () => {
  test('loadStore keeps zero rating without reviews (JSON)', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'p08b-store-'));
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
  });

  test('bootstrap sellers API exposes unrated seller after synthetic seed', async () => {
    const isolated = await startIsolatedMirbah({ serveFrontend: true });
    try {
      const res = await fetch(`${isolated.baseUrl}/api/v1/bootstrap`);
      assert.equal(res.status, 200);
      const json = (await res.json()) as { sellers?: Array<{ rating: number; ratingCount: number }> };
      const unrated = (json.sellers || []).find((s) => (s.ratingCount ?? 0) === 0);
      assert.ok(unrated, 'expected at least one unrated seller in synthetic seed');
      assert.equal(unrated!.rating, 0);
    } finally {
      await isolated.close();
    }
  });
});
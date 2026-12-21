import assert from 'node:assert/strict';
import test from 'node:test';
import { listingMatchesSearchQuery } from '../../src/lib/listing-search';
import { buildListingNormalizedColumns } from '../../server/db/arabicSearch';
import { SITE_SEARCH_STRESS_MARKER } from '../helpers/siteSearchBulkSeed.ts';

test('buildListingNormalizedColumns includes legacy site-search stress marker', () => {
  const title = `طليان ${SITE_SEARCH_STRESS_MARKER} rifad009a-legacy-needle`;
  const { searchDoc } = buildListingNormalizedColumns(
    { id: 'lst_x', title, description: `وصف ${SITE_SEARCH_STRESS_MARKER}`, city: 'حائل', sex: 'ذكر' },
    { breedName: 'نعيمي', categoryName: 'الأغنام', regionName: 'منطقة الرياض' }
  );
  assert.match(searchDoc, /زخز009افريد|rifad009a-legacy-needle/i);
  assert.equal(
    listingMatchesSearchQuery(
      { id: 'lst_x', title, description: `وصف ${SITE_SEARCH_STRESS_MARKER}`, city: 'حائل', sex: 'ذكر' },
      SITE_SEARCH_STRESS_MARKER,
      { breeds: [{ id: 'b', name: 'نعيمي' }], categories: [{ id: 'c', name: 'الأغنام' }] }
    ),
    true
  );
});
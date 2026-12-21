import assert from 'node:assert/strict';
import test from 'node:test';
import { buildListingShareUrl, parseUrlToRoute } from '../../src/lib/router';

test('buildListingShareUrl uses canonical /listings/:id path', () => {
  assert.equal(buildListingShareUrl('lst_abc', 'https://ex.test'), 'https://ex.test/listings/lst_abc');
});

test('parseUrlToRoute accepts legacy /listing/:id', () => {
  const r = parseUrlToRoute('/listing/lst_old', '');
  assert.equal(r.page, 'detail');
  assert.equal(r.listingId, 'lst_old');
});
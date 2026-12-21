import assert from 'node:assert/strict';
import test from 'node:test';
import { buildSeoHeadFromRoute } from '../../src/lib/seo-head';
import { createRoute } from '../../src/lib/router';

test('buildSeoHeadFromRoute noindexes private dashboard', () => {
  const head = buildSeoHeadFromRoute(createRoute({ page: 'dashboard', dashboardTab: 'profile' }), 'ar');
  assert.match(head.robots || '', /noindex/);
});

test('buildSeoHeadFromRoute sets product json-ld for listing detail', () => {
  const head = buildSeoHeadFromRoute(
    createRoute({ page: 'detail', listingId: 'lst_x' }),
    'ar',
    { id: 'lst_x', title: 'جذعان نعيمي', priceAmount: 1200 }
  );
  assert.match(head.title, /جذعان نعيمي/);
  assert.equal(head.jsonLd?.['@type'], 'Product');
});
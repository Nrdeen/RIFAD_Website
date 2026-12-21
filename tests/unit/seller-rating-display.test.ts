import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { SellerProfile } from '../../src/types/marketplace.ts';
import {
  averageRatingAmongSellers,
  sellerAverageRating,
  sellerHasReviews,
  sellerNoReviewsLabel,
  sellerRatingSortKey,
  SELLER_NO_REVIEWS_AR,
  SELLER_NO_REVIEWS_EN,
} from '../../src/lib/seller-rating-display.ts';

const unrated: SellerProfile = {
  userId: 'u1',
  displayName: 'Test',
  city: 'Riyadh',
  regionId: 'reg_riyadh',
  specialty: 'نعيمي',
  bio: '',
  verificationStatus: 'Verified',
  rating: 0,
  ratingCount: 0,
  totalSales: 0,
  yearsExperience: 0,
};

const rated: SellerProfile = {
  ...unrated,
  userId: 'u2',
  rating: 4.2,
  ratingCount: 3,
};

describe('seller-rating-display', () => {
  test('unrated sellers have no average', () => {
    assert.equal(sellerHasReviews(unrated), false);
    assert.equal(sellerAverageRating(unrated), null);
    assert.equal(sellerRatingSortKey(unrated), -1);
  });

  test('rated sellers expose average', () => {
    assert.equal(sellerHasReviews(rated), true);
    assert.equal(sellerAverageRating(rated), 4.2);
  });

  test('copy strings', () => {
    assert.equal(sellerNoReviewsLabel(false), SELLER_NO_REVIEWS_AR);
    assert.equal(sellerNoReviewsLabel(true), SELLER_NO_REVIEWS_EN);
  });

  test('aggregate excludes unrated', () => {
    assert.equal(averageRatingAmongSellers([unrated]), null);
    assert.equal(averageRatingAmongSellers([unrated, rated]), '4.2');
  });
});
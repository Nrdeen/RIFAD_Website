import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculateCommissionAmount, evaluateSellerCommissionEligibility } from '../../src/lib/commission';
import { computeSaleCommissionOutcome } from '../../server/financial/commissionOutcome';
import {
  resolveSaleAmountSar,
  resolveSoldViaPlatform,
  SALE_AMOUNT_ANOMALY_SEVERE_RATIO,
} from '../../server/financial/saleCompletion';
import { RepositoryError } from '../../server/domain/marketplace';

test('resolveSaleAmountSar uses accepted offer per-head pricing for partial quantity', () => {
  const resolved = resolveSaleAmountSar({
    listingUnitPriceSar: 2000,
    soldQuantity: 2,
    sellerDeclaredAmount: 3600,
    acceptedOffer: { offeredPrice: 9000, quantity: 5 },
  });
  assert.equal(resolved.saleAmountSar, 3600);
  assert.equal(resolved.amountSource, 'accepted_offer');
});

test('resolveSaleAmountSar allows low declared amounts with optional admin anomaly note', () => {
  const resolved = resolveSaleAmountSar({
    listingUnitPriceSar: 30000,
    soldQuantity: 1,
    sellerDeclaredAmount: 1,
    acceptedOffer: null,
  });
  assert.equal(resolved.saleAmountSar, 1);
  assert.ok(resolved.amountReviewNote);
  assert.match(resolved.amountReviewNote!, /إشارة إدارية اختيارية/);
});

test('resolveSaleAmountSar rejects non-positive invalid amounts', () => {
  assert.throws(
    () =>
      resolveSaleAmountSar({
        listingUnitPriceSar: 0,
        soldQuantity: 1,
        sellerDeclaredAmount: undefined,
        acceptedOffer: null,
      }),
    (err: unknown) => err instanceof RepositoryError && err.code === 'sale_price_reference_missing'
  );
});

test('resolveSoldViaPlatform rejects outside-platform when offer accepted', () => {
  assert.throws(
    () =>
      resolveSoldViaPlatform({
        declaredSoldViaPlatform: false,
        acceptedOffer: { offeredPrice: 5000, quantity: 1 },
      }),
    (err: unknown) =>
      err instanceof RepositoryError && err.code === 'accepted_offer_requires_platform_sale'
  );
});

test('computeSaleCommissionOutcome applies 1% with roundCurrencySar semantics', () => {
  const settings = {
    commissionRatePercent: 1,
    promoEnabled: false,
    promoFreeDays: 30,
    promoFreeListingsCount: 2,
    featuredWeeklyPriceSar: 35,
    bankName: '',
    accountHolderName: '',
    iban: '',
    updatedAt: new Date(0).toISOString(),
  };
  const outcome = computeSaleCommissionOutcome({
    settings,
    priorPlatformSalesCount: 5,
    saleAmountSar: 1500.55,
    soldViaPlatform: true,
  });
  assert.equal(outcome.commissionAmountSar, calculateCommissionAmount(1500.55, 1));
  assert.equal(outcome.status, 'pending_payment');
});

test('promo exemption OR: days window beats free-listing counter in evaluateSellerCommissionEligibility', () => {
  const settings = {
    commissionRatePercent: 1,
    promoEnabled: true,
    promoFreeDays: 30,
    promoFreeListingsCount: 2,
    featuredWeeklyPriceSar: 35,
    bankName: '',
    accountHolderName: '',
    iban: '',
    updatedAt: new Date(0).toISOString(),
  };
  const withinWindow = evaluateSellerCommissionEligibility({
    settings,
    userCreatedAt: new Date().toISOString(),
    priorPlatformSalesCount: 10,
  });
  assert.equal(withinWindow.isExempt, true);
  assert.equal(withinWindow.reason, 'promo_days');

  const afterWindow = evaluateSellerCommissionEligibility({
    settings,
    userCreatedAt: new Date(Date.now() - 40 * 24 * 60 * 60 * 1000).toISOString(),
    priorPlatformSalesCount: 1,
  });
  assert.equal(afterWindow.isExempt, true);
  assert.equal(afterWindow.reason, 'promo_free_listings');
  assert.ok(SALE_AMOUNT_ANOMALY_SEVERE_RATIO > 0);
});

test('financial precision: 3333.33 SAR at 1% commissions to 33.33', () => {
  assert.equal(calculateCommissionAmount(3333.33, 1), 33.33);
  const settings = {
    commissionRatePercent: 1,
    promoEnabled: false,
    promoFreeDays: 30,
    promoFreeListingsCount: 2,
    featuredWeeklyPriceSar: 35,
    bankName: '',
    accountHolderName: '',
    iban: '',
    updatedAt: new Date(0).toISOString(),
  };
  const outcome = computeSaleCommissionOutcome({
    settings,
    priorPlatformSalesCount: 0,
    saleAmountSar: 3333.33,
    soldViaPlatform: true,
  });
  assert.equal(outcome.commissionAmountSar, 33.33);
});
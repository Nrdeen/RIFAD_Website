import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  createCommissionSettingsVersion,
  materializeCommissionSettings,
} from '../../server/financial/commissionSettingsVersions';
import { createDefaultCommissionSettings } from '../../src/lib/commission';
import {
  assertAnalyticsTier,
  assertCanPublishListing,
  assertFeaturedCreditAvailable,
  DEFAULT_SUBSCRIPTION_PLANS,
} from '../../server/financial/subscriptionPlans';

describe('commission settings versions', () => {
  it('materializes future scheduled version only when effectiveAt passes', () => {
    const base = createDefaultCommissionSettings('2020-01-01T00:00:00.000Z');
    const future = createCommissionSettingsVersion({
      settings: { ...base, commissionRatePercent: 2, updatedAt: '2099-06-01T00:00:00.000Z' },
      effectiveAt: '2099-06-01T00:00:00.000Z',
      createdByUserId: 'u1',
    });
    const pending = materializeCommissionSettings(base, [future], new Date('2026-01-01T00:00:00.000Z'));
    assert.equal(pending.settings.commissionRatePercent, 1);
    assert.equal(pending.versions.length, 1);
  });

  it('does not recalc historical records — only changes active settings snapshot', () => {
    const base = createDefaultCommissionSettings('2020-01-01T00:00:00.000Z');
    const past = createCommissionSettingsVersion({
      settings: { ...base, commissionRatePercent: 1.5, updatedAt: '2025-01-01T00:00:00.000Z' },
      effectiveAt: '2025-01-01T00:00:00.000Z',
      createdByUserId: 'u1',
    });
    const applied = materializeCommissionSettings(base, [past], new Date('2026-01-01T00:00:00.000Z'));
    assert.equal(applied.settings.commissionRatePercent, 1.5);
    assert.equal(applied.versions.length, 0);
  });
});

describe('subscription analytics entitlements', () => {
  it('archived plan falls back to basic analytics tier', () => {
    const plans = DEFAULT_SUBSCRIPTION_PLANS.map((p) =>
      p.id === 'breeder_plus' ? { ...p, archived: true } : { ...p }
    );
    const user = { subscriptionPlanId: 'breeder_plus' };
    assert.throws(() =>
      assertAnalyticsTier({ plans, user, required: 'advanced', isAdmin: false })
    );
    assert.doesNotThrow(() =>
      assertAnalyticsTier({ plans, user, required: 'basic', isAdmin: false })
    );
  });
});

describe('subscription featured entitlements', () => {
  it('blocks featured when plan has zero credits', () => {
    const user = { id: 'u1', subscriptionPlanId: 'basic' };
    assert.throws(() =>
      assertFeaturedCreditAvailable({
        plans: DEFAULT_SUBSCRIPTION_PLANS,
        user,
        usedThisMonth: 0,
        isAdmin: false,
      })
    );
  });
});

describe('subscription listing entitlements', () => {
  it('blocks publish when active listings meet plan cap', () => {
    const user = { id: 'u1', subscriptionPlanId: 'basic' };
    const listings = [
      { sellerId: 'u1', status: 'Published' },
      { sellerId: 'u1', status: 'Published' },
      { sellerId: 'u1', status: 'Published' },
    ];
    assert.throws(() =>
      assertCanPublishListing({
        plans: DEFAULT_SUBSCRIPTION_PLANS,
        user,
        listings,
        isAdmin: false,
        isDraft: false,
      })
    );
  });
});
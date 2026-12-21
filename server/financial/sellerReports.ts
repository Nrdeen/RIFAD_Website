import {
  buildAnalyticsSeriesFromListings,
  buildCategoryBreakdown,
} from '../../src/components/accountCenter/lib/analyticsFromListings';
import type { Listing } from '../../src/types/marketplace';
import {
  assertAnalyticsTier,
  effectiveSubscriptionPlanForUser,
  type SubscriptionPlanRecord,
} from './subscriptionPlans';

export type SellerHalaliReportPayload = {
  series: ReturnType<typeof buildAnalyticsSeriesFromListings>;
  analyticsTier: SubscriptionPlanRecord['analyticsTier'];
};

export type SellerAnalyticsReportPayload = {
  series: Pick<
    ReturnType<typeof buildAnalyticsSeriesFromListings>,
    '30d' | '90d' | '12m'
  >;
  categoryBreakdown: ReturnType<typeof buildCategoryBreakdown>;
  analyticsTier: SubscriptionPlanRecord['analyticsTier'];
};

export function buildSellerHalaliReport(input: {
  listings: Listing[];
  plans: SubscriptionPlanRecord[];
  user: { subscriptionPlanId?: string | null };
  isAdmin: boolean;
}): SellerHalaliReportPayload {
  assertAnalyticsTier({
    plans: input.plans,
    user: input.user,
    required: 'basic',
    isAdmin: input.isAdmin,
  });
  const tier = input.isAdmin
    ? 'full'
    : effectiveSubscriptionPlanForUser(input.plans, input.user).analyticsTier;
  return {
    series: buildAnalyticsSeriesFromListings(input.listings),
    analyticsTier: tier,
  };
}

export function buildSellerAnalyticsReport(input: {
  listings: Listing[];
  plans: SubscriptionPlanRecord[];
  user: { subscriptionPlanId?: string | null };
  isAdmin: boolean;
  categoryNameById: Map<string, { ar: string; en: string }>;
}): SellerAnalyticsReportPayload {
  assertAnalyticsTier({
    plans: input.plans,
    user: input.user,
    required: 'advanced',
    isAdmin: input.isAdmin,
  });
  const full = buildAnalyticsSeriesFromListings(input.listings);
  return {
    series: { '30d': full['30d'], '90d': full['90d'], '12m': full['12m'] },
    categoryBreakdown: buildCategoryBreakdown(input.listings, input.categoryNameById),
    analyticsTier: 'advanced',
  };
}

export function mapSellerReportError(err: unknown): { status: number; code: string; required?: string } | null {
  if (!(err instanceof Error)) return null;
  if (err.message === 'subscription_analytics_tier') {
    return {
      status: 403,
      code: 'subscription_analytics_tier',
      required: (err as Error & { required?: string }).required,
    };
  }
  return null;
}
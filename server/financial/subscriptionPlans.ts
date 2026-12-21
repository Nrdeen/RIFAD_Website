import crypto from 'node:crypto';

export interface SubscriptionPlanRecord {
  id: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  monthlyPriceSar: number;
  annualPriceSar: number;
  annualDiscountPercent: number;
  sortOrder: number;
  recommended: boolean;
  archived: boolean;
  /** Numeric cap or null = unlimited */
  activeListingsLimit: number | null;
  featuredCreditsPerMonth: number;
  analyticsTier: 'basic' | 'advanced' | 'full';
  updatedAt: string;
}

export const DEFAULT_SUBSCRIPTION_PLANS: SubscriptionPlanRecord[] = [
  {
    id: 'basic',
    nameAr: 'الأساسية',
    nameEn: 'Basic',
    descriptionAr: 'للمشترين والبائعين الجدد',
    descriptionEn: 'For new buyers and sellers',
    monthlyPriceSar: 0,
    annualPriceSar: 0,
    annualDiscountPercent: 0,
    sortOrder: 10,
    recommended: false,
    archived: false,
    activeListingsLimit: 3,
    featuredCreditsPerMonth: 0,
    analyticsTier: 'basic',
    updatedAt: new Date(0).toISOString(),
  },
  {
    id: 'breeder_plus',
    nameAr: 'المربي بلس',
    nameEn: 'Breeder Plus',
    descriptionAr: 'للمربين النشطين',
    descriptionEn: 'For active breeders',
    monthlyPriceSar: 99,
    annualPriceSar: 990,
    annualDiscountPercent: 17,
    sortOrder: 20,
    recommended: true,
    archived: false,
    activeListingsLimit: 25,
    featuredCreditsPerMonth: 4,
    analyticsTier: 'advanced',
    updatedAt: new Date(0).toISOString(),
  },
  {
    id: 'enterprise',
    nameAr: 'المنشآت',
    nameEn: 'Enterprise',
    descriptionAr: 'للمزارع الكبرى والوسطاء',
    descriptionEn: 'For large farms and brokers',
    monthlyPriceSar: 299,
    annualPriceSar: 2990,
    annualDiscountPercent: 17,
    sortOrder: 30,
    recommended: false,
    archived: false,
    activeListingsLimit: null,
    featuredCreditsPerMonth: 15,
    analyticsTier: 'full',
    updatedAt: new Date(0).toISOString(),
  },
];

export function normalizeSubscriptionPlans(
  raw: SubscriptionPlanRecord[] | undefined
): SubscriptionPlanRecord[] {
  if (!raw?.length) return DEFAULT_SUBSCRIPTION_PLANS.map((p) => ({ ...p }));
  const byId = new Map(DEFAULT_SUBSCRIPTION_PLANS.map((p) => [p.id, { ...p }]));
  for (const row of raw) {
    if (!row?.id) continue;
    byId.set(row.id, { ...byId.get(row.id), ...row, id: row.id });
  }
  return [...byId.values()].sort((a, b) => a.sortOrder - b.sortOrder);
}

export function activeSubscriptionPlans(plans: SubscriptionPlanRecord[]): SubscriptionPlanRecord[] {
  return plans.filter((p) => !p.archived);
}

export function resolveUserSubscriptionPlanId(user: { subscriptionPlanId?: string | null }): string {
  const id = typeof user.subscriptionPlanId === 'string' ? user.subscriptionPlanId.trim() : '';
  return id || 'basic';
}

export function findSubscriptionPlan(
  plans: SubscriptionPlanRecord[],
  planId: string
): SubscriptionPlanRecord | null {
  return plans.find((p) => p.id === planId) ?? null;
}

export function countPublishedListingsForSeller(
  listings: Array<{ sellerId: string; status: string }>,
  sellerId: string
): number {
  return listings.filter((l) => l.sellerId === sellerId && l.status === 'Published').length;
}

export function assertCanPublishListing(input: {
  plans: SubscriptionPlanRecord[];
  user: { id: string; subscriptionPlanId?: string | null };
  listings: Array<{ sellerId: string; status: string }>;
  isAdmin: boolean;
  isDraft: boolean;
}): void {
  if (input.isAdmin || input.isDraft) return;
  const planId = resolveUserSubscriptionPlanId(input.user);
  const plan = findSubscriptionPlan(input.plans, planId) ?? findSubscriptionPlan(input.plans, 'basic');
  if (!plan || plan.activeListingsLimit === null) return;
  const active = countPublishedListingsForSeller(input.listings, input.user.id);
  if (active >= plan.activeListingsLimit) {
    const err = new Error('subscription_listing_limit');
    (err as Error & { code: string; limit: number }).code = 'subscription_listing_limit';
    (err as Error & { limit: number }).limit = plan.activeListingsLimit;
    throw err;
  }
}

export function newPlanId(): string {
  return `plan_${crypto.randomUUID().slice(0, 8)}`;
}

export function usersReferencingPlan(users: Array<{ subscriptionPlanId?: string | null }>, planId: string): number {
  return users.filter((u) => resolveUserSubscriptionPlanId(u) === planId).length;
}

const ANALYTICS_RANK: Record<SubscriptionPlanRecord['analyticsTier'], number> = {
  basic: 0,
  advanced: 1,
  full: 2,
};

export function assertFeaturedCreditAvailable(input: {
  plans: SubscriptionPlanRecord[];
  user: { id: string; subscriptionPlanId?: string | null };
  usedThisMonth: number;
  isAdmin: boolean;
}): void {
  if (input.isAdmin) return;
  const plan =
    findSubscriptionPlan(input.plans, resolveUserSubscriptionPlanId(input.user)) ??
    findSubscriptionPlan(input.plans, 'basic');
  const cap = plan?.featuredCreditsPerMonth ?? 0;
  if (cap <= 0) {
    const err = new Error('subscription_featured_unavailable');
    throw err;
  }
  if (input.usedThisMonth >= cap) {
    const err = new Error('subscription_featured_limit');
    (err as Error & { limit: number }).limit = cap;
    throw err;
  }
}

export function effectiveSubscriptionPlanForUser(
  plans: SubscriptionPlanRecord[],
  user: { subscriptionPlanId?: string | null }
): SubscriptionPlanRecord {
  const planId = resolveUserSubscriptionPlanId(user);
  const plan = findSubscriptionPlan(plans, planId);
  if (plan && !plan.archived) return plan;
  return findSubscriptionPlan(plans, 'basic') ?? DEFAULT_SUBSCRIPTION_PLANS[0];
}

export function assertAnalyticsTier(input: {
  plans: SubscriptionPlanRecord[];
  user: { subscriptionPlanId?: string | null };
  required: SubscriptionPlanRecord['analyticsTier'];
  isAdmin: boolean;
}): void {
  if (input.isAdmin) return;
  const plan = effectiveSubscriptionPlanForUser(input.plans, input.user);
  const have = plan.analyticsTier ?? 'basic';
  if (ANALYTICS_RANK[have] < ANALYTICS_RANK[input.required]) {
    const err = new Error('subscription_analytics_tier');
    (err as Error & { required: string }).required = input.required;
    throw err;
  }
}

export function countFeaturedCreditsUsedThisMonthJson(
  records: Array<{ sellerId: string; kind: string; createdAt: string }>,
  sellerId: string,
  now = new Date()
): number {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  return records.filter((r) => {
    if (r.sellerId !== sellerId || r.kind !== 'featured_listing') return false;
    const t = new Date(r.createdAt).getTime();
    return t >= start.getTime() && t < end.getTime();
  }).length;
}
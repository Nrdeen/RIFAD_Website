import crypto from 'node:crypto';
import { asc, desc, eq, sql } from 'drizzle-orm';
import type { AppDatabase } from '../db/client';
import {
  commissionSettingsVersions,
  subscriptionPlanRevisions,
  subscriptionPlans,
  platformSettings,
  users,
} from '../db/schema';
import { RepositoryError } from '../domain/marketplace';
import type { CommissionSettings } from '../../src/lib/commission';
import {
  createCommissionSettingsVersion,
  materializeCommissionSettings,
  type CommissionSettingsVersion,
} from './commissionSettingsVersions';
import {
  DEFAULT_SUBSCRIPTION_PLANS,
  type SubscriptionPlanRecord,
  usersReferencingPlan,
} from './subscriptionPlans';

function mapPlanRow(row: typeof subscriptionPlans.$inferSelect): SubscriptionPlanRecord {
  return {
    id: row.id,
    nameAr: row.nameAr,
    nameEn: row.nameEn,
    descriptionAr: row.descriptionAr,
    descriptionEn: row.descriptionEn,
    monthlyPriceSar: Number(row.monthlyPriceSar),
    annualPriceSar: Number(row.annualPriceSar),
    annualDiscountPercent: row.annualDiscountPercent,
    sortOrder: row.sortOrder,
    recommended: row.recommended,
    archived: row.archived,
    activeListingsLimit: row.activeListingsLimit ?? null,
    featuredCreditsPerMonth: row.featuredCreditsPerMonth,
    analyticsTier: (row.analyticsTier as SubscriptionPlanRecord['analyticsTier']) || 'basic',
    updatedAt: row.updatedAt instanceof Date ? row.updatedAt.toISOString() : String(row.updatedAt),
  };
}

export async function ensureDefaultSubscriptionPlansPg(db: AppDatabase): Promise<void> {
  const existing = await db.select({ id: subscriptionPlans.id }).from(subscriptionPlans).limit(1);
  if (existing.length > 0) return;
  const now = new Date();
  for (const plan of DEFAULT_SUBSCRIPTION_PLANS) {
    await db.insert(subscriptionPlans).values({
      id: plan.id,
      nameAr: plan.nameAr,
      nameEn: plan.nameEn,
      descriptionAr: plan.descriptionAr,
      descriptionEn: plan.descriptionEn,
      monthlyPriceSar: String(plan.monthlyPriceSar),
      annualPriceSar: String(plan.annualPriceSar),
      annualDiscountPercent: plan.annualDiscountPercent,
      sortOrder: plan.sortOrder,
      recommended: plan.recommended,
      archived: plan.archived,
      activeListingsLimit: plan.activeListingsLimit,
      featuredCreditsPerMonth: plan.featuredCreditsPerMonth,
      analyticsTier: plan.analyticsTier,
      updatedAt: now,
    });
  }
}

export async function listSubscriptionPlansPg(
  db: AppDatabase,
  opts: { includeArchived?: boolean } = {}
): Promise<SubscriptionPlanRecord[]> {
  await ensureDefaultSubscriptionPlansPg(db);
  const rows = await db.select().from(subscriptionPlans).orderBy(asc(subscriptionPlans.sortOrder));
  const plans = rows.map(mapPlanRow);
  return opts.includeArchived ? plans : plans.filter((p) => !p.archived);
}

export async function upsertSubscriptionPlanPg(
  db: AppDatabase,
  plan: SubscriptionPlanRecord,
  actorUserId: string
): Promise<SubscriptionPlanRecord[]> {
  await ensureDefaultSubscriptionPlansPg(db);
  if (plan.archived) {
    const refs = await db
      .select({ id: users.id, subscriptionPlanId: users.subscriptionPlanId })
      .from(users);
    const inUse = usersReferencingPlan(
      refs.map((r) => ({ subscriptionPlanId: r.subscriptionPlanId })),
      plan.id
    );
    if (inUse > 0) {
      throw new RepositoryError(409, 'لا يمكن أرشفة خطة مرتبطة بمستخدمين نشطين', 'plan_in_use');
    }
  }
  const now = new Date();
  await db
    .insert(subscriptionPlans)
    .values({
      id: plan.id,
      nameAr: plan.nameAr,
      nameEn: plan.nameEn,
      descriptionAr: plan.descriptionAr,
      descriptionEn: plan.descriptionEn,
      monthlyPriceSar: String(plan.monthlyPriceSar),
      annualPriceSar: String(plan.annualPriceSar),
      annualDiscountPercent: plan.annualDiscountPercent,
      sortOrder: plan.sortOrder,
      recommended: plan.recommended,
      archived: plan.archived,
      activeListingsLimit: plan.activeListingsLimit,
      featuredCreditsPerMonth: plan.featuredCreditsPerMonth,
      analyticsTier: plan.analyticsTier,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: subscriptionPlans.id,
      set: {
        nameAr: plan.nameAr,
        nameEn: plan.nameEn,
        descriptionAr: plan.descriptionAr,
        descriptionEn: plan.descriptionEn,
        monthlyPriceSar: String(plan.monthlyPriceSar),
        annualPriceSar: String(plan.annualPriceSar),
        annualDiscountPercent: plan.annualDiscountPercent,
        sortOrder: plan.sortOrder,
        recommended: plan.recommended,
        archived: plan.archived,
        activeListingsLimit: plan.activeListingsLimit,
        featuredCreditsPerMonth: plan.featuredCreditsPerMonth,
        analyticsTier: plan.analyticsTier,
        updatedAt: now,
      },
    });
  await db.insert(subscriptionPlanRevisions).values({
    id: `spr_${crypto.randomUUID().slice(0, 12)}`,
    planId: plan.id,
    snapshot: plan as unknown as Record<string, unknown>,
    actorUserId,
    createdAt: now,
  });
  return listSubscriptionPlansPg(db, { includeArchived: true });
}

export async function listSubscriptionPlanRevisionsPg(db: AppDatabase, planId: string, limit = 20) {
  return db
    .select()
    .from(subscriptionPlanRevisions)
    .where(eq(subscriptionPlanRevisions.planId, planId))
    .orderBy(desc(subscriptionPlanRevisions.createdAt))
    .limit(limit);
}

export async function insertCommissionSettingsVersionPg(
  db: AppDatabase,
  version: CommissionSettingsVersion
): Promise<void> {
  await db.insert(commissionSettingsVersions).values({
    id: version.id,
    effectiveAt: new Date(version.effectiveAt),
    createdAt: new Date(version.createdAt),
    createdByUserId: version.createdByUserId,
    note: version.note,
    settings: version.settings as unknown as Record<string, unknown>,
  });
}

export async function listCommissionSettingsVersionsPg(
  db: AppDatabase,
  limit = 50
): Promise<CommissionSettingsVersion[]> {
  const rows = await db
    .select()
    .from(commissionSettingsVersions)
    .orderBy(desc(commissionSettingsVersions.effectiveAt))
    .limit(limit);
  return rows.map((r) => ({
    id: r.id,
    effectiveAt: toIso(r.effectiveAt)!,
    createdAt: toIso(r.createdAt)!,
    createdByUserId: r.createdByUserId,
    note: r.note,
    settings: r.settings as CommissionSettings,
  }));
}

function toIso(d: Date | null): string | null {
  return d ? d.toISOString() : null;
}

export async function materializeCommissionSettingsPg(
  db: AppDatabase,
  current: CommissionSettings
): Promise<CommissionSettings> {
  const rows = await listCommissionSettingsVersionsPg(db, 200);
  const { settings } = materializeCommissionSettings(current, rows);
  if (settings.updatedAt !== current.updatedAt) {
    await db
      .update(platformSettings)
      .set({
        commissionRatePercent: String(settings.commissionRatePercent),
        promoEnabled: settings.promoEnabled,
        promoFreeDays: settings.promoFreeDays,
        promoFreeListingsCount: settings.promoFreeListingsCount,
        featuredWeeklyPriceSar: String(settings.featuredWeeklyPriceSar),
        bankName: settings.bankName,
        accountHolderName: settings.accountHolderName,
        iban: settings.iban,
        updatedAt: new Date(settings.updatedAt),
      })
      .where(eq(platformSettings.id, 'default'));
  }
  return settings;
}

export async function countFeaturedCreditsUsedThisMonthPg(
  db: AppDatabase,
  sellerId: string
): Promise<number> {
  const start = new Date();
  start.setUTCDate(1);
  start.setUTCHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setUTCMonth(end.getUTCMonth() + 1);
  const res = await db.execute(sql`
    SELECT count(*)::int AS n FROM commission_records
    WHERE seller_id = ${sellerId}
      AND kind = 'featured_listing'
      AND created_at >= ${start}
      AND created_at < ${end}
  `);
  return Number((res.rows[0] as { n: number })?.n ?? 0);
}
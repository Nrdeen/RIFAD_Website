import { createAuditLogEntry } from '../admin';
import { RepositoryError } from '../domain/marketplace';
import {
  commissionSettingsPreview,
  createCommissionSettingsVersion,
  defaultCommissionSettingsVersions,
  materializeCommissionSettings,
  mergeCommissionSettingsPatch,
  normalizeEffectiveAt,
  type CommissionSettingsVersion,
} from '../financial/commissionSettingsVersions';
import {
  activeSubscriptionPlans,
  DEFAULT_SUBSCRIPTION_PLANS,
  findSubscriptionPlan,
  newPlanId,
  normalizeSubscriptionPlans,
  usersReferencingPlan,
  type SubscriptionPlanRecord,
} from '../financial/subscriptionPlans';
import {
  createDefaultCommissionSettings,
  isValidSaudiIban,
  normalizeSaudiIban,
  roundCurrencySar,
  type CommissionSettings,
} from '../../src/lib/commission';
import { validateOptionalText } from '../validation';

export function syncCommissionSettingsFromVersions(store: {
  commissionSettings: CommissionSettings;
  commissionSettingsVersions?: CommissionSettingsVersion[];
}): CommissionSettings {
  const defaults = createDefaultCommissionSettings();
  const base = { ...defaults, ...(store.commissionSettings || {}) };
  const versions =
    store.commissionSettingsVersions && store.commissionSettingsVersions.length > 0
      ? store.commissionSettingsVersions
      : defaultCommissionSettingsVersions();
  const { settings, versions: remaining } = materializeCommissionSettings(base, versions);
  store.commissionSettings = settings;
  store.commissionSettingsVersions = remaining;
  return settings;
}

export function validateCommissionPatch(body: Record<string, unknown>, current: CommissionSettings): CommissionSettings {
  const merged = mergeCommissionSettingsPatch(current, body);
  const commissionRatePercent = merged.commissionRatePercent;
  if (!Number.isFinite(commissionRatePercent) || commissionRatePercent < 0 || commissionRatePercent > 25) {
    throw new RepositoryError(400, 'نسبة العمولة يجب أن تكون بين 0% و 25%', 'invalid_rate');
  }
  if (merged.promoFreeDays < 0 || merged.promoFreeDays > 365) {
    throw new RepositoryError(400, 'أيام الإعفاء الترويجي يجب أن تكون بين 0 و 365 يوماً');
  }
  if (merged.promoFreeListingsCount < 0 || merged.promoFreeListingsCount > 100) {
    throw new RepositoryError(400, 'عدد البيعات المعفاة يجب أن يكون بين 0 و 100');
  }
  if (merged.featuredWeeklyPriceSar < 0 || merged.featuredWeeklyPriceSar > 5000) {
    throw new RepositoryError(400, 'رسوم تمييز الإعلان الأسبوعية يجب أن تكون بين 0 و 5000 ر.س');
  }
  const iban = normalizeSaudiIban(merged.iban);
  if (!isValidSaudiIban(iban)) {
    throw new RepositoryError(400, 'صيغة الآيبان السعودي غير صالحة', 'invalid_iban');
  }
  merged.bankName = validateOptionalText(merged.bankName, { label: 'bank', maxLength: 120, defaultValue: '' });
  merged.accountHolderName = validateOptionalText(merged.accountHolderName, {
    label: 'holder',
    maxLength: 160,
    defaultValue: '',
  });
  merged.iban = iban;
  merged.featuredWeeklyPriceSar = roundCurrencySar(merged.featuredWeeklyPriceSar);
  merged.commissionRatePercent = Math.round(commissionRatePercent * 100) / 100;
  merged.promoFreeDays = Math.trunc(merged.promoFreeDays);
  merged.promoFreeListingsCount = Math.trunc(merged.promoFreeListingsCount);
  return merged;
}

export function applyCommissionSettingsUpdate(input: {
  store: {
    commissionSettings: CommissionSettings;
    commissionSettingsVersions?: CommissionSettingsVersion[];
    auditLogs: unknown[];
  };
  currentUser: { id: string; name: string };
  body: Record<string, unknown>;
}): { settings: CommissionSettings; version: CommissionSettingsVersion; scheduled: boolean } {
  const current = syncCommissionSettingsFromVersions(input.store);
  const proposed = validateCommissionPatch(input.body, current);
  const hasExplicitEffective =
    typeof input.body.effectiveAt === 'string' && input.body.effectiveAt.trim().length > 0;
  const effectiveAt = hasExplicitEffective
    ? normalizeEffectiveAt(input.body.effectiveAt)
    : new Date(Date.now() - 1).toISOString();
  const scheduled =
    hasExplicitEffective && new Date(effectiveAt).getTime() > Date.now() + 1000;
  const version = createCommissionSettingsVersion({
    settings: proposed,
    effectiveAt,
    createdByUserId: input.currentUser.id,
    note: typeof input.body.note === 'string' ? input.body.note : '',
  });
  const priorVersions =
    input.store.commissionSettingsVersions && input.store.commissionSettingsVersions.length > 0
      ? input.store.commissionSettingsVersions
      : defaultCommissionSettingsVersions();
  input.store.commissionSettingsVersions = [...priorVersions, version];
  if (!scheduled) {
    input.store.commissionSettings = {
      ...proposed,
      updatedAt: new Date().toISOString(),
    };
  }
  const auditEntry = createAuditLogEntry({
    actorId: input.currentUser.id,
    actorName: input.currentUser.name,
    action: scheduled ? 'جدولة إعدادات العمولة' : 'تحديث إعدادات العمولة',
    targetType: 'commission',
    targetId: version.id,
    note: `effective ${effectiveAt}`,
  });
  input.store.auditLogs.unshift(auditEntry);
  return { settings: input.store.commissionSettings, version, scheduled };
}

export function listCommissionVersions(store: {
  commissionSettingsVersions?: CommissionSettingsVersion[];
}): CommissionSettingsVersion[] {
  return [...(store.commissionSettingsVersions || [])].sort(
    (a, b) => new Date(b.effectiveAt).getTime() - new Date(a.effectiveAt).getTime()
  );
}

export function previewCommissionSettingsChange(
  store: { commissionSettings: CommissionSettings; commissionSettingsVersions?: CommissionSettingsVersion[] },
  body: Record<string, unknown>
) {
  const current = syncCommissionSettingsFromVersions(store);
  const proposed = validateCommissionPatch(body, current);
  return commissionSettingsPreview(current, proposed);
}

export function getSubscriptionPlansStore(store: { subscriptionPlans?: SubscriptionPlanRecord[] }) {
  return normalizeSubscriptionPlans(store.subscriptionPlans);
}

export function saveSubscriptionPlansStore(
  store: { subscriptionPlans?: SubscriptionPlanRecord[] },
  plans: SubscriptionPlanRecord[]
) {
  store.subscriptionPlans = plans;
}

export function upsertSubscriptionPlan(
  store: { subscriptionPlans?: SubscriptionPlanRecord[]; users: Array<{ subscriptionPlanId?: string | null }> },
  plan: SubscriptionPlanRecord,
  opts: { allowArchiveDelete?: boolean }
): SubscriptionPlanRecord[] {
  const plans = getSubscriptionPlansStore(store);
  const idx = plans.findIndex((p) => p.id === plan.id);
  if (plan.archived && idx >= 0) {
    const inUse = usersReferencingPlan(store.users, plan.id);
    if (inUse > 0 && !opts.allowArchiveDelete) {
      throw new RepositoryError(409, 'لا يمكن أرشفة خطة مرتبطة بمستخدمين نشطين', 'plan_in_use');
    }
  }
  const next = [...plans];
  if (idx >= 0) next[idx] = { ...next[idx], ...plan, updatedAt: new Date().toISOString() };
  else next.push({ ...plan, id: plan.id || newPlanId(), updatedAt: new Date().toISOString() });
  saveSubscriptionPlansStore(store, next);
  return next;
}

export function publicSubscriptionPlans(store: { subscriptionPlans?: SubscriptionPlanRecord[] }) {
  return activeSubscriptionPlans(getSubscriptionPlansStore(store));
}
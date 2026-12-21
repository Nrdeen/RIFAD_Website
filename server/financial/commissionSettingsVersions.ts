import crypto from 'node:crypto';
import {
  createDefaultCommissionSettings,
  type CommissionSettings,
} from '../../src/lib/commission';

export interface CommissionSettingsVersion {
  id: string;
  effectiveAt: string;
  createdAt: string;
  createdByUserId: string;
  note: string;
  settings: CommissionSettings;
}

export function normalizeEffectiveAt(raw: unknown, fallback = new Date()): string {
  if (typeof raw === 'string' && raw.trim()) {
    const d = new Date(raw);
    if (!Number.isNaN(d.getTime())) return d.toISOString();
  }
  return fallback.toISOString();
}

export function mergeCommissionSettingsPatch(
  current: CommissionSettings,
  body: Record<string, unknown>
): CommissionSettings {
  const next = { ...current };
  if (body.commissionRatePercent !== undefined) {
    next.commissionRatePercent = Number(body.commissionRatePercent);
  }
  if (body.promoEnabled !== undefined) next.promoEnabled = Boolean(body.promoEnabled);
  if (body.promoFreeDays !== undefined) next.promoFreeDays = Math.trunc(Number(body.promoFreeDays));
  if (body.promoFreeListingsCount !== undefined) {
    next.promoFreeListingsCount = Math.trunc(Number(body.promoFreeListingsCount));
  }
  if (body.featuredWeeklyPriceSar !== undefined) {
    next.featuredWeeklyPriceSar = Number(body.featuredWeeklyPriceSar);
  }
  if (body.bankName !== undefined) next.bankName = String(body.bankName);
  if (body.accountHolderName !== undefined) next.accountHolderName = String(body.accountHolderName);
  if (body.iban !== undefined) next.iban = String(body.iban);
  return next;
}

/** Apply versions whose effectiveAt <= now; returns updated active settings + remaining versions. */
export function materializeCommissionSettings(
  active: CommissionSettings,
  versions: CommissionSettingsVersion[],
  now = new Date()
): { settings: CommissionSettings; versions: CommissionSettingsVersion[] } {
  const nowMs = now.getTime();
  const due = versions
    .filter((v) => new Date(v.effectiveAt).getTime() <= nowMs)
    .sort((a, b) => new Date(a.effectiveAt).getTime() - new Date(b.effectiveAt).getTime());
  if (due.length === 0) {
    return { settings: active, versions };
  }
  const last = due[due.length - 1]!;
  const remaining = versions.filter((v) => new Date(v.effectiveAt).getTime() > nowMs);
  return {
    settings: { ...last.settings, updatedAt: last.effectiveAt },
    versions: remaining,
  };
}

export function createCommissionSettingsVersion(input: {
  settings: CommissionSettings;
  effectiveAt: string;
  createdByUserId: string;
  note?: string;
}): CommissionSettingsVersion {
  return {
    id: `csv_${crypto.randomUUID().slice(0, 12)}`,
    effectiveAt: input.effectiveAt,
    createdAt: new Date().toISOString(),
    createdByUserId: input.createdByUserId,
    note: input.note?.trim() || '',
    settings: { ...input.settings, updatedAt: input.effectiveAt },
  };
}

export function commissionSettingsPreview(
  current: CommissionSettings,
  proposed: CommissionSettings
): { changedFields: string[]; current: CommissionSettings; proposed: CommissionSettings } {
  const keys: Array<keyof CommissionSettings> = [
    'commissionRatePercent',
    'promoEnabled',
    'promoFreeDays',
    'promoFreeListingsCount',
    'featuredWeeklyPriceSar',
    'bankName',
    'accountHolderName',
    'iban',
  ];
  const changedFields = keys.filter((k) => current[k] !== proposed[k]);
  return { changedFields, current, proposed };
}

export function defaultCommissionSettingsVersions(): CommissionSettingsVersion[] {
  const settings = createDefaultCommissionSettings(new Date(0).toISOString());
  return [
    createCommissionSettingsVersion({
      settings,
      effectiveAt: settings.updatedAt,
      createdByUserId: 'system',
      note: 'initial',
    }),
  ];
}
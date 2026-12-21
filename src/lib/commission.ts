export type CommissionRecordKind = 'sale_commission' | 'featured_listing';

export type CommissionRecordStatus =
  | 'exempt'
  | 'pending_payment'
  | 'pending_review'
  | 'approved'
  | 'rejected'
  | 'not_applicable';

export type CommissionExemptionReason =
  | 'none'
  | 'promo_days'
  | 'promo_free_listings'
  | 'not_sold_via_platform';

export interface CommissionSettings {
  commissionRatePercent: number;
  promoEnabled: boolean;
  promoFreeDays: number;
  promoFreeListingsCount: number;
  featuredWeeklyPriceSar: number;
  bankName: string;
  accountHolderName: string;
  iban: string;
  updatedAt: string;
}

export interface CommissionEligibility {
  isExempt: boolean;
  reason: 'none' | 'promo_days' | 'promo_free_listings';
  reasonLabel: string;
  remainingPromoDays: number;
  remainingFreeListings: number;
  priorPlatformSalesCount: number;
  effectiveRatePercent: number;
  promoEnabled: boolean;
}

export interface CommissionRecord {
  id: string;
  kind: CommissionRecordKind;
  listingId: string | null;
  listingTitle: string;
  sellerId: string;
  sellerName: string;
  soldViaPlatform: boolean;
  saleAmountSar: number;
  soldQuantity?: number | null;
  listingTotalQuantity?: number | null;
  isPartialSale?: boolean;
  ratePercent: number;
  commissionAmountSar: number;
  isExempt: boolean;
  exemptionReason: CommissionExemptionReason;
  status: CommissionRecordStatus;
  transferReference: string | null;
  payerName: string | null;
  transferAmountSar: number | null;
  transferNote: string | null;
  receiptMediaId?: string | null;
  receiptUrl?: string | null;
  receiptOriginalName?: string | null;
  receiptMimeType?: string | null;
  idempotencyKey?: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CommissionAdminSummary {
  totalApprovedSar: number;
  totalPendingReviewSar: number;
  totalDueSar: number;
  totalPlatformSalesCount: number;
  totalExemptSalesCount: number;
  pendingReviewCount: number;
  pendingPaymentCount: number;
  featuredRequestsPendingCount: number;
}

export interface SellerFinancialSummary {
  outstandingSar: number;
  outstandingCount: number;
  pendingReviewSar: number;
  pendingReviewCount: number;
  paidSar: number;
  paidCount: number;
  platformSalesSar: number;
  platformSalesCount: number;
  exemptCount: number;
}

export function createDefaultCommissionSettings(updatedAt?: string): CommissionSettings {
  return {
    commissionRatePercent: 1,
    promoEnabled: true,
    promoFreeDays: 30,
    promoFreeListingsCount: 2,
    featuredWeeklyPriceSar: 35,
    bankName: 'مصرف الراجحي',
    accountHolderName: 'منصة رِفاد لتجارة المواشي',
    iban: 'SA0080000000000000000000',
    updatedAt: updatedAt || new Date(0).toISOString(),
  };
}

export function roundCurrencySar(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.round(value * 100) / 100;
}

export function calculateCommissionAmount(saleAmountSar: number, ratePercent: number): number {
  if (!Number.isFinite(saleAmountSar) || saleAmountSar <= 0) return 0;
  if (!Number.isFinite(ratePercent) || ratePercent <= 0) return 0;
  return roundCurrencySar((saleAmountSar * ratePercent) / 100);
}

export function normalizeSaudiIban(raw: string): string {
  return (raw || '').replace(/\s+/g, '').toUpperCase();
}

export function isValidSaudiIban(raw: string): boolean {
  const clean = normalizeSaudiIban(raw);
  return /^SA[0-9A-Z]{22}$/.test(clean);
}

export function formatIbanSpaced(raw: string): string {
  const clean = normalizeSaudiIban(raw);
  return clean.replace(/(.{4})/g, '$1 ').trim();
}

export function evaluateSellerCommissionEligibility(input: {
  settings: CommissionSettings;
  userCreatedAt?: string | Date | null;
  priorPlatformSalesCount: number;
  nowMs?: number;
}): CommissionEligibility {
  const { settings, userCreatedAt, priorPlatformSalesCount } = input;
  const nowMs = input.nowMs ?? Date.now();
  const safePrior = Math.max(0, Math.trunc(priorPlatformSalesCount || 0));

  if (!settings.promoEnabled) {
    return {
      isExempt: false,
      reason: 'none',
      reasonLabel: `تطبق عمولة المنصة (${settings.commissionRatePercent}%) بعد إتمام البيع`,
      remainingPromoDays: 0,
      remainingFreeListings: 0,
      priorPlatformSalesCount: safePrior,
      effectiveRatePercent: settings.commissionRatePercent,
      promoEnabled: false,
    };
  }

  let remainingPromoDays = 0;
  if (settings.promoFreeDays > 0 && userCreatedAt) {
    const createdMs =
      userCreatedAt instanceof Date ? userCreatedAt.getTime() : Date.parse(userCreatedAt);
    if (Number.isFinite(createdMs)) {
      const elapsedDays = Math.floor(Math.max(0, nowMs - createdMs) / (24 * 60 * 60 * 1000));
      remainingPromoDays = Math.max(0, settings.promoFreeDays - elapsedDays);
    }
  }

  const remainingFreeListings = Math.max(0, settings.promoFreeListingsCount - safePrior);

  if (remainingPromoDays > 0) {
    return {
      isExempt: true,
      reason: 'promo_days',
      reasonLabel: `معفى من العمولة ضمن عرض الإطلاق (متبقٍ ${remainingPromoDays} يوم)`,
      remainingPromoDays,
      remainingFreeListings,
      priorPlatformSalesCount: safePrior,
      effectiveRatePercent: 0,
      promoEnabled: true,
    };
  }

  if (remainingFreeListings > 0) {
    return {
      isExempt: true,
      reason: 'promo_free_listings',
      reasonLabel: `معفى من العمولة ضمن البيعات المجانية الأولى (متبقٍ ${remainingFreeListings})`,
      remainingPromoDays: 0,
      remainingFreeListings,
      priorPlatformSalesCount: safePrior,
      effectiveRatePercent: 0,
      promoEnabled: true,
    };
  }

  return {
    isExempt: false,
    reason: 'none',
    reasonLabel: `تطبق عمولة المنصة (${settings.commissionRatePercent}%) بعد إتمام البيع`,
    remainingPromoDays: 0,
    remainingFreeListings: 0,
    priorPlatformSalesCount: safePrior,
    effectiveRatePercent: settings.commissionRatePercent,
    promoEnabled: true,
  };
}

export function buildCommissionAdminSummary(records: CommissionRecord[]): CommissionAdminSummary {
  let totalApprovedSar = 0;
  let totalPendingReviewSar = 0;
  let totalDueSar = 0;
  let totalPlatformSalesCount = 0;
  let totalExemptSalesCount = 0;
  let pendingReviewCount = 0;
  let pendingPaymentCount = 0;
  let featuredRequestsPendingCount = 0;

  for (const r of records) {
    const amt = Number(r.commissionAmountSar) || 0;
    if (r.kind === 'sale_commission' && r.soldViaPlatform) {
      totalPlatformSalesCount += 1;
    }
    if (r.status === 'exempt' || r.isExempt) {
      totalExemptSalesCount += 1;
    }
    if (r.status === 'approved') {
      totalApprovedSar += amt;
    } else if (r.status === 'pending_review') {
      totalPendingReviewSar += amt;
      pendingReviewCount += 1;
      if (r.kind === 'featured_listing') {
        featuredRequestsPendingCount += 1;
      }
    } else if (r.status === 'pending_payment' || r.status === 'rejected') {
      totalDueSar += amt;
      pendingPaymentCount += 1;
      if (r.kind === 'featured_listing' && r.status === 'pending_payment') {
        featuredRequestsPendingCount += 1;
      }
    }
  }

  return {
    totalApprovedSar: roundCurrencySar(totalApprovedSar),
    totalPendingReviewSar: roundCurrencySar(totalPendingReviewSar),
    totalDueSar: roundCurrencySar(totalDueSar),
    totalPlatformSalesCount,
    totalExemptSalesCount,
    pendingReviewCount,
    pendingPaymentCount,
    featuredRequestsPendingCount,
  };
}

export function buildSellerFinancialSummary(records: CommissionRecord[]): SellerFinancialSummary {
  let outstandingSar = 0;
  let outstandingCount = 0;
  let pendingReviewSar = 0;
  let pendingReviewCount = 0;
  let paidSar = 0;
  let paidCount = 0;
  let platformSalesSar = 0;
  let platformSalesCount = 0;
  let exemptCount = 0;

  for (const r of records) {
    const amt = Number(r.commissionAmountSar) || 0;
    const saleAmt = Number(r.saleAmountSar) || 0;
    if (r.kind === 'sale_commission' && r.soldViaPlatform) {
      platformSalesCount += 1;
      platformSalesSar += saleAmt;
    }
    if (r.status === 'exempt') {
      exemptCount += 1;
    } else if (r.status === 'pending_payment' || r.status === 'rejected') {
      outstandingSar += amt;
      outstandingCount += 1;
    } else if (r.status === 'pending_review') {
      pendingReviewSar += amt;
      pendingReviewCount += 1;
    } else if (r.status === 'approved') {
      paidSar += amt;
      paidCount += 1;
    }
  }

  return {
    outstandingSar: roundCurrencySar(outstandingSar),
    outstandingCount,
    pendingReviewSar: roundCurrencySar(pendingReviewSar),
    pendingReviewCount,
    paidSar: roundCurrencySar(paidSar),
    paidCount,
    platformSalesSar: roundCurrencySar(platformSalesSar),
    platformSalesCount,
    exemptCount,
  };
}

export function getCommissionStatusMeta(
  status: CommissionRecordStatus,
  lang: 'ar' | 'en' = 'ar'
): {
  label: string;
  badgeClass: string;
  cls: string;
  tone: 'emerald' | 'amber' | 'red' | 'slate';
} {
  switch (status) {
    case 'approved': {
      const badgeClass =
        'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60';
      return {
        label: lang === 'en' ? 'Approved' : 'معتمدة',
        badgeClass,
        cls: badgeClass,
        tone: 'emerald',
      };
    }
    case 'pending_review': {
      const badgeClass =
        'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60';
      return {
        label: lang === 'en' ? 'Under Review' : 'قيد المراجعة',
        badgeClass,
        cls: badgeClass,
        tone: 'amber',
      };
    }
    case 'pending_payment': {
      const badgeClass =
        'bg-orange-50 text-orange-800 border-orange-200 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-800/60';
      return {
        label: lang === 'en' ? 'Awaiting Payment' : 'بانتظار السداد',
        badgeClass,
        cls: badgeClass,
        tone: 'amber',
      };
    }
    case 'rejected': {
      const badgeClass =
        'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-800/60';
      return {
        label: lang === 'en' ? 'Rejected' : 'مرفوضة',
        badgeClass,
        cls: badgeClass,
        tone: 'red',
      };
    }
    case 'exempt': {
      const badgeClass =
        'bg-emerald-50/70 text-emerald-700 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-300 dark:border-emerald-800/50';
      return {
        label: lang === 'en' ? 'Exempt (Promo)' : 'معفاة (عرض الإطلاق)',
        badgeClass,
        cls: badgeClass,
        tone: 'emerald',
      };
    }
    case 'not_applicable':
    default: {
      const badgeClass =
        'bg-stone-100 text-stone-700 border-stone-200 dark:bg-stone-800/60 dark:text-stone-300 dark:border-stone-700';
      return {
        label: lang === 'en' ? 'Not Applicable' : 'غير خاضعة للعمولة',
        badgeClass,
        cls: badgeClass,
        tone: 'slate',
      };
    }
  }
}

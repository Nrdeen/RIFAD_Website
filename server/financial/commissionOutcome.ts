import {
  calculateCommissionAmount,
  evaluateSellerCommissionEligibility,
  type CommissionRecord,
  type CommissionSettings,
} from '../../src/lib/commission';

export interface SaleCommissionOutcome {
  ratePercent: number;
  commissionAmountSar: number;
  isExempt: boolean;
  exemptionReason: CommissionRecord['exemptionReason'];
  status: CommissionRecord['status'];
  eligibility: ReturnType<typeof evaluateSellerCommissionEligibility>;
}

/**
 * Single server path for 1% commission, promo exemption, and outside-platform NA status.
 */
export function computeSaleCommissionOutcome(input: {
  settings: CommissionSettings;
  userCreatedAt?: string | Date | null;
  priorPlatformSalesCount: number;
  saleAmountSar: number;
  soldViaPlatform: boolean;
  forcePendingReview?: boolean;
}): SaleCommissionOutcome {
  if (!input.soldViaPlatform) {
    return {
      ratePercent: 0,
      commissionAmountSar: 0,
      isExempt: false,
      exemptionReason: 'not_sold_via_platform',
      status: 'not_applicable',
      eligibility: evaluateSellerCommissionEligibility({
        settings: input.settings,
        userCreatedAt: input.userCreatedAt,
        priorPlatformSalesCount: input.priorPlatformSalesCount,
      }),
    };
  }

  const eligibility = evaluateSellerCommissionEligibility({
    settings: input.settings,
    userCreatedAt: input.userCreatedAt,
    priorPlatformSalesCount: input.priorPlatformSalesCount,
  });

  if (eligibility.isExempt) {
    return {
      ratePercent: 0,
      commissionAmountSar: 0,
      isExempt: true,
      exemptionReason: eligibility.reason,
      status: 'exempt',
      eligibility,
    };
  }

  const ratePercent = input.settings.commissionRatePercent;
  const commissionAmountSar = calculateCommissionAmount(input.saleAmountSar, ratePercent);
  let status: CommissionRecord['status'] =
    commissionAmountSar > 0 ? 'pending_payment' : 'exempt';

  if (input.forcePendingReview && commissionAmountSar > 0) {
    status = 'pending_review';
  }

  return {
    ratePercent,
    commissionAmountSar,
    isExempt: false,
    exemptionReason: 'none',
    status,
    eligibility,
  };
}
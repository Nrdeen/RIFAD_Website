import { roundCurrencySar } from '../../src/lib/commission';
import { RepositoryError } from '../domain/marketplace';

/**
 * Advisory ratios for optional admin anomaly notes only (non-blocking, not policy gates).
 * Phase 04A removed hard rejection and mandatory pending_review tied to these thresholds.
 */
export const SALE_AMOUNT_ANOMALY_SEVERE_RATIO = 0.5;
export const SALE_AMOUNT_ANOMALY_SOFT_RATIO = 0.85;

/** @deprecated Use SALE_AMOUNT_ANOMALY_SEVERE_RATIO — kept for test/doc references during 04A. */
export const SALE_AMOUNT_HARD_FLOOR_RATIO = SALE_AMOUNT_ANOMALY_SEVERE_RATIO;

/** @deprecated Use SALE_AMOUNT_ANOMALY_SOFT_RATIO. */
export const SALE_AMOUNT_REVIEW_FLOOR_RATIO = SALE_AMOUNT_ANOMALY_SOFT_RATIO;

export type SaleAmountSource = 'accepted_offer' | 'listing_price' | 'seller_declared';

export interface AcceptedOfferPricing {
  offeredPrice: number;
  quantity: number;
}

export interface ResolvedSaleAmount {
  saleAmountSar: number;
  amountSource: SaleAmountSource;
  pricingReferenceSar: number;
  /** Optional admin signal; does not block sale or force commission status. */
  amountReviewNote: string | null;
}

export function listingUnitPriceSar(listing: {
  priceAmount?: unknown;
  expectedPrice?: unknown;
}): number {
  const direct = Number(listing.priceAmount);
  if (Number.isFinite(direct) && direct > 0) return direct;
  const expected = Number(listing.expectedPrice);
  if (Number.isFinite(expected) && expected > 0) return expected;
  return 0;
}

export function pricingReferenceForSale(input: {
  listingUnitPriceSar: number;
  soldQuantity: number;
  acceptedOffer: AcceptedOfferPricing | null;
}): { referenceSar: number; source: SaleAmountSource } {
  const soldQty = Math.max(1, Math.trunc(input.soldQuantity || 1));
  if (input.acceptedOffer) {
    const offerQty = Math.max(1, Math.trunc(input.acceptedOffer.quantity || 1));
    const offerTotal = Number(input.acceptedOffer.offeredPrice);
    if (!Number.isFinite(offerTotal) || offerTotal <= 0) {
      throw new RepositoryError(409, 'سومة مقبولة بمبلغ غير صالح', 'invalid_accepted_offer_amount');
    }
    const perHead = offerTotal / offerQty;
    return {
      referenceSar: roundCurrencySar(perHead * soldQty),
      source: 'accepted_offer',
    };
  }
  const unit = input.listingUnitPriceSar;
  if (!Number.isFinite(unit) || unit <= 0) {
    throw new RepositoryError(
      400,
      'لا يمكن إتمام البيع عبر المنصة دون سعر إعلان أو سومة مقبولة',
      'sale_price_reference_missing'
    );
  }
  return {
    referenceSar: roundCurrencySar(unit * soldQty),
    source: 'listing_price',
  };
}

function optionalAmountAnomalyNote(
  saleAmountSar: number,
  referenceSar: number
): string | null {
  if (!(referenceSar > 0)) return null;
  if (saleAmountSar >= referenceSar * SALE_AMOUNT_ANOMALY_SOFT_RATIO) return null;
  const pct = Math.round((saleAmountSar / referenceSar) * 100);
  const severity =
    saleAmountSar < referenceSar * SALE_AMOUNT_ANOMALY_SEVERE_RATIO ? 'شديد' : 'ملحوظ';
  return (
    `إشارة إدارية اختيارية (${severity}): مبلغ البيع ${saleAmountSar} ر.س ≈ ${pct}% من المرجع ${referenceSar} ر.س — لا يمنع إتمام البيع`
  );
}

export function resolveSaleAmountSar(input: {
  listingUnitPriceSar: number;
  soldQuantity: number;
  sellerDeclaredAmount?: unknown;
  acceptedOffer: AcceptedOfferPricing | null;
}): ResolvedSaleAmount {
  const { referenceSar, source: refSource } = pricingReferenceForSale({
    listingUnitPriceSar: input.listingUnitPriceSar,
    soldQuantity: input.soldQuantity,
    acceptedOffer: input.acceptedOffer,
  });

  let declared: number | null = null;
  if (
    input.sellerDeclaredAmount !== undefined &&
    input.sellerDeclaredAmount !== null &&
    input.sellerDeclaredAmount !== ''
  ) {
    const n = Number(input.sellerDeclaredAmount);
    if (Number.isFinite(n) && n > 0) declared = roundCurrencySar(n);
  }

  const saleAmountSar =
    declared !== null ? declared : referenceSar > 0 ? referenceSar : 0;

  if (!Number.isFinite(saleAmountSar) || saleAmountSar <= 0) {
    throw new RepositoryError(400, 'مبلغ البيع الفعلي غير صالح', 'invalid_sale_amount');
  }

  const amountReviewNote = optionalAmountAnomalyNote(saleAmountSar, referenceSar);

  const amountSource: SaleAmountSource =
    declared !== null && declared !== referenceSar
      ? 'seller_declared'
      : refSource;

  return {
    saleAmountSar,
    amountSource,
    pricingReferenceSar: referenceSar,
    amountReviewNote,
  };
}

/**
 * Server-side sale channel: accepted on-platform offer implies a platform sale;
 * declaring "outside platform" with an accepted offer is rejected.
 */
export function resolveSoldViaPlatform(input: {
  declaredSoldViaPlatform: boolean;
  acceptedOffer: AcceptedOfferPricing | null;
}): boolean {
  if (input.acceptedOffer) {
    if (!input.declaredSoldViaPlatform) {
      throw new RepositoryError(
        400,
        'يوجد سومة مقبولة على هذا الإعلان؛ لا يمكن تسجيل البيع خارج المنصة',
        'accepted_offer_requires_platform_sale'
      );
    }
    return true;
  }
  return input.declaredSoldViaPlatform;
}

export function assertSaleStatusNotSetViaOwnerPatch(currentUser: { role?: string } | null, status: unknown): void {
  if (status === undefined || status === null || status === '') return;
  if (String(status) !== 'Sold') return;
  const role = String(currentUser?.role || '');
  if (role === 'admin') return;
  throw new RepositoryError(
    409,
    'إغلاق البيع يتم عبر «تسجيل بيع» لإصدار سجل العمولة وليس عبر تعديل الحالة مباشرة',
    'sale_completion_required'
  );
}
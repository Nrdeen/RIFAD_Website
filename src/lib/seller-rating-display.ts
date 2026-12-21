import type { SellerProfile } from '../types/marketplace';

export const SELLER_NO_REVIEWS_AR = 'لا توجد تقييمات بعد';
export const SELLER_NO_REVIEWS_EN = 'No reviews yet';

export function sellerReviewCount(seller: SellerProfile): number {
  const n = Number(seller.ratingCount);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

export function sellerHasReviews(seller: SellerProfile): boolean {
  return sellerReviewCount(seller) > 0;
}

/** Numeric average when reviews exist; otherwise null (never fabricate 5.0). */
export function sellerAverageRating(seller: SellerProfile): number | null {
  if (!sellerHasReviews(seller)) return null;
  const r = Number(seller.rating);
  return Number.isFinite(r) && r >= 0 ? r : null;
}

export function sellerStarFillPercent(seller: SellerProfile): number {
  const avg = sellerAverageRating(seller);
  if (avg === null) return 0;
  return Math.min(100, Math.max(0, (avg / 5) * 100));
}

export function sellerRatingSortKey(seller: SellerProfile): number {
  const avg = sellerAverageRating(seller);
  return avg === null ? -1 : avg;
}

export function sellerNoReviewsLabel(isEn: boolean): string {
  return isEn ? SELLER_NO_REVIEWS_EN : SELLER_NO_REVIEWS_AR;
}

export function averageRatingAmongSellers(sellers: SellerProfile[]): string | null {
  const rated = sellers.filter(sellerHasReviews);
  if (rated.length === 0) return null;
  const sum = rated.reduce((acc, s) => acc + (sellerAverageRating(s) ?? 0), 0);
  return (sum / rated.length).toFixed(1);
}
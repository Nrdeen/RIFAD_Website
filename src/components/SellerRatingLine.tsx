import type { SellerProfile } from '../types/marketplace';
import {
  sellerAverageRating,
  sellerHasReviews,
  sellerNoReviewsLabel,
  sellerStarFillPercent,
} from '../lib/seller-rating-display';

interface SellerRatingLineProps {
  seller: SellerProfile;
  isEn: boolean;
  className?: string;
  showNumeric?: boolean;
}

export function SellerRatingLine({
  seller,
  isEn,
  className = '',
  showNumeric = true,
}: SellerRatingLineProps) {
  const hasReviews = sellerHasReviews(seller);
  const avg = sellerAverageRating(seller);
  const starPct = sellerStarFillPercent(seller);
  const label = sellerNoReviewsLabel(isEn);

  return (
    <span className={`inline-flex flex-wrap items-center gap-1.5 text-xs ${className}`.trim()}>
      {hasReviews && showNumeric && avg !== null ? (
        <span className="font-bold text-[var(--color-gold-hover)] dark:text-[var(--color-gold)] tabular-nums">
          {avg.toFixed(1)}
        </span>
      ) : (
        <span className="font-semibold text-[var(--color-muted)]">{label}</span>
      )}
      <span
        className="relative inline-block text-xs leading-none tracking-wider text-[var(--color-border)] select-none"
        aria-hidden={!hasReviews}
      >
        ★★★★★
        {hasReviews ? (
          <span
            className="absolute inset-0 overflow-hidden text-[var(--color-gold)]"
            style={{ width: `${starPct}%` }}
          >
            ★★★★★
          </span>
        ) : null}
      </span>
      {!hasReviews ? (
        <span className="sr-only">{label}</span>
      ) : null}
    </span>
  );
}
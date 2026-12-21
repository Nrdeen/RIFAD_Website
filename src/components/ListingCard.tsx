import type { Breed, Category, Listing, Region, SellerProfile } from '../types/marketplace';
import { useI18n } from '../lib/i18n';
import { trBreedName, trCategoryName, trCityName, trRegionName } from '../lib/bilingual';
import { resolveListingStatusBadge } from '../lib/marketplace-helpers';
import { SafeImage } from './SafeImage';
import { isSellerVerified } from './VerifiedSellerBadge';

interface ListingCardProps {
  listing: Listing;
  category?: Category;
  breed?: Breed;
  subCategory?: Category;
  region?: Region;
  seller?: SellerProfile;
  isFavorite: boolean;
  isLiked?: boolean;
  currentUserId?: string | null;
  variant?: 'default' | 'showcase';
  onSelect: (listing: Listing) => void;
  onSelectSeller?: (sellerId: string) => void;
  onToggleFavorite: (listingId: string) => void;
  onToggleLike?: (listingId: string) => void;
}

function formatAgeLabel(ageMonths: number, isEn: boolean): string {
  if (isEn) return `${ageMonths} mo`;
  if (ageMonths === 1) return 'شهر واحد';
  if (ageMonths === 2) return 'شهران';
  if (ageMonths >= 3 && ageMonths <= 10) return `${ageMonths} أشهر`;
  return `${ageMonths} شهراً`;
}

export function ListingCard({
  listing,
  category,
  breed,
  region,
  seller,
  isFavorite,
  onSelect,
  onSelectSeller,
  onToggleFavorite,
}: ListingCardProps) {
  const { lang, isEn } = useI18n();
  const coverImage = listing.images[0]?.url || breed?.imageUrl;
  const viewsCount = listing.viewsCount ?? 0;
  const isOpenBid = Boolean(listing.allowPriceOffers || listing.isNegotiable);
  const highestBid =
    typeof listing.highestBid === 'number' && listing.highestBid > 0 ? listing.highestBid : 0;
  const hasAnyBids = highestBid > 0 || (listing.bidsCount ?? 0) > 0;
  const displayPrice = highestBid > 0 ? highestBid : listing.priceAmount;
  const isSold = listing.status === 'Sold';

  const categoryLabel = category
    ? trCategoryName(category.name, lang)
    : isEn
    ? 'Livestock'
    : 'مواشي';
  const breedLabel = breed ? trBreedName(breed.name, lang) : '';

  const cityText = trCityName(listing.city, lang);
  const regionText = trRegionName(region?.name, lang);
  const locationText =
    cityText && regionText && cityText !== regionText
      ? isEn
        ? `${cityText}, ${regionText}`
        : `${cityText}، ${regionText}`
      : cityText || regionText;

  const sellerName = seller?.displayName || (isEn ? 'Breeder' : 'مربٍّ');
  const sellerInitial = sellerName.trim().charAt(0) || (isEn ? 'B' : 'م');
  const sellerVerified = isSellerVerified(seller) || Boolean(seller?.verified);

  const statusBadge = resolveListingStatusBadge(listing, { lang });
  const showNonPublishedBadge =
    statusBadge &&
    (statusBadge.kind === 'sold' ||
      statusBadge.kind === 'pending' ||
      statusBadge.kind === 'rejected' ||
      statusBadge.kind === 'draft' ||
      statusBadge.kind === 'expired');
  const showFeaturedBadge = !showNonPublishedBadge && listing.isFeatured;

  const imageStatusLabel = isSold
    ? isEn
      ? 'Sold'
      : 'تم البيع'
    : showNonPublishedBadge && statusBadge
    ? statusBadge.label
    : isOpenBid
    ? hasAnyBids
      ? isEn
        ? 'Open Bid'
        : 'مفتوح للسوم'
      : isEn
      ? 'Start Bidding'
      : 'ابدأ السوم'
    : isEn
    ? 'Fixed Price'
    : 'سعر ثابت';

  const priceLabel = !isOpenBid
    ? isEn
      ? 'Fixed Price'
      : 'السعر المطلوب'
    : highestBid > 0
    ? isEn
      ? 'Highest Bid'
      : 'أعلى سوم'
    : isEn
    ? 'Indicative Price'
    : 'السعر الاسترشادي';

  const isNonHeadCategory =
    listing.categoryId === 'cat_feed' ||
    listing.categoryId === 'cat_supplies' ||
    listing.categoryId === 'cat_equipment' ||
    listing.categoryId === 'cat_services';
  const showPerHeadUnit =
    displayPrice > 0 &&
    !isNonHeadCategory &&
    (listing.quantity > 0 || listing.weightKg > 0 || listing.ageMonths > 0);

  return (
    <article
      onClick={() => onSelect(listing)}
      className={`ml-card ${showFeaturedBadge ? 'ml-card--featured' : ''} ${
        isSold ? 'ml-card--sold' : ''
      }`}
    >
      {/* 4:3 Image Header */}
      <div className="ml-card-img">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelect(listing);
          }}
          aria-label={
            isEn ? `View details for ${listing.title}` : `عرض تفاصيل ${listing.title}`
          }
          className="ml-card-img-btn focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#c19a4b]"
        >
          <SafeImage
            src={coverImage}
            alt={listing.title}
            width={640}
            height={480}
            loading="lazy"
            decoding="async"
            className={`ml-card-img-el ${isSold ? 'grayscale-[30%]' : ''}`}
          />
        </button>

        {/* Top-Start: Featured / Non-Published Status Pill */}
        {showFeaturedBadge && (
          <span className="ml-card-feat" data-status-badge="featured">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z" />
            </svg>
            <span>{isEn ? 'Featured' : 'إعلان مميز'}</span>
          </span>
        )}
        {showNonPublishedBadge && statusBadge && (
          <span
            data-status-badge={statusBadge.kind}
            className={`ml-card-feat ${
              statusBadge.kind === 'sold'
                ? 'ml-card-feat--sold'
                : statusBadge.kind === 'rejected'
                ? 'ml-card-feat--rejected'
                : 'ml-card-feat--muted'
            }`}
          >
            <span>{statusBadge.label}</span>
          </span>
        )}

        {/* Top-End: Circular Favorite Heart Button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(listing.id);
          }}
          aria-label={
            isFavorite
              ? isEn
                ? 'Remove from favorites'
                : 'إزالة من المفضلة'
              : isEn
              ? 'Save listing'
              : 'حفظ الإعلان'
          }
          aria-pressed={isFavorite}
          className="ml-card-heart"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0112 7.4a4.3 4.3 0 017.5 2.4C19.5 15.4 12 20 12 20z" />
          </svg>
        </button>

        {/* Bottom-Start: Dark Pill with Gold Dot */}
        <span className="ml-card-status">{imageStatusLabel}</span>

        {/* Bottom-End: Views Counter over Scrim */}
        <span
          className="ml-card-views"
          data-testid="listing-views-count"
          title={isEn ? `${viewsCount} views` : `${viewsCount} مشاهدة`}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z" />
            <circle cx="12" cy="12" r="2.8" />
          </svg>
          <span>
            {viewsCount.toLocaleString('en-US')} {isEn ? 'views' : 'مشاهدة'}
          </span>
        </span>
      </div>

      {/* Card Body */}
      <div className="ml-card-body">
        <div className="ml-card-kind">
          {breedLabel ? `${categoryLabel} · ${breedLabel}` : categoryLabel}
        </div>

        <h3 className="ml-card-title">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelect(listing);
            }}
            className="ml-card-title-btn"
          >
            {listing.title}
          </button>
        </h3>

        {locationText && (
          <div className="ml-card-loc">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 21s7-6.2 7-11a7 7 0 10-14 0c0 4.8 7 11 7 11z" />
              <circle cx="12" cy="10" r="2.5" />
            </svg>
            <span>{locationText}</span>
          </div>
        )}

        {/* Attribute Pills */}
        {(listing.ageMonths > 0 ||
          listing.weightKg > 0 ||
          listing.quantity > 0 ||
          listing.vaccinated) && (
          <div className="ml-card-pills">
            {listing.ageMonths > 0 && (
              <span className="ml-card-pill">{formatAgeLabel(listing.ageMonths, isEn)}</span>
            )}
            {listing.weightKg > 0 && (
              <span className="ml-card-pill">
                {listing.weightKg.toLocaleString('en-US')} {isEn ? 'kg' : 'كجم'}
              </span>
            )}
            {listing.quantity > 0 && (
              <span className="ml-card-pill">
                {listing.quantity.toLocaleString('en-US')} {isEn ? 'hd' : 'رأس'}
              </span>
            )}
            {listing.vaccinated && (
              <span className="ml-card-pill ml-card-pill--v">
                {isEn ? 'Vaccinated' : 'محصّن'}
              </span>
            )}
          </div>
        )}

        {/* Seller Row */}
        <div className="ml-card-sel">
          <div className="ml-card-av" aria-hidden="true">
            {sellerInitial}
          </div>
          {onSelectSeller && seller ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelectSeller(seller.userId);
              }}
              title={sellerName}
              className="ml-card-sel-name"
            >
              {sellerName}
            </button>
          ) : (
            <span title={sellerName} className="ml-card-sel-name">
              {sellerName}
            </span>
          )}
          {sellerVerified && (
            <svg
              className="ml-card-ok"
              viewBox="0 0 24 24"
              aria-label={isEn ? 'Verified breeder' : 'مربٍّ موثق'}
            >
              <path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z" />
              <path d="M9 12l2 2 4-4" />
            </svg>
          )}
        </div>

        {/* Footer: Price + CTA Button */}
        <div className="ml-card-foot">
          <div className="min-w-0">
            <div className="ml-card-lbl">{priceLabel}</div>
            {displayPrice > 0 ? (
              <div className="ml-card-price">
                <b>{Math.round(displayPrice).toLocaleString('en-US')}</b>
                <i>{isEn ? 'SAR' : 'ر.س'}</i>
                {showPerHeadUnit && <small>{isEn ? '/ head' : '/ للرأس'}</small>}
              </div>
            ) : (
              <div className="ml-card-price">
                <b>{isEn ? 'Open Bid' : 'على السوم'}</b>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelect(listing);
            }}
            className="ml-card-cta"
          >
            <span>{isEn ? 'Details' : 'التفاصيل'}</span>
            {isEn ? (
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M19 12H5M11 6l-6 6 6 6" />
              </svg>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}

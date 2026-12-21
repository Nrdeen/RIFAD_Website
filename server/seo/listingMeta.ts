import { BRAND } from '../../src/lib/brand';

/** Public listing fields only — no phone/email/PII. */
export function buildListingSeoDescription(listing: {
  title?: string;
  city?: string;
  breedName?: string;
  priceAmount?: number;
  quantity?: number;
}): string {
  const parts = [
    listing.title,
    listing.breedName,
    listing.city ? `في ${listing.city}` : '',
    listing.priceAmount != null ? `${listing.priceAmount} ر.س` : '',
    listing.quantity != null && listing.quantity > 1 ? `الكمية ${listing.quantity}` : '',
    BRAND.taglineAr,
  ].filter(Boolean);
  return parts.join(' · ').slice(0, 160);
}

export function buildListingProductJsonLd(
  publicOrigin: string,
  listing: {
    id: string;
    title: string;
    description?: string;
    city?: string;
    priceAmount?: number;
    currency?: string;
    imageUrl?: string | null;
    publishedAt?: string;
    updatedAt?: string;
  }
): Record<string, unknown> {
  const url = `${publicOrigin.replace(/\/$/, '')}/listings/${encodeURIComponent(listing.id)}`;
  const price = listing.priceAmount != null ? String(listing.priceAmount) : undefined;
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: listing.title,
    description: (listing.description || listing.title).slice(0, 500),
    url,
    ...(listing.imageUrl ? { image: listing.imageUrl.startsWith('http') ? listing.imageUrl : `${publicOrigin}${listing.imageUrl}` } : {}),
    ...(price
      ? {
          offers: {
            '@type': 'Offer',
            priceCurrency: listing.currency || 'SAR',
            price,
            availability: 'https://schema.org/InStock',
            url,
          },
        }
      : {}),
  };
}
import {
  expandSexSearchTerms,
  normalizeArabicSearchText,
} from '../../src/lib/listing-search';
import {
  trBreedName,
  trCategoryName,
  trCityName,
  trRegionName,
} from '../../src/lib/bilingual';

export interface SearchContextNames {
  breedName?: string;
  categoryName?: string;
  subCategoryName?: string;
  regionName?: string;
  sellerDisplayName?: string;
  sellerCity?: string;
  sellerSpecialty?: string;
  sellerVerified?: boolean;
}

/**
 * Computes the normalized city string and full search haystack stored on `listings`
 * so PostgreSQL LIKE/pg_trgm queries match in-memory `listingMatchesSearchQuery` 1:1.
 */
export function buildListingNormalizedColumns(
  listing: {
    id?: string;
    title: string;
    description?: string | null;
    city: string;
    sex?: string | null;
    vaccinated?: boolean;
    isNegotiable?: boolean;
    allowPriceOffers?: boolean;
    isFeatured?: boolean;
  },
  names: SearchContextNames = {}
): { cityNorm: string; searchDoc: string } {
  const cityNorm = normalizeArabicSearchText(
    [listing.city || '', trCityName(listing.city, 'en')].filter(Boolean).join(' ')
  );
  const searchDoc = normalizeArabicSearchText(
    [
      listing.id || '',
      listing.title,
      listing.description || '',
      listing.city,
      trCityName(listing.city, 'en'),
      listing.sex || '',
      expandSexSearchTerms(listing.sex),
      names.breedName || '',
      names.breedName ? trBreedName(names.breedName, 'en') : '',
      names.categoryName || '',
      names.categoryName ? trCategoryName(names.categoryName, 'en') : '',
      names.subCategoryName || '',
      names.subCategoryName ? trCategoryName(names.subCategoryName, 'en') : '',
      names.regionName || '',
      names.regionName ? trRegionName(names.regionName, 'en') : '',
      names.sellerDisplayName || '',
      names.sellerCity || '',
      names.sellerSpecialty || '',
      names.sellerVerified ? 'موثق verified' : '',
      listing.vaccinated ? 'محصن تطعيم بيطري vaccinated' : '',
      listing.isNegotiable ? 'قابل للتفاوض تفاوض negotiable' : '',
      listing.allowPriceOffers ? 'يقبل السوم سوم عروض مزاد offers' : '',
      listing.isFeatured ? 'مميز featured' : '',
    ]
      .filter(Boolean)
      .join(' ')
  );
  return { cityNorm, searchDoc };
}

export function tokenizeNormalizedQuery(rawQuery: string): string[] {
  const normalized = normalizeArabicSearchText(rawQuery || '');
  if (!normalized) return [];
  return normalized.split(' ').filter(Boolean);
}

export type ListingSortOption =
  | 'newest'
  | 'oldest'
  | 'price_asc'
  | 'price_desc'
  | 'most_liked'
  | 'most_viewed';

export type ListingAvailabilityOption = 'published' | 'all' | 'sold';

export interface DirectoryFilters {
  q: string;
  categoryId: string;
  subCategoryId: string;
  breedId: string;
  regionId: string;
  city: string;
  minPrice: string;
  maxPrice: string;
  minQty: string;
  maxQty: string;
  sex: string;
  verifiedOnly: boolean;
  vaccinatedOnly: boolean;
  negotiableOnly: boolean;
  acceptsOffersOnly: boolean;
  availability: ListingAvailabilityOption;
  sort: ListingSortOption;
}

export const DEFAULT_LISTINGS_PAGE_LIMIT = 24;

export const DEFAULT_DIRECTORY_FILTERS: DirectoryFilters = {
  q: '',
  categoryId: 'all',
  subCategoryId: 'all',
  breedId: 'all',
  regionId: 'all',
  city: '',
  minPrice: '',
  maxPrice: '',
  minQty: '',
  maxQty: '',
  sex: 'all',
  verifiedOnly: false,
  vaccinatedOnly: false,
  negotiableOnly: false,
  acceptsOffersOnly: false,
  availability: 'published',
  sort: 'newest',
};

export interface ValidatedListingQuery {
  status: string;
  sellerId: string;
  includeAllStatuses: boolean;
  availability: string;
  q: string;
  categoryId: string;
  subCategoryId: string;
  breedId: string;
  regionId: string;
  city: string;
  minPrice?: number;
  maxPrice?: number;
  minQty?: number;
  maxQty?: number;
  minAge?: number;
  maxAge?: number;
  sex: string;
  verifiedOnly: boolean;
  vaccinatedOnly: boolean;
  negotiableOnly: boolean;
  acceptsOffersOnly: boolean;
  sort: ListingSortOption;
  limit: number;
  offset: number;
}

import { trBreedName, trCategoryName, trCityName, trRegionName } from './bilingual';

const ARABIC_DIACRITICS_RE = /[\u064B-\u065F\u0670\u06D6-\u06ED]/g;
const ARABIC_TATWEEL_RE = /\u0640/g;
const ARABIC_INDIC_DIGITS_RE = /[\u0660-\u0669]/g;
const EXTENDED_ARABIC_DIGITS_RE = /[\u06F0-\u06F9]/g;
const NON_WORD_SEARCH_RE = /[^\p{L}\p{N}\s]+/gu;

export function normalizeArabicSearchText(input: string): string {
  if (!input || typeof input !== 'string') return '';
  return input
    .normalize('NFKC')
    .replace(ARABIC_INDIC_DIGITS_RE, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(EXTENDED_ARABIC_DIGITS_RE, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(ARABIC_DIACRITICS_RE, '')
    .replace(ARABIC_TATWEEL_RE, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .toLowerCase()
    .replace(NON_WORD_SEARCH_RE, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenVariantsForArabicSearch(token: string): string[] {
  if (!token) return [];
  const variants = [token];
  if (token.startsWith('ال') && token.length >= 5) {
    const stem = token.slice(2);
    if (stem && !variants.includes(stem)) {
      variants.push(stem);
    }
  }
  return variants;
}

export function matchesNormalizedToken(haystack: string, token: string): boolean {
  if (!token) return true;
  if (!haystack) return false;
  return tokenVariantsForArabicSearch(token).some((variant) => haystack.includes(variant));
}

export function expandSexSearchTerms(sex: string | undefined | null): string {
  const s = normalizeArabicSearchText(sex || '');
  if (!s) return '';
  if (s === 'ذكر' || s === 'male') return 'ذكر ذكور male طلي فحل خروف تيس ثور قعود';
  if (s === 'انثي' || s === 'female') return 'أنثى اناث female شاة نعجة عنز ماعز ناقة خلفه لقحة بقرة';
  if (s.includes('مختلط') || s === 'mixed') return 'قطيع مختلط مشكل mixed herd';
  return sex || '';
}

export function listingMatchesCity(listingCity: string | undefined | null, queryCity: string): boolean {
  const normQuery = normalizeArabicSearchText(queryCity);
  if (!normQuery) return true;
  const normListingCity = normalizeArabicSearchText(
    [listingCity || '', trCityName(listingCity, 'en')].filter(Boolean).join(' ')
  );
  return tokenVariantsForArabicSearch(normQuery).some((v) => normListingCity.includes(v));
}

export interface SearchableListingContext {
  breeds?: Array<{ id: string; name: string }>;
  categories?: Array<{ id: string; name: string }>;
  regions?: Array<{ id: string; name: string }>;
  sellers?: Array<{
    userId: string;
    displayName: string;
    city?: string;
    specialty?: string;
    verificationStatus?: string;
  }>;
}

export function listingMatchesSearchQuery(
  listing: {
    id?: string;
    title?: string;
    description?: string;
    city?: string;
    sex?: string;
    breedId?: string;
    categoryId?: string;
    subCategoryId?: string | null;
    regionId?: string;
    sellerId?: string;
    vaccinated?: boolean;
    isNegotiable?: boolean;
    allowPriceOffers?: boolean;
    isFeatured?: boolean;
  },
  rawQuery: string,
  context: SearchableListingContext = {}
): boolean {
  const normQuery = normalizeArabicSearchText(rawQuery);
  if (!normQuery) return true;

  const breedName = context.breeds?.find((b) => b.id === listing.breedId)?.name || '';
  const categoryName = context.categories?.find((c) => c.id === listing.categoryId)?.name || '';
  const subCategoryName = context.categories?.find((c) => c.id === listing.subCategoryId)?.name || '';
  const regionName = context.regions?.find((r) => r.id === listing.regionId)?.name || '';
  const seller = context.sellers?.find((s) => s.userId === listing.sellerId);

  const haystack = normalizeArabicSearchText(
    [
      listing.id,
      listing.title,
      listing.description,
      listing.city,
      trCityName(listing.city, 'en'),
      listing.sex,
      expandSexSearchTerms(listing.sex),
      breedName,
      breedName ? trBreedName(breedName, 'en') : '',
      categoryName,
      categoryName ? trCategoryName(categoryName, 'en') : '',
      subCategoryName,
      subCategoryName ? trCategoryName(subCategoryName, 'en') : '',
      regionName,
      regionName ? trRegionName(regionName, 'en') : '',
      seller?.displayName,
      seller?.city,
      seller?.specialty,
      seller?.verificationStatus === 'Verified' ? 'موثق verified' : '',
      listing.vaccinated ? 'محصن تطعيم بيطري vaccinated' : '',
      listing.isNegotiable ? 'قابل للتفاوض تفاوض negotiable' : '',
      listing.allowPriceOffers ? 'يقبل السوم سوم عروض مزاد offers' : '',
      listing.isFeatured ? 'مميز featured' : '',
    ]
      .filter(Boolean)
      .join(' ')
  );

  const tokens = normQuery.split(' ').filter(Boolean);
  return tokens.every((tok) => matchesNormalizedToken(haystack, tok));
}

export function sortListingsDeterministic<
  T extends {
    id: string;
    priceAmount?: number;
    likesCount?: number;
    viewsCount?: number;
    isFeatured?: boolean;
    publishedAt?: string | null;
    createdAt?: string;
  },
>(listings: T[], sort: ListingSortOption = 'newest'): T[] {
  const copy = [...listings];
  const timeOf = (l: T) => Date.parse(l.publishedAt || l.createdAt || '') || 0;

  copy.sort((a, b) => {
    if (sort === 'price_asc') {
      const diff = (Number(a.priceAmount) || 0) - (Number(b.priceAmount) || 0);
      if (diff !== 0) return diff;
    } else if (sort === 'price_desc') {
      const diff = (Number(b.priceAmount) || 0) - (Number(a.priceAmount) || 0);
      if (diff !== 0) return diff;
    } else if (sort === 'most_liked') {
      const diff = (Number(b.likesCount) || 0) - (Number(a.likesCount) || 0);
      if (diff !== 0) return diff;
    } else if (sort === 'most_viewed') {
      const diff = (Number(b.viewsCount) || 0) - (Number(a.viewsCount) || 0);
      if (diff !== 0) return diff;
    } else if (sort === 'oldest') {
      const diff = timeOf(a) - timeOf(b);
      if (diff !== 0) return diff;
      return String(a.id).localeCompare(String(b.id));
    }

    // Default / tie-breaker: featured first for newest, then newest timestamp, then ID
    if (sort === 'newest') {
      const featDiff = (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0);
      if (featDiff !== 0) return featDiff;
    }
    const timeDiff = timeOf(b) - timeOf(a);
    if (timeDiff !== 0) return timeDiff;
    return String(b.id).localeCompare(String(a.id));
  });
  return copy;
}

const VALID_SORTS = new Set<ListingSortOption>([
  'newest',
  'oldest',
  'price_asc',
  'price_desc',
  'most_liked',
  'most_viewed',
]);

function parseOptionalNumber(raw: unknown): number | undefined {
  if (raw === undefined || raw === null || raw === '') return undefined;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return undefined;
  return n;
}

function parseBoolFlag(raw: unknown): boolean {
  return raw === true || raw === 'true' || raw === '1';
}

export function validateAndParseListingQuery(
  rawQuery: Record<string, unknown>
): { ok: true; value: ValidatedListingQuery } | { ok: false; error: string; code?: string } {
  const status =
    typeof rawQuery.status === 'string' && rawQuery.status !== 'all' && rawQuery.status.trim()
      ? rawQuery.status.trim()
      : '';
  const sellerId = typeof rawQuery.sellerId === 'string' ? rawQuery.sellerId.trim() : '';
  const includeAllStatuses = parseBoolFlag(rawQuery.includeAllStatuses);
  const availability =
    typeof rawQuery.availability === 'string' ? rawQuery.availability.trim() : '';
  const q = typeof rawQuery.q === 'string' ? rawQuery.q.trim().slice(0, 120) : '';
  const categoryId = typeof rawQuery.categoryId === 'string' && rawQuery.categoryId !== 'all' ? rawQuery.categoryId.trim() : '';
  const subCategoryId =
    typeof rawQuery.subCategoryId === 'string' && rawQuery.subCategoryId !== 'all'
      ? rawQuery.subCategoryId.trim()
      : '';
  const breedId = typeof rawQuery.breedId === 'string' && rawQuery.breedId !== 'all' ? rawQuery.breedId.trim() : '';
  const regionId = typeof rawQuery.regionId === 'string' && rawQuery.regionId !== 'all' ? rawQuery.regionId.trim() : '';
  const city = typeof rawQuery.city === 'string' ? rawQuery.city.trim().slice(0, 80) : '';
  const sex = typeof rawQuery.sex === 'string' && rawQuery.sex !== 'all' ? rawQuery.sex.trim() : '';

  const minPrice = parseOptionalNumber(rawQuery.minPrice);
  const maxPrice = parseOptionalNumber(rawQuery.maxPrice);
  if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
    return {
      ok: false,
      error: 'الحد الأدنى للسعر يجب أن يكون أقل من أو يساوي الحد الأعلى',
      code: 'invalid_price_range',
    };
  }

  const minQty = parseOptionalNumber(rawQuery.minQty);
  const maxQty = parseOptionalNumber(rawQuery.maxQty);
  if (minQty !== undefined && maxQty !== undefined && minQty > maxQty) {
    return {
      ok: false,
      error: 'الحد الأدنى للكمية يجب أن يكون أقل من أو يساوي الحد الأعلى',
      code: 'invalid_quantity_range',
    };
  }

  const minAge = parseOptionalNumber(rawQuery.minAge);
  const maxAge = parseOptionalNumber(rawQuery.maxAge);
  if (minAge !== undefined && maxAge !== undefined && minAge > maxAge) {
    return {
      ok: false,
      error: 'الحد الأدنى للعمر يجب أن يكون أقل من أو يساوي الحد الأعلى',
      code: 'invalid_age_range',
    };
  }

  const sortRaw = typeof rawQuery.sort === 'string' ? (rawQuery.sort.trim() as ListingSortOption) : 'newest';
  const sort: ListingSortOption = VALID_SORTS.has(sortRaw) ? sortRaw : 'newest';

  const limitRaw = Number(rawQuery.limit);
  const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(100, Math.trunc(limitRaw)) : DEFAULT_LISTINGS_PAGE_LIMIT;
  const offsetRaw = Number(rawQuery.offset);
  const offset = Number.isFinite(offsetRaw) && offsetRaw >= 0 ? Math.trunc(offsetRaw) : 0;

  return {
    ok: true,
    value: {
      status,
      sellerId,
      includeAllStatuses,
      availability,
      q,
      categoryId,
      subCategoryId,
      breedId,
      regionId,
      city,
      minPrice,
      maxPrice,
      minQty,
      maxQty,
      minAge,
      maxAge,
      sex,
      verifiedOnly: parseBoolFlag(rawQuery.verifiedOnly),
      vaccinatedOnly: parseBoolFlag(rawQuery.vaccinatedOnly),
      negotiableOnly: parseBoolFlag(rawQuery.negotiableOnly),
      acceptsOffersOnly: parseBoolFlag(rawQuery.acceptsOffersOnly),
      sort,
      limit,
      offset,
    },
  };
}

export function normalizeDirectoryFilters(
  partial?: Partial<DirectoryFilters> | null
): DirectoryFilters {
  const src = partial || {};
  const sort = src.sort && VALID_SORTS.has(src.sort) ? src.sort : DEFAULT_DIRECTORY_FILTERS.sort;
  const availability: ListingAvailabilityOption =
    src.availability === 'all' || src.availability === 'sold' || src.availability === 'published'
      ? src.availability
      : DEFAULT_DIRECTORY_FILTERS.availability;

  return {
    q: typeof src.q === 'string' ? src.q : '',
    categoryId: typeof src.categoryId === 'string' && src.categoryId ? src.categoryId : 'all',
    subCategoryId: typeof src.subCategoryId === 'string' && src.subCategoryId ? src.subCategoryId : 'all',
    breedId: typeof src.breedId === 'string' && src.breedId ? src.breedId : 'all',
    regionId: typeof src.regionId === 'string' && src.regionId ? src.regionId : 'all',
    city: typeof src.city === 'string' ? src.city : '',
    minPrice: typeof src.minPrice === 'string' ? src.minPrice : '',
    maxPrice: typeof src.maxPrice === 'string' ? src.maxPrice : '',
    minQty: typeof src.minQty === 'string' ? src.minQty : '',
    maxQty: typeof src.maxQty === 'string' ? src.maxQty : '',
    sex: typeof src.sex === 'string' && src.sex ? src.sex : 'all',
    verifiedOnly: Boolean(src.verifiedOnly),
    vaccinatedOnly: Boolean(src.vaccinatedOnly),
    negotiableOnly: Boolean(src.negotiableOnly),
    acceptsOffersOnly: Boolean(src.acceptsOffersOnly),
    availability,
    sort,
  };
}

export function areDirectoryFiltersEqual(a: DirectoryFilters, b: DirectoryFilters): boolean {
  const na = normalizeDirectoryFilters(a);
  const nb = normalizeDirectoryFilters(b);
  return (
    na.q === nb.q &&
    na.categoryId === nb.categoryId &&
    na.subCategoryId === nb.subCategoryId &&
    na.breedId === nb.breedId &&
    na.regionId === nb.regionId &&
    na.city === nb.city &&
    na.minPrice === nb.minPrice &&
    na.maxPrice === nb.maxPrice &&
    na.minQty === nb.minQty &&
    na.maxQty === nb.maxQty &&
    na.sex === nb.sex &&
    na.verifiedOnly === nb.verifiedOnly &&
    na.vaccinatedOnly === nb.vaccinatedOnly &&
    na.negotiableOnly === nb.negotiableOnly &&
    na.acceptsOffersOnly === nb.acceptsOffersOnly &&
    na.availability === nb.availability &&
    na.sort === nb.sort
  );
}

export function parseDirectoryFiltersFromSearchParams(params: URLSearchParams): DirectoryFilters {
  const availabilityRaw = params.get('availability');
  const availability: ListingAvailabilityOption =
    availabilityRaw === 'all' || availabilityRaw === 'sold' ? availabilityRaw : 'published';
  const sortRaw = params.get('sort') as ListingSortOption | null;

  return normalizeDirectoryFilters({
    q: params.get('q') || '',
    categoryId: params.get('category') || params.get('categoryId') || 'all',
    subCategoryId: params.get('subCategory') || params.get('subCategoryId') || 'all',
    breedId: params.get('breed') || params.get('breedId') || 'all',
    regionId: params.get('region') || params.get('regionId') || 'all',
    city: params.get('city') || '',
    minPrice: params.get('minPrice') || '',
    maxPrice: params.get('maxPrice') || '',
    minQty: params.get('minQty') || '',
    maxQty: params.get('maxQty') || '',
    sex: params.get('sex') || 'all',
    verifiedOnly: params.get('verified') === '1' || params.get('verifiedOnly') === 'true',
    vaccinatedOnly: params.get('vaccinated') === '1' || params.get('vaccinatedOnly') === 'true',
    negotiableOnly: params.get('negotiable') === '1' || params.get('negotiableOnly') === 'true',
    acceptsOffersOnly: params.get('offers') === '1' || params.get('acceptsOffersOnly') === 'true',
    availability,
    sort: sortRaw && VALID_SORTS.has(sortRaw) ? sortRaw : 'newest',
  });
}

export function directoryFiltersToSearchParams(filters: DirectoryFilters): URLSearchParams {
  const norm = normalizeDirectoryFilters(filters);
  const params = new URLSearchParams();
  if (norm.q.trim()) params.set('q', norm.q.trim());
  if (norm.categoryId !== 'all') params.set('category', norm.categoryId);
  if (norm.subCategoryId !== 'all') params.set('subCategory', norm.subCategoryId);
  if (norm.breedId !== 'all') params.set('breed', norm.breedId);
  if (norm.regionId !== 'all') params.set('region', norm.regionId);
  if (norm.city.trim()) params.set('city', norm.city.trim());
  if (norm.minPrice.trim()) params.set('minPrice', norm.minPrice.trim());
  if (norm.maxPrice.trim()) params.set('maxPrice', norm.maxPrice.trim());
  if (norm.minQty.trim()) params.set('minQty', norm.minQty.trim());
  if (norm.maxQty.trim()) params.set('maxQty', norm.maxQty.trim());
  if (norm.sex !== 'all') params.set('sex', norm.sex);
  if (norm.verifiedOnly) params.set('verified', '1');
  if (norm.vaccinatedOnly) params.set('vaccinated', '1');
  if (norm.negotiableOnly) params.set('negotiable', '1');
  if (norm.acceptsOffersOnly) params.set('offers', '1');
  if (norm.availability !== 'published') params.set('availability', norm.availability);
  if (norm.sort !== 'newest') params.set('sort', norm.sort);
  return params;
}

export function countActiveDirectoryFilters(filters: DirectoryFilters): number {
  const f = normalizeDirectoryFilters(filters);
  let count = 0;
  if (f.q.trim()) count += 1;
  if (f.categoryId !== 'all') count += 1;
  if (f.subCategoryId !== 'all') count += 1;
  if (f.breedId !== 'all') count += 1;
  if (f.regionId !== 'all') count += 1;
  if (f.city.trim()) count += 1;
  if (f.minPrice.trim() || f.maxPrice.trim()) count += 1;
  if (f.minQty.trim() || f.maxQty.trim()) count += 1;
  if (f.sex !== 'all') count += 1;
  if (f.verifiedOnly) count += 1;
  if (f.vaccinatedOnly) count += 1;
  if (f.negotiableOnly) count += 1;
  if (f.acceptsOffersOnly) count += 1;
  if (f.availability !== 'published') count += 1;
  return count;
}

export function hasActiveDirectoryFilters(filters: DirectoryFilters): boolean {
  return countActiveDirectoryFilters(filters) > 0 || filters.sort !== 'newest';
}

export interface ActiveFilterChip {
  key: string;
  label: string;
  clearPatch: Partial<DirectoryFilters>;
  clear: () => DirectoryFilters;
}

export function buildActiveFilterChips(
  filters: DirectoryFilters,
  context: {
    categories?: Array<{ id: string; name: string }>;
    breeds?: Array<{ id: string; name: string }>;
    regions?: Array<{ id: string; name: string }>;
  } = {}
): ActiveFilterChip[] {
  const f = normalizeDirectoryFilters(filters);
  const chips: ActiveFilterChip[] = [];

  if (f.q.trim()) {
    const clearPatch: Partial<DirectoryFilters> = { q: '' };
    chips.push({
      key: 'q',
      label: `بحث: ${f.q.trim()}`,
      clearPatch,
      clear: () => ({ ...f, ...clearPatch }),
    });
  }
  if (f.categoryId !== 'all') {
    const name = context.categories?.find((c) => c.id === f.categoryId)?.name || f.categoryId;
    const clearPatch: Partial<DirectoryFilters> = { categoryId: 'all', subCategoryId: 'all' };
    chips.push({
      key: 'categoryId',
      label: `القسم: ${name}`,
      clearPatch,
      clear: () => ({ ...f, ...clearPatch }),
    });
  }
  if (f.subCategoryId !== 'all') {
    const name = context.categories?.find((c) => c.id === f.subCategoryId)?.name || f.subCategoryId;
    const clearPatch: Partial<DirectoryFilters> = { subCategoryId: 'all' };
    chips.push({
      key: 'subCategoryId',
      label: `التصنيف: ${name}`,
      clearPatch,
      clear: () => ({ ...f, ...clearPatch }),
    });
  }
  if (f.breedId !== 'all') {
    const name = context.breeds?.find((b) => b.id === f.breedId)?.name || f.breedId;
    const clearPatch: Partial<DirectoryFilters> = { breedId: 'all' };
    chips.push({
      key: 'breedId',
      label: `السلالة: ${name}`,
      clearPatch,
      clear: () => ({ ...f, ...clearPatch }),
    });
  }
  if (f.regionId !== 'all') {
    const name = context.regions?.find((r) => r.id === f.regionId)?.name || f.regionId;
    const clearPatch: Partial<DirectoryFilters> = { regionId: 'all' };
    chips.push({
      key: 'regionId',
      label: `المنطقة: ${name}`,
      clearPatch,
      clear: () => ({ ...f, ...clearPatch }),
    });
  }
  if (f.city.trim()) {
    const clearPatch: Partial<DirectoryFilters> = { city: '' };
    chips.push({
      key: 'city',
      label: `المدينة: ${f.city.trim()}`,
      clearPatch,
      clear: () => ({ ...f, ...clearPatch }),
    });
  }
  if (f.minPrice.trim() || f.maxPrice.trim()) {
    const clearPatch: Partial<DirectoryFilters> = { minPrice: '', maxPrice: '' };
    chips.push({
      key: 'price',
      label: `السعر: ${f.minPrice || '0'} – ${f.maxPrice || '∞'} ر.س`,
      clearPatch,
      clear: () => ({ ...f, ...clearPatch }),
    });
  }
  if (f.minQty.trim() || f.maxQty.trim()) {
    const clearPatch: Partial<DirectoryFilters> = { minQty: '', maxQty: '' };
    chips.push({
      key: 'qty',
      label: `الكمية: ${f.minQty || '1'} – ${f.maxQty || '∞'}`,
      clearPatch,
      clear: () => ({ ...f, ...clearPatch }),
    });
  }
  if (f.sex !== 'all') {
    const clearPatch: Partial<DirectoryFilters> = { sex: 'all' };
    chips.push({
      key: 'sex',
      label: `الجنس: ${f.sex}`,
      clearPatch,
      clear: () => ({ ...f, ...clearPatch }),
    });
  }
  if (f.verifiedOnly) {
    const clearPatch: Partial<DirectoryFilters> = { verifiedOnly: false };
    chips.push({
      key: 'verifiedOnly',
      label: 'مربّون موثّقون فقط',
      clearPatch,
      clear: () => ({ ...f, ...clearPatch }),
    });
  }
  if (f.vaccinatedOnly) {
    const clearPatch: Partial<DirectoryFilters> = { vaccinatedOnly: false };
    chips.push({
      key: 'vaccinatedOnly',
      label: 'محصّن بيطرياً',
      clearPatch,
      clear: () => ({ ...f, ...clearPatch }),
    });
  }
  if (f.negotiableOnly) {
    const clearPatch: Partial<DirectoryFilters> = { negotiableOnly: false };
    chips.push({
      key: 'negotiableOnly',
      label: 'قابل للتفاوض',
      clearPatch,
      clear: () => ({ ...f, ...clearPatch }),
    });
  }
  if (f.acceptsOffersOnly) {
    const clearPatch: Partial<DirectoryFilters> = { acceptsOffersOnly: false };
    chips.push({
      key: 'acceptsOffersOnly',
      label: 'يقبل السوم',
      clearPatch,
      clear: () => ({ ...f, ...clearPatch }),
    });
  }
  if (f.availability !== 'published') {
    const clearPatch: Partial<DirectoryFilters> = { availability: 'published' };
    chips.push({
      key: 'availability',
      label: f.availability === 'sold' ? 'المباعة فقط' : 'جميع الحالات',
      clearPatch,
      clear: () => ({ ...f, ...clearPatch }),
    });
  }

  return chips;
}

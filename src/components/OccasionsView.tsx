import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calculator,
  CheckCircle2,
  ChevronDown,
  Eye,
  Heart,
  LayoutGrid,
  List,
  MapPin,
  Plus,
  RotateCcw,
  Scale,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { Breed, Category, Listing, Region, SellerProfile } from '../types/marketplace';
import { trBreedName, trRegionName } from '../lib/bilingual';
import { formatPriceSar } from '../lib/format';
import { useI18n } from '../lib/i18n';
import {
  listingMatchesSearchQuery,
  sortListingsDeterministic,
  type DirectoryFilters,
} from '../lib/listing-search';
import {
  DEFAULT_OCCASION_SLUG,
  OCCASION_BY_SLUG,
  OCCASION_DEFINITIONS,
  scoreListingForOccasion,
  type OccasionSlug,
} from '../lib/occasions';
import type { PageView } from '../lib/router';
import { DynamicHeroBanner } from './DynamicHeroBanner';
import { ListingCard } from './ListingCard';
import { SafeImage } from './SafeImage';
import { isSellerVerified } from './VerifiedSellerBadge';

interface OccasionsViewProps {
  occasionSlug?: OccasionSlug | null;
  onChangeOccasion: (slug: OccasionSlug) => void;
  listings: Listing[];
  categories: Category[];
  breeds: Breed[];
  regions: Region[];
  sellers: SellerProfile[];
  favoriteIds: string[];
  likedListingIds: string[];
  currentUserId?: string | null;
  onSelectListing: (listing: Listing) => void;
  onSelectSeller?: (sellerId: string) => void;
  onToggleFavorite: (listingId: string) => void;
  onToggleLike?: (listingId: string) => void;
  onNavigate: (page: PageView, opts?: { listingFilters?: Partial<DirectoryFilters> }) => void;
}

type OccasionSortOption = 'recommended' | 'newest' | 'price_asc' | 'price_desc' | 'most_viewed';
type PriceBandFilter = 'all' | 'under_1500' | '1500_2200' | 'over_2200';

export function OccasionsView({
  occasionSlug,
  onChangeOccasion,
  listings,
  categories,
  breeds,
  regions,
  sellers,
  favoriteIds,
  likedListingIds,
  currentUserId = null,
  onSelectListing,
  onSelectSeller,
  onToggleFavorite,
  onToggleLike,
  onNavigate,
}: OccasionsViewProps) {
  const { lang, isEn, dir } = useI18n();
  const activeSlug = occasionSlug || DEFAULT_OCCASION_SLUG;
  const active = OCCASION_BY_SLUG[activeSlug] || OCCASION_BY_SLUG[DEFAULT_OCCASION_SLUG];
  const DirArrow = isEn ? ArrowRight : ArrowLeft;

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBreedId, setSelectedBreedId] = useState<string>('all');
  const [selectedRegionId, setSelectedRegionId] = useState<string>('all');
  const [priceBand, setPriceBand] = useState<PriceBandFilter>('all');
  const [verifiedOnly, setVerifiedOnly] = useState<boolean>(false);
  const [vaccinatedOnly, setVaccinatedOnly] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<OccasionSortOption>('recommended');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  const resetLocalFilters = () => {
    setSearchQuery('');
    setSelectedBreedId('all');
    setSelectedRegionId('all');
    setPriceBand('all');
    setVerifiedOnly(false);
    setVaccinatedOnly(false);
    setSortBy('recommended');
  };

  const handleSwitchOccasion = (nextSlug: OccasionSlug) => {
    resetLocalFilters();
    setOpenFaqIndex(0);
    onChangeOccasion(nextSlug);
  };

  const publishedListings = useMemo(
    () => listings.filter((item) => item.status === 'Published'),
    [listings]
  );

  // Base occasion-matched list (relevant livestock ready for this occasion)
  const occasionPool = useMemo(() => {
    const scored = publishedListings
      .map((item) => ({
        listing: item,
        score: scoreListingForOccasion(item, active.slug, breeds, sellers),
      }))
      // Exclude non-slaughter pedigree-only entries from feast/aqiqa/ramadan unless fallback needed
      .filter(({ listing }) => {
        if (active.slug === 'aqiqa' || active.slug === 'ramadan-eid' || active.slug === 'hospitality') {
          return listing.subCategoryId !== 'sub_show';
        }
        return true;
      });

    scored.sort((a, b) => b.score - a.score);
    return scored.map((entry) => entry.listing);
  }, [publishedListings, active.slug, breeds, sellers]);

  const filteredListings = useMemo(() => {
    const lookupContext = { breeds, categories, regions, sellers };
    const matched = occasionPool.filter((listing) => {
      if (selectedBreedId !== 'all' && listing.breedId !== selectedBreedId) return false;
      if (selectedRegionId !== 'all' && listing.regionId !== selectedRegionId) return false;
      if (priceBand === 'under_1500' && listing.priceAmount >= 1500) return false;
      if (priceBand === '1500_2200' && (listing.priceAmount < 1500 || listing.priceAmount > 2200)) {
        return false;
      }
      if (priceBand === 'over_2200' && listing.priceAmount <= 2200) return false;
      if (vaccinatedOnly && !listing.vaccinated) return false;
      if (verifiedOnly) {
        const seller = sellers.find((s) => s.userId === listing.sellerId);
        if (!isSellerVerified(seller)) return false;
      }
      if (searchQuery.trim() && !listingMatchesSearchQuery(listing, searchQuery, lookupContext)) {
        return false;
      }
      return true;
    });

    if (sortBy === 'recommended') {
      return matched;
    }
    return sortListingsDeterministic(matched, sortBy);
  }, [
    occasionPool,
    breeds,
    categories,
    regions,
    sellers,
    selectedBreedId,
    selectedRegionId,
    priceBand,
    vaccinatedOnly,
    verifiedOnly,
    searchQuery,
    sortBy,
  ]);

  const hasActiveLocalFilters =
    Boolean(searchQuery.trim()) ||
    selectedBreedId !== 'all' ||
    selectedRegionId !== 'all' ||
    priceBand !== 'all' ||
    verifiedOnly ||
    vaccinatedOnly ||
    sortBy !== 'recommended';

  const heroStats = useMemo(() => {
    const base = filteredListings.length > 0 ? filteredListings : occasionPool;
    const minPrice =
      base.length > 0 ? Math.min(...base.map((l) => l.priceAmount)) : 1350;
    const verifiedCount = base.filter((l) =>
      isSellerVerified(sellers.find((s) => s.userId === l.sellerId))
    ).length;

    return [
      {
        label: isEn ? 'matching listings' : 'إعلان مناسب حالياً',
        value: `${filteredListings.length}`,
        accent: true,
      },
      {
        label: isEn ? 'starting from' : 'تبدأ الأسعار من',
        value: formatPriceSar(minPrice, lang),
      },
      {
        label: isEn ? 'verified ranches' : 'من مربين موثقين',
        value: `${verifiedCount}`,
      },
      {
        label: isEn ? 'target age' : 'العمر الموصى به',
        value: isEn ? active.defaultAgeLabelEn : active.defaultAgeLabelAr,
      },
    ];
  }, [filteredListings, occasionPool, sellers, isEn, lang, active]);

  return (
    <section dir={dir} className="bg-[var(--color-canvas)] transition-colors">
      <DynamicHeroBanner
        pageKey="occasions"
        breadcrumbs={[
          { label: isEn ? 'Home' : 'الرئيسية', onClick: () => onNavigate('home') },
          { label: isEn ? 'Listings' : 'الإعلانات', onClick: () => onNavigate('listings') },
          { label: isEn ? 'Occasions' : 'المناسبات' },
          { label: isEn ? active.navLabelEn : active.navLabelAr },
        ]}
        contextLabel={isEn ? active.seasonTagEn : active.seasonTagAr}
        eyebrow={isEn ? active.eyebrowEn : active.eyebrowAr}
        title={isEn ? active.titleEn : active.titleAr}
        titleAccent={isEn ? active.titleAccentEn : active.titleAccentAr}
        description={isEn ? active.subtitleEn : active.subtitleAr}
        stats={heroStats}
        actions={
          <>
            <button
              type="button"
              onClick={() => onNavigate('feast')}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 shrink-0 cursor-pointer shadow-xs transition-colors"
            >
              <Calculator size={15} aria-hidden="true" />
              <span>{isEn ? 'Feast Headcount Calculator' : 'احسب عدد الذبائح لضيوفك'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('add')}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[var(--color-surface)] hover:bg-[var(--color-surface-warm)] border border-[var(--color-border)] hover:border-[var(--color-border)] text-[var(--color-ink)] text-xs sm:text-sm font-bold inline-flex items-center gap-2 shrink-0 cursor-pointer shadow-xs transition-colors"
            >
              <Plus size={15} className="text-[var(--color-green-ink)]" aria-hidden="true" />
              <span>{isEn ? 'List Livestock for This Occasion' : 'أضف إعلان للمناسبة'}</span>
            </button>
          </>
        }
        interactiveDock={
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11.5px] font-bold text-[var(--color-muted)]">
                {isEn ? 'Select Occasion & Season Submenu:' : 'أقسام المناسبات والمواسم الفرعية:'}
              </span>
              <span className="text-[11px] font-semibold text-[var(--color-green-ink)] dark:text-[#C79A54]">
                {isEn ? 'Direct breeder listings · SAR' : 'إعلانات مباشرة من المربين · ريال سعودي'}
              </span>
            </div>

            <div
              role="tablist"
              aria-label={isEn ? 'Occasion subcategories' : 'القوائم الفرعية للمناسبات'}
              className="flex flex-wrap items-center gap-2"
            >
              {OCCASION_DEFINITIONS.map((item) => {
                const selected = item.slug === active.slug;
                return (
                  <button
                    key={item.slug}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => handleSwitchOccasion(item.slug)}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-xl border text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[var(--color-green)] text-white border-[var(--color-green)] shadow-xs'
                        : 'bg-[var(--color-canvas)] text-[var(--color-ink)] border-[var(--color-border)] hover:border-[var(--color-border)]'
                    }`}
                  >
                    {isEn ? item.navLabelEn : item.navLabelAr}
                  </button>
                );
              })}
            </div>
          </div>
        }
      />

      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 py-5 sm:py-10 space-y-6 sm:space-y-9">
        {/* 1. Sharia & Market Readiness Strip (matches nasl.ma/events/sbou specification strip) */}
        <div
          aria-label={isEn ? 'Occasion specifications' : 'ضوابط ومواصفات المناسبة'}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
        >
          {active.specs.map((spec) => (
            <div
              key={spec.labelAr}
              className="rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] px-4 py-3.5"
            >
              <p className="text-[11.5px] font-semibold text-[var(--color-muted)]">
                {isEn ? spec.labelEn : spec.labelAr}
              </p>
              <p className="mt-1 font-display text-sm sm:text-[15px] font-extrabold text-[var(--color-ink)] tabular-nums">
                {isEn ? spec.valueEn : spec.valueAr}
              </p>
            </div>
          ))}
        </div>

        {/* 2. Live Marketplace Listings Directory for Selected Occasion */}
        <div className="space-y-4">
          {/* Row 1: Heading + Count (Right/Start) | Unified Sort Select + View Toggle (Left/End) */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="min-w-0">
              <h2 className="font-display text-2xl sm:text-[26px] font-bold text-[#2A1B10] dark:text-[#F4EBDD] leading-tight">
                {isEn
                  ? `Available Livestock — ${active.navLabelEn}`
                  : `الإعلانات المتاحة — ${active.navLabelAr}`}
              </h2>
              <p className="mt-1 text-sm text-[var(--color-muted)]" role="status" aria-live="polite">
                {isEn ? (
                  <>
                    Showing{' '}
                    <span className="font-bold text-[var(--color-ink)] tabular-nums">
                      {filteredListings.length}
                    </span>{' '}
                    matching listings
                  </>
                ) : (
                  <>
                    عرض{' '}
                    <span className="font-bold text-[var(--color-ink)] tabular-nums">
                      {filteredListings.length}
                    </span>{' '}
                    {filteredListings.length === 1
                      ? 'إعلان مطابق للمواصفات المحددة'
                      : 'إعلانات مطابقة للمواصفات المحددة'}
                  </>
                )}
              </p>
            </div>

            <div className="flex items-center gap-2.5 shrink-0 self-start md:self-end">
              <div className="relative">
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as OccasionSortOption)}
                  aria-label={isEn ? 'Sort listings' : 'ترتيب الإعلانات'}
                  className="h-10 min-w-[162px] appearance-none rounded-full border-[1.5px] border-[#4A2A15] dark:border-[#C79A54] bg-[var(--color-canvas)] ps-4 pe-9 text-sm font-semibold text-[#2A1B10] dark:text-[#F4EBDD] focus:outline-none cursor-pointer"
                >
                  <option value="recommended">
                    {isEn ? 'Best Match' : 'الأنسب للمناسبة'}
                  </option>
                  <option value="newest">{isEn ? 'Newest First' : 'الأحدث نشراً'}</option>
                  <option value="price_asc">
                    {isEn ? 'Price: Low to High' : 'الأقل سعراً'}
                  </option>
                  <option value="price_desc">
                    {isEn ? 'Price: High to Low' : 'الأعلى سعراً'}
                  </option>
                  <option value="most_viewed">
                    {isEn ? 'Most Viewed' : 'الأكثر مشاهدة'}
                  </option>
                </select>
                <ChevronDown
                  size={15}
                  className="pointer-events-none absolute top-1/2 -translate-y-1/2 end-3.5 text-[#2A1B10] dark:text-[#F4EBDD]"
                  aria-hidden="true"
                />
              </div>

              <div
                role="group"
                aria-label={isEn ? 'View mode' : 'طريقة عرض الإعلانات'}
                className="inline-flex items-center rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] p-0.5"
              >
                <button
                  type="button"
                  aria-label={isEn ? 'Grid view' : 'عرض شبكي'}
                  aria-pressed={viewMode === 'grid'}
                  onClick={() => setViewMode('grid')}
                  className={`w-9 h-9 rounded-[9px] flex items-center justify-center transition-colors cursor-pointer ${
                    viewMode === 'grid'
                      ? 'bg-[#3D2310] text-white dark:bg-[#C79A54] dark:text-[#1A140D]'
                      : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]'
                  }`}
                >
                  <LayoutGrid size={16} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label={isEn ? 'List view' : 'عرض قائمة'}
                  aria-pressed={viewMode === 'list'}
                  onClick={() => setViewMode('list')}
                  className={`w-9 h-9 rounded-[9px] flex items-center justify-center transition-colors cursor-pointer ${
                    viewMode === 'list'
                      ? 'bg-[#3D2310] text-white dark:bg-[#C79A54] dark:text-[#1A140D]'
                      : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]'
                  }`}
                >
                  <List size={16} aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          {/* Row 2: Full-Width Pill Search Bar */}
          <div className="relative w-full">
            <Search
              size={18}
              className="absolute start-4 top-1/2 -translate-y-1/2 text-[var(--color-muted)] pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              maxLength={120}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                isEn
                  ? 'Search by breed, description, city, or breeder...'
                  : 'ابحث بالسلالة أو الوصف، المدينة أو اسم المربي...'
              }
              aria-label={isEn ? 'Search occasion listings' : 'البحث في إعلانات المناسبة'}
              className="w-full h-12 ps-11 pe-11 rounded-full border border-[var(--color-border)] bg-[var(--color-canvas)] text-sm text-[var(--color-ink)] placeholder:text-[var(--color-muted)]/75 focus:outline-none focus:border-[#4A2A15] dark:focus:border-[#C79A54] shadow-[0_1px_4px_rgba(60,36,16,0.04)] transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label={isEn ? 'Clear search' : 'مسح البحث'}
                className="absolute end-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-[var(--color-muted)] hover:text-[var(--color-ink)] cursor-pointer"
              >
                <X size={16} aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Row 3: Clean Rounded-Pill Filters + Breed/Region Dropdowns */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
            <div className="flex flex-nowrap lg:flex-wrap items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
              {(
                [
                  { id: 'all', ar: 'الكل', en: 'All' },
                  { id: 'under_1500', ar: 'أقل من 1,500 ر.س', en: 'Under 1,500 SAR' },
                  { id: '1500_2200', ar: '1,500 – 2,200 ر.س', en: '1,500 – 2,200 SAR' },
                  { id: 'over_2200', ar: 'أكثر من 2,200 ر.س', en: 'Above 2,200 SAR' },
                ] as const
              ).map((band) => {
                const activeBand = priceBand === band.id;
                return (
                  <button
                    key={band.id}
                    type="button"
                    onClick={() => setPriceBand(band.id)}
                    aria-pressed={activeBand}
                    className={`min-h-[40px] px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                      activeBand
                        ? 'bg-[#3D2310] text-white border-[#3D2310] dark:bg-[#C79A54] dark:text-[#1A140D] dark:border-[#C79A54]'
                        : 'bg-[var(--color-canvas)] text-[#2A1B10] dark:text-[#F4EBDD] border-[var(--color-border)] hover:border-[#4A2A15]/45'
                    }`}
                  >
                    {isEn ? band.en : band.ar}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setVerifiedOnly((v) => !v)}
                aria-pressed={verifiedOnly}
                className={`min-h-[40px] px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                  verifiedOnly
                    ? 'bg-[#3D2310] text-white border-[#3D2310] dark:bg-[#C79A54] dark:text-[#1A140D] dark:border-[#C79A54]'
                    : 'bg-[var(--color-canvas)] text-[#2A1B10] dark:text-[#F4EBDD] border-[var(--color-border)] hover:border-[#4A2A15]/45'
                }`}
              >
                {isEn ? 'Verified Breeders Only' : 'مربون موثقون فقط'}
              </button>

              <button
                type="button"
                onClick={() => setVaccinatedOnly((v) => !v)}
                aria-pressed={vaccinatedOnly}
                className={`min-h-[40px] px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                  vaccinatedOnly
                    ? 'bg-[#3D2310] text-white border-[#3D2310] dark:bg-[#C79A54] dark:text-[#1A140D] dark:border-[#C79A54]'
                    : 'bg-[var(--color-canvas)] text-[#2A1B10] dark:text-[#F4EBDD] border-[var(--color-border)] hover:border-[#4A2A15]/45'
                }`}
              >
                {isEn ? 'Vaccinated Only' : 'محصّن بيطرياً فقط'}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div className="relative">
                <select
                  value={selectedBreedId}
                  onChange={(e) => setSelectedBreedId(e.target.value)}
                  aria-label={isEn ? 'Filter by breed' : 'تصفية حسب السلالة'}
                  className="h-10 appearance-none rounded-full bg-[var(--color-canvas)] border border-[var(--color-border)] ps-4 pe-8 text-xs sm:text-sm font-semibold text-[#2A1B10] dark:text-[#F4EBDD] focus:outline-none focus:border-[#4A2A15] cursor-pointer"
                >
                  <option value="all">{isEn ? 'All Breeds' : 'جميع السلالات'}</option>
                  {breeds.map((b) => (
                    <option key={b.id} value={b.id}>
                      {trBreedName(b.name, lang)}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={14}
                  className="pointer-events-none absolute top-1/2 -translate-y-1/2 end-3 text-[var(--color-muted)]"
                  aria-hidden="true"
                />
              </div>

              <div className="relative">
                <select
                  value={selectedRegionId}
                  onChange={(e) => setSelectedRegionId(e.target.value)}
                  aria-label={isEn ? 'Filter by region' : 'تصفية حسب المنطقة'}
                  className="h-10 appearance-none rounded-full bg-[var(--color-canvas)] border border-[var(--color-border)] ps-4 pe-8 text-xs sm:text-sm font-semibold text-[#2A1B10] dark:text-[#F4EBDD] focus:outline-none focus:border-[#4A2A15] cursor-pointer"
                >
                  <option value="all">{isEn ? 'All Regions' : 'جميع المناطق'}</option>
                  {regions.map((r) => (
                    <option key={r.id} value={r.id}>
                      {trRegionName(r.name, lang)}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={14}
                  className="pointer-events-none absolute top-1/2 -translate-y-1/2 end-3 text-[var(--color-muted)]"
                  aria-hidden="true"
                />
              </div>

              {hasActiveLocalFilters && (
                <button
                  type="button"
                  onClick={resetLocalFilters}
                  className="min-h-[40px] px-3.5 rounded-full border border-[var(--color-border)] bg-[var(--color-canvas)] hover:bg-[var(--color-surface)] text-xs font-semibold text-[var(--color-green-ink)] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw size={13} aria-hidden="true" />
                  <span>{isEn ? 'Reset' : 'إعادة ضبط'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Listings Grid, List, or Empty State */}
          {filteredListings.length === 0 ? (
            <div className="rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] p-8 sm:p-10 text-center space-y-4">
              <p className="font-display text-lg font-extrabold text-[var(--color-ink)]">
                {isEn
                  ? 'No listings matched the selected filters'
                  : 'لا توجد إعلانات مطابقة للخيارات المحددة حالياً'}
              </p>
              <p className="text-xs sm:text-sm text-[var(--color-muted)] max-w-md mx-auto">
                {isEn
                  ? 'Try clearing one of the breed, region, or price filters or view the complete marketplace directory.'
                  : 'جرّب تخفيف فلتر السلالة أو المنطقة أو السعر، أو استعرض جميع الإعلانات المتاحة في السوق.'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={resetLocalFilters}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] text-white text-xs sm:text-sm font-bold cursor-pointer"
                >
                  {isEn ? 'Reset Filters' : 'عرض جميع إعلانات المناسبة'}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('listings')}
                  className="min-h-[40px] px-4 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] hover:border-[var(--color-border)] text-xs sm:text-sm font-bold text-[var(--color-ink)] cursor-pointer"
                >
                  {isEn ? 'Browse Full Directory' : 'تصفح كامل السوق'}
                </button>
              </div>
            </div>
          ) : viewMode === 'list' ? (
            <div className="space-y-3">
              {filteredListings.map((listing) => {
                const itemBreed = breeds.find((b) => b.id === listing.breedId);
                const itemRegion = regions.find((r) => r.id === listing.regionId);
                const itemSeller = sellers.find((s) => s.userId === listing.sellerId);
                const isFav = favoriteIds.includes(listing.id);
                const thumb = listing.images[0]?.url || itemBreed?.imageUrl;
                const displayPrice =
                  listing.highestBid && listing.highestBid > 0
                    ? listing.highestBid
                    : listing.priceAmount;

                return (
                  <article
                    key={listing.id}
                    onClick={() => onSelectListing(listing)}
                    className="group flex flex-col sm:flex-row gap-4 rounded-2xl border border-[var(--color-border)] bg-white dark:bg-[var(--color-surface)] p-3.5 hover:border-[#C79A54] hover:shadow-md transition-all cursor-pointer"
                  >
                    <div className="relative aspect-[16/10] sm:w-56 sm:shrink-0 rounded-xl overflow-hidden bg-[var(--color-cream)]">
                      <SafeImage
                        src={thumb}
                        alt={listing.title}
                        width={480}
                        height={300}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleFavorite(listing.id);
                        }}
                        aria-pressed={isFav}
                        aria-label={
                          isFav
                            ? isEn
                              ? 'Remove from favorites'
                              : 'إزالة من المفضلة'
                            : isEn
                              ? 'Add to favorites'
                              : 'إضافة إلى المفضلة'
                        }
                        className="absolute top-2 start-2 w-8 h-8 rounded-full bg-white/90 dark:bg-[#241A11]/90 flex items-center justify-center shadow-xs cursor-pointer"
                      >
                        <Heart
                          size={15}
                          className={
                            isFav ? 'fill-red-500 text-red-500' : 'text-[#6B6B6B] dark:text-[#C79A54]'
                          }
                          aria-hidden="true"
                        />
                      </button>
                    </div>

                    <div className="flex-1 min-w-0 flex flex-col justify-between gap-2 py-0.5">
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="font-display text-base font-bold text-[var(--color-ink)] group-hover:text-[var(--color-green-ink)] transition-colors">
                            {listing.title}
                          </h3>
                          <strong className="font-display text-lg font-extrabold text-[#4A2A15] dark:text-[#E6C891] tabular-nums shrink-0">
                            {formatPriceSar(displayPrice, lang)}
                          </strong>
                        </div>
                        <p className="mt-1 text-xs text-[var(--color-muted)] line-clamp-2">
                          {listing.description}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--color-border)]/70 text-xs text-[var(--color-muted)]">
                        <div className="flex flex-wrap items-center gap-3">
                          <span className="inline-flex items-center gap-1">
                            <MapPin size={13} className="text-[#C79A54]" aria-hidden="true" />
                            <span>
                              {itemRegion?.name
                                ? `${listing.city}، ${trRegionName(itemRegion.name, lang)}`
                                : listing.city}
                            </span>
                          </span>
                          {itemBreed && <span>{trBreedName(itemBreed.name, lang)}</span>}
                          {itemSeller && <span>{itemSeller.displayName}</span>}
                        </div>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Eye size={13} aria-hidden="true" />
                          <span>{(listing.viewsCount ?? 0).toLocaleString('en-US')}</span>
                        </span>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
              {filteredListings.map((listing) => (
                <ListingCard
                  key={listing.id}
                  variant="showcase"
                  currentUserId={currentUserId}
                  listing={listing}
                  category={categories.find((c) => c.id === listing.categoryId)}
                  breed={breeds.find((b) => b.id === listing.breedId)}
                  subCategory={categories.find((c) => c.id === listing.subCategoryId)}
                  region={regions.find((r) => r.id === listing.regionId)}
                  seller={sellers.find((s) => s.userId === listing.sellerId)}
                  isFavorite={favoriteIds.includes(listing.id)}
                  isLiked={likedListingIds.includes(listing.id)}
                  onSelect={onSelectListing}
                  onSelectSeller={onSelectSeller}
                  onToggleFavorite={onToggleFavorite}
                  onToggleLike={onToggleLike}
                />
              ))}
            </div>
          )}

          {/* View All in Marketplace Footer Strip */}
          <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() =>
                onNavigate('listings', { listingFilters: active.directoryFilterPatch })
              }
              className="min-h-[42px] px-5 py-2 rounded-xl bg-[var(--color-surface)] hover:bg-[var(--color-surface-warm)] border border-[var(--color-border)] hover:border-[var(--color-border)] text-xs sm:text-sm font-extrabold text-[var(--color-ink)] inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <span>
                {isEn
                  ? 'Open Advanced Marketplace Filters'
                  : 'استعراض المزيد في دليل الإعلانات المتقدم'}
              </span>
              <DirArrow size={15} aria-hidden="true" />
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate('weights')}
                className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-border)] text-xs font-bold text-[var(--color-ink)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Scale size={14} className="text-[var(--color-green-ink)]" aria-hidden="true" />
                <span>{isEn ? 'Smart Weight Calculator' : 'حاسبة الوزن الذكية'}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('breeds')}
                className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-border)] text-xs font-bold text-[var(--color-ink)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>{isEn ? 'Seasonal Price Index' : 'مؤشر الأسعار الموسمي'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* 3. Lower Editorial Section: Sharia Checklist + Occasion FAQs (nasl.ma/events/sbou lower section) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start pt-4 border-t border-[var(--color-border)]">
          {/* Buying & Sharia Inspection Checklist */}
          <div className="lg:col-span-5 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold text-[var(--color-green-ink)] dark:text-[#C79A54]">
              <ShieldCheck size={16} aria-hidden="true" />
              <span>{isEn ? 'Buyer Verification Guide' : 'دليل المعاينة قبل الاتفاق'}</span>
            </div>
            <h3 className="font-display text-lg font-extrabold text-[var(--color-ink)]">
              {isEn ? active.checklistTitleEn : active.checklistTitleAr}
            </h3>
            <ul className="space-y-3 text-xs sm:text-sm text-[var(--color-ink)] leading-relaxed">
              {(isEn ? active.checklistEn : active.checklistAr).map((tip) => (
                <li key={tip} className="flex items-start gap-2.5">
                  <CheckCircle2
                    size={16}
                    className="text-[var(--color-green-ink)] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Interactive FAQ Accordion */}
          <div className="lg:col-span-7 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] p-5 sm:p-6 space-y-4">
            <div>
              <h3 className="font-display text-lg font-extrabold text-[var(--color-ink)]">
                {isEn
                  ? `Frequently Asked Questions — ${active.navLabelEn}`
                  : `الأسئلة الشائعة حول ${active.navLabelAr}`}
              </h3>
              <p className="mt-1 text-xs text-[var(--color-muted)]">
                {isEn
                  ? 'Clear answers on Sharia criteria, weight expectations, and breeder ordering.'
                  : 'إجابات عملية حول الضوابط الشرعية والأوزان وآلية الطلب المباشر من المربين.'}
              </p>
            </div>

            <div className="divide-y divide-[var(--color-border)] border-t border-[var(--color-border)]">
              {active.faqs.map((faq, idx) => {
                const isOpen = openFaqIndex === idx;
                return (
                  <div key={faq.questionAr} className="py-3">
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaqIndex((prev) => (prev === idx ? null : idx))}
                      className="w-full flex items-center justify-between gap-3 text-start text-xs sm:text-sm font-extrabold text-[var(--color-ink)] hover:text-[var(--color-green-ink)] py-1 cursor-pointer"
                    >
                      <span>{isEn ? faq.questionEn : faq.questionAr}</span>
                      <ChevronDown
                        size={16}
                        className={`shrink-0 text-[var(--color-muted)] transition-transform duration-150 ${
                          isOpen ? 'rotate-180 text-[var(--color-green-ink)]' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                    {isOpen && (
                      <p className="mt-2 text-xs sm:text-sm text-[var(--color-muted)] leading-relaxed">
                        {isEn ? faq.answerEn : faq.answerAr}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

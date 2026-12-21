interface ListingsHeroBannerProps {
  headingId?: string;
  searchQuery?: string;
  onGoHome?: () => void;
  onBrowseListings?: () => void;
  onAddListing?: () => void;
  isEn?: boolean;
}

const LISTINGS_HERO_IMAGE = '/assets/aistudio/image_bc166baf.png';

export function ListingsHeroBanner({
  headingId = 'directory-page-heading',
  onBrowseListings,
  onAddListing,
  isEn = false,
}: ListingsHeroBannerProps) {
  const dir = isEn ? 'ltr' : 'rtl';

  const eyebrow = isEn
    ? 'RIFAD Livestock & Halal Platform'
    : 'منصة رِفاد للمواشي والحلال';

  const headlineLine1 = isEn
    ? 'Livestock & Halal Marketplace'
    : 'سوق المواشي والحلال';

  const headlineLine2 = isEn
    ? 'Diverse choices from every region of the Kingdom'
    : 'خيارات متنوعة من جميع مناطق المملكة';

  const description = isEn
    ? 'Discover diverse livestock breeds, browse listings, and connect directly with sellers and breeders across Saudi Arabia.'
    : 'اكتشف مختلف سلالات المواشي، وتصفح الإعلانات، وتواصل مباشرة مع البائعين والمربين في المملكة العربية السعودية.';

  const primaryCtaLabel = isEn ? 'Browse Listings' : 'تصفح الإعلانات';
  const secondaryCtaLabel = isEn ? 'Add Your Listing' : 'أضف إعلانك';

  const handleBrowse = () => {
    if (onBrowseListings) {
      onBrowseListings();
      return;
    }
    if (typeof document !== 'undefined') {
      document.getElementById('directory-results-toolbar')?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }
  };

  return (
    <div className="w-full px-4 pt-4 sm:px-6 sm:pt-5 lg:px-8 lg:pt-6">
      <section
        dir={dir}
        aria-labelledby={headingId}
        data-testid="listings-hero-banner"
        className="relative mx-auto w-full max-w-[1440px] overflow-hidden rounded-[24px] border border-[#4E3B29]/12 bg-[#FAF7F0] dark:border-[#C79A54]/28 dark:bg-[#211912] lg:rounded-[28px]"
      >
        {/*
          Desktop (lg+): single static full-bleed banner (344–376px tall) with the
          supplied 3:1 ram-left / camel-right photograph and centered HTML content.
          dir="ltr" locks the ram on the left and camel on the right in both AR & EN.
        */}
        <div className="relative flex flex-col lg:h-[352px] lg:items-center lg:justify-center xl:h-[372px]">
          {/* Desktop background photograph (static, no parallax/zoom/animations) */}
          <div
            dir="ltr"
            aria-hidden="true"
            className="pointer-events-none hidden lg:absolute lg:inset-0 lg:block lg:bg-[#FAF7F0] dark:lg:bg-[#211912]"
          >
            <div className="relative mx-auto h-full w-full max-w-[1560px]">
              <img
                src={LISTINGS_HERO_IMAGE}
                alt=""
                width={2172}
                height={724}
                loading="eager"
                decoding="sync"
                fetchPriority="high"
                referrerPolicy="no-referrer"
                className="h-full w-full select-none object-cover object-[50%_20%] dark:brightness-[0.82] dark:contrast-[1.04]"
              />
              {/* Ultrawide subtle side blend only (>1560px) */}
              <div className="pointer-events-none hidden 2xl:block">
                <div className="absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-[#FAF7F0] to-transparent dark:from-[#211912]" />
                <div className="absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-[#FAF7F0] to-transparent dark:from-[#211912]" />
              </div>
            </div>

            {/* Light mode: very gentle cream veil strictly over the center so text stays crisp without dimming animals */}
            <div
              className="absolute inset-0 dark:hidden"
              style={{
                background:
                  'linear-gradient(to right, rgba(250,247,240,0) 24%, rgba(250,247,240,0.48) 34%, rgba(250,247,240,0.68) 50%, rgba(250,247,240,0.48) 66%, rgba(250,247,240,0) 76%)',
              }}
            />

            {/* Dark mode: centered espresso readability veil so light text reads effortlessly while animals remain visible */}
            <div
              className="absolute inset-0 hidden dark:block"
              style={{
                background:
                  'linear-gradient(to right, rgba(33,25,18,0.18) 0%, rgba(33,25,18,0.12) 22%, rgba(33,25,18,0.78) 33%, rgba(33,25,18,0.90) 50%, rgba(33,25,18,0.78) 67%, rgba(33,25,18,0.12) 78%, rgba(33,25,18,0.18) 100%)',
              }}
            />
          </div>

          {/* Centered HTML Content */}
          <div className="relative z-10 mx-auto flex w-full max-w-[600px] flex-col items-center px-5 pb-4 pt-8 text-center sm:px-8 sm:pt-10 lg:max-w-[470px] lg:px-3 lg:py-8 xl:max-w-[540px] 2xl:max-w-[600px]">
            {/* Introductory label — unboxed editorial text with delicate hairline accents */}
            <div className="mb-2.5 flex items-center justify-center gap-2.5 sm:mb-3">
              <span
                aria-hidden="true"
                className="h-px w-6 bg-[#C79A54]/75 sm:w-8"
              />
              <span className="text-[12.5px] font-bold tracking-[0.01em] text-[#8E6526] dark:text-[#C79A54] sm:text-[13.5px]">
                {eyebrow}
              </span>
              <span
                aria-hidden="true"
                className="h-px w-6 bg-[#C79A54]/75 sm:w-8"
              />
            </div>

            {/* Main Headline (Line 2 highlighted in RIFAD Soft Gold #C79A54) */}
            <h1
              id={headingId}
              className="font-display text-balance font-extrabold leading-[1.28] tracking-tight text-[#4E3B29] dark:text-[#FFFFFF]"
            >
              <span className="block text-[clamp(1.6rem,2.6vw,2.25rem)]">
                {headlineLine1}
              </span>
              <span className="mt-1 block text-[clamp(1.15rem,1.85vw,1.625rem)] font-bold text-[#C79A54]">
                {headlineLine2}
              </span>
            </h1>

            {/* Description */}
            <p className="mt-3 max-w-[46ch] text-[13.5px] font-medium leading-[1.7] text-[#4E3B29]/85 dark:text-[#FAF7F0]/85 sm:text-[14.5px] lg:text-[14.5px] xl:max-w-[50ch] xl:text-[15px]">
              {description}
            </p>

            {/* Primary & Secondary Action Buttons */}
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3 sm:mt-6 sm:gap-3.5">
              <button
                type="button"
                onClick={handleBrowse}
                className="inline-flex min-h-[44px] cursor-pointer items-center justify-center whitespace-nowrap rounded-xl bg-[#4E3B29] px-6 py-2.5 text-[14px] font-bold text-[#FFFFFF] transition-colors duration-150 hover:bg-[#3B2C1E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C79A54] dark:bg-[#C79A54] dark:text-[#211912] dark:hover:bg-[#D4AA68]"
              >
                {primaryCtaLabel}
              </button>

              {onAddListing && (
                <button
                  type="button"
                  onClick={onAddListing}
                  className="inline-flex min-h-[44px] cursor-pointer items-center justify-center whitespace-nowrap rounded-xl border border-[#4E3B29]/25 bg-[#FFFFFF] px-6 py-2.5 text-[14px] font-bold text-[#4E3B29] transition-colors duration-150 hover:border-[#C79A54] hover:bg-[#FAF7F0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C79A54] dark:border-[#C79A54]/50 dark:bg-[#2E2319] dark:text-[#FFFFFF] dark:hover:border-[#C79A54] dark:hover:bg-[#3A2C20]"
                >
                  {secondaryCtaLabel}
                </button>
              )}
            </div>
          </div>

          {/* Mobile & Tablet (<1024px): show full uncropped 3:1 photograph below text so animals never overlap copy */}
          <div
            dir="ltr"
            className="relative w-full overflow-hidden lg:hidden"
          >
            <div className="relative aspect-[3/1] w-full">
              <img
                src={LISTINGS_HERO_IMAGE}
                alt={
                  isEn
                    ? 'Horned ram on the left and camel with traditional halter on the right against a warm cream backdrop'
                    : 'كبش أصيل على اليسار وجمل برسن تراثي على اليمين على خلفية كريمية دافئة'
                }
                width={2172}
                height={724}
                loading="eager"
                decoding="sync"
                fetchPriority="high"
                referrerPolicy="no-referrer"
                className="h-full w-full select-none object-cover object-center dark:brightness-[0.88] dark:contrast-[1.04]"
              />
              {/* Subtle top seam feather connecting background photo into the text band */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-5 bg-gradient-to-b from-[#FAF7F0] to-transparent dark:from-[#211912]"
              />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

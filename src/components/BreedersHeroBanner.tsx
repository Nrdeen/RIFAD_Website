interface BreedersHeroBannerProps {
  headingId?: string;
  onExploreBreeders?: () => void;
  onOpenPricing?: () => void;
  isEn?: boolean;
}

const BREEDERS_HERO_IMAGE = '/assets/aistudio/image_9ae53425.png';

export function BreedersHeroBanner({
  headingId = 'breeders-directory-heading',
  onExploreBreeders,
  onOpenPricing,
  isEn = false,
}: BreedersHeroBannerProps) {
  const dir = isEn ? 'ltr' : 'rtl';

  const eyebrow = isEn
    ? 'Breeders & Ranches Directory'
    : 'دليل المربين والمراحات';

  const heading = isEn
    ? 'Meet Distinguished Breeders'
    : 'تعرّف على نخبة المربين';

  const description = isEn
    ? 'Discover breeders and ranches across every region of Saudi Arabia, and connect with them directly through RIFAD.'
    : 'اكتشف المربين والمراحات في مختلف مناطق المملكة، وتواصل معهم مباشرة عبر منصة رِفاد.';

  const primaryCtaLabel = isEn ? 'Explore Breeders' : 'استكشف المربين';
  const secondaryCtaLabel = isEn
    ? 'Breeder Plans & Pricing'
    : 'باقات المربين والأسعار';

  const handleExplore = () => {
    if (onExploreBreeders) {
      onExploreBreeders();
      return;
    }
    if (typeof document !== 'undefined') {
      document.getElementById('breeders-directory-controls')?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }
  };

  return (
    <section
      dir={dir}
      aria-labelledby={headingId}
      data-testid="breeders-hero-banner"
      className="relative w-full overflow-hidden rounded-none border-b border-[#4E3B29]/12 bg-[#FAF7F0] dark:border-[#C79A54]/28 dark:bg-[#211912]"
    >
      {/*
        Desktop (lg+): compact static full-width edge-to-edge banner (304–328px tall).
        The supplied 3:1 photograph is anchored cleanly to the left at full
        natural height so the Saudi breeder, goat, and horned ram stay 100%
        sharp and uncropped, while the warm horizon seamlessly blends into
        the cream content side on the right.
      */}
      <div className="relative flex w-full flex-col lg:h-[304px] lg:justify-center xl:h-[328px]">
        {/* Desktop natural-ratio left-anchored photograph (no zoom/parallax/animation) */}
        <div
          dir="ltr"
          aria-hidden="true"
          className="pointer-events-none hidden lg:absolute lg:inset-y-0 lg:left-0 lg:block"
        >
          <div className="relative h-full aspect-[3/1]">
            <img
              src={BREEDERS_HERO_IMAGE}
              alt=""
              width={2172}
              height={724}
              loading="eager"
              decoding="sync"
              fetchPriority="high"
              referrerPolicy="no-referrer"
              className="h-full w-full select-none object-cover object-left dark:brightness-[0.88] dark:contrast-[1.03]"
            />

            {/* Subtle right-edge seam blend only (leaves breeder, goat, and ram 100% untouched) */}
            <div
              className="absolute inset-0 dark:hidden"
              style={{
                background:
                  'linear-gradient(to right, rgba(250,247,240,0) 48%, rgba(250,247,240,0.45) 62%, rgba(250,247,240,0.88) 78%, rgba(250,247,240,1) 96%)',
              }}
            />
            <div
              className="absolute inset-0 hidden dark:block"
              style={{
                background:
                  'linear-gradient(to right, rgba(33,25,18,0) 46%, rgba(33,25,18,0.48) 60%, rgba(33,25,18,0.9) 76%, rgba(33,25,18,1) 96%)',
              }}
            />
          </div>
        </div>

        {/* Subtle wide-desktop right-side backing safety tint for crisp readability */}
        <div
          dir="ltr"
          aria-hidden="true"
          className="pointer-events-none hidden lg:absolute lg:inset-y-0 lg:right-0 lg:block lg:w-[44%] bg-gradient-to-l from-[#FAF7F0] via-[#FAF7F0]/90 to-transparent dark:from-[#211912] dark:via-[#211912]/90"
        />

        {/* Foreground HTML Content — always positioned cleanly on the open right side on desktop */}
        <div
          dir="ltr"
          className="relative z-10 flex w-full justify-end px-5 pb-4 pt-7 sm:px-8 sm:pt-9 lg:px-10 lg:py-0 xl:px-14"
        >
          <div
            dir={dir}
            className={`flex w-full flex-col lg:w-[47%] xl:w-[44%] ${
              isEn
                ? 'items-start text-left'
                : 'items-start text-right'
            }`}
          >
            {/* Introductory label — unboxed editorial text with delicate gold rule */}
            <div className="mb-2.5 flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="h-px w-6 bg-[#C79A54]"
              />
              <span className="text-[12.5px] font-bold tracking-[0.01em] text-[#8E6526] dark:text-[#C79A54] sm:text-[13.5px]">
                {eyebrow}
              </span>
            </div>

            {/* Main heading */}
            <h1
              id={headingId}
              className="font-display text-balance text-[clamp(1.6rem,2.65vw,2.25rem)] font-extrabold leading-[1.26] tracking-tight text-[#4E3B29] dark:text-[#FFFFFF]"
            >
              {heading}
            </h1>

            {/* Description */}
            <p className="mt-2.5 max-w-[44ch] text-[13.5px] font-medium leading-[1.7] text-[#4E3B29]/85 dark:text-[#FAF7F0]/85 sm:text-[14.5px] lg:mt-3 lg:text-[15px]">
              {description}
            </p>

            {/* Primary & Secondary Action Buttons */}
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleExplore}
                className="inline-flex min-h-[42px] cursor-pointer items-center justify-center whitespace-nowrap rounded-xl bg-[#4E3B29] px-5 py-2.5 text-[14px] font-bold text-[#FFFFFF] transition-colors duration-150 hover:bg-[#3B2C1E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C79A54] dark:bg-[#C79A54] dark:text-[#211912] dark:hover:bg-[#D4AA68]"
              >
                {primaryCtaLabel}
              </button>

              {onOpenPricing && (
                <button
                  type="button"
                  onClick={onOpenPricing}
                  className="inline-flex min-h-[42px] cursor-pointer items-center justify-center whitespace-nowrap rounded-xl border border-[#4E3B29]/25 bg-[#FFFFFF] px-5 py-2.5 text-[14px] font-bold text-[#4E3B29] transition-colors duration-150 hover:border-[#C79A54] hover:bg-[#FAF7F0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C79A54] dark:border-[#C79A54]/50 dark:bg-[#2E2319] dark:text-[#FFFFFF] dark:hover:border-[#C79A54] dark:hover:bg-[#3A2C20]"
                >
                  {secondaryCtaLabel}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Mobile & Tablet (<1024px): full uncropped 3:1 photograph below content with zero overlap */}
        <div dir="ltr" className="relative w-full overflow-hidden lg:hidden">
          <div className="relative aspect-[3/1] w-full">
            <img
              src={BREEDERS_HERO_IMAGE}
              alt={
                isEn
                  ? 'Smiling Saudi breeder standing beside a goat and horned ram at a sunlit ranch'
                  : 'مربي سعودي مبتسم بجانب ماعز وكبش أصيل في مراح مشمس عند الغروب'
              }
              width={2172}
              height={724}
              loading="eager"
              decoding="sync"
              fetchPriority="high"
              referrerPolicy="no-referrer"
              className="h-full w-full select-none object-cover object-left dark:brightness-[0.9] dark:contrast-[1.03]"
            />
            {/* Soft seam connecting photograph into cream content band above */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-5 bg-gradient-to-b from-[#FAF7F0] to-transparent dark:from-[#211912]"
            />
          </div>
        </div>
      </div>
    </section>
  );
}

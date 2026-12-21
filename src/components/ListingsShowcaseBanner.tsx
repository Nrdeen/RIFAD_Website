import { Award, BadgeCheck, FileCheck2, PhoneCall, Plus, ShieldCheck } from 'lucide-react';

interface ListingsShowcaseBannerProps {
  onAddListing?: () => void;
  isEn?: boolean;
}

export function ListingsShowcaseBanner({
  onAddListing,
  isEn = false,
}: ListingsShowcaseBannerProps) {
  const trustItems = [
    {
      key: 'wafy',
      label: isEn ? 'Secure Payment with Wafy' : 'دفع آمن مع وفي',
      Icon: ShieldCheck,
    },
    {
      key: 'direct',
      label: isEn ? 'Direct Seller Contact' : 'تواصل مباشر مع البائع',
      Icon: PhoneCall,
    },
    {
      key: 'contracts',
      label: isEn ? 'Verified Contracts' : 'عقود موثقة',
      Icon: FileCheck2,
    },
    {
      key: 'tabby',
      label: isEn ? 'Installments with Tabby' : 'قسط مع تابي',
      Icon: BadgeCheck,
    },
  ];

  return (
    <section
      aria-label={isEn ? 'RIFAD Showcase' : 'بوابة رِفاد للأنعام ومستلزماتها'}
      className="w-full"
    >
      <div className="relative rounded-[28px] [--showcase-surface:#3D2E20] dark:[--showcase-surface:#2A1F15] bg-gradient-to-br from-[#4E3B29] via-[#3D2E20] to-[#2B1F15] dark:from-[#3A2B1D] dark:via-[#2A1F15] dark:to-[#1E160E] border border-[#C79A54]/45 shadow-[0_22px_52px_-16px_rgba(61,46,32,0.38)] dark:shadow-[0_22px_52px_-16px_rgba(0,0,0,0.62)] overflow-hidden">
        {/* Top Gold Precision Hairline */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[2px] z-30 bg-gradient-to-r from-transparent via-[#C79A54]/75 to-transparent"
        />

        {/* Top Split Showcase */}
        <div className="grid grid-cols-1 md:grid-cols-12 items-stretch">
          {/* Visual / Livestock Photo Side */}
          <div className="md:col-span-6 relative min-h-[200px] sm:min-h-[240px] md:min-h-[272px] overflow-hidden bg-[#3D2E20]">
            <img
              src="/assets/aistudio/banner_ff14681c.webp"
              alt={isEn ? 'Livestock and pastures in Saudi Arabia' : 'أنعام ومواشي في رِفاد'}
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover object-[52%_35%] scale-105 sm:scale-110"
              loading="eager"
            />
            {/* Warm Heritage Contrast Tint */}
            <div
              aria-hidden="true"
              className="absolute inset-0 z-[5] pointer-events-none bg-[#3D2E20]/15"
            />
            {/* Mobile Vertical Blend into Heritage Mocha Surface */}
            <div
              aria-hidden="true"
              className="md:hidden absolute inset-0 z-10 pointer-events-none"
              style={{
                background:
                  'linear-gradient(to top, var(--showcase-surface) 0%, color-mix(in srgb, var(--showcase-surface) 38%, transparent) 44%, transparent 80%)',
              }}
            />
            {/* Desktop Horizontal Edge Blend into Content Panel */}
            <div
              aria-hidden="true"
              className="hidden md:block absolute inset-0 z-10 pointer-events-none"
              style={{
                background: isEn
                  ? 'linear-gradient(to left, var(--showcase-surface) 0%, color-mix(in srgb, var(--showcase-surface) 36%, transparent) 42%, transparent 74%)'
                  : 'linear-gradient(to right, var(--showcase-surface) 0%, color-mix(in srgb, var(--showcase-surface) 36%, transparent) 42%, transparent 74%)',
              }}
            />
          </div>

          {/* Content & CTA Side */}
          <div className="md:col-span-6 relative z-20 flex flex-col items-center justify-center text-center px-6 py-7 sm:py-9">
            {/* Subtle Radial Golden Warmth */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(199,154,84,0.16),transparent_68%)]"
            />

            <div className="relative z-10 flex flex-col items-center">
              <div className="mb-3 inline-flex items-center gap-2 px-3.5 py-1 rounded-xl bg-[#C79A54]/15 border border-[#C79A54]/40">
                <Award
                  size={15}
                  className="text-[#E4D1AB]"
                  aria-hidden="true"
                />
                <span className="text-[11px] font-extrabold tracking-wide text-[#F3E8D3]">
                  {isEn ? 'Trusted Livestock Platform' : 'منصة رِفاد الموثوقة'}
                </span>
              </div>

              <h2 className="font-display text-3xl sm:text-4xl font-black text-white tracking-tight mb-2.5 drop-shadow-[0_2px_10px_rgba(0,0,0,0.28)]">
                {isEn ? 'RIFAD' : 'رِفاد'}
              </h2>

              <p className="text-xs sm:text-sm font-medium text-[#EFE6D8]/90 max-w-md leading-relaxed mb-6">
                {isEn
                  ? 'An intermediary platform connecting buyers and sellers for livestock and supplies trading'
                  : 'منصة وسيطة تجمع البائع والمشتري لبيع وشراء الأنعام ومستلزماتها'}
              </p>

              {onAddListing && (
                <button
                  type="button"
                  onClick={onAddListing}
                  className="inline-flex min-h-[44px] items-center gap-2.5 px-6 py-2.5 rounded-xl bg-[#C79A54] hover:bg-[#D4AA68] text-[#1A140D] font-extrabold text-sm border border-[#F3E8D3]/30 shadow-[0_10px_24px_-8px_rgba(199,154,84,0.65)] hover:shadow-[0_12px_28px_-6px_rgba(199,154,84,0.75)] transition-all cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span className="w-6 h-6 rounded-full bg-[#2F2418] text-[#F3E8D3] flex items-center justify-center shrink-0">
                    <Plus size={15} strokeWidth={2.75} aria-hidden="true" />
                  </span>
                  <span>{isEn ? 'Post Your Listing' : 'أضف إعلانك'}</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* 4-Column Trust Footer Bar */}
        <div className="border-t border-[#C79A54]/25 bg-[#2A1F15]/90 dark:bg-[#1B130C]/90 px-3 sm:px-5 py-3.5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-y-3 sm:gap-y-0 text-center items-center">
            {trustItems.map(({ key, label, Icon }) => (
              <div
                key={key}
                className="flex flex-col items-center justify-center gap-1.5 px-2 py-1 sm:border-e sm:last:border-e-0 border-[#C79A54]/20"
              >
                <Icon size={20} className="text-[#E4D1AB]" aria-hidden="true" />
                <span className="text-[11px] sm:text-xs font-bold text-[#F5EFE4] leading-snug">
                  {label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

import { useI18n } from '../lib/i18n';
import { useCms } from '../lib/cms/context';
import { hexToRgba } from '../lib/cms/color';
import { focalToPosition, pickResponsiveRef, resolveImageRef, type ResolvedImage } from '../lib/cms/runtime';
import type { BannerHeight, InnerBannerPageKey, ResponsiveImageSet } from '../lib/cms/types';
import { CmsPageNotices } from './cms/CmsPublic';
import innerBannerDark from '../assets/images/inner_banner_dark_1797775949509.jpg';

export interface InnerPageBannerBreadcrumb {
  label: string;
  onClick?: () => void;
}

export interface InnerPageBannerProps {
  eyebrow?: string;
  title: string;
  description?: string;
  /** Optional legacy breadcrumb data kept for route callers that pass it; omitted from visual layout to keep banner minimal */
  breadcrumbs?: InnerPageBannerBreadcrumb[];
  headingId?: string;
  headingAs?: 'h1' | 'h2';
  className?: string;
  /** CMS page key: enables owner text/image overrides and page notices for this route. */
  pageKey?: InnerBannerPageKey;
}

/** Tasmem4 approved inner-page background (warm cream, golden silhouettes, gold bottom curve). */
const INNER_BANNER_LIGHT_SRC = '/assets/aistudio/image_72b2c0c4.png';

const MOBILE_HEIGHT: Record<BannerHeight, string> = { compact: 'min-h-[168px]', standard: 'min-h-[200px]', tall: 'min-h-[240px]' };
const TABLET_HEIGHT: Record<BannerHeight, string> = { compact: 'sm:min-h-[205px]', standard: 'sm:min-h-[245px]', tall: 'sm:min-h-[290px]' };
const DESKTOP_HEIGHT: Record<BannerHeight, string> = { compact: 'lg:min-h-[240px]', standard: 'lg:min-h-[290px]', tall: 'lg:min-h-[340px]' };

const NOTICE_PAGE: Partial<Record<InnerBannerPageKey, string>> = { 'how-it-works': 'how' };

function CustomArtwork({ set, dark, position }: { set: ResponsiveImageSet; dark: boolean; position: string }) {
  const { media } = useCms();
  const desktopRef = pickResponsiveRef(set, 'desktop', dark);
  const tabletRef = pickResponsiveRef(set, 'tablet', dark);
  const mobileRef = pickResponsiveRef(set, 'mobile', dark);
  const desktop = resolveImageRef(desktopRef, media);
  if (!desktop) return null;
  const tablet: ResolvedImage | null = tabletRef !== desktopRef ? resolveImageRef(tabletRef, media) : null;
  const mobile: ResolvedImage | null = mobileRef !== tabletRef ? resolveImageRef(mobileRef, media) : null;
  return (
    <picture className="block h-full w-full">
      {mobile && <source media="(max-width: 639px)" srcSet={mobile.srcSet || mobile.src} sizes="100vw" />}
      {tablet && <source media="(max-width: 1023px)" srcSet={tablet.srcSet || tablet.src} sizes="100vw" />}
      {desktop.srcSet && <source srcSet={desktop.srcSet} sizes="100vw" />}
      <img
        src={desktop.src}
        alt=""
        aria-hidden="true"
        width={desktop.width}
        height={desktop.height}
        loading="eager"
        decoding="async"
        className="absolute inset-0 h-full w-full max-w-none select-none object-cover"
        style={{ objectPosition: position }}
      />
    </picture>
  );
}

export function InnerPageBanner({
  eyebrow,
  title,
  description,
  headingId,
  headingAs = 'h1',
  className = '',
  pageKey,
}: InnerPageBannerProps) {
  const { isEn, dir } = useI18n();
  const { docs, text } = useCms();
  const HeadingTag = headingAs;
  const shared = docs.innerBanners.shared;
  const page = pageKey ? docs.innerBanners.pages[pageKey] : undefined;

  const custom = page?.textMode === 'custom';
  const resolvedEyebrow = (custom && text(page.eyebrow)) || eyebrow;
  const resolvedTitle = (custom && text(page.title)) || title;
  const resolvedDescription = (custom && text(page.description)) || description;

  const usePageImages = page?.imageMode === 'custom';
  const images = usePageImages ? page!.images : shared.images;
  const focal = usePageImages ? page!.focal : shared.focal;
  const defaultFocal = focal.x === 0 && focal.y === 100;
  const lightIsDefault = images.desktop === 'asset:inner-light' && !images.tablet && !images.mobile && defaultFocal;
  const darkIsDefault = images.desktopDark === 'asset:inner-dark' && !images.tabletDark && !images.mobileDark && defaultFocal;
  const position = focalToPosition(focal);

  const height = (device: 'mobile' | 'tablet' | 'desktop'): BannerHeight => page?.heightOverride || shared.height[device];
  const heightClass = `${MOBILE_HEIGHT[height('mobile')]} ${TABLET_HEIGHT[height('tablet')]} ${DESKTOP_HEIGHT[height('desktop')]}`;
  const centered = (page?.textAlignOverride || shared.textAlign) === 'center';
  const mirror = isEn && shared.mirrorInEnglish ? '-scale-x-100' : '';
  const titleFont =
    shared.titleStyle === 'classic' ? 'font-sans font-bold' : 'font-display font-extrabold';
  const subtitleColor =
    shared.subtitleStyle === 'ink'
      ? 'text-[var(--color-ink)] dark:text-[#E9E0D3]'
      : 'text-[#68625C] dark:text-[#C7BFB5]';

  return (
    <>
      <section
        dir={dir}
        aria-label={resolvedTitle}
        data-testid="inner-page-banner"
        className={`relative flex w-full items-center overflow-hidden rounded-none border-b border-[#4E3B29]/10 bg-[#FAF6F0] dark:bg-[#17110C] dark:border-[#C79A54]/20 ${heightClass} ${className}`}
      >
        {/* Light mode: full-width approved artwork (no silhouette crop / feather masks) */}
        <div
          dir="ltr"
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 select-none overflow-hidden dark:hidden ${mirror}`}
        >
          {lightIsDefault ? (
            <img
              src={INNER_BANNER_LIGHT_SRC}
              alt=""
              aria-hidden="true"
              width={2172}
              height={724}
              loading="eager"
              decoding="sync"
              fetchPriority="high"
              referrerPolicy="no-referrer"
              className="absolute inset-0 h-full w-full max-w-none select-none object-cover object-left-bottom"
            />
          ) : (
            <CustomArtwork set={images} dark={false} position={position} />
          )}
        </div>

        {/* Coordinated dark-mode layer: blended silhouettes + matching single thin #C79A54 bottom curve */}
        <div
          dir="ltr"
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 hidden select-none overflow-hidden dark:block ${mirror}`}
        >
          {darkIsDefault ? (
            <img
              src={innerBannerDark}
              alt=""
              aria-hidden="true"
              width={1376}
              height={768}
              loading="eager"
              decoding="sync"
              fetchPriority="high"
              className="absolute bottom-0 left-0 h-full w-auto max-w-none select-none object-contain object-left-bottom [mask-image:linear-gradient(to_right,black_0%,black_58%,transparent_100%)]"
            />
          ) : (
            <CustomArtwork set={images} dark position={position} />
          )}
          {shared.showDarkCurve && (
            <svg
              viewBox="0 0 1440 290"
              preserveAspectRatio="none"
              className="absolute inset-0 h-full w-full"
            >
              <path
                d="M 0 246 Q 720 310 1440 242"
                fill="none"
                stroke="#C79A54"
                strokeWidth="1.25"
                strokeOpacity="0.5"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          )}
        </div>

        {shared.overlayOpacity > 0 && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{ backgroundColor: hexToRgba(shared.overlayColor, shared.overlayOpacity / 100) }}
          />
        )}

        {/* Foreground text block: aligned inline-start (right on Arabic RTL, left on English LTR), vertically balanced clear of bottom curve & silhouettes */}
        <div
          className={`relative z-10 flex w-full items-center px-[5.5%] pt-5 pb-12 sm:py-7 lg:py-8${centered ? ' justify-center' : ''}`}
        >
          <div
            className={`flex w-full max-w-[34rem] flex-col sm:max-w-[58%] lg:max-w-[54%] xl:max-w-[min(52%,680px)] ${
              centered ? 'items-center text-center' : 'items-start text-start'
            }`}
          >
            {resolvedEyebrow && (
              <div className="mb-1.5 flex items-center gap-2.5 sm:mb-2 sm:gap-3">
                <span
                  aria-hidden="true"
                  className="h-px w-7 shrink-0 bg-[#C79A54] dark:bg-[#D4AA68] sm:w-9"
                />
                <span className="text-[11.5px] font-semibold leading-none tracking-[0.01em] text-[#B08442] dark:text-[#D4AA68] sm:text-[13px] lg:text-[13.5px]">
                  {resolvedEyebrow}
                </span>
              </div>
            )}

            <HeadingTag
              id={headingId}
              className={`${titleFont} text-balance text-[clamp(1.38rem,4.6vw,1.72rem)] leading-[1.2] text-[#4E3B29] dark:text-[#F6EFE4] sm:text-[clamp(1.72rem,3vw,2.3rem)] lg:text-[clamp(2.05rem,2.5vw,2.55rem)]`}
            >
              {resolvedTitle}
            </HeadingTag>

            {shared.showTitleRule && (
              <span
                aria-hidden="true"
                className="mt-2 h-[2px] w-[76px] shrink-0 bg-[#C79A54] dark:bg-[#D4AA68] sm:mt-2.5 sm:w-[82px] lg:w-[88px]"
              />
            )}

            {resolvedDescription && (
              <p className={`mt-2.5 max-w-[50ch] text-[12.5px] font-medium leading-[1.6] ${subtitleColor} sm:mt-3 sm:text-[14.5px] lg:text-[15.5px]`}>
                {resolvedDescription}
              </p>
            )}
          </div>
        </div>
      </section>
      {pageKey && <CmsPageNotices page={NOTICE_PAGE[pageKey] || pageKey} />}
    </>
  );
}

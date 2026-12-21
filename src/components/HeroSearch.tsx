import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Pause,
  Play,
  Search,
  Tag,
  X,
} from 'lucide-react';
import type { Breed, Category, Region } from '../types/marketplace';
import { useI18n } from '../lib/i18n';
import { useCms, useCmsNavigate } from '../lib/cms/context';
import { hexToRgba } from '../lib/cms/color';
import { focalToPosition, isSlideLive, pickList, pickResponsiveRef, resolveImageRef } from '../lib/cms/runtime';
import type { BannerHeight, CmsCta, ResponsiveImageSet } from '../lib/cms/types';
import {
  resolveHeroKeyAction,
  resolveHeroSwipeDirection,
  stepHeroSlide,
} from '../lib/hero-slider';

export interface QuickFilterValues {
  q: string;
  categoryId: string;
  breedId: string;
  regionId: string;
  maxPrice: string;
}

interface HeroSearchProps {
  categories: Category[];
  breeds: Breed[];
  regions: Region[];
  theme?: 'light' | 'dark';
  onSearch: (filters: QuickFilterValues) => void;
  onBrowseAll: () => void;
  onAddListing?: () => void;
  onExploreBreeds?: () => void;
  onHowItWorks?: () => void;
}

interface HeroSlideDef {
  id: string;
  kicker: string;
  title: string;
  description: string;
  showSearchBar: boolean;
  primaryCta: { label: string; target: string } | null;
  secondaryCta: { label: string; target: string } | null;
  images: ResponsiveImageSet;
  alt: string;
  posMobile: string;
  posTablet: string;
  posDesktop: string;
  /** Optional desktop framing cap so tall foreground subjects never get awkwardly bottom-cropped */
  balancedDesktopFrame: boolean;
  overlayColor: string;
  overlayOpacity: number;
  textAlign: 'start' | 'center' | 'end';
  textColor: string;
}

const HERO_MOBILE_HEIGHT: Record<BannerHeight, string> = {
  compact: 'h-[188px]',
  standard: 'h-[214px]',
  tall: 'h-[248px]',
};

const HERO_TABLET_HEIGHT: Record<BannerHeight, string> = {
  compact: 'sm:h-[224px]',
  standard: 'sm:h-[252px]',
  tall: 'sm:h-[292px]',
};

function findCategoryId(categories: Category[], keywords: string[]): string {
  const match = categories.find((cat) => {
    const haystack = `${cat.id} ${cat.slug} ${cat.name}`.toLowerCase();
    return keywords.some((kw) => haystack.includes(kw.toLowerCase()));
  });
  return match?.id ?? '';
}

export function HeroSearch({
  categories,
  regions,
  theme,
  onSearch,
  onBrowseAll,
  onAddListing,
  onExploreBreeds,
  onHowItWorks,
}: HeroSearchProps) {
  const { isEn, dir, lang } = useI18n();
  const { docs, text, media, nowMs } = useCms();
  const cmsNavigate = useCmsNavigate();
  const carousel = docs.homeHero.carousel;
  const heroHeights = docs.responsive.heroImageHeight;
  const promo = docs.pages.promoOffer;
  const autoplayIntervalMs = carousel.intervalMs;
  const isRtl = dir === 'rtl';

  const topCategories = useMemo(
    () => categories.filter((c) => !c.parentId),
    [categories],
  );
  const topRegions = useMemo(
    () => regions.filter((r) => !r.parentId),
    [regions],
  );

  const slides = useMemo<HeroSlideDef[]>(() => {
    const live = docs.homeHero.slides.filter((slide) => isSlideLive(slide, nowMs));
    const source = live.length ? live : docs.homeHero.slides.slice(0, 1);
    const cta = (c: CmsCta) => {
      const label = text(c.label);
      return label && c.target ? { label, target: c.target } : null;
    };
    return source.map((slide) => ({
      id: slide.id,
      kicker: text(slide.eyebrow),
      title: text(slide.title),
      description: text(slide.description),
      showSearchBar: slide.showSearch,
      primaryCta: cta(slide.primaryCta),
      secondaryCta: cta(slide.secondaryCta),
      images: slide.images,
      alt: text(slide.alt),
      posMobile: focalToPosition(slide.focal.mobile),
      posTablet: focalToPosition(slide.focal.tablet),
      posDesktop: focalToPosition(slide.focal.desktop),
      balancedDesktopFrame: slide.balancedFrame,
      overlayColor: slide.overlayColor,
      overlayOpacity: slide.overlayOpacity,
      textAlign: slide.textAlign,
      textColor: slide.textColor,
    }));
  }, [docs.homeHero.slides, nowMs, text]);

  const totalSlides = slides.length;
  const [activeSlide, setActiveSlide] = useState(0);
  const [slideEpoch, setSlideEpoch] = useState(0);
  const [userPaused, setUserPaused] = useState(false);
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [isFocusInside, setIsFocusInside] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isHiddenTab, setIsHiddenTab] = useState(false);
  const [offerModalOpen, setOfferModalOpen] = useState(false);
  const [loadedSlides, setLoadedSlides] = useState<Set<number>>(() => new Set([0]));
  const [failedSlides, setFailedSlides] = useState<Set<string>>(() => new Set());
  const [domIsDark, setDomIsDark] = useState<boolean>(
    () => typeof document !== 'undefined' && document.documentElement.classList.contains('dark'),
  );

  // Slide 1 integrated search form state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [selectedRegionId, setSelectedRegionId] = useState('');

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const remainingRef = useRef<number>(autoplayIntervalMs);
  const lastTickRef = useRef<number>(Date.now());

  const safeSlide = ((activeSlide % totalSlides) + totalSlides) % totalSlides;
  const currentSlide = slides[safeSlide] ?? slides[0];
  const isDark = theme ? theme === 'dark' : domIsDark;

  const searchPausesAutoplay = isSearchFocused && Boolean(currentSlide?.showSearchBar);
  const isEffectivelyPaused =
    !carousel.autoplay ||
    userPaused ||
    offerModalOpen ||
    searchPausesAutoplay ||
    (carousel.pauseOnHover && isHovered) ||
    isHiddenTab ||
    totalSlides <= 1;
  const [reducedMotion, setReducedMotion] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    setReducedMotion(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }, []);

  // Sync dark mode from DOM when theme prop is omitted
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    const sync = () => setDomIsDark(root.classList.contains('dark'));
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  // Reset active slide when switching AR/EN
  useEffect(() => {
    setActiveSlide(0);
    setSlideEpoch((e) => e + 1);
    remainingRef.current = autoplayIntervalMs;
  }, [lang, autoplayIntervalMs]);

  useEffect(() => {
    setIsSearchFocused(false);
    setIsFocusInside(false);
    setUserPaused(false);
  }, [safeSlide]);

  // Preload remaining WebP slides after initial paint
  useEffect(() => {
    const id = window.setTimeout(() => {
      setLoadedSlides((prev) => {
        const next = new Set(prev);
        slides.forEach((_, i) => next.add(i));
        return next;
      });
    }, 600);
    return () => window.clearTimeout(id);
  }, [slides]);

  // Pause autoplay when tab is hidden
  useEffect(() => {
    const onVisibility = () => setIsHiddenTab(document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  const goToSlide = useCallback(
    (index: number) => {
      const normalized = ((index % totalSlides) + totalSlides) % totalSlides;
      setLoadedSlides((prev) => {
        const next = new Set(prev);
        next.add(normalized);
        return next;
      });
      setActiveSlide(normalized);
      setSlideEpoch((e) => e + 1);
      remainingRef.current = autoplayIntervalMs;
      lastTickRef.current = Date.now();
    },
    [totalSlides, autoplayIntervalMs],
  );

  const handleStep = useCallback(
    (direction: 'next' | 'prev') => {
      goToSlide(stepHeroSlide(safeSlide, totalSlides, direction));
    },
    [goToSlide, safeSlide, totalSlides],
  );

  // Accurate pause/resume autoplay timer
  useEffect(() => {
    if (isEffectivelyPaused) return;
    lastTickRef.current = Date.now();
    const timer = window.setTimeout(() => {
      goToSlide(stepHeroSlide(safeSlide, totalSlides, 'next'));
    }, Math.max(remainingRef.current, 250));

    return () => {
      window.clearTimeout(timer);
      const elapsed = Date.now() - lastTickRef.current;
      remainingRef.current = Math.max(remainingRef.current - elapsed, 0);
    };
  }, [isEffectivelyPaused, safeSlide, totalSlides, slideEpoch, goToSlide]);

  // Escape closes commission offer modal
  useEffect(() => {
    if (!offerModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOfferModalOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [offerModalOpen]);

  const handleHeroKeyDown = (e: React.KeyboardEvent) => {
    const tag = (e.target as HTMLElement).tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    const action = resolveHeroKeyAction(e.key, dir);
    if (!action) return;
    e.preventDefault();
    if (action === 'next') handleStep('next');
    else if (action === 'prev') handleStep('prev');
    else if (action === 'first') goToSlide(0);
    else if (action === 'last') goToSlide(totalSlides - 1);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest('input, select, button, a, form')) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const start = touchStartRef.current;
    const touch = e.changedTouches[0];
    touchStartRef.current = null;
    if (!start || !touch) return;
    const swipe = resolveHeroSwipeDirection(
      touch.clientX - start.x,
      touch.clientY - start.y,
      46,
    );
    if (!swipe) return;
    const baseDir: 'next' | 'prev' = swipe === 'next' ? 'next' : 'prev';
    const mapped: 'next' | 'prev' = isRtl
      ? baseDir === 'next'
        ? 'prev'
        : 'next'
      : baseDir;
    handleStep(mapped);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearch({
      q: searchQuery.trim(),
      categoryId: selectedCategoryId,
      breedId: '',
      regionId: selectedRegionId,
      maxPrice: '',
    });
  };

  const handleCtaTarget = (target: string) => {
    switch (target) {
      case 'action:explore-breeds':
        handleCtaClick('breeds');
        return;
      case 'action:browse-sheep':
        handleCtaClick('sheep');
        return;
      case 'action:browse-camels':
        handleCtaClick('camels');
        return;
      case 'action:add-listing':
        handleCtaClick('add');
        return;
      case 'action:promo-offer':
        handleCtaClick('commission-offer');
        return;
      case 'action:how-it-works':
        onHowItWorks?.();
        return;
      default:
        cmsNavigate(target);
    }
  };

  const handleCtaClick = (kind: 'breeds' | 'sheep' | 'camels' | 'add' | 'commission-offer') => {
    switch (kind) {
      case 'breeds':
        if (onExploreBreeds) onExploreBreeds();
        else onBrowseAll();
        break;
      case 'sheep': {
        const sheepId = findCategoryId(topCategories, ['sheep', 'غنم', 'أغنام']);
        if (sheepId) {
          onSearch({ q: '', categoryId: sheepId, breedId: '', regionId: '', maxPrice: '' });
        } else {
          onSearch({ q: isEn ? 'sheep' : 'غنم', categoryId: '', breedId: '', regionId: '', maxPrice: '' });
        }
        break;
      }
      case 'camels': {
        const camelId = findCategoryId(topCategories, ['camel', 'إبل', 'جمال']);
        if (camelId) {
          onSearch({ q: '', categoryId: camelId, breedId: '', regionId: '', maxPrice: '' });
        } else {
          onSearch({ q: isEn ? 'camel' : 'إبل', categoryId: '', breedId: '', regionId: '', maxPrice: '' });
        }
        break;
      }
      case 'add':
        onAddListing?.();
        break;
      case 'commission-offer':
        setOfferModalOpen(true);
        break;
    }
  };

  const PrevIcon = isRtl ? ChevronRight : ChevronLeft;
  const NextIcon = isRtl ? ChevronLeft : ChevronRight;
  const DirArrow = isRtl ? ArrowLeft : ArrowRight;

  return (
    <div className="bg-[var(--color-canvas)] transition-colors">
      <section
        dir={dir}
        aria-label={isEn ? 'RIFAD Featured Livestock Marketplace' : 'سوق المواشي الموثوق — رِفاد'}
        aria-roledescription="carousel"
        data-testid="home-hero-carousel"
        tabIndex={-1}
        onFocus={() => setIsFocusInside(true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setIsFocusInside(false);
          }
        }}
        onKeyDown={handleHeroKeyDown}
        onTouchStart={carousel.swipe ? handleTouchStart : undefined}
        onTouchEnd={carousel.swipe ? handleTouchEnd : undefined}
        className="relative isolate w-full overflow-hidden border-b border-[#8a6238]/12 bg-[#fbf5ea] outline-none transition-colors dark:border-[#c79a54]/18 dark:bg-[#16100b]"
      >
        {/*
          Slightly tighter cinematic height (420–448px desktop) so the next section sits even higher
          while preserving exact approved left-subject / right-content composition.
        */}
        <div className="relative flex w-full flex-col md:h-[420px] md:justify-center lg:h-[438px] xl:h-[448px]">
          {/* LAYER 1: Approved Complete Photographs — Pure Crossfade Only (dir="ltr") */}
          <div
            dir="ltr"
            onMouseEnter={() => carousel.pauseOnHover && setIsHovered(true)}
            onMouseLeave={() => carousel.pauseOnHover && setIsHovered(false)}
            className={`relative ${HERO_MOBILE_HEIGHT[heroHeights.mobile]} w-full shrink-0 overflow-hidden bg-[#efe4d0] dark:bg-[#1e150e] ${HERO_TABLET_HEIGHT[heroHeights.tablet]} md:absolute md:inset-0 md:z-0 md:h-full md:bg-[#fbf5ea] dark:md:bg-[#16100b]`}
          >
            <div className="relative mx-auto h-full w-full max-w-[1660px] overflow-hidden">
              {slides.map((slide, index) => {
                const isActive = index === safeSlide;
                const shouldRender = loadedSlides.has(index) || isActive;
                const hasFailed = failedSlides.has(slide.id);
                const desktopRef = pickResponsiveRef(slide.images, 'desktop', isDark);
                const tabletRef = pickResponsiveRef(slide.images, 'tablet', isDark);
                const mobileRef = pickResponsiveRef(slide.images, 'mobile', isDark);
                const desktop = resolveImageRef(desktopRef, media);
                const tablet = tabletRef !== desktopRef ? resolveImageRef(tabletRef, media) : null;
                const mobile = mobileRef !== tabletRef && mobileRef !== desktopRef ? resolveImageRef(mobileRef, media) : null;
                const mobileForTablet = !tablet && mobileRef !== desktopRef ? resolveImageRef(mobileRef, media) : null;
                const fallbackSrc = desktop?.fallbackSrc || desktop?.src || '';
                const transitionStyle =
                  carousel.animation === 'none'
                    ? { transitionDuration: '0ms' }
                    : carousel.transitionMs !== 700
                    ? { transitionDuration: `${carousel.transitionMs}ms` }
                    : undefined;
                const zoomStyle: React.CSSProperties | undefined =
                  carousel.animation === 'gentle-zoom' && !reducedMotion
                    ? {
                        transform: isActive ? 'scale(1.045)' : 'scale(1)',
                        transition: `transform ${Math.max(4000, carousel.intervalMs)}ms ease-out`,
                      }
                    : undefined;

                return (
                  <div
                    key={slide.id}
                    aria-hidden={!isActive}
                    style={transitionStyle}
                    className={`absolute inset-0 transition-opacity duration-700 ease-in-out ${
                      isActive ? 'z-[1] opacity-100' : 'pointer-events-none z-0 opacity-0'
                    }`}
                  >
                    {hasFailed ? (
                      <img
                        src={fallbackSrc}
                        alt={slide.alt}
                        className="h-full w-full object-cover object-left"
                      />
                    ) : (
                      shouldRender &&
                      desktop && (
                        <div
                          className={
                            slide.balancedDesktopFrame
                              ? 'relative h-full w-full md:w-[min(100%,1160px)] md:overflow-hidden'
                              : 'relative h-full w-full'
                          }
                        >
                          <picture className="block h-full w-full">
                            {mobile && (
                              <source media="(max-width: 639px)" srcSet={mobile.srcSet || mobile.src} sizes="100vw" />
                            )}
                            {(tablet || mobileForTablet) && (
                              <source
                                media={tablet ? '(max-width: 1023px)' : '(max-width: 767px)'}
                                srcSet={(tablet || mobileForTablet)!.srcSet || (tablet || mobileForTablet)!.src}
                                sizes="100vw"
                              />
                            )}
                            {desktop.srcSet && (
                              <source
                                type={desktop.builtinKey ? 'image/webp' : undefined}
                                srcSet={desktop.srcSet}
                                sizes="100vw"
                              />
                            )}
                            <img
                              src={desktop.src}
                              alt={slide.alt}
                              width={desktop.width}
                              height={desktop.height}
                              loading={index === 0 ? 'eager' : 'lazy'}
                              decoding={index === 0 ? 'sync' : 'async'}
                              fetchPriority={index === 0 ? 'high' : 'low'}
                              onError={() =>
                                setFailedSlides((prev) => new Set(prev).add(slide.id))
                              }
                              style={
                                {
                                  '--hero-pos-mobile': slide.posMobile,
                                  '--hero-pos-tablet': slide.posTablet,
                                  '--hero-pos-desktop': slide.posDesktop,
                                  ...zoomStyle,
                                } as React.CSSProperties
                              }
                              className="rifad-hero-photo h-full w-full select-none object-cover"
                            />
                          </picture>
                          {slide.overlayOpacity > 0 && (
                            <div
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-0"
                              style={{ backgroundColor: hexToRgba(slide.overlayColor, slide.overlayOpacity / 100) }}
                            />
                          )}
                          {slide.balancedDesktopFrame && (
                            <div
                              aria-hidden="true"
                              className={`pointer-events-none absolute inset-y-0 right-0 hidden w-72 md:block ${
                                isDark ? 'rifad-hero-uw-right-dark' : 'rifad-hero-uw-right-light'
                              }`}
                            />
                          )}
                        </div>
                      )
                    )}
                  </div>
                );
              })}

              {/* Seamless left/right ultrawide fade (>1660px) into matching hero background */}
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-y-0 left-0 z-[4] hidden w-16 2xl:block ${
                  isDark ? 'rifad-hero-uw-left-dark' : 'rifad-hero-uw-left-light'
                }`}
              />
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-y-0 right-0 z-[4] hidden w-24 2xl:block ${
                  isDark ? 'rifad-hero-uw-right-dark' : 'rifad-hero-uw-right-light'
                }`}
              />
            </div>

            {/* Soft mobile-only bottom fade connecting photo seamlessly into cream content area */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-x-0 bottom-0 z-[4] h-11 md:hidden ${
                isDark ? 'rifad-hero-mobile-fade-dark' : 'rifad-hero-mobile-fade-light'
              }`}
            />
          </div>

          {/* LAYER 2: Localized Right-Side Readability Scrim (never washes out animals on the left) */}
          <div
            dir="ltr"
            aria-hidden="true"
            className={`pointer-events-none hidden md:absolute md:inset-0 md:z-[1] md:block ${
              isDark ? 'rifad-hero-scrim-dark' : 'rifad-hero-scrim-light'
            }`}
          />

          {/* LAYER 3: HTML Content & Controls — ALWAYS pinned right side in both AR & EN */}
          <div
            dir="ltr"
            className="relative z-[2] mx-auto flex w-full max-w-[1280px] justify-end bg-[#fbf5ea] px-4 pb-2 pt-2.5 dark:bg-[#16100b] sm:px-6 md:bg-transparent md:px-14 md:pb-10 md:pt-3 dark:md:bg-transparent lg:px-16"
          >
            <div
              key={`${currentSlide.id}-${lang}`}
              dir={dir}
              aria-live="polite"
              data-testid="home-hero-slide-copy"
              data-slide-id={currentSlide.id}
              className={`flex w-full flex-col opacity-100 md:min-h-[222px] md:w-[62%] md:justify-center lg:w-[58%] xl:w-[54%] ${
                currentSlide.textAlign === 'center'
                  ? 'items-center text-center'
                  : currentSlide.textAlign === 'end'
                  ? isRtl
                    ? 'items-end text-left'
                    : 'items-end text-right'
                  : isRtl
                  ? 'items-start text-right'
                  : 'items-start text-left'
              }`}
              style={currentSlide.textColor ? { color: currentSlide.textColor } : undefined}
            >
              <p
                className="mb-1.5 text-[11.5px] font-semibold tracking-wide text-[#82541f] dark:text-[#e4b862] sm:text-[12.5px] md:mb-2"
                style={currentSlide.textColor ? { color: 'inherit', opacity: 0.85 } : undefined}
              >
                {currentSlide.kicker}
              </p>

              {safeSlide === 0 ? (
                <h1 className="font-display max-w-[19ch] text-[clamp(1.55rem,3.05vw,2.65rem)] font-extrabold leading-[1.18] text-[#28180d] [text-wrap:balance] dark:text-[#fcf5e8]" style={currentSlide.textColor ? { color: 'inherit' } : undefined}>
                  {currentSlide.title}
                </h1>
              ) : (
                <h2 className="font-display max-w-[19ch] text-[clamp(1.55rem,3.05vw,2.65rem)] font-extrabold leading-[1.18] text-[#28180d] [text-wrap:balance] dark:text-[#fcf5e8]" style={currentSlide.textColor ? { color: 'inherit' } : undefined}>
                  {currentSlide.title}
                </h2>
              )}

              <p
                className="mt-2 max-w-[44ch] text-[13.5px] font-medium leading-[1.62] text-[#452e1c] dark:text-[#e7d6be] sm:text-[14.5px] md:mt-2.5 md:text-[15.5px]"
                style={currentSlide.textColor ? { color: 'inherit', opacity: 0.9 } : undefined}
              >
                {currentSlide.description}
              </p>

              {/* Slide 1: Integrated Functional Marketplace Search Bar */}
              {currentSlide.showSearchBar ? (
                <form
                  onSubmit={handleSearchSubmit}
                  role="search"
                  aria-label={isEn ? 'Search livestock listings' : 'البحث في إعلانات المواشي'}
                  onFocus={() => setIsSearchFocused(true)}
                  onBlur={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                      setIsSearchFocused(false);
                    }
                  }}
                  className="mt-3.5 w-full rounded-2xl border border-[#8a6238]/20 bg-[#fffdf9]/96 p-1.5 shadow-[0_12px_32px_-12px_rgba(43,27,16,0.24)] backdrop-blur-md transition-colors dark:border-[#daa542]/28 dark:bg-[#211810]/94 dark:shadow-[0_14px_38px_-14px_rgba(0,0,0,0.6)] md:mt-4.5"
                >
                  <div className="flex flex-col gap-2 md:flex-row md:items-center md:gap-0">
                    {/* Search Input */}
                    <div className="relative flex min-w-0 flex-1 items-center">
                      <Search
                        className={`pointer-events-none absolute top-1/2 h-[17px] w-[17px] -translate-y-1/2 text-[#8d6840] dark:text-[#d9a952] ${
                          isRtl ? 'right-3' : 'left-3'
                        }`}
                        strokeWidth={1.9}
                      />
                      <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={
                          isEn
                            ? 'Search breed or listing...'
                            : 'ابحث عن سلالة أو إعلان...'
                        }
                        aria-label={isEn ? 'Search keyword' : 'كلمة البحث'}
                        className={`rifad-hero-focus h-10 w-full rounded-xl bg-transparent text-[13.5px] text-[#2b1b10] placeholder:text-[#866a50] dark:text-[#faf2e4] dark:placeholder:text-[#ad9679] md:h-11 ${
                          isRtl ? 'pl-2.5 pr-9' : 'pl-9 pr-2.5'
                        }`}
                      />
                    </div>

                    <div
                      aria-hidden="true"
                      className="hidden h-6 w-px shrink-0 bg-[#8a6238]/16 dark:bg-[#daa542]/18 md:block"
                    />

                    {/* Real Categories & Regions Selectors */}
                    <div className="grid grid-cols-2 gap-1.5 md:flex md:items-center md:gap-0">
                      <div className="relative flex min-w-0 items-center md:w-[116px] lg:w-[122px] xl:w-[136px]">
                        <Tag
                          className={`pointer-events-none absolute top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8d6840] dark:text-[#d9a952] ${
                            isRtl ? 'right-2.5' : 'left-2.5'
                          }`}
                          strokeWidth={1.8}
                        />
                        <select
                          value={selectedCategoryId}
                          onChange={(e) => setSelectedCategoryId(e.target.value)}
                          aria-label={isEn ? 'Animal category' : 'فئة الحلال'}
                          className={`rifad-hero-focus h-10 w-full appearance-none rounded-xl border border-[#8a6238]/14 bg-[#f8f1e6]/75 text-[13px] font-medium text-[#2b1b10] transition-colors hover:bg-[#f4e9d8] dark:border-[#daa542]/18 dark:bg-[#2c2016] dark:text-[#faf2e4] dark:hover:bg-[#35261a] md:h-11 md:rounded-lg md:border-0 md:bg-transparent md:hover:bg-[#f4e9d8]/60 md:dark:bg-transparent md:dark:hover:bg-[#2f2217]/70 ${
                            isRtl ? 'pl-5 pr-8' : 'pl-8 pr-5'
                          }`}
                        >
                          <option
                            value=""
                            className="bg-[#fffdf9] text-[#2b1b10] dark:bg-[#221911] dark:text-[#faf2e4]"
                          >
                            {isEn ? 'All categories' : 'جميع الفئات'}
                          </option>
                          {topCategories.map((cat) => (
                            <option
                              key={cat.id}
                              value={cat.id}
                              className="bg-[#fffdf9] text-[#2b1b10] dark:bg-[#221911] dark:text-[#faf2e4]"
                            >
                              {cat.name}
                            </option>
                          ))}
                        </select>
                        <ChevronDown
                          className={`pointer-events-none absolute top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7c6047] dark:text-[#b89f80] ${
                            isRtl ? 'left-2' : 'right-2'
                          }`}
                          strokeWidth={2}
                        />
                      </div>

                      <div
                        aria-hidden="true"
                        className="hidden h-6 w-px shrink-0 bg-[#8a6238]/16 dark:bg-[#daa542]/18 md:block"
                      />

                      <div className="relative flex min-w-0 items-center md:w-[120px] lg:w-[126px] xl:w-[140px]">
                        <MapPin
                          className={`pointer-events-none absolute top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8d6840] dark:text-[#d9a952] ${
                            isRtl ? 'right-2.5' : 'left-2.5'
                          }`}
                          strokeWidth={1.8}
                        />
                        <select
                          value={selectedRegionId}
                          onChange={(e) => setSelectedRegionId(e.target.value)}
                          aria-label={isEn ? 'Saudi region' : 'المنطقة'}
                          className={`rifad-hero-focus h-10 w-full appearance-none rounded-xl border border-[#8a6238]/14 bg-[#f8f1e6]/75 text-[13px] font-medium text-[#2b1b10] transition-colors hover:bg-[#f4e9d8] dark:border-[#daa542]/18 dark:bg-[#2c2016] dark:text-[#faf2e4] dark:hover:bg-[#35261a] md:h-11 md:rounded-lg md:border-0 md:bg-transparent md:hover:bg-[#f4e9d8]/60 md:dark:bg-transparent md:dark:hover:bg-[#2f2217]/70 ${
                            isRtl ? 'pl-6 pr-8' : 'pl-8 pr-6'
                          }`}
                        >
                          <option
                            value=""
                            className="bg-[#fffdf9] text-[#2b1b10] dark:bg-[#221911] dark:text-[#faf2e4]"
                          >
                            {isEn ? 'All regions' : 'جميع المناطق'}
                          </option>
                          {topRegions.map((reg) => (
                            <option
                              key={reg.id}
                              value={reg.id}
                              className="bg-[#fffdf9] text-[#2b1b10] dark:bg-[#221911] dark:text-[#faf2e4]"
                            >
                              {reg.name}
                            </option>
                          ))}
                        </select>
                        <ChevronDown
                          className={`pointer-events-none absolute top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7c6047] dark:text-[#b89f80] ${
                            isRtl ? 'left-2' : 'right-2'
                          }`}
                          strokeWidth={2}
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      className={`rifad-hero-focus flex h-10 shrink-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-xl bg-gradient-to-b from-[#cb922e] to-[#ab7318] px-6 text-[14px] font-bold text-white shadow-[0_8px_20px_-8px_rgba(167,113,24,0.55)] transition-all duration-150 hover:brightness-105 active:scale-[0.98] dark:from-[#dfb050] dark:to-[#bf8827] dark:text-[#18110a] md:h-11 ${
                        isRtl ? 'md:mr-1.5' : 'md:ml-1.5'
                      }`}
                    >
                      {isEn ? 'Search' : 'بحث'}
                    </button>
                  </div>
                </form>
              ) : (
                /* Slides 2–4: Refined Gold Primary + Hairline Secondary CTAs */
                <div className="mt-4 flex flex-wrap items-center gap-2.5 md:mt-5 md:gap-3">
                  {currentSlide.primaryCta && (
                    <button
                      type="button"
                      onClick={() => handleCtaTarget(currentSlide.primaryCta!.target)}
                      className="rifad-hero-focus group inline-flex h-10 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-b from-[#cb922e] to-[#ab7318] px-5 text-[13.5px] font-bold text-white shadow-[0_10px_24px_-10px_rgba(167,113,24,0.58)] transition-all duration-150 hover:brightness-105 active:scale-[0.98] dark:from-[#dfb050] dark:to-[#bf8827] dark:text-[#19110a] md:h-11 md:px-6 md:text-[14.5px]"
                    >
                      <span>{currentSlide.primaryCta.label}</span>
                      <DirArrow
                        className={`h-4 w-4 transition-transform duration-150 ${
                          isRtl
                            ? 'group-hover:-translate-x-0.5'
                            : 'group-hover:translate-x-0.5'
                        }`}
                        strokeWidth={2}
                      />
                    </button>
                  )}

                  {currentSlide.secondaryCta && (
                    <button
                      type="button"
                      onClick={() => handleCtaTarget(currentSlide.secondaryCta!.target)}
                      className="rifad-hero-focus inline-flex h-10 cursor-pointer items-center justify-center whitespace-nowrap rounded-xl border border-[#7c562f]/28 bg-[#fffdf9]/90 px-5 text-[13.5px] font-bold text-[#332012] backdrop-blur-sm transition-colors duration-150 hover:border-[#c48b28]/60 hover:bg-[#fffdf9] active:scale-[0.98] dark:border-[#daa542]/38 dark:bg-[#231911]/85 dark:text-[#f8eedb] dark:hover:border-[#daa542]/70 dark:hover:bg-[#2d2016] md:h-11 md:px-6 md:text-[14.5px]"
                    >
                      {currentSlide.secondaryCta.label}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* LAYER 4: Refined Translucent Navigation Arrows (inside banner bounds) */}
          <div className={`pointer-events-none absolute inset-0 z-[3] hidden items-center justify-between px-3 xl:px-5 ${carousel.arrows ? 'lg:flex' : ''}`}>
            <button
              type="button"
              onClick={() => handleStep('prev')}
              aria-label={isEn ? 'Previous slide' : 'الشريحة السابقة'}
              className="rifad-hero-focus pointer-events-auto flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#7c562f]/18 bg-[#fffdf9]/76 text-[#3a2515] shadow-[0_6px_18px_-8px_rgba(43,27,16,0.28)] backdrop-blur-md transition-all duration-200 hover:border-[#c48b28]/55 hover:bg-[#fffdf9] hover:text-[#82541f] dark:border-[#daa542]/24 dark:bg-[#231911]/72 dark:text-[#f6ead5] dark:hover:border-[#daa542]/60 dark:hover:bg-[#2c1f15] xl:h-10 xl:w-10"
            >
              <PrevIcon className="h-[17px] w-[17px]" strokeWidth={1.85} />
            </button>

            <button
              type="button"
              onClick={() => handleStep('next')}
              aria-label={isEn ? 'Next slide' : 'الشريحة التالية'}
              className="rifad-hero-focus pointer-events-auto flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#7c562f]/18 bg-[#fffdf9]/76 text-[#3a2515] shadow-[0_6px_18px_-8px_rgba(43,27,16,0.28)] backdrop-blur-md transition-all duration-200 hover:border-[#c48b28]/55 hover:bg-[#fffdf9] hover:text-[#82541f] dark:border-[#daa542]/24 dark:bg-[#231911]/72 dark:text-[#f6ead5] dark:hover:border-[#daa542]/60 dark:hover:bg-[#2c1f15] xl:h-10 xl:w-10"
            >
              <NextIcon className="h-[17px] w-[17px]" strokeWidth={1.85} />
            </button>
          </div>

          {/*
            LAYER 5: Bottom Controls Dock
            - Desktop: tucked neatly on the quiet bottom-right inside banner bounds.
            - Mobile (<md): anchored left (`justify-start pr-[74px]`) so the floating AI assistant button
              at the bottom-right never overlaps carousel dots, arrows, or play/pause!
          */}
          <div
            dir="ltr"
            className="relative z-[3] mx-auto flex w-full max-w-[1280px] items-center justify-start gap-2 bg-[#fbf5ea] px-4 pb-3 pt-1 pe-[68px] dark:bg-[#16100b] sm:px-6 sm:pe-[74px] md:absolute md:inset-x-0 md:bottom-0 md:justify-end md:bg-transparent md:px-14 md:pb-3 md:pe-14 md:pt-0 dark:md:bg-transparent lg:px-16 lg:pe-16"
          >
            <div dir={dir} className="flex items-center gap-2 sm:gap-2.5">
              <div
                role="tablist"
                aria-label={isEn ? 'Hero banner slides' : 'شرائح البانر الرئيسي'}
                className={`items-center gap-1.5 sm:gap-2 ${carousel.dots ? 'flex' : 'hidden'}`}
              >
                {slides.map((slide, idx) => {
                  const isActive = idx === safeSlide;
                  const isPassed = idx < safeSlide;
                  return (
                    <button
                      key={slide.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-label={
                        isEn ? `Go to slide ${idx + 1}` : `الانتقال إلى الشريحة ${idx + 1}`
                      }
                      onClick={() => goToSlide(idx)}
                      className="rifad-hero-focus group flex h-7 cursor-pointer items-center py-2"
                    >
                      <span
                        className={`relative block h-[2.5px] overflow-hidden rounded-full transition-all duration-300 ${
                          isActive
                            ? 'w-9 bg-[#3a2515]/24 dark:bg-[#faf2e4]/24 sm:w-12 md:w-14'
                            : 'w-4 bg-[#3a2515]/22 group-hover:bg-[#b87f1e]/55 dark:bg-[#faf2e4]/22 sm:w-6 md:w-7'
                        }`}
                      >
                        {(isPassed || isActive) && (
                          <span
                            className={`absolute inset-0 transition-opacity duration-300 ${
                              isActive
                                ? 'bg-gradient-to-r from-[#b67b16] to-[#dfa944] dark:from-[#c78f28] dark:to-[#ecc16c]'
                                : 'bg-[#b87f1e]/60 dark:bg-[#daa542]/60'
                            }`}
                          />
                        )}
                      </span>
                    </button>
                  );
                })}

                <span
                  dir="ltr"
                  className="rounded-full bg-[#fffdf9]/82 px-2 py-0.5 tabular-nums text-[11.5px] font-semibold text-[#4b321d] backdrop-blur-xs dark:bg-[#1e150e]/78 dark:text-[#e7d6be] sm:ms-1 sm:text-[12px]"
                >
                  {String(safeSlide + 1).padStart(2, '0')} / {String(totalSlides).padStart(2, '0')}
                </span>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleStep('prev')}
                  aria-label={isEn ? 'Previous slide' : 'الشريحة السابقة'}
                  className={`rifad-hero-focus h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#7c562f]/20 bg-[#fffdf9]/88 text-[#3a2515] backdrop-blur-sm transition-colors hover:border-[#c48b28]/50 hover:bg-[#fffdf9] dark:border-[#daa542]/26 dark:bg-[#231911]/78 dark:text-[#f6ead5] lg:hidden ${carousel.arrows ? 'flex' : 'hidden'}`}
                >
                  <PrevIcon className="h-3.5 w-3.5" strokeWidth={1.9} />
                </button>

                <button
                  type="button"
                  onClick={() => handleStep('next')}
                  aria-label={isEn ? 'Next slide' : 'الشريحة التالية'}
                  className={`rifad-hero-focus h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#7c562f]/20 bg-[#fffdf9]/88 text-[#3a2515] backdrop-blur-sm transition-colors hover:border-[#c48b28]/50 hover:bg-[#fffdf9] dark:border-[#daa542]/26 dark:bg-[#231911]/78 dark:text-[#f6ead5] lg:hidden ${carousel.arrows ? 'flex' : 'hidden'}`}
                >
                  <NextIcon className="h-3.5 w-3.5" strokeWidth={1.9} />
                </button>

                {carousel.autoplay && <button
                  type="button"
                  onClick={() => setUserPaused((p) => !p)}
                  aria-pressed={userPaused}
                  aria-label={
                    userPaused
                      ? isEn
                        ? 'Resume autoplay'
                        : 'تشغيل التبديل التلقائي'
                      : isEn
                        ? 'Pause autoplay'
                        : 'إيقاف التشغيل التلقائي'
                  }
                  className="rifad-hero-focus flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#7c562f]/20 bg-[#fffdf9]/88 text-[#3a2515] backdrop-blur-sm transition-colors hover:border-[#c48b28]/50 hover:bg-[#fffdf9] dark:border-[#daa542]/26 dark:bg-[#231911]/78 dark:text-[#f6ead5] md:ms-1"
                >
                  {userPaused ? (
                    <Play className="h-3 w-3 fill-current" />
                  ) : (
                    <Pause className="h-3 w-3 fill-current" />
                  )}
                </button>}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Accessible Commission Offer Details Modal (Preserving Actual Rules) */}
      {offerModalOpen && (
        <div
          dir={dir}
          role="dialog"
          aria-modal="true"
          aria-label={isEn ? 'Sales commission exemption details' : 'تفاصيل إعفاء عمولة البيع'}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#140d07]/60 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOfferModalOpen(false);
          }}
        >
          <div className="relative max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#8a6238]/24 bg-[#fffdf9] p-6 shadow-2xl dark:border-[#daa542]/28 dark:bg-[#1e1610]">
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-[20px] font-bold text-[#2b1b10] dark:text-[#faf2e4]">
                  {text(promo.title)}
                </h2>
                <p className="mt-1 text-[13.5px] text-[#7c6047] dark:text-[#b0997c]">
                  {text(promo.subtitle)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOfferModalOpen(false)}
                aria-label={isEn ? 'Close' : 'إغلاق'}
                className="rifad-hero-focus flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#8a6238]/20 text-[#5a402a] transition-colors hover:bg-[#f4ece0] dark:border-[#daa542]/24 dark:text-[#dfcbb0] dark:hover:bg-[#2a1f16]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-[14.5px] leading-[1.75] text-[#4e3522] dark:text-[#dfcbb0]">
              {text(promo.description)}
            </p>

            <ul className="mt-4 space-y-2.5 border-y border-[#8a6238]/14 py-4 text-[14px] leading-relaxed text-[#2b1b10] dark:border-[#daa542]/18 dark:text-[#faf2e4]">
              {pickList(promo.bullets, lang).map((bullet) => (
                <li key={bullet} className="flex items-start gap-2.5">
                  <Check className="mt-1 h-4 w-4 shrink-0 text-[#c28824] dark:text-[#daa542]" />
                  <span>{text({ ar: bullet, en: bullet })}</span>
                </li>
              ))}
            </ul>

            <div className="mt-5 flex flex-wrap items-center justify-end gap-2.5">
              {onHowItWorks && (
                <button
                  type="button"
                  onClick={() => {
                    setOfferModalOpen(false);
                    onHowItWorks();
                  }}
                  className="rifad-hero-focus cursor-pointer rounded-xl border border-[#8a6238]/24 px-4 py-2.5 text-[14px] font-semibold text-[#3a2515] hover:bg-[#f4ece0] dark:border-[#daa542]/28 dark:text-[#faf2e4] dark:hover:bg-[#2b2017]"
                >
                  {isEn ? 'How RIFAD works' : 'كيف يعمل رِفاد'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setOfferModalOpen(false)}
                className="rifad-hero-focus cursor-pointer rounded-xl bg-gradient-to-b from-[#cb922e] to-[#ab7318] px-6 py-2.5 text-[14px] font-bold text-white hover:brightness-105 dark:from-[#dfb050] dark:to-[#bf8827] dark:text-[#18110a]"
              >
                {text(promo.closeLabel)}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

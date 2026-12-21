import { BRAND, BRAND_LOGO, BRAND_LOGO_HORIZONTAL_RATIO } from '../lib/brand';
import { useCms } from '../lib/cms/context';
import { resolveImageRef, type ResolvedImage } from '../lib/cms/runtime';

export type BrandLogoVariant = 'header' | 'footer' | 'icon' | 'auth' | 'loader';
export type BrandLogoSurface = 'auto' | 'light' | 'dark';

const HORIZONTAL_SRCSET_WEBP = `${BRAND_LOGO.webp256} 256w, ${BRAND_LOGO.webp384} 384w, ${BRAND_LOGO.webp512} 512w`;
const HORIZONTAL_REVERSED_SRCSET_PNG = `${BRAND_LOGO.reversed256} 256w, ${BRAND_LOGO.reversed384} 384w, ${BRAND_LOGO.reversed512} 512w`;
const HORIZONTAL_SIZES = '(max-width: 768px) 256px, (max-width: 1280px) 384px, 512px';

const VARIANT_LAYOUT: Record<
  BrandLogoVariant,
  { mode: 'horizontal' | 'symbol'; png: string; webp: string; reversedPng: string }
> = {
  header: {
    mode: 'horizontal',
    png: BRAND_LOGO.png512,
    webp: BRAND_LOGO.webp512,
    reversedPng: BRAND_LOGO.reversed512,
  },
  footer: {
    mode: 'horizontal',
    png: BRAND_LOGO.png384,
    webp: BRAND_LOGO.webp384,
    reversedPng: BRAND_LOGO.reversed384,
  },
  auth: {
    mode: 'horizontal',
    png: BRAND_LOGO.png512,
    webp: BRAND_LOGO.webp512,
    reversedPng: BRAND_LOGO.reversed512,
  },
  loader: {
    mode: 'symbol',
    png: BRAND_LOGO.symbol128,
    webp: BRAND_LOGO.symbolWebp128,
    reversedPng: BRAND_LOGO.symbolReversed128,
  },
  icon: {
    mode: 'symbol',
    png: BRAND_LOGO.symbol128,
    webp: BRAND_LOGO.symbolWebp256,
    reversedPng: BRAND_LOGO.symbolReversed256,
  },
};

export interface BrandLogoProps {
  variant?: BrandLogoVariant;
  /**
   * Actual surrounding background surface:
   * - 'light': always original brown & gold logo
   * - 'dark': always reversed warm-ivory & gold transparent logo
   * - 'auto': swaps instantly via CSS theme class (no JS flash or inversion filters)
   */
  surface?: BrandLogoSurface;
  className?: string;
  /** When true (default), image is decorative beside visible brand text. */
  decorative?: boolean;
  loading?: 'eager' | 'lazy';
}

/**
 * Central official logo — transparent PNG/WebP variants only (zero inversion filters).
 * Automatically adapts to surrounding surface & light/dark theme without flicker.
 */
export function BrandLogo({
  variant = 'icon',
  surface,
  className = 'h-full w-full object-contain',
  decorative = true,
  loading = 'lazy',
}: BrandLogoProps) {
  const { docs, media } = useCms();
  const layout = VARIANT_LAYOUT[variant];
  const horizontal = layout.mode === 'horizontal';
  const brandName = docs.branding.name.ar || BRAND.nameAr;
  const alt = decorative ? '' : variant === 'header' || variant === 'footer' ? brandName : 'RIFAD';
  const resolvedSurface: BrandLogoSurface = surface ?? (variant === 'footer' ? 'dark' : 'auto');
  const w = horizontal ? BRAND_LOGO_HORIZONTAL_RATIO.width : 128;
  const h = horizontal ? BRAND_LOGO_HORIZONTAL_RATIO.height : 128;

  // Empty CMS logo slots keep the official built-in artwork below.
  const logos = docs.branding.logos;
  const customLight = resolveImageRef(horizontal ? logos.lightBackground || logos.primary : logos.symbol, media);
  const customDark = resolveImageRef(
    horizontal ? (variant === 'footer' && logos.footer) || logos.darkBackground : logos.symbol,
    media
  );
  const renderCustom = (image: ResolvedImage, extraClass: string) => (
    <img
      src={image.src}
      srcSet={image.srcSet}
      alt={alt}
      width={image.width || w}
      height={image.height || h}
      decoding="async"
      loading={loading}
      className={`rifad-brand-logo__img ${extraClass} ${className}`.trim()}
    />
  );

  if (resolvedSurface === 'light' && customLight) return renderCustom(customLight, '');
  if (resolvedSurface === 'dark' && customDark) return renderCustom(customDark, 'rifad-brand-logo__img--reversed');
  if (resolvedSurface === 'auto' && (customLight || customDark)) {
    return (
      <span className="rifad-brand-logo inline-flex items-center justify-center w-full h-full">
        {customLight ? (
          renderCustom(customLight, 'dark:hidden')
        ) : (
          <picture className="inline-flex items-center justify-center w-full h-full dark:hidden">
            {horizontal ? (
              <source type="image/webp" srcSet={HORIZONTAL_SRCSET_WEBP} sizes={HORIZONTAL_SIZES} />
            ) : layout.webp.endsWith('.webp') ? (
              <source type="image/webp" srcSet={layout.webp} />
            ) : null}
            <img
              src={layout.png}
              alt={alt}
              width={w}
              height={h}
              decoding="async"
              loading={loading}
              className={`rifad-brand-logo__img ${className}`.trim()}
            />
          </picture>
        )}
        {customDark ? (
          renderCustom(customDark, 'rifad-brand-logo__img--reversed hidden dark:block')
        ) : (
          <img
            src={layout.reversedPng}
            srcSet={horizontal ? HORIZONTAL_REVERSED_SRCSET_PNG : undefined}
            sizes={horizontal ? HORIZONTAL_SIZES : undefined}
            alt={alt}
            width={w}
            height={h}
            decoding="async"
            loading={loading}
            className={`rifad-brand-logo__img rifad-brand-logo__img--reversed hidden dark:block ${className}`.trim()}
          />
        )}
      </span>
    );
  }

  if (resolvedSurface === 'light') {
    return (
      <picture className="rifad-brand-logo">
        {horizontal ? (
          <source type="image/webp" srcSet={HORIZONTAL_SRCSET_WEBP} sizes={HORIZONTAL_SIZES} />
        ) : layout.webp.endsWith('.webp') ? (
          <source type="image/webp" srcSet={layout.webp} />
        ) : null}
        <img
          src={layout.png}
          alt={alt}
          width={w}
          height={h}
          decoding="async"
          loading={loading}
          className={`rifad-brand-logo__img ${className}`.trim()}
        />
      </picture>
    );
  }

  if (resolvedSurface === 'dark') {
    return (
      <img
        src={layout.reversedPng}
        srcSet={horizontal ? HORIZONTAL_REVERSED_SRCSET_PNG : undefined}
        sizes={horizontal ? HORIZONTAL_SIZES : undefined}
        alt={alt}
        width={w}
        height={h}
        decoding="async"
        loading={loading}
        className={`rifad-brand-logo__img rifad-brand-logo__img--reversed ${className}`.trim()}
      />
    );
  }

  // 'auto': render both transparent assets with pure CSS theme switching (zero JS flicker)
  return (
    <span className="rifad-brand-logo inline-flex items-center justify-center w-full h-full">
      <picture className="inline-flex items-center justify-center w-full h-full dark:hidden">
        {horizontal ? (
          <source type="image/webp" srcSet={HORIZONTAL_SRCSET_WEBP} sizes={HORIZONTAL_SIZES} />
        ) : layout.webp.endsWith('.webp') ? (
          <source type="image/webp" srcSet={layout.webp} />
        ) : null}
        <img
          src={layout.png}
          alt={alt}
          width={w}
          height={h}
          decoding="async"
          loading={loading}
          className={`rifad-brand-logo__img ${className}`.trim()}
        />
      </picture>
      <img
        src={layout.reversedPng}
        srcSet={horizontal ? HORIZONTAL_REVERSED_SRCSET_PNG : undefined}
        sizes={horizontal ? HORIZONTAL_SIZES : undefined}
        alt={alt}
        width={w}
        height={h}
        decoding="async"
        loading={loading}
        className={`rifad-brand-logo__img rifad-brand-logo__img--reversed hidden dark:block ${className}`.trim()}
      />
    </span>
  );
}
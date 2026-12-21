/** Customer-facing RIFAD brand constants (do not use for env/API/audit ids). */
export const BRAND = {
  nameAr: 'رِفاد',
  nameEn: 'RIFAD',
  taglineAr: 'سوق الحلال والحيوانات',
  taglineEn: 'Livestock & Animal Marketplace',
} as const;

/** Official owner-approved unified horizontal lockup (PNG/WebP raster only). */
export const BRAND_LOGO = {
  master: '/assets/brand/rifad-official-logo-master.png',
  png128: '/assets/brand/rifad-official-logo-128.png',
  png256: '/assets/brand/rifad-official-logo-256.png',
  png384: '/assets/brand/rifad-official-logo-384.png',
  png512: '/assets/brand/rifad-official-logo-512.png',
  png640: '/assets/brand/rifad-official-logo-640.png',
  webp128: '/assets/brand/rifad-official-logo-128.webp',
  webp256: '/assets/brand/rifad-official-logo-256.webp',
  webp384: '/assets/brand/rifad-official-logo-384.webp',
  webp512: '/assets/brand/rifad-official-logo-512.webp',
  webp640: '/assets/brand/rifad-official-logo-640.webp',
  /** Official reversed ivory (#FFF8EE) & gold transparent variants for dark surfaces. */
  reversed256: '/assets/brand/rifad-official-logo-256-reversed.png',
  reversed384: '/assets/brand/rifad-official-logo-384-reversed.png',
  reversed512: '/assets/brand/rifad-official-logo-512-reversed.png',
  /** Animal symbol only — favicons, PWA, compact squares (not horizontal squeeze). */
  symbolMaster: '/assets/brand/rifad-official-symbol-master.png',
  symbol128: '/assets/brand/rifad-official-symbol-128.png',
  symbol256: '/assets/brand/rifad-official-symbol-256.png',
  symbolWebp128: '/assets/brand/rifad-official-symbol-128.webp',
  symbolWebp256: '/assets/brand/rifad-official-symbol-256.webp',
  symbolReversed128: '/assets/brand/rifad-official-symbol-128-reversed.png',
  symbolReversed256: '/assets/brand/rifad-official-symbol-256-reversed.png',
  favicon16: '/assets/brand/favicon-16.png',
  favicon32: '/assets/brand/favicon-32.png',
  appleTouch180: '/assets/brand/apple-touch-icon-180.png',
  pwa512: '/assets/brand/pwa-512.png',
} as const;

/** Intrinsic layout ratio of the unified horizontal master (width × height). */
export const BRAND_LOGO_HORIZONTAL_RATIO = { width: 512, height: 128 } as const;

export function brandPageTitle(locale: 'ar' | 'en'): string {
  return locale === 'en'
    ? `${BRAND.nameEn} — ${BRAND.taglineEn}`
    : `${BRAND.nameAr} — ${BRAND.taglineAr}`;
}

/** Absolute logo URL for email/report HTML when a public base is known. */
export function brandLogoUrlForBase(
  publicBaseUrl: string,
  size: '256' | '384' | '512' = '256'
): string {
  const base = publicBaseUrl.replace(/\/$/, '');
  const rel =
    size === '512'
      ? BRAND_LOGO.png512
      : size === '384'
        ? BRAND_LOGO.png384
        : BRAND_LOGO.png256;
  return `${base}${rel}`;
}
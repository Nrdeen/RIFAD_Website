/**
 * Built-in approved Tasmem4 / RIFAD artwork that CMS documents may reference as `asset:<key>`.
 * These are the defaults; uploaded replacements live in the CMS media library (`media:<id>`).
 */

export interface BuiltinAsset {
  key: string;
  src: string;
  srcSet?: string;
  fallbackSrc?: string;
  width: number;
  height: number;
  labelAr: string;
  labelEn: string;
  group: 'hero' | 'banner' | 'logo' | 'icon' | 'menu' | 'category';
}

const list: BuiltinAsset[] = [
  {
    key: 'hero-1',
    src: '/assets/hero/slide-1-1774.webp',
    srcSet:
      '/assets/hero/slide-1-768.webp 768w, /assets/hero/slide-1-1280.webp 1280w, /assets/hero/slide-1-1774.webp 1774w',
    fallbackSrc: '/assets/aistudio/image_5fa5c1e5.png',
    width: 1774,
    height: 887,
    labelAr: 'بانر الرئيسية 1 — السوق',
    labelEn: 'Home banner 1 — marketplace',
    group: 'hero',
  },
  {
    key: 'hero-2',
    src: '/assets/hero/slide-2-1774.webp',
    srcSet:
      '/assets/hero/slide-2-768.webp 768w, /assets/hero/slide-2-1280.webp 1280w, /assets/hero/slide-2-1774.webp 1774w',
    fallbackSrc: '/assets/aistudio/image_b62e45ea.png',
    width: 1774,
    height: 887,
    labelAr: 'بانر الرئيسية 2 — الأغنام',
    labelEn: 'Home banner 2 — sheep',
    group: 'hero',
  },
  {
    key: 'hero-3',
    src: '/assets/hero/slide-3-1774.webp',
    srcSet:
      '/assets/hero/slide-3-768.webp 768w, /assets/hero/slide-3-1280.webp 1280w, /assets/hero/slide-3-1774.webp 1774w',
    fallbackSrc: '/assets/aistudio/image_ffb353bc.png',
    width: 1774,
    height: 887,
    labelAr: 'بانر الرئيسية 3 — الإبل',
    labelEn: 'Home banner 3 — camels',
    group: 'hero',
  },
  {
    key: 'hero-4',
    src: '/assets/hero/slide-4-1774.webp',
    srcSet:
      '/assets/hero/slide-4-768.webp 768w, /assets/hero/slide-4-1280.webp 1280w, /assets/hero/slide-4-1774.webp 1774w',
    fallbackSrc: '/assets/aistudio/image_4cc2ab71.png',
    width: 1774,
    height: 887,
    labelAr: 'بانر الرئيسية 4 — المربون',
    labelEn: 'Home banner 4 — breeders',
    group: 'hero',
  },
  {
    key: 'inner-light',
    src: '/assets/aistudio/image_72b2c0c4.png',
    width: 2172,
    height: 724,
    labelAr: 'خلفية البانر الداخلي (فاتح)',
    labelEn: 'Inner banner background (light)',
    group: 'banner',
  },
  {
    key: 'inner-dark',
    src: '/src/assets/images/inner_banner_dark_1797775949509.jpg',
    width: 1376,
    height: 768,
    labelAr: 'خلفية البانر الداخلي (داكن)',
    labelEn: 'Inner banner background (dark)',
    group: 'banner',
  },
  {
    key: 'logo-official',
    src: '/assets/brand/rifad-official-logo-512.png',
    width: 512,
    height: 128,
    labelAr: 'الشعار الرسمي (خلفية فاتحة)',
    labelEn: 'Official logo (light background)',
    group: 'logo',
  },
  {
    key: 'logo-reversed',
    src: '/assets/brand/rifad-official-logo-512-reversed.png',
    width: 512,
    height: 128,
    labelAr: 'الشعار الرسمي (خلفية داكنة)',
    labelEn: 'Official logo (dark background)',
    group: 'logo',
  },
  {
    key: 'logo-symbol',
    src: '/assets/brand/rifad-official-symbol-256.png',
    width: 256,
    height: 256,
    labelAr: 'رمز رِفاد',
    labelEn: 'RIFAD symbol',
    group: 'logo',
  },
  {
    key: 'favicon-32',
    src: '/assets/brand/favicon-32.png',
    width: 32,
    height: 32,
    labelAr: 'أيقونة المتصفح',
    labelEn: 'Browser favicon',
    group: 'icon',
  },
  {
    key: 'apple-touch-180',
    src: '/assets/brand/apple-touch-icon-180.png',
    width: 180,
    height: 180,
    labelAr: 'أيقونة أجهزة آبل',
    labelEn: 'Apple touch icon',
    group: 'icon',
  },
  {
    key: 'pwa-192',
    src: '/assets/brand/rifad-official-symbol-256.png',
    width: 256,
    height: 256,
    labelAr: 'أيقونة التطبيق 192',
    labelEn: 'App icon 192',
    group: 'icon',
  },
  {
    key: 'pwa-512',
    src: '/assets/brand/pwa-512.png',
    width: 512,
    height: 512,
    labelAr: 'أيقونة التطبيق 512',
    labelEn: 'App icon 512',
    group: 'icon',
  },
  {
    key: 'og-default',
    src: '/assets/brand/rifad-official-logo-512.png',
    width: 512,
    height: 128,
    labelAr: 'صورة المشاركة الافتراضية',
    labelEn: 'Default share image',
    group: 'logo',
  },
  {
    key: 'menu-listings',
    src: '/src/assets/images/hero_saudi_livestock_1794608168927.jpg',
    width: 1200,
    height: 800,
    labelAr: 'صورة قائمة الإعلانات',
    labelEn: 'Listings menu image',
    group: 'menu',
  },
  {
    key: 'menu-purpose',
    src: '/src/assets/images/hero_market_heritage_arch_1795288734346.jpg',
    width: 1200,
    height: 800,
    labelAr: 'صورة الإعلانات حسب الغرض',
    labelEn: 'Purpose menu image',
    group: 'menu',
  },
  {
    key: 'menu-seasons',
    src: '/src/assets/images/hero_photo_occasions_1795297964259.jpg',
    width: 1200,
    height: 800,
    labelAr: 'صورة المناسبات',
    labelEn: 'Occasions menu image',
    group: 'menu',
  },
  {
    key: 'menu-breeders',
    src: '/src/assets/images/hero_seller_ranch_1795031279075.jpg',
    width: 1200,
    height: 800,
    labelAr: 'صورة المربين',
    labelEn: 'Breeders menu image',
    group: 'menu',
  },
  {
    key: 'menu-tools',
    src: '/src/assets/images/hero_photo_weights_1795297964240.jpg',
    width: 1200,
    height: 800,
    labelAr: 'صورة الأدوات',
    labelEn: 'Tools menu image',
    group: 'menu',
  },
  {
    key: 'menu-transport',
    src: '/src/assets/images/hero_livestock_transport_1795288735598.jpg',
    width: 1200,
    height: 800,
    labelAr: 'صورة النقل',
    labelEn: 'Transport menu image',
    group: 'menu',
  },
  {
    key: 'menu-sunrise',
    src: '/src/assets/images/hero_photo_ranch_sunrise_1795297964222.jpg',
    width: 1200,
    height: 800,
    labelAr: 'صورة المراح',
    labelEn: 'Ranch sunrise image',
    group: 'menu',
  },
  {
    key: 'cat-sheep',
    src: '/assets/aistudio/image_49b44baa.png',
    width: 1200,
    height: 800,
    labelAr: 'صورة الأغنام',
    labelEn: 'Sheep image',
    group: 'category',
  },
  {
    key: 'cat-goats',
    src: '/src/assets/images/breed_ardhi_goat_1794608169786.jpg',
    width: 1200,
    height: 800,
    labelAr: 'صورة الماعز',
    labelEn: 'Goats image',
    group: 'category',
  },
  {
    key: 'cat-camels',
    src: '/src/assets/images/cat_maghateer_camels_1795789306949.jpg',
    width: 1200,
    height: 800,
    labelAr: 'صورة الإبل',
    labelEn: 'Camels image',
    group: 'category',
  },
  {
    key: 'cat-cattle',
    src: '/src/assets/images/cat_beef_cattle_1795789307135.jpg',
    width: 1200,
    height: 800,
    labelAr: 'صورة الأبقار',
    labelEn: 'Cattle image',
    group: 'category',
  },
  {
    key: 'cat-breeding',
    src: '/src/assets/images/breed_najdi_sheep_1794608169810.jpg',
    width: 1200,
    height: 800,
    labelAr: 'صورة التربية',
    labelEn: 'Breeding image',
    group: 'category',
  },
];

export const BUILTIN_ASSETS: Record<string, BuiltinAsset> = Object.fromEntries(list.map((a) => [a.key, a]));

export function listBuiltinAssets(group?: BuiltinAsset['group']): BuiltinAsset[] {
  return group ? list.filter((a) => a.group === group) : [...list];
}

export function isBuiltinAssetRef(ref: string): boolean {
  return ref.startsWith('asset:') && Boolean(BUILTIN_ASSETS[ref.slice(6)]);
}

export const MEDIA_ID_RE = /^cmsm_[a-f0-9]{24}$/;

export function isMediaRef(ref: string): boolean {
  return ref.startsWith('media:') && MEDIA_ID_RE.test(ref.slice(6));
}

export function mediaIdFromRef(ref: string): string | null {
  return isMediaRef(ref) ? ref.slice(6) : null;
}

export function isValidImageRef(ref: unknown): ref is string {
  return typeof ref === 'string' && (ref === '' || isBuiltinAssetRef(ref) || isMediaRef(ref));
}

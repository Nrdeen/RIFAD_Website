import type { PageBannerVariant } from '../components/PageBanner';

export type PageBannerTheme =
  | 'listings'
  | 'breeds'
  | 'breeders'
  | 'services'
  | 'occasions'
  | 'weights'
  | 'feast'
  | 'transport'
  | 'feed'
  | 'commission'
  | 'pricing'
  | 'howto'
  | 'contact'
  | 'about'
  | 'home-studio'
  | 'default';

export interface PageBannerSlide {
  id: string;
  imageSrc: string;
  imageAltAr: string;
  imageAltEn: string;
  imageWidth: number;
  imageHeight: number;
  objectPositionClass: string;
  captionAr?: string;
  captionEn?: string;
}

const DEFAULT_SLIDES: Record<PageBannerTheme, PageBannerSlide[]> = {
  listings: [
    {
      id: 'listings-1',
      imageSrc: '/src/assets/images/hero_saudi_livestock_1794608168927.jpg',
      imageAltAr: 'مراح أغنام سعودي منظم يعرض سلالات النعيمي والنجدي والحري',
      imageAltEn: 'Organized Saudi sheep ranch showcasing Naimi, Najdi, and Harri breeds',
      imageWidth: 1600,
      imageHeight: 900,
      objectPositionClass: 'object-center',
    },
    {
      id: 'listings-2',
      imageSrc: '/src/assets/images/listings_hero_sheep_pen_1795504704605.jpg',
      imageAltAr: 'حظائر أغنام مجهزة للبيع المباشر في المملكة',
      imageAltEn: 'Equipped livestock pens across Saudi Arabia',
      imageWidth: 1600,
      imageHeight: 900,
      objectPositionClass: 'object-center',
    },
  ],
  breeds: [
    {
      id: 'breeds-1',
      imageSrc: '/src/assets/images/hero_breeds_discovery_1795031278390.jpg',
      imageAltAr: 'دليل السلالات السعودية الأصيلة ومؤشر الأسعار',
      imageAltEn: 'Saudi pure livestock breeds guide and price index',
      imageWidth: 1600,
      imageHeight: 900,
      objectPositionClass: 'object-center',
    },
  ],
  breeders: [
    {
      id: 'breeders-1',
      imageSrc: '/src/assets/images/hero_seller_ranch_1795031279075.jpg',
      imageAltAr: 'المربون الموثقون وأصحاب المراحات المعتمدة في المملكة',
      imageAltEn: 'Verified Saudi livestock breeders and ranches',
      imageWidth: 1600,
      imageHeight: 900,
      objectPositionClass: 'object-[34%_54%]',
    },
  ],
  services: [
    {
      id: 'services-1',
      imageSrc: '/src/assets/images/hero_livestock_transport_1795288735598.jpg',
      imageAltAr: 'خدمات النقل المجهز والرعاية البيطرية للمواشي',
      imageAltEn: 'Equipped livestock transport and veterinary support services',
      imageWidth: 1600,
      imageHeight: 900,
      objectPositionClass: 'object-center',
    },
  ],
  occasions: [
    {
      id: 'occasions-1',
      imageSrc: '/src/assets/images/hero_photo_occasions_1795297964259.jpg',
      imageAltAr: 'مواشي مختارة للعقيقة والأضحى والولائم في المملكة',
      imageAltEn: 'Livestock prepared for Aqiqa, Eid Al-Adha, and feasts',
      imageWidth: 1600,
      imageHeight: 900,
      objectPositionClass: 'object-center',
    },
  ],
  weights: [
    {
      id: 'weights-1',
      imageSrc: '/src/assets/images/hero_photo_weights_1795297964240.jpg',
      imageAltAr: 'حاسبة الأوزان ونسبة التصافي للذبائح',
      imageAltEn: 'Livestock live weight and dressed carcass yield calculator',
      imageWidth: 1600,
      imageHeight: 900,
      objectPositionClass: 'object-center',
    },
  ],
  feast: [
    {
      id: 'feast-1',
      imageSrc: '/src/assets/images/hero_feast_hospitality_1795288734921.jpg',
      imageAltAr: 'حاسبة الولائم والضيافة السعودية',
      imageAltEn: 'Smart Saudi feast and hospitality calculator',
      imageWidth: 1600,
      imageHeight: 900,
      objectPositionClass: 'object-center',
    },
  ],
  transport: [
    {
      id: 'transport-1',
      imageSrc: '/src/assets/images/hero_livestock_transport_1795288735598.jpg',
      imageAltAr: 'حاسبة تكلفة نقل المواشي بين مناطق المملكة',
      imageAltEn: 'Inter-region livestock transport estimator',
      imageWidth: 1600,
      imageHeight: 900,
      objectPositionClass: 'object-center',
    },
  ],
  feed: [
    {
      id: 'feed-1',
      imageSrc: '/src/assets/images/hero_green_pasture_sunset_1795288735497.jpg',
      imageAltAr: 'مخطط الأعلاف والبرسيم والشعير للقطيع',
      imageAltEn: 'Herd barley and alfalfa feed budget planner',
      imageWidth: 1600,
      imageHeight: 900,
      objectPositionClass: 'object-center',
    },
  ],
  commission: [
    {
      id: 'commission-1',
      imageSrc: '/src/assets/images/hero_photo_finance_1795297964123.jpg',
      imageAltAr: 'حاسبة رسوم وعمولة المنصة والسداد البنكي',
      imageAltEn: 'Platform fee calculator and bank transfer settlement',
      imageWidth: 1600,
      imageHeight: 900,
      objectPositionClass: 'object-center',
    },
  ],
  pricing: [
    {
      id: 'pricing-1',
      imageSrc: '/src/assets/images/hero_market_heritage_arch_1795288734346.jpg',
      imageAltAr: 'مزايا العضوية وباقات التمييز في رِفاد',
      imageAltEn: 'Marketplace membership privileges and featured listings',
      imageWidth: 1600,
      imageHeight: 900,
      objectPositionClass: 'object-center',
    },
  ],
  howto: [
    {
      id: 'howto-1',
      imageSrc: '/src/assets/images/hero_photo_howto_1795297964183.jpg',
      imageAltAr: 'دليل الشراء والبيع الآمن في رِفاد',
      imageAltEn: 'How to buy and sell safely on RIFAD',
      imageWidth: 1600,
      imageHeight: 900,
      objectPositionClass: 'object-center',
    },
  ],
  contact: [
    {
      id: 'contact-1',
      imageSrc: '/src/assets/images/hero_photo_ranch_sunrise_1795297964222.jpg',
      imageAltAr: 'التواصل مع فريق دعم رِفاد',
      imageAltEn: 'Contact RIFAD marketplace support',
      imageWidth: 1600,
      imageHeight: 900,
      objectPositionClass: 'object-center',
    },
  ],
  about: [
    {
      id: 'about-1',
      imageSrc: '/src/assets/images/hero_market_heritage_arch_1795288734346.jpg',
      imageAltAr: 'عن منصة رِفاد للمواشي السعودية',
      imageAltEn: 'About RIFAD Saudi livestock marketplace',
      imageWidth: 1600,
      imageHeight: 900,
      objectPositionClass: 'object-center',
    },
  ],
  'home-studio': [
    {
      id: 'home-studio-1',
      imageSrc: '/src/assets/images/hero_photo_weights_1795297964240.jpg',
      imageAltAr: 'حاسبات السوق الفورية والأدوات التفاعلية في رِفاد',
      imageAltEn: 'RIFAD instant market calculators studio',
      imageWidth: 1600,
      imageHeight: 900,
      objectPositionClass: 'object-center',
    },
  ],
  default: [
    {
      id: 'default-1',
      imageSrc: '/src/assets/images/hero_saudi_livestock_1794608168927.jpg',
      imageAltAr: 'رِفاد — منصة سعودية لبيع وشراء المواشي',
      imageAltEn: 'RIFAD — Saudi livestock marketplace',
      imageWidth: 1600,
      imageHeight: 900,
      objectPositionClass: 'object-center',
    },
  ],
};

export function resolveBannerSlides(
  theme?: PageBannerTheme,
  _variant?: PageBannerVariant,
  customSlides?: PageBannerSlide[]
): PageBannerSlide[] {
  if (Array.isArray(customSlides) && customSlides.length > 0) {
    return customSlides;
  }
  const key = theme && DEFAULT_SLIDES[theme] ? theme : 'default';
  return DEFAULT_SLIDES[key];
}

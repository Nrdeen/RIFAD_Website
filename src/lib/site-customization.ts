export type SiteThemePresetId =
  | 'heritage'
  | 'desert-royal'
  | 'oasis-emerald'
  | 'najdi-slate'
  | 'custom';

export type SiteButtonRadius = 'sharp' | 'rounded' | 'pill';

export type AnnouncementTargetPage =
  | 'listings'
  | 'pricing'
  | 'add'
  | 'occasions'
  | 'contact'
  | 'commission'
  | 'breeds';

export type AnnouncementTone = 'dark-gold' | 'primary' | 'warm-cream';

export type EditablePageBannerKey =
  | 'listings'
  | 'breeds'
  | 'occasions'
  | 'pricing'
  | 'commission'
  | 'services'
  | 'breeders'
  | 'how-it-works'
  | 'help'
  | 'contact';

export const EDITABLE_PAGE_BANNER_LABELS: Record<EditablePageBannerKey, string> = {
  listings: 'سوق الإعلانات',
  breeds: 'السلالات ومؤشر الأسعار',
  occasions: 'ركن المناسبات',
  pricing: 'صفحة باقاتنا',
  commission: 'حاسبة العمولة والسداد',
  services: 'الخدمات والأدوات',
  breeders: 'دليل المربين الموثقين',
  'how-it-works': 'كيف يعمل رِفاد',
  help: 'الأسئلة الشائعة',
  contact: 'تواصل معنا',
};

export interface SiteThemePreset {
  id: Exclude<SiteThemePresetId, 'custom'>;
  nameAr: string;
  descAr: string;
  primaryColor: string;
  accentColor: string;
  canvasColor: string;
  surfaceColor: string;
  buttonRadius: SiteButtonRadius;
}

export const SITE_THEME_PRESETS: SiteThemePreset[] = [
  {
    id: 'heritage',
    nameAr: 'التراث السعودي (الافتراضي)',
    descAr: 'أخضر نخيل أصيل مع ذهبي نجدي دافئ وورق عاجي',
    primaryColor: '#145331',
    accentColor: '#C79A54',
    canvasColor: '#FBF9F4',
    surfaceColor: '#FFFFFF',
    buttonRadius: 'rounded',
  },
  {
    id: 'desert-royal',
    nameAr: 'الصحراء الملكي',
    descAr: 'بني صحراوي داكن مع بريق ذهبي ورملي ناعم',
    primaryColor: '#4A3422',
    accentColor: '#C8923E',
    canvasColor: '#FAF6EF',
    surfaceColor: '#FFFFFF',
    buttonRadius: 'rounded',
  },
  {
    id: 'oasis-emerald',
    nameAr: 'الواحة الزمردية',
    descAr: 'درجة زمردية عميقة مع تباين عصري نظيف',
    primaryColor: '#0F4C3A',
    accentColor: '#D4A857',
    canvasColor: '#F7FAF8',
    surfaceColor: '#FFFFFF',
    buttonRadius: 'pill',
  },
  {
    id: 'najdi-slate',
    nameAr: 'الوقار النجدي',
    descAr: 'رمادي صخري داكن مع لمسات ذهبية احترافية',
    primaryColor: '#1E293B',
    accentColor: '#C79A54',
    canvasColor: '#F8FAFC',
    surfaceColor: '#FFFFFF',
    buttonRadius: 'sharp',
  },
];

export interface HeroSlideConfig {
  id: string;
  badgeAr: string;
  titleAr: string;
  accentAr: string;
  descriptionAr: string;
}

export interface PageBannerCopy {
  eyebrowAr: string;
  titleAr: string;
  titleAccentAr: string;
  subHeadlineAr: string;
}

export interface SiteCustomizationConfig {
  updatedAt: string;
  theme: {
    preset: SiteThemePresetId;
    primaryColor: string;
    accentColor: string;
    canvasColor: string;
    surfaceColor: string;
    buttonRadius: SiteButtonRadius;
  };
  announcementBar: {
    enabled: boolean;
    /** @deprecated Legacy single-line copy; use headlineAr + descriptionAr */
    textAr: string;
    headlineAr: string;
    descriptionAr: string;
    headlineEn: string;
    descriptionEn: string;
    ctaLabelAr: string;
    ctaLabelEn: string;
    ctaTarget: AnnouncementTargetPage;
    tone: AnnouncementTone;
  };
  hero: {
    slides: HeroSlideConfig[];
    primaryCtaAr: string;
    secondaryCtaAr: string;
    showSideVisuals: boolean;
    overlayOpacity: number;
  };
  sections: {
    categories: { eyebrowAr: string; titleAr: string; subtitleAr: string };
    latestListings: { eyebrowAr: string; titleAr: string; subtitleAr: string };
    boostSpotlight: {
      eyebrowAr: string;
      titleAr: string;
      descriptionAr: string;
      ctaLabelAr: string;
    };
    dualAction: {
      buyerTitleAr: string;
      buyerDescAr: string;
      buyerCtaAr: string;
      sellerTitleAr: string;
      sellerDescAr: string;
      sellerCtaAr: string;
    };
    packages: { eyebrowAr: string; titleAr: string; subtitleAr: string };
    faq: { eyebrowAr: string; titleAr: string; subtitleAr: string };
    quickContact: {
      eyebrowAr: string;
      titleAr: string;
      descriptionAr: string;
      primaryBtnAr: string;
      secondaryBtnAr: string;
    };
  };
  pageBanners: Record<EditablePageBannerKey, PageBannerCopy>;
  brand: {
    nameAr: string;
    taglineAr: string;
    contactPhone: string;
    contactWhatsapp: string;
    contactEmail: string;
    supportHoursAr: string;
    aboutHeaderTitleAr: string;
    aboutHeaderSubtitleAr: string;
    aboutMeetTitleAr: string;
    aboutCtaTitleAr: string;
    footerDescriptionAr: string;
    footerCopyrightAr: string;
  };
  visibility: {
    showCategoriesSection: boolean;
    showLatestListingsSection: boolean;
    showActivityTicker: boolean;
    showHowItWorksSection: boolean;
    showPriceIndexSection: boolean;
    showBoostSpotlight: boolean;
    showDualAction: boolean;
    showPackagesSection: boolean;
    showFaqSection: boolean;
    showQuickContactSection: boolean;
  };
}

export function createDefaultSiteCustomization(): SiteCustomizationConfig {
  return {
    updatedAt: new Date(0).toISOString(),
    theme: {
      preset: 'heritage',
      primaryColor: '#145331',
      accentColor: '#C79A54',
      canvasColor: '#FBF9F4',
      surfaceColor: '#FFFFFF',
      buttonRadius: 'rounded',
    },
    announcementBar: {
      enabled: true,
      textAr: 'ابدأ تجارتك مع رِفاد بدون عمولة!',
      headlineAr: 'ابدأ تجارتك مع رِفاد بدون عمولة!',
      descriptionAr:
        'إعفاء من عمولة البيع لأول 30 يوماً، ثم لأول عمليتي بيع عبر المنصة.',
      headlineEn: 'Start selling on RIFAD with zero commission!',
      descriptionEn:
        'Enjoy commission-free sales for your first 30 days, followed by your first two sales through the platform.',
      ctaLabelAr: 'اكتشف العرض',
      ctaLabelEn: 'Explore the offer',
      ctaTarget: 'commission',
      tone: 'dark-gold',
    },
    hero: {
      slides: [
        {
          id: 'slide_1',
          badgeAr: 'المنصة السعودية المتخصصة للثروة الحيوانية',
          titleAr: 'سوق المواشي الموثوق',
          accentAr: 'من المراح إلى المشتري مباشرة',
          descriptionAr:
            'تصفح إعلانات النعيمي والنجدي والحري والعارضي والإبل في جميع مناطق المملكة مع مواصفات دقيقة وتواصل مباشر وموثوق.',
        },
        {
          id: 'slide_2',
          badgeAr: 'شفافية الأسعار والمزايدة الآمنة',
          titleAr: 'سوم مباشر وموثّق',
          accentAr: 'مع فحص السلالات والأوزان',
          descriptionAr:
            'قدّم عروض السوم وتواصل مع المربين الموثقين عبر محادثات فورية وآمنة مع حاسبات العلف والنقل والولائم.',
        },
        {
          id: 'slide_3',
          badgeAr: 'أدوات ذكية للمربين وأصحاب المراحات',
          titleAr: 'أدِر قطيعك ومبيعاتك',
          accentAr: 'من لوحة تحكم متكاملة',
          descriptionAr:
            'انشر إعلاناتك بالصور والفيديو، وتابع الإحصائيات والطلبات، وميّز عروضك للوصول إلى آلاف المشترين يومياً.',
        },
      ],
      primaryCtaAr: 'تصفح السوق الآن',
      secondaryCtaAr: 'أضف إعلان حلالك',
      showSideVisuals: true,
      overlayOpacity: 24,
    },
    sections: {
      categories: {
        eyebrowAr: 'تصنيفات السوق السعودي',
        titleAr: 'تصفح حسب السلالة والتخصص',
        subtitleAr: 'اختر القسم المناسب للوصول السريع إلى العروض الموثقة في منطقتك.',
      },
      latestListings: {
        eyebrowAr: 'أحدث العروض المعتمدة',
        titleAr: 'حلال معروض الآن',
        subtitleAr: 'إعلانات تمت مراجعتها من قِبل فريق رِفاد لضمان وضوح المواصفات والأسعار.',
      },
      boostSpotlight: {
        eyebrowAr: 'تمييز الإعلانات',
        titleAr: 'ضاعف مشاهدات إعلانك في صدارة السوق',
        descriptionAr:
          'ظهور مميز في الصفحة الرئيسية وأعلى نتائج البحث لرفع سرعة البيع والوصول لأكبر شريحة من المشترين.',
        ctaLabelAr: 'استكشف باقات التمييز',
      },
      dualAction: {
        buyerTitleAr: 'تبحث عن ذبيحة أو قطيع تربية؟',
        buyerDescAr: 'استخدم البحث المتقدم حسب السلالة والمنطقة والعمر والوزن وتواصل مباشرة مع المربي.',
        buyerCtaAr: 'ابدأ التصفح',
        sellerTitleAr: 'لديك حلال للبيع وتبحث عن سوم جاد؟',
        sellerDescAr: 'أنشئ إعلانك خلال دقائق بالصور والفيديو مع أدوات السوم المباشر وملف بائع موثق.',
        sellerCtaAr: 'انشر إعلانك الآن',
      },
      packages: {
        eyebrowAr: 'باقاتنا وخططنا',
        titleAr: 'خطط مصممة للمشتري والمربي',
        subtitleAr: 'ابدأ مجاناً أو قم بالترقية للحصول على أدوات نمو وتوثيق متقدمة.',
      },
      faq: {
        eyebrowAr: 'إجابات سريعة',
        titleAr: 'الأسئلة الشائعة',
        subtitleAr: 'كل ما تحتاج معرفته عن البيع والشراء والتوثيق والعمولة في رِفاد.',
      },
      quickContact: {
        eyebrowAr: 'خدمة العملاء والدعم',
        titleAr: 'هل لديك استفسار أو تحتاج مساعدة في إعلانك؟',
        descriptionAr: 'فريق رِفاد متواجد لخدمتك والرد على استفسارات المربين والمشترين في جميع مناطق المملكة.',
        primaryBtnAr: 'تواصل معنا الآن',
        secondaryBtnAr: 'مركز المساعدة',
      },
    },
    pageBanners: {
      listings: {
        eyebrowAr: 'السوق المفتوح',
        titleAr: 'تصفح إعلانات',
        titleAccentAr: 'المواشي المعتمدة',
        subHeadlineAr: 'عروض محدثة يومياً من المربين الموثقين في كافة مناطق المملكة العربية السعودية.',
      },
      breeds: {
        eyebrowAr: 'الدليل ومؤشر الأسعار',
        titleAr: 'السلالات السعودية',
        titleAccentAr: 'ومؤشر السوق',
        subHeadlineAr: 'متوسطات الأسعار الاسترشادية والأوزان القياسية لأشهر السلالات المحلية.',
      },
      occasions: {
        eyebrowAr: 'ركن المناسبات',
        titleAr: 'اختر ذبيحتك',
        titleAccentAr: 'لكل مناسبة',
        subHeadlineAr: 'ترشيحات جاهزة للولائم والعقائق والأضاحي والأفراح مع تقدير الكميات.',
      },
      pricing: {
        eyebrowAr: 'الباقات والعضويات',
        titleAr: 'باقاتنا في',
        titleAccentAr: 'رِفاد',
        subHeadlineAr: 'خطط مرنة تبدأ مجاناً وتنمو مع حجم مراحك ومبيعاتك.',
      },
      commission: {
        eyebrowAr: 'الذمة المالية والشفافية',
        titleAr: 'حاسبة العمولة',
        titleAccentAr: 'وسدادها',
        subHeadlineAr: 'احسب العمولة المستحقة بسهولة وأرفق إيصال التحويل البنكي للاعتماد السريع.',
      },
      services: {
        eyebrowAr: 'أدوات وخدمات مساندة',
        titleAr: 'حاسبات وخدمات',
        titleAccentAr: 'المربين',
        subHeadlineAr: 'حاسبات الوزن والأعلاف والولائم والنقل المجهز بين مدن المملكة.',
      },
      breeders: {
        eyebrowAr: 'شركاء النجاح',
        titleAr: 'دليل المربين',
        titleAccentAr: 'الموثقين',
        subHeadlineAr: 'تعرّف على نخبة المربين والمراحات المعتمدة وتقييمات المشترين.',
      },
      'how-it-works': {
        eyebrowAr: 'دليل الاستخدام',
        titleAr: 'كيف تعمل منصة',
        titleAccentAr: 'رِفاد',
        subHeadlineAr: 'خطوات بسيطة وواضحة للبيع والشراء الآمن من المراح حتى التسليم.',
      },
      help: {
        eyebrowAr: 'الدعم والإرشاد',
        titleAr: 'مركز المساعدة',
        titleAccentAr: 'والأسئلة الشائعة',
        subHeadlineAr: 'إجابات وافية حول التوثيق والنشر والسوم وسياسة العمولة.',
      },
      contact: {
        eyebrowAr: 'تواصل مباشر',
        titleAr: 'نحن هنا',
        titleAccentAr: 'لمساعدتك',
        subHeadlineAr: 'أرسل استفسارك أو طلب الخدمة وسيتواصل معك فريقنا في أسرع وقت.',
      },
    },
    brand: {
      nameAr: 'رِفاد',
      taglineAr: 'سوق الحلال والحيوانات',
      contactPhone: '920000000',
      contactWhatsapp: '966500000001',
      contactEmail: 'support@mirbah.sa',
      supportHoursAr: 'يومياً من 8 صباحاً حتى 11 مساءً بتوقيت السعودية',
      aboutHeaderTitleAr: 'عن منصة رِفاد',
      aboutHeaderSubtitleAr: 'بوابة رقمية سعودية تجمع المربين والمشترين في بيئة شفافة وموثوقة.',
      aboutMeetTitleAr: 'رؤيتنا للثروة الحيوانية',
      aboutCtaTitleAr: 'انضم إلى مجتمع رِفاد اليوم',
      footerDescriptionAr:
        'منصة سعودية متخصصة تربط المربين والمشترين في جميع مناطق المملكة بتجربة موثوقة وشفافة.',
      footerCopyrightAr: '© 2026 منصة رِفاد. جميع الحقوق محفوظة.',
    },
    visibility: {
      showCategoriesSection: true,
      showLatestListingsSection: true,
      showActivityTicker: true,
      showHowItWorksSection: true,
      showPriceIndexSection: true,
      showBoostSpotlight: true,
      showDualAction: true,
      showPackagesSection: true,
      showFaqSection: true,
      showQuickContactSection: true,
    },
  };
}

export function cloneSiteCustomization(cfg: SiteCustomizationConfig): SiteCustomizationConfig {
  return JSON.parse(JSON.stringify(cfg)) as SiteCustomizationConfig;
}

export function mergeSiteCustomization(
  partial?: Partial<SiteCustomizationConfig> | null,
  base: SiteCustomizationConfig = createDefaultSiteCustomization()
): SiteCustomizationConfig {
  const def = base;
  if (!partial || typeof partial !== 'object') return def;

  const pageBanners = { ...def.pageBanners };
  if (partial.pageBanners && typeof partial.pageBanners === 'object') {
    (Object.keys(def.pageBanners) as EditablePageBannerKey[]).forEach((key) => {
      if (partial.pageBanners?.[key]) {
        pageBanners[key] = { ...def.pageBanners[key], ...partial.pageBanners[key] };
      }
    });
  }

  return {
    updatedAt: partial.updatedAt || def.updatedAt,
    theme: { ...def.theme, ...(partial.theme || {}) },
    announcementBar: { ...def.announcementBar, ...(partial.announcementBar || {}) },
    hero: {
      ...def.hero,
      ...(partial.hero || {}),
      slides: Array.isArray(partial.hero?.slides) && partial.hero.slides.length > 0
        ? def.hero.slides.map((s, idx) => ({ ...s, ...(partial.hero!.slides[idx] || {}) }))
        : def.hero.slides,
    },
    sections: {
      categories: { ...def.sections.categories, ...(partial.sections?.categories || {}) },
      latestListings: { ...def.sections.latestListings, ...(partial.sections?.latestListings || {}) },
      boostSpotlight: { ...def.sections.boostSpotlight, ...(partial.sections?.boostSpotlight || {}) },
      dualAction: { ...def.sections.dualAction, ...(partial.sections?.dualAction || {}) },
      packages: { ...def.sections.packages, ...(partial.sections?.packages || {}) },
      faq: { ...def.sections.faq, ...(partial.sections?.faq || {}) },
      quickContact: { ...def.sections.quickContact, ...(partial.sections?.quickContact || {}) },
    },
    pageBanners,
    brand: { ...def.brand, ...(partial.brand || {}) },
    visibility: { ...def.visibility, ...(partial.visibility || {}) },
  };
}

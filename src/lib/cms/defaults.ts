import type {
  AnnouncementsDoc,
  Bilingual,
  BilingualList,
  BrandingDoc,
  CatalogDoc,
  CatalogItemPresentation,
  CmsDocKey,
  CmsDocMap,
  CmsDocs,
  CmsHomeSection,
  ContactDoc,
  FocalPoint,
  FooterDoc,
  HomeBuiltinSection,
  HomeHeroDoc,
  HomeSectionsDoc,
  HomeTemplateContent,
  InnerBannerPage,
  InnerBannerPageKey,
  InnerBannersDoc,
  MegaMenuItemCms,
  NavigationDoc,
  OfferingsDoc,
  PagesDoc,
  PolicyPageCms,
  ResponsiveDoc,
  ResponsiveImageSet,
  SeoDoc,
  SeoPageKey,
  TranslationsDoc,
} from './types';
import { defaultShowcases } from './showcases';
import { defaultHelpCenter } from './help-center';
import { INNER_BANNER_PAGE_KEYS, SEO_PAGE_KEYS } from './types';

/**
 * Approved defaults: the current Tasmem4 / RIFAD website content. Used only when no published
 * CMS document exists; never written over owner content on startup or migration.
 */

export const bi = (ar: string, en = ''): Bilingual => ({ ar, en });
const list = (ar: string[], en: string[] = []): BilingualList => ({ ar, en });
const emptyBi = (): Bilingual => ({ ar: '', en: '' });
const focal = (x: number, y: number): FocalPoint => ({ x, y });

export function imageSet(light: string, dark = ''): ResponsiveImageSet {
  return { desktop: light, tablet: '', mobile: '', desktopDark: dark, tabletDark: '', mobileDark: '' };
}

function allDevices() {
  return { mobile: true, tablet: true, desktop: true };
}

/* §5 ------------------------------------------------------------------------------ */

export function defaultAnnouncements(): AnnouncementsDoc {
  return {
    items: [
      {
        id: 'ann_launch_offer',
        status: 'active',
        enabled: true,
        priority: 100,
        internalName: 'عرض الإطلاق — إعفاء عمولة البيع',
        headline: bi('ابدأ تجارتك مع رِفاد بدون عمولة!', 'Start selling on RIFAD with zero commission!'),
        description: bi(
          'إعفاء من عمولة البيع لأول 30 يوماً، ثم لأول عمليتي بيع عبر المنصة.',
          'Enjoy commission-free sales for your first 30 days, followed by your first two sales through the platform.'
        ),
        ctaLabel: bi('اكتشف العرض', 'Explore the offer'),
        ctaTarget: 'action:promo-offer',
        icon: '',
        iconImage: '',
        tone: 'dark-gold',
        backgroundColor: '#4E3B29',
        textColor: '#FFFFFF',
        dismissible: true,
        devices: allDevices(),
        pages: 'all',
        startAt: null,
        endAt: null,
      },
    ],
  };
}

/* §6 ------------------------------------------------------------------------------ */

const noCta = () => ({ label: emptyBi(), target: '' });

export function defaultHomeHero(): HomeHeroDoc {
  const base = {
    status: 'active' as const,
    visible: true,
    overlayColor: '#000000',
    overlayOpacity: 0,
    textAlign: 'start' as const,
    textColor: '',
    startAt: null,
    endAt: null,
  };
  return {
    carousel: {
      autoplay: true,
      intervalMs: 8200,
      transitionMs: 700,
      animation: 'crossfade',
      arrows: true,
      dots: true,
      pauseOnHover: true,
      swipe: true,
    },
    slides: [
      {
        ...base,
        id: 'marketplace',
        internalName: 'السوق — البحث',
        eyebrow: bi('المملكة العربية السعودية · منصة الحلال', 'Saudi Arabia · Livestock Marketplace'),
        title: bi('سوق المواشي الموثوق', 'Trusted Livestock Marketplace'),
        description: bi(
          'اكتشف عالم الحلال وتصفح إعلانات المواشي في مختلف مناطق المملكة.',
          'Discover the world of livestock and browse listings across every region of the Kingdom.'
        ),
        images: imageSet('asset:hero-1'),
        balancedFrame: true,
        focal: { desktop: focal(0, 50), tablet: focal(8, 48), mobile: focal(16, 52) },
        showSearch: true,
        primaryCta: noCta(),
        secondaryCta: noCta(),
        alt: bi(
          'جمل عربي وخروف نجدي وماعز أصيل في الصحراء السعودية وقت الشروق الذهبي',
          'Arabian camel, horned ram, and goat in the Saudi desert at golden sunrise'
        ),
      },
      {
        ...base,
        id: 'sheep-breeds',
        internalName: 'الأغنام — السلالات',
        eyebrow: bi('الأغنام · دليل السلالات', 'Sheep · Breeds Directory'),
        title: bi('عالم من أجود سلالات الحلال', 'Finest Livestock Breeds'),
        description: bi(
          'تعرّف على السلالات وتصفح إعلانات الأغنام والمربين.',
          'Explore authentic breeds and browse listings from dedicated sheep breeders.'
        ),
        images: imageSet('asset:hero-2'),
        balancedFrame: false,
        focal: { desktop: focal(0, 46), tablet: focal(10, 42), mobile: focal(22, 38) },
        showSearch: false,
        primaryCta: { label: bi('استكشف السلالات', 'Explore Breeds'), target: 'action:explore-breeds' },
        secondaryCta: { label: bi('تصفح الأغنام', 'Browse Sheep'), target: 'action:browse-sheep' },
        alt: bi(
          'كبش أصيل مع قطيع أغنام في مرعى أخضر وقت الغروب الذهبي',
          'Purebred horned ram with flock of sheep in a sunlit green pasture at golden hour'
        ),
      },
      {
        ...base,
        id: 'arabian-camels',
        internalName: 'الإبل — التراث',
        eyebrow: bi('الإبل · التراث السعودي', 'Camels · Saudi Heritage'),
        title: bi('أصالة الإبل في سوق متكامل', 'Heritage of Arabian Camels'),
        description: bi(
          'اكتشف سلالات الإبل وتصفح الإعلانات من مختلف مناطق المملكة.',
          'Discover Arabian camel breeds and browse listings from across the Kingdom.'
        ),
        images: imageSet('asset:hero-3'),
        balancedFrame: false,
        focal: { desktop: focal(0, 22), tablet: focal(10, 22), mobile: focal(20, 24) },
        showSearch: false,
        primaryCta: { label: bi('تصفح الإبل', 'Browse Camels'), target: 'action:browse-camels' },
        secondaryCta: noCta(),
        alt: bi(
          'قافلة إبل عربية مزينة بالسروج التراثية تعبر الكثبان الرملية عند الغروب',
          'Caravan of adorned Arabian camels crossing golden desert dunes at sunset'
        ),
      },
      {
        ...base,
        id: 'sellers-breeders',
        internalName: 'البائعون والمربون — عرض الإطلاق',
        eyebrow: bi('للبائعين والمربين', 'For Sellers & Breeders'),
        title: bi('ابدأ تجارتك مع رِفاد', 'Start Trading with RIFAD'),
        description: bi(
          'إعفاء من عمولة البيع لأول 30 يوماً، ثم لأول عمليتي بيع عبر المنصة.',
          'Zero sales commission for your first 30 days, then on your first two platform sales.'
        ),
        images: imageSet('asset:hero-4'),
        balancedFrame: true,
        focal: { desktop: focal(0, 52), tablet: focal(8, 50), mobile: focal(14, 52) },
        showSearch: false,
        primaryCta: { label: bi('أضف إعلانك', 'Post Listing'), target: 'action:add-listing' },
        secondaryCta: { label: bi('اعرف تفاصيل العرض', 'Offer Details'), target: 'action:promo-offer' },
        alt: bi(
          'مربي مواشي سعودي يقف في مزرعته بجوار الأغنام والماعز مع إشراقة الشمس',
          'Saudi livestock breeder standing beside his sheep and goats at golden hour'
        ),
      },
    ],
  };
}

/* §7 ------------------------------------------------------------------------------ */

/** Copy currently displayed on each inner page (used to prefill custom text). */
export const INNER_BANNER_EFFECTIVE_COPY: Record<
  InnerBannerPageKey,
  { eyebrow: Bilingual; title: Bilingual; description: Bilingual }
> = {
  pricing: {
    eyebrow: bi('خطط مرنة للأفراد والمربين المحترفين', 'Flexible Plans for Breeders & Merchants'),
    title: bi('باقاتنا', 'Our Packages'),
    description: bi(
      'اختر الباقة الأنسب لاحتياجاتك، وضاعف مبيعات مراحك أو مزرعتك الرقمية فوراً بأدوات احترافية.',
      'Choose the package that best fits your herd or farm, and accelerate your digital livestock sales right away.'
    ),
  },
  services: {
    eyebrow: bi('أدوات وخدمات مساندة', 'Integrated Livestock Support Services'),
    title: bi('حاسبات وخدمات المربين', 'Marketplace Services Across All 13 Regions'),
    description: bi(
      'حاسبات الوزن والأعلاف والولائم والنقل المجهز بين مدن المملكة.',
      'Smart calculators plus equipped livestock transport, veterinary inspection, and feed logistics across 13 regions.'
    ),
  },
  'how-it-works': {
    eyebrow: bi('دليل الاستخدام', 'Clear & Trusted Marketplace Guide'),
    title: bi('كيف تعمل منصة رِفاد', 'How RIFAD Works Step by Step'),
    description: bi(
      'خطوات بسيطة وواضحة للبيع والشراء الآمن من المراح حتى التسليم.',
      'A transparent 4-step journey from breed comparison and direct communication to verified inspection and safe delivery.'
    ),
  },
  breeds: {
    eyebrow: bi('المرصد اليومي والموسمي لأسعار السوق السعودي', 'Daily & Seasonal Saudi Market Tracker'),
    title: bi('مؤشر الأسعار الموسمي وأسعار السوق اليومية', 'Seasonal & Daily Market Price Index'),
    description: bi(
      'متوسطات استرشادية محدثة بالريال السعودي لأسعار الأغنام، الماعز، الإبل، الأبقار والأعلاف عبر مناطق المملكة مع مقارنة تاريخية وتنبيهات للأسعار.',
      'Daily indicative SAR benchmarks across Saudi livestock breeds, camels, cattle, and feed sacks with multi-period trend tracking and custom price alerts.'
    ),
  },
  commission: {
    eyebrow: bi(
      'النظام المعتمد في السوق السعودي — على البائع فقط بعد إتمام البيع',
      'Trusted Saudi Marketplace Policy — Seller Only After Sale Completion'
    ),
    title: bi('حساب وسداد رسوم المنصة', 'Platform Fee Calculator & Payment'),
    description: bi(
      'تعتمد منصة رِفاد عمولة ميسّرة ({{commission_rate}}%) بعد إتمام البيعة عن طريق الموقع فقط، وتُعد أمانة في ذمة البائع مع وضوح تام في الحساب البنكي الرسمي ورفع إيصال الحوالة.',
      'RIFAD applies a transparent {{commission_rate}}% commission only when a sale is completed via the marketplace, with verified official bank instructions and receipt review.'
    ),
  },
  weights: {
    eyebrow: bi('أداة حساب التصافي واللحم الصافي', 'Livestock Weight & Yield Tool'),
    title: bi('حاسبة وزن المواشي والتصافي الذكية', 'Smart Livestock Weight & Yield Calculator'),
    description: bi(
      'تقدير علمي دقيق للوزن القائم بالكيلوغرام، كمية اللحم الصافي، والقيمة التقديرية بالريال بشريط القياس العادي دون الحاجة لميزان شاحنات.',
      'Accurate scientific estimation of live weight in kg, dressed carcass meat, and SAR market value using a standard measuring tape—no truck scale needed.'
    ),
  },
  gestation: {
    eyebrow: bi('أداة المتابعة البيطرية والولادة', 'Veterinary Reproduction Tracker'),
    title: bi('حاسبة مدة الحمل وموعد الولادة للمواشي', 'Livestock Gestation & Due Date Calculator'),
    description: bi(
      'تحديد بيطري دقيق لموعد ولادة النعاج، الأبقار، الماعز والإبل مع جدول زمني للتحصينات والفحوصات وتجهيز الأم والمولود الجديد.',
      'Accurate veterinary tracking for ewes, cattle, goats, and she-camels with immunization schedules, ultrasound milestones, and birth prep dates.'
    ),
  },
  feast: {
    eyebrow: bi('أداة تقدير الذبائح والميزانية', 'Smart Feast & Hospitality Planner'),
    title: bi('حاسبة الولائم والمناسبات الذكية', 'Smart Feast & Budget Calculator'),
    description: bi(
      'احسب عدد الرؤوس المناسب وكمية اللحم والأرز والتكلفة التقديرية بالريال حسب عدد ضيوفك.',
      'Calculate recommended head count, meat, rice, and estimated SAR budget for your guests.'
    ),
  },
  transport: {
    eyebrow: bi('تقدير الشحن بين مدن ومناطق المملكة', 'Inter-Region Livestock Logistics'),
    title: bi('حاسبة تكلفة نقل المواشي', 'Livestock Transport Cost Estimator'),
    description: bi(
      'قدّر تكلفة النقل التقديرية بالريال السعودي حسب المسافة، عدد الرؤوس، نوع الناقلة، وخدمات الرعاية.',
      'Estimate regional transport cost in SAR based on route distance, head count, carrier class, and care stops.'
    ),
  },
  feed: {
    eyebrow: bi('تخطيط تغذية القطيع والتسمين', 'Herd Nutrition & Budget Planner'),
    title: bi('مخطط تكلفة الأعلاف والقطيع', 'Herd & Feed Budget Planner'),
    description: bi(
      'احسب الاحتياج اليومي والشهري من الشعير والبرسيم والمكملات مع متوسط التكلفة لكل رأس في قطيعك.',
      'Calculate daily and monthly barley, alfalfa hay, and mineral costs per head and for your full flock.'
    ),
  },
  occasions: {
    eyebrow: bi('ركن المناسبات', 'Occasion & Seasonal Livestock Listings'),
    title: bi('اختر ذبيحتك لكل مناسبة', 'Occasion & Seasonal Livestock Listings'),
    description: bi(
      'ترشيحات جاهزة للولائم والعقائق والأضاحي والأفراح مع تقدير الكميات.',
      'Browse livestock listings tailored for Aqiqa, Eid Al-Adha, weddings, and hospitality directly from verified breeders.'
    ),
  },
  help: {
    eyebrow: bi('الدعم والإرشاد', 'Marketplace Help Center'),
    title: bi('مركز المساعدة والأسئلة الشائعة', 'Help Center & Common Questions'),
    description: bi(
      'إجابات وافية حول التوثيق والنشر والسوم وسياسة العمولة.',
      'Clear answers covering listing publishing, breeder verification, direct messaging, safe inspection, and commission.'
    ),
  },
  about: {
    eyebrow: bi('سوق المواشي والحلال في المملكة', 'Digital Livestock Marketplace'),
    title: bi('عن منصة رِفاد', 'About RIFAD'),
    description: bi(
      'بوابة رقمية سعودية تجمع المربين والمشترين في بيئة شفافة وموثوقة.',
      'We bring livestock buyers and breeders together in one organized Saudi marketplace, making it easy to compare options and connect directly.'
    ),
  },
  rules: {
    eyebrow: bi('حوكمة السوق ومراجعة المحتوى', 'Marketplace Governance & Moderation'),
    title: bi('شروط النشر ومعايير المراجعة', 'Listing Rules & Quality Policy'),
    description: bi(
      'الضوابط التي تحكم جودة الإعلانات ومصداقية المواصفات والعمر والوزن والتحصين لضمان ثقة الجميع.',
      'Standards governing listing accuracy, photo quality, honest pricing, and moderation review.'
    ),
  },
  privacy: {
    eyebrow: bi('حماية البيانات والخصوصية', 'Data Security & Member Privacy'),
    title: bi('سياسة الخصوصية وحماية البيانات', 'Privacy Policy & Data Protection'),
    description: bi(
      'كيف نحفظ بيانات حسابات المربين والمشترين، وندير كشف أرقام التواصل، ونصون سرية المراسلات.',
      'How member accounts, phone reveal controls, and platform conversations are secured and handled.'
    ),
  },
  terms: {
    eyebrow: bi('الإطار النظامي واتفاقية الاستخدام', 'Terms of Use & Service Agreement'),
    title: bi('الشروط والأحكام واتفاقية الخدمة', 'Terms of Use & Service Agreement'),
    description: bi(
      'الأحكام التنظيمية لاستخدام رِفاد، وحقوق المشتري والبائع، وآلية الوساطة والعمولة.',
      'Platform terms governing direct breeder-buyer communication, moderation, and the 1% post-sale fee.'
    ),
  },
  contact: {
    eyebrow: bi('تواصل مباشر', 'Direct Marketplace Support Desk'),
    title: bi('نحن هنا لمساعدتك', 'We are here for your questions.'),
    description: bi(
      'أرسل استفسارك أو طلب الخدمة وسيتواصل معك فريقنا في أسرع وقت.',
      'Reach out regarding membership, livestock listings, verification, or partnerships. Choose a direct channel or send your message via the form below.'
    ),
  },
};

export const INNER_BANNER_PAGE_LABELS: Record<InnerBannerPageKey, Bilingual> = {
  pricing: bi('باقاتنا', 'Pricing'),
  services: bi('الخدمات والأدوات', 'Services & tools'),
  'how-it-works': bi('كيف يعمل السوق', 'How it works'),
  breeds: bi('مؤشر الأسعار والسلالات', 'Breeds & prices'),
  commission: bi('العمولة والسداد', 'Commission'),
  weights: bi('حاسبة الوزن', 'Weight calculator'),
  gestation: bi('حاسبة الحمل', 'Gestation calculator'),
  feast: bi('حاسبة الولائم', 'Feast calculator'),
  transport: bi('حاسبة النقل', 'Transport calculator'),
  feed: bi('مخطط الأعلاف', 'Feed planner'),
  occasions: bi('المناسبات', 'Occasions'),
  help: bi('مركز المساعدة', 'Help center'),
  about: bi('عن رِفاد', 'About'),
  rules: bi('شروط النشر', 'Listing rules'),
  privacy: bi('سياسة الخصوصية', 'Privacy'),
  terms: bi('الشروط والأحكام', 'Terms'),
  contact: bi('تواصل معنا', 'Contact'),
};

export function defaultInnerBannerPage(key: InnerBannerPageKey): InnerBannerPage {
  const copy = INNER_BANNER_EFFECTIVE_COPY[key];
  return {
    textMode: 'inherit',
    eyebrow: { ...copy.eyebrow },
    title: { ...copy.title },
    description: { ...copy.description },
    imageMode: 'shared',
    images: imageSet(''),
    focal: focal(0, 100),
    heightOverride: '',
    textAlignOverride: '',
  };
}

export function defaultInnerBanners(): InnerBannersDoc {
  const pages = {} as Record<InnerBannerPageKey, InnerBannerPage>;
  for (const key of INNER_BANNER_PAGE_KEYS) pages[key] = defaultInnerBannerPage(key);
  return {
    shared: {
      images: {
        desktop: 'asset:inner-light',
        tablet: '',
        mobile: '',
        desktopDark: 'asset:inner-dark',
        tabletDark: '',
        mobileDark: '',
      },
      focal: focal(0, 100),
      height: { mobile: 'standard', tablet: 'standard', desktop: 'standard' },
      textAlign: 'start',
      titleStyle: 'display',
      subtitleStyle: 'muted',
      overlayColor: '#000000',
      overlayOpacity: 0,
      showTitleRule: true,
      showDarkCurve: true,
      mirrorInEnglish: true,
    },
    pages,
  };
}

/* §8 ------------------------------------------------------------------------------ */

export const HOME_SECTION_LABELS: Record<HomeBuiltinSection, Bilingual> = {
  categories: bi('الفئات والسلالات', 'Categories & breeds'),
  latestListings: bi('معرض أحدث الإعلانات', 'Latest listings showcase'),
  activityTicker: bi('شريط أحدث العمليات', 'Latest activity ticker'),
  howItWorks: bi('كيف يعمل السوق', 'How it works'),
  priceIndex: bi('مؤشر الأسعار الموسمي', 'Seasonal price index'),
  boostSpotlight: bi('تمييز الإعلانات', 'Listing boost spotlight'),
  dualAction: bi('بطاقتا المشتري والبائع', 'Buyer & seller cards'),
  packages: bi('شفافية العمولة والتسعير', 'Commission transparency'),
  faq: bi('الأسئلة الشائعة', 'FAQ'),
  newsletter: bi('النشرة البريدية', 'Newsletter'),
  featuredBreeds: bi('سلالات مميزة', 'Featured breeds'),
  featuredBreeders: bi('مربون مميزون', 'Featured breeders'),
  servicesTools: bi('الخدمات والأدوات', 'Services & tools'),
};

/** Built-in copy shown when a section's text override is empty (admin placeholders). */
export const HOME_SECTION_BUILTIN_COPY: Partial<
  Record<HomeBuiltinSection, { eyebrow: Bilingual; title: Bilingual; subtitle: Bilingual }>
> = {
  categories: {
    eyebrow: bi('تصنيفات السوق السعودي', 'Saudi Market Categories'),
    title: bi('تصفح حسب السلالة والتخصص', 'Browse by Breed & Specialty'),
    subtitle: bi(
      'اختر القسم المناسب للوصول السريع إلى العروض الموثقة في منطقتك.',
      'Choose a section for quick access to verified listings in your region.'
    ),
  },
  latestListings: {
    eyebrow: bi('أحدث العروض المعتمدة', 'Listing Showcase'),
    title: bi('حلال معروض الآن', 'Latest Livestock Listings'),
    subtitle: bi(
      'إعلانات تمت مراجعتها من قِبل فريق رِفاد لضمان وضوح المواصفات والأسعار.',
      'Filter, compare, and open the listing that fits you.'
    ),
  },
  activityTicker: {
    eyebrow: bi('إعلانات حديثة', 'NEW LISTINGS'),
    title: bi('أحدث العمليات', 'Latest Activity'),
    subtitle: emptyBi(),
  },
  howItWorks: {
    eyebrow: bi('كيف يعمل السوق', 'HOW IT WORKS'),
    title: bi(
      'رِفاد يجمع البائع والمشتري مباشرة؛ وقرارات البيع والدفع بين الطرفين.',
      'RIFAD connects buyers and sellers directly; sales and payment decisions stay between you.'
    ),
    subtitle: emptyBi(),
  },
  priceIndex: {
    eyebrow: bi('مؤشر السوق الاسترشادي', 'MARKET PRICE INDEX'),
    title: bi('مؤشر الأسعار الموسمية', 'Seasonal Price Index'),
    subtitle: bi('متوسطات استرشادية بالريال', 'Indicative SAR averages'),
  },
  boostSpotlight: {
    eyebrow: bi('تمييز الإعلانات', 'LISTING BOOST'),
    title: bi('ضاعف مشاهدات إعلانك في صدارة السوق', 'Boost your listing, stand out in front.'),
    subtitle: bi(
      'ظهور مميز في الصفحة الرئيسية وأعلى نتائج البحث لرفع سرعة البيع والوصول لأكبر شريحة من المشترين.',
      'When you activate featuring on an active listing, it moves to the top of search results and displays a priority badge for faster buyer reach.'
    ),
  },
  dualAction: {
    eyebrow: bi('اختر مسارك في رِفاد', 'BUY OR SELL ON RIFAD'),
    title: bi('هل تبحث عن حلال مناسب أم ترغب في عرض إنتاجك؟', 'Ready to browse Saudi livestock or list your own herd?'),
    subtitle: emptyBi(),
  },
  packages: {
    eyebrow: bi('تسعير شفّاف', 'TRANSPARENT PRICING'),
    title: bi('لا عمولة إلا بعد أن تبيع', 'Zero commission until you sell'),
    subtitle: bi('لا رسوم خفية ولا مفاجآت؛ فالثقة تبدأ بسعر واضح.', 'No hidden fees or surprises; trust starts with clear pricing.'),
  },
  faq: {
    eyebrow: bi('إجابات سريعة', 'FREQUENTLY ASKED'),
    title: bi('الأسئلة الشائعة', 'Frequently Asked Questions'),
    subtitle: bi(
      'كل ما تحتاج معرفته عن البيع والشراء والتوثيق والعمولة في رِفاد.',
      'Clear answers on browsing livestock listings, posting your herd, and contacting breeders directly.'
    ),
  },
};

/** Built-in copy of the contact page quick-contact band (admin placeholders). */
export const CONTACT_QUICK_BUILTIN_COPY = {
  eyebrow: bi('خدمة العملاء والدعم', 'Direct Support & Quick Access'),
  title: bi('هل لديك استفسار أو تحتاج مساعدة في إعلانك؟', 'Need Assistance or Ready to List Your Livestock?'),
  description: bi(
    'فريق رِفاد متواجد لخدمتك والرد على استفسارات المربين والمشترين في جميع مناطق المملكة.',
    'Reach our team directly via phone or email, post your listing in minutes, or jump to our pricing guides and smart calculators.'
  ),
  primaryCta: bi('تواصل معنا الآن', 'Contact Us'),
  secondaryCta: bi('مركز المساعدة', 'Post a Listing'),
};

export const HOME_SECTION_LAYOUTS: Partial<Record<HomeBuiltinSection, Array<{ id: string; label: Bilingual }>>> = {
  latestListings: [
    { id: 'default', label: bi('شبكة قياسية (حتى 4 أعمدة)', 'Standard grid (up to 4 columns)') },
    { id: 'three-columns', label: bi('شبكة ثلاثية على الشاشات الكبيرة', 'Three columns on large screens') },
  ],
  featuredBreeds: [{ id: 'default', label: bi('بطاقات السلالات', 'Breed cards') }],
};

/** Extra per-section copy slots (override semantics: empty = built-in copy). */
export const HOME_SECTION_TEXT_SLOTS: Partial<Record<HomeBuiltinSection, Array<{ key: string; label: Bilingual; builtin: Bilingual }>>> = {
  boostSpotlight: [
    { key: 'ctaLabel', label: bi('نص زر الاستكشاف', 'CTA label'), builtin: bi('استكشف باقات التمييز', 'Explore Boost Options') },
  ],
  dualAction: [
    { key: 'buyerTitle', label: bi('عنوان بطاقة المشتري', 'Buyer card title'), builtin: bi('تبحث عن ذبيحة أو قطيع تربية؟', 'I want to buy livestock') },
    {
      key: 'buyerDesc',
      label: bi('وصف بطاقة المشتري', 'Buyer card text'),
      builtin: bi(
        'استخدم البحث المتقدم حسب السلالة والمنطقة والعمر والوزن وتواصل مباشرة مع المربي.',
        'Browse live listings and find the right livestock for your needs.'
      ),
    },
    { key: 'buyerCta', label: bi('زر بطاقة المشتري', 'Buyer card button'), builtin: bi('ابدأ التصفح', 'Browse Listings') },
    {
      key: 'sellerTitle',
      label: bi('عنوان بطاقة البائع', 'Seller card title'),
      builtin: bi('لديك حلال للبيع وتبحث عن سوم جاد؟', 'I want to sell livestock'),
    },
    {
      key: 'sellerDesc',
      label: bi('وصف بطاقة البائع', 'Seller card text'),
      builtin: bi(
        'أنشئ إعلانك خلال دقائق بالصور والفيديو مع أدوات السوم المباشر وملف بائع موثق.',
        'Publish your listing in minutes and connect directly with buyers.'
      ),
    },
    { key: 'sellerCta', label: bi('زر بطاقة البائع', 'Seller card button'), builtin: bi('انشر إعلانك الآن', 'Post Listing') },
  ],
};

export const HOME_SECTION_LIMITS: Partial<Record<HomeBuiltinSection, { min: number; max: number; def: number }>> = {
  latestListings: { min: 4, max: 24, def: 8 },
  activityTicker: { min: 4, max: 20, def: 12 },
  featuredBreeds: { min: 2, max: 10, def: 5 },
  featuredBreeders: { min: 2, max: 12, def: 6 },
};

export function emptyTemplateContent(): HomeTemplateContent {
  return { image: '', body: emptyBi(), cta: { label: emptyBi(), target: '' }, tone: 'cream', cards: [] };
}

export function makeBuiltinSection(builtin: HomeBuiltinSection, visible = true): CmsHomeSection {
  const limit = HOME_SECTION_LIMITS[builtin]?.def ?? 0;
  return {
    id: builtin,
    kind: 'builtin',
    builtin,
    template: '',
    internalName: HOME_SECTION_LABELS[builtin].ar,
    visible,
    devices: allDevices(),
    eyebrow: emptyBi(),
    title: emptyBi(),
    subtitle: emptyBi(),
    texts: {},
    limit,
    layout: 'default',
    featuredCategoryIds: [],
    featuredBreedIds: [],
    featuredListingIds: [],
    featuredBreederIds: [],
    content: emptyTemplateContent(),
    startAt: null,
    endAt: null,
  };
}

export function defaultHomeSections(): HomeSectionsDoc {
  return {
    sections: [
      makeBuiltinSection('categories'),
      makeBuiltinSection('latestListings'),
      makeBuiltinSection('activityTicker'),
      makeBuiltinSection('howItWorks'),
      makeBuiltinSection('priceIndex'),
      makeBuiltinSection('boostSpotlight'),
      makeBuiltinSection('dualAction'),
      makeBuiltinSection('packages'),
      makeBuiltinSection('faq'),
      makeBuiltinSection('newsletter'),
      makeBuiltinSection('featuredBreeds', false),
      makeBuiltinSection('featuredBreeders', false),
      makeBuiltinSection('servicesTools', false),
    ],
  };
}

/* §10 ----------------------------------------------------------------------------- */

const item = (id: string, ar: string, en: string, target: string): MegaMenuItemCms => ({
  id,
  label: bi(ar, en),
  target,
  visible: true,
});

export function defaultNavigation(): NavigationDoc {
  return {
    header: [
      { key: 'home', label: bi('الرئيسية', 'Home'), visible: true },
      { key: 'listings', label: bi('الإعلانات', 'Listings'), visible: true },
      { key: 'breeders', label: bi('المربون', 'Breeders'), visible: true },
      { key: 'services', label: bi('أدواتنا', 'Our Tools'), visible: true },
      { key: 'pricing', label: bi('باقاتنا', 'Packages'), visible: true },
      { key: 'about', label: bi('من نحن', 'About Us'), visible: true },
      { key: 'contact', label: bi('تواصل معنا', 'Contact Us'), visible: true },
    ],
    megaMenus: {
      listings: {
        showCategoryTabs: true,
        feature: {
          visible: true,
          eyebrow: bi('السوق المباشر', 'Marketplace'),
          title: bi('إعلانات المواشي', 'Livestock Listings'),
          text: bi('تصفح الإعلانات حسب الغرض أو الموسم.', 'Browse listings by purpose or season.'),
          cta: bi('جميع الإعلانات', 'All Listings'),
          target: '/listings',
          image: 'asset:menu-listings',
          imagePosition: '45% 65%',
        },
        tabs: [
          {
            id: 'browse-all',
            name: bi('جميع الإعلانات', 'All Listings'),
            caption: emptyBi(),
            visible: true,
            image: 'asset:menu-listings',
            imagePosition: '45% 65%',
            target: '/listings',
            items: [
              item('all-listings', 'جميع الإعلانات المتاحة', 'All Active Listings', '/listings'),
              item('verified-listings-shortcut', 'إعلانات المربين الموثقين', 'Verified Breeder Listings', '/listings?verified=1'),
              item('breeds-prices-shortcut', 'دليل السلالات والأسعار', 'Breeds & Price Index', '/breeds'),
              item('post-listing-shortcut', 'نشر إعلان ماشية جديد', 'Post a New Listing', '/add'),
            ],
          },
          {
            id: 'purpose',
            name: bi('حسب الغرض', 'Browse by Purpose'),
            caption: emptyBi(),
            visible: true,
            image: 'asset:menu-purpose',
            imagePosition: '',
            target: '/listings',
            items: [
              item('slaughter-purpose', 'ذبائح وهرفي للولائم', 'Slaughter & Feasts', '/listings?subCategory=sub_slaughter'),
              item('breeding-purpose', 'مواشي للتربية والإنتاج', 'Breeding & Herd Stock', '/listings?subCategory=sub_breeding'),
              item('show-purpose', 'فحول وإعلانات الصنف', 'Show & Pedigree Sires', '/listings?subCategory=sub_show'),
            ],
          },
          {
            id: 'seasons',
            name: bi('المناسبات والمواسم', 'Occasions & Seasons'),
            caption: emptyBi(),
            visible: true,
            image: 'asset:menu-seasons',
            imagePosition: '',
            target: '/occasions',
            items: [
              item('occ-ramadan-eid', 'رمضان وعيد الأضحى', 'Ramadan & Eid Al-Adha', '/occasions/ramadan-eid'),
              item('occ-aqiqa', 'العقيقة والولادة', 'Aqiqa & Newborn', '/occasions/aqiqa'),
              item('occ-hospitality', 'الولائم والضيافة', 'Feasts & Hospitality', '/occasions/hospitality'),
              item('all-occasions', 'جميع المناسبات والمواسم', 'All Occasions & Seasons', '/occasions'),
            ],
          },
        ],
      },
      breeders: {
        showCategoryTabs: false,
        feature: {
          visible: true,
          eyebrow: bi('المراحات السعودية', 'Saudi Ranches'),
          title: bi('المربون الموثقون', 'Verified Breeders'),
          text: bi('تقييمات المشترين وتخصصات السلالات.', 'Buyer ratings and breed specialties.'),
          cta: bi('دليل المربين', 'Breeders Directory'),
          target: '/breeders',
          image: 'asset:menu-breeders',
          imagePosition: '45% 58%',
        },
        tabs: [
          {
            id: 'directory',
            name: bi('المربون والمراحات', 'Breeders & Ranches'),
            caption: bi(
              'اكتشف المربين والمراحات الموثقة في مناطق المملكة.',
              'Discover verified breeders and ranches across the Kingdom.'
            ),
            visible: true,
            image: 'asset:menu-breeders',
            imagePosition: '45% 58%',
            target: '/breeders',
            items: [
              item('breeders-dir', 'دليل المربين الكامل', 'All Breeders Directory', '/breeders'),
              item('breeders-verified', 'إعلانات المربين الموثقين', 'Verified Ranch Listings', '/listings?verified=1'),
              item('breeder-verify-request', 'توثيق حساب المربي', 'Verify Breeder Account', '/profile'),
            ],
          },
          {
            id: 'specialties',
            name: bi('تخصصات السلالات', 'Breed Specialties'),
            caption: emptyBi(),
            visible: true,
            image: '',
            imagePosition: '',
            target: '/listings?category=cat_sheep',
            items: [
              item('breeders-naimi', 'مربو النعيمي والنجدي', 'Naimi & Najdi Breeders', '/listings?category=cat_sheep'),
              item('breeders-goats', 'مربو الماعز العارضي', 'Ardhi Goat Breeders', '/listings?category=cat_goats&breed=brd_ardhi'),
              item('breeders-camels', 'مراحات الإبل والأبقار', 'Camel & Cattle Ranches', '/listings?category=cat_camels'),
            ],
          },
        ],
      },
      services: {
        showCategoryTabs: false,
        feature: {
          visible: true,
          eyebrow: bi('الأدوات والخدمات', 'Tools & Services'),
          title: bi('الحاسبات والخدمات', 'Smart Calculators'),
          text: bi('تقدير الأوزان والولائم والنقل والأعلاف.', 'Weights, feasts, transport, and feed.'),
          cta: bi('مركز الأدوات', 'All Tools'),
          target: '/services',
          image: 'asset:menu-tools',
          imagePosition: '50% 42%',
        },
        tabs: [
          {
            id: 'estimators',
            name: bi('حاسبات التقدير', 'Estimators'),
            caption: bi(
              'حاسبات عملية للوزن والتصافي والولائم والحمل.',
              'Practical calculators for weight, feasts, and gestation.'
            ),
            visible: true,
            image: 'asset:menu-tools',
            imagePosition: '50% 42%',
            target: '/services',
            items: [
              item('feast', 'حاسبة الولائم الذكية', 'Feast Calculator', '/feast'),
              item('weights', 'حاسبة الوزن والتصافي', 'Weight & Yield', '/weights'),
              item('gestation', 'حاسبة الحمل والولادة', 'Gestation Calculator', '/gestation-calculator'),
            ],
          },
          {
            id: 'logistics',
            name: bi('النقل والأعلاف والرسوم', 'Transport, Feed & Fees'),
            caption: bi(
              'احسب تكاليف الشحن والأعلاف وسداد الرسوم بوضوح.',
              'Estimate transport costs, feed plans, and platform fees.'
            ),
            visible: true,
            image: 'asset:menu-transport',
            imagePosition: '50% 50%',
            target: '/transport-calculator',
            items: [
              item('transport', 'حاسبة تكلفة النقل', 'Transport Estimator', '/transport-calculator'),
              item('feed', 'مخطط الأعلاف والقطيع', 'Herd & Feed Planner', '/feed-calculator'),
              item('commission-calc', 'حاسبة وسداد الرسوم', 'Fee & IBAN Payment', '/commission'),
            ],
          },
          {
            id: 'support',
            name: bi('الأسعار والخدمات', 'Prices & Support'),
            caption: bi(
              'تابع مؤشر الأسعار الموسمي وخدمات المنصة المساندة.',
              'Track seasonal price trends and support services.'
            ),
            visible: true,
            image: 'asset:menu-sunrise',
            imagePosition: '50% 35%',
            target: '/breeds',
            items: [
              item('breeds-guide-link', 'مؤشر الأسعار الموسمي', 'Seasonal Price Index', '/breeds'),
              item('services-hub', 'طلب خدمات مساندة', 'Request Support Services', '/services#service-request'),
              item('pricing-link', 'باقات المنصة', 'Platform Packages', '/pricing'),
            ],
          },
        ],
      },
      about: {
        showCategoryTabs: false,
        feature: {
          visible: true,
          eyebrow: bi('عن رِفاد', 'Platform'),
          title: bi('منصة رِفاد السعودية', 'RIFAD Marketplace'),
          text: bi('آلية البيع الآمن والدعم وضوابط النشر.', 'Safe trading, help center, and policies.'),
          cta: bi('عن رِفاد', 'About RIFAD'),
          target: '/about',
          image: '',
          imagePosition: '',
        },
        tabs: [
          {
            id: 'platform',
            name: bi('عن المنصة وآلية السوق', 'Platform & Workflow'),
            caption: emptyBi(),
            visible: true,
            image: '',
            imagePosition: '',
            target: '/about',
            items: [
              item('about-page', 'عن رِفاد', 'About RIFAD', '/about'),
              item('how', 'كيف يعمل السوق؟', 'How It Works', '/how'),
            ],
          },
          {
            id: 'support',
            name: bi('الدعم وضوابط النشر', 'Support & Guidelines'),
            caption: emptyBi(),
            visible: true,
            image: '',
            imagePosition: '',
            target: '/help',
            items: [
              item('help', 'مركز المساعدة والأسئلة', 'Help Center & FAQ', '/help'),
              item('rules', 'شروط النشر والسياسات', 'Listing Rules & Policies', '/rules'),
              item('privacy', 'سياسة الخصوصية', 'Privacy Policy', '/privacy'),
            ],
          },
        ],
      },
    },
    bottomNav: [
      { key: 'home', label: bi('الرئيسية', 'Home'), visible: true },
      { key: 'listings', label: bi('السوق', 'Marketplace'), visible: true },
      { key: 'add', label: bi('أضف إعلان', 'Post'), visible: true },
      { key: 'messages', label: bi('الرسائل', 'Messages'), visible: true },
      { key: 'account', label: bi('حسابي', 'Account'), visible: true },
    ],
  };
}

/* §9 ------------------------------------------------------------------------------ */

export function defaultBranding(): BrandingDoc {
  return {
    name: bi('رِفاد', 'RIFAD'),
    tagline: bi('سوق الحلال والحيوانات', 'Livestock & Animal Marketplace'),
    description: bi(
      'منصة سعودية متخصصة في إعلانات المواشي، تربط المربين والبائعين والمشترين بتجربة استخدام احترافية باللغة العربية.',
      'A specialized Saudi livestock marketplace connecting breeders, sellers, and buyers.'
    ),
    logos: { primary: '', lightBackground: '', darkBackground: '', footer: '', symbol: '' },
    favicon: '',
    appleTouchIcon: '',
    pwaIcon192: '',
    pwaIcon512: '',
    colors: {
      primary: '',
      primaryDark: '',
      secondary: '',
      gold: '',
      canvas: '',
      canvasDark: '',
      surface: '',
      surfaceDark: '',
      footer: '',
      cardHoverBorder: '',
      iconLight: '',
      iconDark: '',
    },
    themeColorLight: '#291E14',
    themeColorDark: '#1E1711',
    typography: 'tajawal',
    radius: 'rounded',
    buttonStyle: 'solid',
  };
}

/** Approved token values (for previews, contrast checks and "reset to default"). */
export const APPROVED_BRAND_COLORS = {
  primary: '#4E3B29',
  primaryDark: '#6D4E2B',
  secondary: '#7A582B',
  gold: '#C79A54',
  canvas: '#FFFFFF',
  canvasDark: '#1E1711',
  surface: '#FAF8F4',
  surfaceDark: '#281F17',
  footer: '#291E14',
  cardHoverBorder: '#C79A54',
  iconLight: '#7A582B',
  iconDark: '#E6C891',
  ink: '#1A140D',
  inkDark: '#F5EFE4',
} as const;

/* §11 ----------------------------------------------------------------------------- */

const legal = (version: string, effectiveDate: string) => ({ version, effectiveDate, showVersion: false, archive: [] });

function policy(
  eyebrow: Bilingual,
  summary: Bilingual,
  sections: PolicyPageCms['sections'],
  version: string
): PolicyPageCms {
  return { eyebrow, summary, sections, body: { ar: [], en: [] }, legal: legal(version, '2026-12-01') };
}

export function defaultPages(): PagesDoc {
  return {
    about: {
      meetTitle: bi('تعرّف على رِفاد', 'Meet RIFAD'),
      meetLead: bi(
        'رِفاد منصة متخصصة تجعل الوصول إلى إعلانات الحلال والتواصل مع المربين الموثوقين أمراً سهلاً ومنظماً في كافة مناطق المملكة الـ ١٣. يمكن للمشترين مقارنة الإعلانات بدقة، وللبائعين عرض مواشيهم بتفاصيل كاملة.',
        'RIFAD is a dedicated platform that makes discovering livestock listings and reaching trusted breeders straightforward across all 13 Saudi regions.'
      ),
      meetBody: bi(
        'نحن نوفر بيئة النشر والتواصل الموثوقة، مع حاسبات ذكية للولائم والأوزان والنقل والأعلاف. بينما تبقى المعاينة، اتفاق البيع، السداد، والنقل قراراً مباشراً بين المشتري والبائع.',
        'We provide the trusted digital listing and messaging environment. Livestock inspection, sale terms, payment, and transport are agreed directly between buyer and seller.'
      ),
      meetCta: bi('تصفح الإعلانات', 'Browse Active Listings'),
      steps: [
        {
          id: 'step-01',
          title: bi('للباحثين والمشترين', 'For Livestock Buyers'),
          body: bi(
            'تصفّح الإعلانات المنشورة بسهولة دون الحاجة لتسجيل الدخول مسبقاً؛ وقارن الخيارات حسب المنطقة، النوع، السلالة، العمر، الوزن التقريبي، والسعر بالريال السعودي.',
            'Browse active livestock listings without even needing to sign in first; compare options by Saudi region, species, breed, age, approximate weight, and SAR price.'
          ),
        },
        {
          id: 'step-02',
          title: bi('للمربين والبائعين', 'For Breeders & Sellers'),
          body: bi(
            'أنشئ إعلانات حلالك بالصور والفيديو عبر حسابك الشخصي أو باقة المربي، وتابع مشاهداتك واستقبل رسائل المهتمين مباشرة من لوحة التحكم.',
            'Publish detailed livestock listings with real photos and videos under your chosen membership package, receive buyer messages directly, and manage your herd from your dashboard.'
          ),
        },
        {
          id: 'step-03',
          title: bi('التواصل والدعم المباشر', 'Direct Contact & Support'),
          body: bi(
            'تواصل مباشرة مع البائع من صفحة الإعلان عبر الهاتف أو واتساب أو المحادثة الفورية، واستخدم قنوات الدعم والبلاغات في حال احتجت لأي مساعدة.',
            'Connect directly with sellers via phone, WhatsApp, or in-app chat from any listing page. Use our reporting and support center whenever assistance is needed.'
          ),
        },
      ],
      showcaseEyebrow: bi('تجربة متكاملة على الجوال', 'SEAMLESS MOBILE EXPERIENCE'),
      showcaseTitle: bi('رِفاد معك أينما كنت', 'Carry RIFAD With You'),
      showcaseText: bi(
        'تصفّح إعلانات المواشي من جوالك بسرعة وسهولة، وتابع رسائلك وحاسباتك الذكية أينما كنت في المملكة.',
        'Access live Saudi livestock listings quickly from your phone, follow your messages, and use smart planning calculators wherever you are.'
      ),
      showcasePhoneCaption: bi('سوق المواشي الرقمي بين يديك في كل وقت.', 'Your digital livestock market right in your pocket.'),
      showcasePhoneCta: bi('تصفح السوق الآن', 'Explore Market'),
      showcasePrimaryCta: bi('أضف إعلانك الآن', 'Post a Listing Now'),
      showcaseSecondaryCta: bi('حاسبات وخدمات المربين', 'Smart Calculators'),
      highlights: [
        {
          id: 'hl-search',
          icon: 'search',
          title: bi('استكشف الإعلانات بسهولة', 'Explore Listings Effortlessly'),
          body: bi(
            'ابحث واستعرض الإعلانات حسب المنطقة، النوع، السلالة، العمر، والسعر بالريال السعودي.',
            'Filter listings by Saudi region, species, breed, age, and SAR price.'
          ),
        },
        {
          id: 'hl-favorites',
          icon: 'heart',
          title: bi('وصول سريع للمفضلة', 'Quick Access to Favorites'),
          body: bi(
            'احفظ الإعلانات التي تهمك وعد إليها لمقارنة الأسعار والمواصفات في أي وقت.',
            'Save listings you are interested in and return to compare them anytime.'
          ),
        },
        {
          id: 'hl-dashboard',
          icon: 'dashboard',
          title: bi('أدِر حسابك أينما كنت', 'Manage Your Account Anywhere'),
          body: bi(
            'تحكّم بإعلاناتك ورسائلك ومبيعاتك والحاسبات الذكية من مكان واحد.',
            'Control your listings, messages, favorites, and smart breeder calculators from one place.'
          ),
        },
      ],
      faqEyebrow: bi('تعرّف على رِفاد', 'Get to know us'),
      faqTitle: bi('كل ما يهمك معرفته عن رِفاد', 'Frequently Asked About RIFAD'),
      faqIntro: bi(
        'إجابات موجزة حول أهداف المنصة، نظام العضوية والباقات، وآلية البيع والشراء المباشر.',
        'Clear answers on how our marketplace operates, membership options, and our role in livestock transactions.'
      ),
      faqNotFound: bi('لم تجد الإجابة التي تبحث عنها؟', 'Did not find your answer here?'),
      faqContactCta: bi('تواصل معنا', 'Contact us'),
      faqs: [
        {
          id: 'faq-01',
          q: bi('ما هي منصة رِفاد وما هدفها؟', 'What is RIFAD and what is its goal?'),
          a: bi(
            'رِفاد منصة سعودية رقمية متخصصة تجمع المربين والبائعين والمشترين في مكان واحد منظم بمواصفات واضحة للعمر والوزن والتحصين والأسعار الاسترشادية بالريال السعودي.',
            'RIFAD is a Saudi digital livestock marketplace built to bring breeders, sellers, and buyers together in an organized platform with transparent specs and SAR pricing benchmarks.'
          ),
        },
        {
          id: 'faq-02',
          q: bi('من يمكنه استخدام رِفاد؟', 'Who can use RIFAD?'),
          a: bi(
            'يمكن لجميع الباحثين والمشترين تصفح الإعلانات في كافة مناطق المملكة، كما يمكن للأفراد والمربين وأصحاب المراحات التجارية التسجيل لنشر الإعلانات والتواصل المباشر.',
            'Anyone searching for sheep, goats, or breeding rams across Saudi Arabia can browse listings, while individual breeders and commercial farm owners can register to publish and promote listings.'
          ),
        },
        {
          id: 'faq-03',
          q: bi('ما الفرق بين الباقة المجانية وباقات برو وماكس؟', 'What is the difference between free and Pro/Max plans?'),
          a: bi(
            'تتيح باقة البداية النشر المجاني بسهولة، بينما توفر باقات برو وماكس عدداً أكبر من الإعلانات النشطة، وإضافة الفيديو، وأولوية الظهور في نتائج البحث، ورصيد تمييز شهري.',
            'The Start package lets breeders publish free listings seamlessly, while Pro and Max plans unlock higher listing limits, video uploads, priority search visibility, and monthly Boost credits.'
          ),
        },
        {
          id: 'faq-04',
          q: bi('هل رِفاد هو البائع المباشر للمواشي المعروضة؟', 'Does RIFAD own or directly sell the livestock?'),
          a: bi(
            'لا. رِفاد هو المنصة الرقمية التي يعرض فيها المربون والبائعون مواشيهم، ويتحمل صاحب الإعلان مسؤولية دقة البيانات والمواصفات المعروضة.',
            'No. RIFAD is the specialized digital platform where breeders and sellers publish their listings. Each seller is responsible for the accuracy of livestock details and condition.'
          ),
        },
        {
          id: 'faq-05',
          q: bi('من يتولى المعاينة والدفع ونقل الحلال؟', 'Who handles inspection, payment, and livestock transport?'),
          a: bi(
            'تتم المعاينة والاتفاق على السعر والدفع والنقل مباشرة بين البائع والمشتري، ونوصي دوماً بالمعاينة والتأكد قبل السداد النهائي، مع عمولة واضحة {{commission_rate}}% على البائع بعد إتمام البيع عبر المنصة فقط.',
            'Agreement, inspection, payment, and transport take place directly between buyer and seller. We recommend verifying livestock health and details before finalizing payment, with a clear {{commission_rate}}% seller fee upon completed sales.'
          ),
        },
        {
          id: 'faq-06',
          q: bi('كيف يمكنني التواصل مع فريق رِفاد؟', 'How can I reach the RIFAD team?'),
          a: bi(
            'يمكنك التواصل معنا في أي وقت عبر صفحة «تواصل معنا» لإرسال تذكرة برقم مرجعي، أو عبر الاتصال المباشر وواتساب على الرقم ({{phone}}) والبريد الإلكتروني.',
            'You can reach our team anytime through the Contact Us page, direct phone ({{phone}}), WhatsApp, or email ({{email}}).'
          ),
        },
      ],
      ctaEyebrow: bi('الخطوة التالية', 'Next step'),
      ctaTitle: bi('احجز مكانك في رِفاد.', 'Take your place on RIFAD.'),
      ctaPrimary: bi('ابدأ بنشر إعلانك', 'Start Posting a Listing'),
      ctaSecondary: bi('تواصل معنا', 'Get in Touch'),
      body: { ar: [], en: [] },
    },
    rules: policy(
      bi('ضوابط جودة الإعلانات والمراجعة', 'Listing Moderation Standards'),
      emptyBi(),
      [
        {
          id: 'rules-specs',
          icon: 'file',
          title: bi('ضوابط المواصفات والصور المطلوبة', 'Mandatory Specification Rules'),
          points: list(
            [
              'يجب إرفاق صور حقيقية وواضحة للمواشي المعروضة وعدم استخدام صور مقتبسة أو مضللة.',
              'يشترط دقة البيانات المسجلة للعمر بالأشهر، الوزن التقريبي، العدد، المنطقة، والسعر بالريال السعودي.',
              'يلتزم البائع بتحديث حالة الإعلان إلى «مباع» فور إتمام الصفقة حفاظاً على وقت المشترين.',
            ],
            [
              'Photos must clearly depict the actual livestock offered—no stock photos or misleading edits.',
              'Age in months, approximate weight, head count, region, and SAR price must reflect the real herd.',
              'Sold or unavailable listings must be updated promptly from My Account.',
            ]
          ),
        },
        {
          id: 'rules-moderation',
          icon: 'shield',
          title: bi('المراجعة الإدارية ونظام البلاغات', 'Moderation & Reporting'),
          points: list(
            [
              'ترفض الإدارة الإعلانات المكررة أو الوهمية أو المخالفة للضوابط مع توضيح سبب الرفض.',
              'يمكن لأي مستخدم الإبلاغ الفوري من صفحة الإعلان لمراجعة أي محتوى غير مطابق.',
            ],
            [
              'Duplicate, spam, or off-topic listings are rejected with clear moderation reasons.',
              'Any member can report inaccurate specifications directly from the listing detail page.',
            ]
          ),
        },
      ],
      '1.0'
    ),
    privacy: policy(
      bi('سياسة الخصوصية وحماية البيانات', 'Member Privacy & Security'),
      emptyBi(),
      [
        {
          id: 'privacy-data',
          icon: 'lock',
          title: bi('حماية بيانات الحسابات وأرقام التواصل', 'How Account & Contact Data Are Protected'),
          points: list(
            [
              'تُحفظ بيانات الحساب وأرقام الجوال بأمان ولا يُكشف رقم البائع إلا عند الطلب المنظم من صفحة العرض.',
              'تخضع الجلسات لحماية متقدمة عبر التشفير ورموز التحقق لمنع الوصول غير المصرح به.',
              'تُحفظ سجل المحادثات داخل المنصة لتوثيق التفاهم بين الطرفين.',
            ],
            [
              'Phone numbers and account details are stored securely; direct phone reveals are rate-limited and protected.',
              'Passwords are hashed and protected with CSRF tokens and secure HTTP sessions.',
              'In-app conversations keep inquiries and agreements logged safely without exposing sensitive info.',
            ]
          ),
        },
      ],
      '1.0'
    ),
    terms: policy(
      bi('الشروط والأحكام واتفاقية الخدمة', 'Terms & Service Agreement'),
      emptyBi(),
      [
        {
          id: 'terms-marketplace',
          icon: 'file',
          title: bi('أحكام الاستخدام ونظام العمولة {{commission_rate}}%', 'Marketplace Terms & {{commission_rate}}% Fee Agreement'),
          points: list(
            [
              'يعمل رِفاد كمنصة رقمية منظمة لربط المربين بالمشترين في المملكة العربية السعودية.',
              'يُوصى بالمعاينة المباشرة أو طلب الفحص البيطري قبل تسليم المبلغ النهائي واستلام القطيع.',
              'يلتزم البائع بسداد عمولة المنصة ({{commission_rate}}%) عن البيعات المكتملة عبر الموقع، وتُدار عبر صفحة حساب وسداد رسوم المنصة وقسم المستحقات المالية.',
            ],
            [
              'RIFAD serves as a specialized digital platform connecting livestock breeders and buyers directly.',
              'Buyers are advised to inspect livestock visually or request a veterinary check before final payment.',
              'Sellers agree to the {{commission_rate}}% platform commission upon completed sales facilitated through the platform.',
            ]
          ),
        },
      ],
      '1.0'
    ),
    agreement: policy(
      bi('اتفاقية الخدمة والوساطة', 'Service Agreement'),
      bi(
        'توضح اتفاقية الخدمة آلية الوساطة الرقمية واحتساب عمولة المنصة البالغة {{commission_rate}}% بعد إتمام البيع الفعلي فقط.',
        'Transparent {{commission_rate}}% marketplace commission upon completed sale, supporting ongoing platform moderation and verification.'
      ),
      [
        {
          id: 'agreement-points',
          icon: 'file',
          title: bi('اتفاقية الخدمة والوساطة', 'Service Agreement'),
          points: list(
            [
              'إضافة الإعلانات الأساسية مجانية، وتُستحق عمولة المنصة ({{commission_rate}}%) بعد إتمام صفقة البيع فقط.',
              'يمكن احتساب قيمة الرسوم وإرفاق إيصال السداد مباشرة من صفحة حساب وسداد رسوم المنصة أو قسم المستحقات المالية.',
              'تُمنح شارة المربي الموثق بعد التحقق من بيانات المراح ومطابقة معلومات التواصل.',
            ],
            [
              'Publishing standard listings is free; the {{commission_rate}}% service fee applies solely after a completed sale.',
              'Payment slips and commission settlements can be calculated and submitted directly from your dashboard.',
              'Breeder verification badges are granted after reviewing ranch details and direct identity confirmation.',
            ]
          ),
        },
      ],
      '1.0'
    ),
    how: {
      buyerSteps: [
        {
          id: 'buyer-01',
          title: bi('ابحث بالسلالة والمنطقة', 'Search by breed & region'),
          body: bi(
            'استخدم فلاتر السوق للوصول إلى السلالات حسب مدينتك ونطاق ميزانيتك.',
            'Use marketplace filters to find breeds in your city and budget range.'
          ),
          actionLabel: bi('تصفح الإعلانات', 'Browse listings'),
          target: '/listings',
        },
        {
          id: 'buyer-02',
          title: bi('قارن بالسعر الاسترشادي', 'Compare guide pricing'),
          body: bi(
            'راجع مؤشر الأسعار الموسمي ومواصفات العمر والوزن والتحصين الظاهرة في بطاقة الإعلان.',
            'Review the seasonal price guide plus age, weight, and vaccination fields on each listing card.'
          ),
          actionLabel: bi('مؤشر الأسعار', 'Price guide'),
          target: '/breeds',
        },
        {
          id: 'buyer-03',
          title: bi('تواصل مع البائع', 'Contact the seller'),
          body: bi(
            'راسل عبر الرسائل داخل المنصة أو أزرار التواصل الظاهرة (واتساب/اتصال) عند توفرها.',
            'Message through in-platform chat or use shown contact buttons (WhatsApp/call) when available.'
          ),
          actionLabel: bi('دليل المربين', 'Breeder directory'),
          target: '/breeders',
        },
        {
          id: 'buyer-04',
          title: bi('اعتمد المعاينة قبل الدفع', 'Inspect before you pay'),
          body: bi(
            'نسّق معاينة ميدانية أو استخدم أدوات التخطيط (نقل، أوزان) كمراجع—لا يوجد دفع داخل التطبيق.',
            'Arrange an on-site viewing and use planning tools (transport, weights) as references—there is no in-app checkout.'
          ),
          actionLabel: bi('أدوات مساعدة', 'Helper tools'),
          target: '/services',
        },
      ],
      breederSteps: [
        {
          id: 'breeder-01',
          title: bi('أكمل ملف المراح', 'Complete your ranch profile'),
          body: bi(
            'حدّد التخصص والمدينة ووصف المراح بوضوح ليظهر ملفك في دليل المربين.',
            'Set specialty, city, and ranch details so your profile appears in the breeder directory.'
          ),
          actionLabel: bi('لوحة التحكم', 'Dashboard'),
          target: '/dashboard',
        },
        {
          id: 'breeder-02',
          title: bi('اطلب توثيق المربي', 'Request breeder verification'),
          body: bi(
            'قدّم بيانات المراح للمراجعة للحصول على شارة «مربي موثق» بعد موافقة الإدارة.',
            'Submit ranch details for review to earn a “verified breeder” badge after admin approval.'
          ),
          actionLabel: bi('دليل المربين', 'Breeder directory'),
          target: '/breeders',
        },
        {
          id: 'breeder-03',
          title: bi('انشر إعلانات دقيقة', 'Publish accurate listings'),
          body: bi(
            'اربط إعلاناتك بمواصفات وصور حقيقية—بدون ادعاءات غير مدعومة من المنصة.',
            'Link listings to real specs and photos—without claims the platform does not provide.'
          ),
          actionLabel: bi('أضف إعلاناً', 'Add listing'),
          target: '/add',
        },
        {
          id: 'breeder-04',
          title: bi('تابع الرسائل والبيع', 'Messages & recorded sales'),
          body: bi(
            'أجب على الاستفسارات وسجّل البيع عند الاكتمال عبر المنصة للعمولة إن انطبقت.',
            'Reply to inquiries and record completed sales on-platform when commission rules apply.'
          ),
          actionLabel: bi('مركز المساعدة', 'Help Center'),
          target: '/help',
        },
      ],
      sellerSteps: [
        {
          id: 'seller-01',
          title: bi('أنشئ حساب البائع', 'Create your seller account'),
          body: bi(
            'سجّل الدخول وافتح لوحة التحكم لإدارة الإعلانات والرسائل.',
            'Sign in and open your dashboard to manage listings and messages.'
          ),
          actionLabel: bi('حسابي', 'My account'),
          target: '/dashboard',
        },
        {
          id: 'seller-02',
          title: bi('انشر إعلاناً واضح المواصفات', 'Publish a clear listing'),
          body: bi(
            'أضف صوراً وفيديو واضحاً، وحدد السلالة والعمر والوزن والكمية والتحصين والسعر بشفافية.',
            'Add clear photos/video and state breed, age, weight, quantity, vaccination, and price.'
          ),
          actionLabel: bi('أضف إعلاناً', 'Add listing'),
          target: '/add',
        },
        {
          id: 'seller-03',
          title: bi('استقبل المحادثات', 'Handle conversations'),
          body: bi(
            'تابع الرسائل والاستفسارات من المشترين ورد من لوحة التحكم أو صفحة الإعلان.',
            'Track buyer messages from the dashboard or listing page and reply promptly.'
          ),
          actionLabel: bi('الرسائل', 'Messages'),
          target: '/messages',
        },
        {
          id: 'seller-04',
          title: bi('ميّز إعلاناتك اختيارياً', 'Optional featured placement'),
          body: bi(
            'اختر باقة إبراز أو اشتراكاً من صفحة الباقات—الأسعار المعروضة هناك هي المرجع.',
            'Choose a featured or subscription plan on the pricing page—amounts shown there are authoritative.'
          ),
          actionLabel: bi('الباقات والأسعار', 'Plans & pricing'),
          target: '/pricing',
        },
      ],
      safetyTitle: emptyBi(),
      safetyRules: list(
        [
          'تأكد من مطابقة وصف السلالة والعمر والوزن مع الصور والفيديو قبل الاتفاق النهائي.',
          'احرص على المعاينة الميدانية قبل التحويل المالي، واحفظ المحادثة داخل المنصة عند الإمكان.',
          'أبلغ فوراً عبر زر الإبلاغ في أي إعلان إذا لاحظت بيانات مضللة أو تعاملاً مشبوهاً.',
        ],
        [
          'Confirm breed, age, and weight descriptions match photos/video before you finalize a deal.',
          'Arrange an on-site inspection before payment and keep conversations on-platform when possible.',
          'Report misleading listings or suspicious behavior with the Report button.',
        ]
      ),
      body: { ar: [], en: [] },
    },
    help: {
      searchPlaceholder: bi(
        'ابحث في الأسئلة الشائعة عن الإعلانات، التوثيق، أو العمولة...',
        'Search help: listings, verification, commission…'
      ),
      primaryCta: bi('تواصل مع فريق الدعم', 'Contact Support Team'),
      secondaryCta: bi('شروط النشر والمراجعة', 'Listing Rules & Moderation'),
      stillNeedTitle: bi('لم تجد إجابة سؤالك؟', 'Still need direct help?'),
      stillNeedText: bi(
        'راسل فريق دعم رِفاد مباشرة وسنرد عليك في أقرب وقت.',
        'Send a direct inquiry to our marketplace team with your phone or reference ID.'
      ),
      stillNeedCta: bi('تواصل معنا', 'Contact Support'),
      body: { ar: [], en: [] },
    },
    promoOffer: {
      title: bi('تفاصيل إعفاء عمولة البيع', 'Sales Commission Exemption Details'),
      subtitle: bi('برنامج دعم البائعين والمربين الجدد في رِفاد', 'Support offer for new sellers and breeders on RIFAD'),
      description: bi(
        'إعفاء من عمولة البيع لأول 30 يوماً من تاريخ التفعيل المؤهل، ثم لأول عمليتي بيع عبر المنصة.',
        'New sellers receive a full sales commission exemption for the first 30 days, followed by exemption on their first two completed sales through the platform.'
      ),
      bullets: list(
        [
          'يسري الإعفاء الزمني لأول 30 يوماً وفق لوائح المنصة الفعلية.',
          'يستمر الإعفاء تلقائياً لأول عمليتي بيع مكتملتين عبر المنصة بعد انتهاء الـ 30 يوماً.',
          'تبقى جميع قواعد العمولة والحسابات الفعلية في النظام الخلفي كما هي دون أي تعديل.',
        ],
        [
          'Applies for 30 consecutive days under the platform commission policy.',
          'Continues automatically for the first two completed platform sales after the 30-day period.',
          'Existing backend commission rules and calculations remain completely unchanged.',
        ]
      ),
      pageCta: bi('صفحة العمولة', 'View commission page'),
      closeLabel: bi('إغلاق', 'Close'),
    },
    contactQuick: {
      visible: true,
      eyebrow: emptyBi(),
      title: emptyBi(),
      description: emptyBi(),
      primaryCta: emptyBi(),
      secondaryCta: emptyBi(),
    },
    commissionNotice: { enabled: false, text: emptyBi() },
    notices: [],
    emptyStates: {
      homeListingsTitle: bi('لم يتم العثور على إعلانات بهذه الفلاتر.', 'No listings found matching these filters.'),
      homeListingsText: bi(
        'جرّب اختيار سلالة أو منطقة أخرى، أو استعرض جميع الإعلانات المتاحة.',
        'Try choosing another breed or region, or browse all marketplace listings.'
      ),
      homeListingsBreedTitle: bi(
        'لا توجد إعلانات منشورة حالياً لسلالة «{breed}».',
        'No listings published for "{breed}" right now.'
      ),
    },
    copy: {},
  };
}

/* §12 ----------------------------------------------------------------------------- */

export function defaultCatalogItem(order = 0): CatalogItemPresentation {
  return {
    name: emptyBi(),
    description: emptyBi(),
    image: '',
    icon: '',
    order,
    visible: true,
    featured: false,
    archived: false,
    seoTitle: emptyBi(),
    seoDescription: emptyBi(),
  };
}

export function defaultCatalog(): CatalogDoc {
  return { categories: {}, breeds: {} };
}

/* §13 ----------------------------------------------------------------------------- */

export function defaultOfferings(): OfferingsDoc {
  return {
    plans: {
      start: {
        name: bi('باقة البداية', 'Start Plan'),
        description: emptyBi(),
        highlightLabel: emptyBi(),
        recommended: false,
        visible: true,
        order: 1,
        coreFeatures: list(
          [
            'حتى 3 إعلانات نشطة في نفس الوقت',
            'مدة الإعلان: 30 يوماً',
            'حتى 5 صور لكل إعلان',
            'ترتيب قياسي في نتائج البحث',
            'إرفاق الشهادات والتقارير الصحية',
          ],
          [
            'Up to 3 active listings',
            'Listing duration: 30 days',
            'Up to 5 photos per listing',
            'Standard search ranking',
            'Attach health & vaccination certificates',
          ]
        ),
        extraFeatures: list(
          ['محادثات مباشرة مع المشترين والمربين', 'عداد أساسي لمشاهدات كل إعلان', 'تصنيف تلقائي حسب المنطقة والسلالة'],
          ['Direct buyer & breeder messaging', 'Basic listing views counter', 'Instant Saudi region & breed categorization']
        ),
        ctaLabel: bi('أضف إعلانك مجاناً', 'Sign Up / Sign In'),
        ctaLabelGuest: bi('سجّل أو ادخل', 'Sign Up / Sign In'),
      },
      pro: {
        name: bi('باقة برو', 'Pro Plan'),
        description: emptyBi(),
        highlightLabel: bi('الأكثر طلباً', 'Most Popular'),
        recommended: true,
        visible: true,
        order: 2,
        coreFeatures: list(
          [
            'حتى 12 إعلاناً نشطاً',
            'مدة الإعلان: 45 يوماً',
            'حتى 10 صور لكل إعلان',
            'فيديو واحد · 30 ثانية · 25 ميجا',
            'أولوية ظهور 1.5x في نتائج البحث',
          ],
          [
            'Up to 12 active listings',
            'Listing duration: 45 days',
            'Up to 10 photos per listing',
            '1 video · 30 sec · 25 MB',
            '1.5x priority boost in search results',
          ]
        ),
        extraFeatures: list(
          [
            'رصيد شهري مجاني لتمييز إعلان لمدة 3 أيام',
            'تحليلات تفصيلية للمشاهدات وطلبات التواصل',
            'أولوية في مراجعة ونشر الإعلانات',
            'إبراز صفحة المراح وبيانات المربي',
            'تنبيهات ذكية للأسعار والإعلانات المماثلة',
            'أولوية في الدعم الفني والمتابعة',
          ],
          [
            'Monthly free 3-day listing boost credit',
            'Detailed views & contact click analytics',
            'Priority listing moderation review',
            'Custom farm profile showcase',
            'Smart price alert notifications',
            'Dedicated WhatsApp & support queue',
          ]
        ),
        ctaLabel: bi('اطلب باقة برو', 'Choose Pro Plan'),
        ctaLabelGuest: bi('سجّل أو ادخل', 'Choose Pro Plan'),
      },
      max: {
        name: bi('باقة ماكس', 'Max Plan'),
        description: emptyBi(),
        highlightLabel: emptyBi(),
        recommended: false,
        visible: true,
        order: 3,
        coreFeatures: list(
          [
            'حتى 45 إعلاناً نشطاً',
            'مدة الإعلان: 60 يوماً',
            'حتى 15 صورة لكل إعلان',
            'فيديوهان · 60 ثانية · 50 ميجا',
            'أولوية ظهور 2.5x في نتائج البحث',
          ],
          [
            'Up to 45 active listings',
            'Listing duration: 60 days',
            'Up to 15 photos per listing',
            '2 videos · 60 sec · 50 MB',
            '2.5x priority boost in search results',
          ]
        ),
        extraFeatures: list(
          [
            'شارة المربي والمراح الموثق',
            'رصيد شهري مضاعف لتمييز الإعلانات 3 أيام',
            'قوالب ومسودات جاهزة لتكرار النشر السريع',
            'تجديد تلقائي مجدول للإعلانات النشطة',
            'تقارير وإحصائيات شاملة لأداء المراح',
            'ظهور مميز في دليل السلالات والمربين',
            'متابعة خاصة لإعداد وتنظيم صفحة المزرعة',
            'حماية تلقائية لصور القطيع من النسخ',
            'رفع متعدد وسريع للصور والفيديوهات',
            'دعم فني مخصص على مدار الساعة 24/7',
          ],
          [
            'Verified Farm & Breeder trust badge',
            'Multiple monthly 3-day boost credits',
            'Reusable herd & breed listing templates',
            'Scheduled automatic listing renewal',
            'Full exportable performance metrics',
            'Featured placement in Breeds directory',
            'Direct account manager onboarding',
            'Automatic image protection watermark',
            'Bulk photo & video uploader',
            '24/7 priority specialist support',
          ]
        ),
        ctaLabel: bi('اطلب باقة ماكس', 'Choose Max Plan'),
        ctaLabelGuest: bi('سجّل أو ادخل', 'Choose Max Plan'),
      },
    },
    services: [
      {
        id: 'srv-weights',
        kicker: bi('الأكثر استخداماً · معادلة بيطرية معتمدة'),
        title: bi('حاسبة وزن المواشي الذكية'),
        description: bi('قدّر الوزن الحي، وزن الذبيحة الصافي، وتكلفة الكيلو بالريال باستخدام شريط المتر دون ميزان.'),
        points: list(['تدعم الأغنام والماعز والإبل والعجول والأبقار', 'حساب دقيق بمحيط الصدر وطول الجسم ونسبة التصافي']),
        ctaLabel: bi('افتح حاسبة الوزن الذكية'),
        target: '/weights',
        icon: 'scale',
        audiences: ['buy', 'sell', 'breed'],
        visible: true,
      },
      {
        id: 'srv-gestation',
        kicker: bi('رعاية القطيع · جدول بيطري ذكي'),
        title: bi('حاسبة مدة الحمل وموعد الولادة'),
        description: bi('احسب تاريخ الولادة المتوقع، نافذة الأمان البيطري، ومواعيد التحصين وعزل الأم قبل الوضع.'),
        points: list([
          'تدعم النعاج والأبقار والماعز والإبل (بدون تعقيد)',
          'تذكير آلي بمواعيد السونار والتطعيم والعزل قبل 7 أيام',
        ]),
        ctaLabel: bi('افتح حاسبة الحمل والولادة'),
        target: '/gestation-calculator',
        icon: 'calendar',
        audiences: ['breed', 'buy', 'sell'],
        visible: true,
      },
      {
        id: 'srv-feast',
        kicker: bi('أداة التخطيط والمناسبات'),
        title: bi('حاسبة الولائم الذكية'),
        description: bi('احسب العدد التقديري للذبائح وكمية الأرز والتكلفة المتوقعة حسب عدد الضيوف.'),
        points: list(['تقدير فوري ودقيق للحصة والتكلفة', 'ملائمة لحفلات الزواج والعزائم والعقيقة']),
        ctaLabel: bi('افتح حاسبة الولائم'),
        target: '/feast',
        icon: 'calculator',
        audiences: ['buy'],
        visible: true,
      },
      {
        id: 'srv-feed',
        kicker: bi('جدوى اقتصادية للمربين'),
        title: bi('مخطط الأعلاف والتسمين'),
        description: bi('احسب الكمية الشهرية من أكياس الشعير وبالات البرسيم وميزانية التغذية للقطيع بالريال.'),
        points: list(['مخصص للأغنام والماعز (صيانة / تسمين / إنتاج)', 'تعديل مرن لأسعار الأعلاف حسب منطقتك']),
        ctaLabel: bi('افتح مخطط الأعلاف'),
        target: '/feed-calculator',
        icon: 'wheat',
        audiences: ['sell', 'breed'],
        visible: true,
      },
      {
        id: 'srv-transport',
        kicker: bi('لوجستيات المملكة'),
        title: bi('حاسبة تكلفة نقل المواشي'),
        description: bi('قدّر تكلفة الشحن بين مدن ومناطق المملكة حسب المسافة وعدد الرؤوس وفئة الناقلة.'),
        points: list(['تشمل خيارات الرعاية البيطرية ومحطة الأعلاف', 'توصية تلقائية بسعة الناقلة المناسبة']),
        ctaLabel: bi('افتح حاسبة النقل'),
        target: '/transport-calculator',
        icon: 'truck',
        audiences: ['buy', 'sell', 'breed'],
        visible: true,
      },
      {
        id: 'srv-breeds',
        kicker: emptyBi(),
        title: bi('مؤشر الأسعار الموسمي للمواشي والأعلاف'),
        description: bi(
          'متابعة يومية وموسمية لمتوسطات أسعار الأغنام والماعز والإبل والأبقار والشعير والبرسيم في مناطق المملكة.'
        ),
        points: list(['مقارنة التغيرات اليومية والسنوية وتنبيهات الأسعار الذكية', 'رسوم بيانية تفاعلية وربط مباشر بالإعلانات']),
        ctaLabel: bi('افتح مؤشر الأسعار'),
        target: '/breeds',
        icon: 'book',
        audiences: ['buy', 'sell', 'breed'],
        visible: true,
      },
      {
        id: 'srv-breeders',
        kicker: emptyBi(),
        title: bi('المزارع والمربون المعتمدون'),
        description: bi('تعرّف على أصحاب المراحات الموثقين وتصفح تقييمات المشترين السابقين قبل الشراء.'),
        points: list(['شارة «مربي موثق» بعد التحقق', 'عرض تاريخ الخبرة وتفاصيل السلالات']),
        ctaLabel: bi('استعراض المربين'),
        target: '/breeders',
        icon: 'badge',
        audiences: ['buy', 'breed'],
        visible: true,
      },
      {
        id: 'srv-add',
        kicker: emptyBi(),
        title: bi('أضف إعلانك مجاناً'),
        description: bi('انشر عرضك خلال دقائق ووصّل قطيعك مباشرة إلى المشترين المهتمين بدون وسطاء.'),
        points: list(['نشر منظم بمواصفات كاملة وصور وفيديو', 'تواصل مباشر مع المشتري عبر الرسائل والجوال']),
        ctaLabel: bi('أضف إعلانك الآن'),
        target: '/add',
        icon: 'plus',
        audiences: ['sell'],
        visible: true,
      },
    ],
  };
}

/* §14 ----------------------------------------------------------------------------- */

const footerLink = (id: string, ar: string, en: string, target: string) => ({
  id,
  label: bi(ar, en),
  target,
  visible: true,
});

export function defaultFooter(): FooterDoc {
  return {
    description: bi(
      'منصة سعودية متخصصة تربط المربين والمشترين في جميع مناطق المملكة بتجربة موثوقة وشفافة.',
      'A specialized Saudi livestock marketplace connecting breeders, sellers, and buyers with structured age, weight, vaccination details, and SAR market benchmarks.'
    ),
    copyright: bi('© 2026 منصة رِفاد. جميع الحقوق محفوظة.', '© 2026 RIFAD — Kingdom of Saudi Arabia. All prices in SAR.'),
    logoVariant: 'footer',
    showContactIcons: true,
    showSocialLinks: true,
    showAddress: true,
    showPatternBackground: true,
    groups: [
      {
        id: 'sections',
        kind: 'links',
        title: bi('أقسام المنصة', 'Marketplace'),
        altTitle: emptyBi(),
        visible: true,
        links: [
          footerLink('home', 'الرئيسية', 'Home', '/'),
          footerLink('listings', 'جميع الإعلانات', 'All Listings', '/listings'),
          footerLink('occasions', 'إعلانات المناسبات', 'Occasion Listings', '/occasions'),
          footerLink('breeds', 'مؤشر الأسعار الموسمي', 'Seasonal Price Index', '/breeds'),
          footerLink('breeders', 'المربون', 'Breeders', '/breeders'),
          footerLink('pricing', 'باقاتنا', 'Packages', '/pricing'),
          footerLink('services', 'الخدمات المساندة', 'Support Services', '/services'),
          footerLink('add', 'أضف إعلانك', 'Post Listing', '/add'),
        ],
      },
      {
        id: 'tools',
        kind: 'links',
        title: bi('الحاسبات والأدوات', 'Smart Calculators'),
        altTitle: emptyBi(),
        visible: true,
        links: [
          footerLink('transport', 'حاسبة تكلفة النقل', 'Transport Estimator', '/transport-calculator'),
          footerLink('feed', 'مخطط الأعلاف والقطيع', 'Feed Cost Planner', '/feed-calculator'),
          footerLink('feast', 'حاسبة الولائم', 'Feast Calculator', '/feast'),
          footerLink('weights', 'حاسبة الأوزان', 'Weights Calculator', '/weights'),
          footerLink('gestation', 'حاسبة الحمل والولادة', 'Gestation & Due Date', '/gestation-calculator'),
          footerLink('commission', 'حساب وسداد رسوم المنصة', 'Platform Fee Calculator & Payment', '/commission'),
        ],
      },
      {
        id: 'help',
        kind: 'links',
        title: bi('المساعدة والدعم', 'Help & Support'),
        altTitle: emptyBi(),
        visible: true,
        links: [
          footerLink('help', 'مركز المساعدة والأسئلة', 'Help & FAQ', '/help'),
          footerLink('how', 'كيف يعمل السوق؟', 'How It Works', '/how'),
          footerLink('about', 'عن رِفاد', 'About RIFAD', '/about'),
          footerLink('rules', 'شروط النشر والمراجعة', 'Listing Rules & Review', '/rules'),
          footerLink('contact', 'تواصل معنا', 'Contact Us', '/contact'),
        ],
      },
      {
        id: 'breeds',
        kind: 'breeds',
        title: bi('السلالات الشائعة', 'Popular Breeds'),
        altTitle: emptyBi(),
        visible: true,
        links: [],
      },
      {
        id: 'account',
        kind: 'account',
        title: bi('حسابك في السوق', 'Your Account'),
        altTitle: bi('الحساب والخدمات', 'Account & Tools'),
        visible: true,
        links: [],
      },
    ],
    legalLinks: [
      footerLink('contact', 'تواصل معنا', 'Contact Us', '/contact'),
      footerLink('about', 'عن رِفاد', 'About RIFAD', '/about'),
      footerLink('privacy', 'سياسة الخصوصية', 'Privacy Policy', '/privacy'),
      footerLink('terms', 'شروط الاستخدام', 'Terms of Use', '/terms'),
      footerLink('agreement', 'اتفاقية الخدمة', 'Service Agreement', ''),
    ],
  };
}

export function defaultContact(): ContactDoc {
  return {
    phone: '920000000',
    phoneDisplay: '920000000',
    whatsapp: '966500000001',
    email: 'support@mirbah.sa',
    secondaryEmail: '',
    supportHours: bi('يومياً من 8 صباحاً حتى 11 مساءً بتوقيت السعودية', ''),
    address: emptyBi(),
    social: [],
  };
}

/* §15–§18 ------------------------------------------------------------------------- */

export function defaultTranslations(): TranslationsDoc {
  return { overrides: {} };
}

export function defaultSeoPage() {
  return {
    title: emptyBi(),
    description: emptyBi(),
    ogTitle: emptyBi(),
    ogDescription: emptyBi(),
    ogImage: '',
    canonicalPath: '',
    index: true,
  };
}

export const SEO_PAGE_PATHS: Record<SeoPageKey, string> = {
  home: '/',
  listings: '/listings',
  breeders: '/breeders',
  breeds: '/breeds',
  services: '/services',
  pricing: '/pricing',
  commission: '/commission',
  occasions: '/occasions',
  how: '/how',
  help: '/help',
  about: '/about',
  rules: '/rules',
  privacy: '/privacy',
  terms: '/terms',
  contact: '/contact',
  weights: '/weights',
  gestation: '/gestation-calculator',
  feast: '/feast',
  transport: '/transport-calculator',
  feed: '/feed-calculator',
};

export function defaultSeo(): SeoDoc {
  const pages = {} as SeoDoc['pages'];
  for (const key of SEO_PAGE_KEYS) pages[key] = defaultSeoPage();
  return {
    global: {
      siteName: bi('رِفاد', 'RIFAD'),
      titleSuffix: bi('رِفاد', 'RIFAD'),
      defaultDescription: emptyBi(),
      ogImage: '',
      twitterCard: 'summary_large_image',
    },
    pages,
  };
}

export function defaultResponsive(): ResponsiveDoc {
  return {
    heroImageHeight: { mobile: 'standard', tablet: 'standard' },
    listingGridMobile: 'single',
    listingGridTablet: 'two',
    mobileTypography: 'standard',
    bottomNavLabels: 'show',
    compactMobileAnnouncement: false,
  };
}

const FACTORIES: { [K in CmsDocKey]: () => CmsDocMap[K] } = {
  announcements: defaultAnnouncements,
  homeHero: defaultHomeHero,
  innerBanners: defaultInnerBanners,
  homeSections: defaultHomeSections,
  navigation: defaultNavigation,
  branding: defaultBranding,
  pages: defaultPages,
  catalog: defaultCatalog,
  offerings: defaultOfferings,
  showcases: defaultShowcases,
  helpCenter: defaultHelpCenter,
  footer: defaultFooter,
  contact: defaultContact,
  translations: defaultTranslations,
  seo: defaultSeo,
  responsive: defaultResponsive,
};

export function createDefaultDoc<K extends CmsDocKey>(key: K): CmsDocMap[K] {
  return FACTORIES[key]();
}

export function createDefaultCmsDocs(): CmsDocs {
  const out = {} as CmsDocs;
  for (const key of Object.keys(FACTORIES) as CmsDocKey[]) {
    (out as Record<string, unknown>)[key] = FACTORIES[key]();
  }
  return out;
}

export const CMS_DOC_LABELS: Record<CmsDocKey, Bilingual> = {
  announcements: bi('الإعلانات الترويجية', 'Promotional announcements'),
  homeHero: bi('بانرات الصفحة الرئيسية', 'Homepage banners'),
  innerBanners: bi('بانرات الصفحات الداخلية', 'Internal page banners'),
  homeSections: bi('أقسام الصفحة الرئيسية', 'Homepage sections'),
  navigation: bi('التنقل والقوائم الكبرى', 'Navigation & mega menus'),
  branding: bi('الهوية البصرية والشعارات', 'Branding, logos & icons'),
  pages: bi('الصفحات والمحتوى النصي', 'Pages & textual content'),
  catalog: bi('عرض الفئات والسلالات', 'Categories & breeds presentation'),
  offerings: bi('عرض الباقات والخدمات', 'Subscriptions & services presentation'),
  showcases: bi('عروض توضيحية للواجهة العامة', 'Public illustrative showcases'),
  helpCenter: bi('مركز المساعدة وأدلة الاستخدام', 'Help Center & user guides'),
  footer: bi('تذييل الموقع', 'Footer'),
  contact: bi('معلومات التواصل', 'Contact information'),
  translations: bi('اللغات والترجمات', 'Languages & translations'),
  seo: bi('تحسين محركات البحث والمشاركة', 'SEO & social sharing'),
  responsive: bi('عرض الجوال والأجهزة اللوحية', 'Mobile & tablet presentation'),
};

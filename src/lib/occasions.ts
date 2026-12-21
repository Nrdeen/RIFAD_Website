import type { Breed, Listing, SellerProfile } from '../types/marketplace';
import type { DirectoryFilters } from './listing-search';

export type OccasionSlug =
  | 'aqiqa'
  | 'ramadan-eid'
  | 'hospitality'
  | 'breeding-sires';

export const DEFAULT_OCCASION_SLUG: OccasionSlug = 'aqiqa';

export interface OccasionSpecItem {
  labelAr: string;
  labelEn: string;
  valueAr: string;
  valueEn: string;
}

export interface OccasionFaqItem {
  questionAr: string;
  questionEn: string;
  answerAr: string;
  answerEn: string;
}

export interface OccasionDefinition {
  slug: OccasionSlug;
  navLabelAr: string;
  navLabelEn: string;
  navDescAr: string;
  navDescEn: string;
  seasonTagAr: string;
  seasonTagEn: string;
  eyebrowAr: string;
  eyebrowEn: string;
  titleAr: string;
  titleAccentAr: string;
  titleEn: string;
  titleAccentEn: string;
  subtitleAr: string;
  subtitleEn: string;
  defaultAgeLabelAr: string;
  defaultAgeLabelEn: string;
  directoryFilterPatch: Partial<DirectoryFilters>;
  specs: OccasionSpecItem[];
  checklistTitleAr: string;
  checklistTitleEn: string;
  checklistAr: string[];
  checklistEn: string[];
  faqs: OccasionFaqItem[];
}

export const OCCASION_DEFINITIONS: OccasionDefinition[] = [
  {
    slug: 'aqiqa',
    navLabelAr: 'العقيقة والولادة',
    navLabelEn: 'Aqiqa & Newborn',
    navDescAr: 'طليان جذعان ومواصفات مطابقة',
    navDescEn: 'Sharia-compliant young sheep & goats',
    seasonTagAr: 'جاهزة طوال العام · مواصفات شرعية واضحة',
    seasonTagEn: 'Available Year-Round · Verified Criteria',
    eyebrowAr: 'اختيارات رِفاد للمناسبات الأسرية',
    eyebrowEn: 'Curated Family Occasion Picks',
    titleAr: 'ذبائح العقيقة',
    titleAccentAr: 'بأعمار شرعية موثقة',
    titleEn: 'Aqiqa Livestock',
    titleAccentEn: 'With Verified Ages',
    subtitleAr:
      'عروض مباشرة من مربين موثقين لطليان نعيمي وحري ونجدي بأعمار مستوفية للضوابط الشرعية، مع وضوح الوزن والتحصين.',
    subtitleEn:
      'Direct listings from trusted Saudi breeders for Naimi, Harri, and Najdi lambs with verified age and health details.',
    defaultAgeLabelAr: '6 أشهر فأكثر',
    defaultAgeLabelEn: '6+ Months',
    directoryFilterPatch: { subCategoryId: 'sub_slaughter' },
    specs: [
      { labelAr: 'العمر الموصى به', labelEn: 'Recommended Age', valueAr: 'جذع من 6 أشهر+', valueEn: '6+ Months' },
      { labelAr: 'أشهر السلالات', labelEn: 'Popular Breeds', valueAr: 'نعيمي · حري · نجدي', valueEn: 'Naimi · Harri · Najdi' },
      { labelAr: 'متوسط الوزن القائم', labelEn: 'Avg Live Weight', valueAr: '38 – 52 كجم', valueEn: '38 – 52 kg' },
      { labelAr: 'الضوابط الشرعية', labelEn: 'Condition', valueAr: 'سليمة من العيوب الظاهرة', valueEn: 'Healthy & Defect-Free' },
    ],
    checklistTitleAr: 'ضوابط اختيار ذبيحة العقيقة قبل الاتفاق',
    checklistTitleEn: 'Checklist Before Selecting Your Aqiqa',
    checklistAr: [
      'التأكد من إتمام الذبيحة للعمر الشرعي (جذع من الضأن 6 أشهر فأكثر، أو ثني من الماعز سنة فأكثر).',
      'خلو الذبيحة من العرج والهزال والعيوب الواضحة في العين أو الأذن أو القرون.',
      'مراجعة سجل التحصين ونشاط الحيوان في الصور والفيديو المرفق في الإعلان.',
    ],
    checklistEn: [
      'Verify minimum Sharia age: 6+ months for sheep or 12+ months for goats.',
      'Confirm the animal is healthy, active, and free from visible defects.',
      'Review vaccination notes and inspect photos/video before finalizing with the breeder.',
    ],
    faqs: [
      {
        questionAr: 'ما هو العمر الشرعي لخروف العقيقة من الضأن؟',
        questionEn: 'What is the minimum age for sheep in Aqiqa?',
        answerAr: 'يجزئ من الضأن الجذع وهو ما أتم ستة أشهر ودخل في السابع وكان سميناً صحيح البنية.',
        answerEn: 'For sheep (Jaza), at least 6 full lunar months and in healthy, well-fed condition.',
      },
      {
        questionAr: 'كم ذبيحة يُستحب للمولود الذكر والأنثى؟',
        questionEn: 'How many heads are recommended for a boy vs. a girl?',
        answerAr: 'السنة عن الغلام شاتان متقاربتان وعن الجارية شاة واحدة، ومن أهدى شاة واحدة عن الغلام أجزأت.',
        answerEn: 'Sunnah recommends two comparable sheep for a baby boy and one for a baby girl.',
      },
    ],
  },
  {
    slug: 'ramadan-eid',
    navLabelAr: 'رمضان وعيد الأضحى',
    navLabelEn: 'Ramadan & Eid Al-Adha',
    navDescAr: 'أضاحي جاهزة وبكامل الشروط',
    navDescEn: 'Eid sacrifice & Ramadan selections',
    seasonTagAr: 'مواسم الخير · تجهيز مبكر من المراحات',
    seasonTagEn: 'Peak Seasonal Stock · Direct from Ranches',
    eyebrowAr: 'موسم الأضاحي والشعائر',
    eyebrowEn: 'Eid Sacrifice & Ramadan Supply',
    titleAr: 'أضاحي العيد',
    titleAccentAr: 'من المربي مباشرة',
    titleEn: 'Eid Al-Adha',
    titleAccentEn: 'Verified Offerings',
    subtitleAr:
      'تصفح الأضاحي السليمة والسمينة من الضأن والماعز والإبل بمختلف مناطق المملكة قبل ذروة الموسم.',
    subtitleEn:
      'Browse healthy, well-fed sheep, goats, and camels ready for Ramadan feasts and Eid Al-Adha.',
    defaultAgeLabelAr: 'جذع ضأن / ثني ماعز',
    defaultAgeLabelEn: '6+ mo Sheep / 12+ mo Goat',
    directoryFilterPatch: { subCategoryId: 'sub_slaughter' },
    specs: [
      { labelAr: 'سن الضأن للأضحية', labelEn: 'Sheep Age', valueAr: '6 أشهر فأكثر (جذع)', valueEn: '6+ Months' },
      { labelAr: 'سن الماعز للأضحية', labelEn: 'Goat Age', valueAr: 'سنة كاملة فأكثر (ثني)', valueEn: '12+ Months' },
      { labelAr: 'سلامة المظهر', labelEn: 'Physical Standard', valueAr: 'خالية من العيوب الأربعة', valueEn: 'Free from disqualifying defects' },
      { labelAr: 'الحجز والاستلام', labelEn: 'Delivery', valueAr: 'اتفاق مباشر مع المربي', valueEn: 'Direct breeder coordination' },
    ],
    checklistTitleAr: 'شروط الأضحية السليمة التي يراجعها المشتري',
    checklistTitleEn: 'Key Criteria for Valid Eid Sacrifice',
    checklistAr: [
      'التثبت من بلوغ السن المعتبرة شرعاً لكل نوع (ضأن، ماعز، بقر، إبل).',
      'سلامة العيون والأطراف والجلد والنشاط العام وخلوها من المرض البيّن.',
      'سؤال المربي عن نظام التغذية والعلف خلال الشهرين الأخيرين قبل التسليم.',
    ],
    checklistEn: [
      'Ensure the required Sharia age threshold is met for the species.',
      'Check eyesight, mobility, coat condition, and overall vitality.',
      'Ask the breeder about recent feeding (barley/alfalfa) and transport options.',
    ],
    faqs: [
      {
        questionAr: 'هل يمكنني حجز الأضحية مبكراً من المربي؟',
        questionEn: 'Can I reserve my Eid sacrifice early directly with the breeder?',
        answerAr: 'نعم، تتيح لك المنصة التواصل المباشر بالمحادثة أو الاتصال بعد التحقق للاتفاق على موعد الاستلام.',
        answerEn: 'Yes, you can message or call the breeder directly to arrange inspection and pickup dates.',
      },
    ],
  },
  {
    slug: 'hospitality',
    navLabelAr: 'الولائم والضيافة',
    navLabelEn: 'Feasts & Hospitality',
    navDescAr: 'جملة وتفريد للولائم والمناسبات',
    navDescEn: 'Single or bulk livestock for banquets',
    seasonTagAr: 'نعيمي · حري · سواكني طازج للولائم',
    seasonTagEn: 'Banquet-Ready Livestock · Single & Bulk',
    eyebrowAr: 'تجهيز الولائم والمناسبات الكبرى',
    eyebrowEn: 'Saudi Hospitality & Banquet Supply',
    titleAr: 'ذبائح الولائم',
    titleAccentAr: 'بجودة وتفصيل مضمون',
    titleEn: 'Banquet Livestock',
    titleAccentEn: 'Ready for Hospitality',
    subtitleAr:
      'خيارات منوعة من الطليان والهرافي والمجموعات الجاهزة للولائم العائلية والزواجات والمناسبات الرسمية.',
    subtitleEn:
      'Compare tender lambs and group lots ideal for weddings, family gatherings, and large banquets.',
    defaultAgeLabelAr: '4 – 8 أشهر (لباني / هرفي)',
    defaultAgeLabelEn: '4 – 8 Months',
    directoryFilterPatch: { subCategoryId: 'sub_slaughter' },
    specs: [
      { labelAr: 'الأنسب للضيافة', labelEn: 'Top Choice', valueAr: 'هرفي نعيمي وحري', valueEn: 'Naimi & Harri Lambs' },
      { labelAr: 'الوزن الصافي المتوقع', labelEn: 'Carcass Yield', valueAr: '18 – 26 كجم للذبيحة', valueEn: '18 – 26 kg dressed' },
      { labelAr: 'كفاية الرأس الواحد', labelEn: 'Guests per Head', valueAr: '15 – 22 ضيفاً', valueEn: '15 – 22 guests' },
      { labelAr: 'توفّر الجملة', labelEn: 'Bulk Availability', valueAr: 'من رأس واحد حتى 50+', valueEn: '1 to 50+ heads' },
    ],
    checklistTitleAr: 'نصائح اختيار ذبائح الولائم',
    checklistTitleEn: 'Tips for Choosing Feast Livestock',
    checklistAr: [
      'استخدم حاسبة الولائم لتقدير عدد الرؤوس المناسب لعدد ضيوفك ونوع الأرز.',
      'تحقق من توحيد المقاسات إذا كنت تطلب عدة ذبائح لنفس المناسبة.',
      'نسّق مع البائع حول النقل المجهز إذا كانت الكمية كبيرة أو بين مناطق مختلفة.',
    ],
    checklistEn: [
      'Use our Feast Calculator to match livestock count cleanly to guest headcount.',
      'Request uniform weights when ordering multiple heads for one banquet.',
      'Coordinate equipped livestock transport early for inter-region deliveries.',
    ],
    faqs: [
      {
        questionAr: 'كم ضيفاً يكفي الخروف النعيمي أو الحري الواحد؟',
        questionEn: 'How many guests does one Naimi or Harri lamb serve?',
        answerAr: 'يكفي الهرفي المتوسط عادةً من 15 إلى 18 ضيفاً، والجذع الكامل من 18 إلى 24 ضيفاً حسب التقديم.',
        answerEn: 'Typically 15–18 guests for a medium lamb, or 18–24 guests for a larger carcass.',
      },
    ],
  },
  {
    slug: 'breeding-sires',
    navLabelAr: 'تأسيس القطيع والإنتاج',
    navLabelEn: 'Breeding & Herd Building',
    navDescAr: 'فحول منتجة وإناث دفيع للتربية',
    navDescEn: 'Pedigree sires & pregnant ewes/does',
    seasonTagAr: 'فحول صنف · متابيع · دفيع للتربية',
    seasonTagEn: 'Purebred Sires & Productive Herds',
    eyebrowAr: 'مراحات الإنتاج والتكاثر',
    eyebrowEn: 'Herd Expansion & Purebred Lines',
    titleAr: 'فحول ومواشي التربية',
    titleAccentAr: 'للإنتاج وتطوير المراح',
    titleEn: 'Breeding Stock',
    titleAccentEn: '& Purebred Sires',
    subtitleAr:
      'عروض منتقاة للفحول المنتجة، الإناث الدفيع، والمراحات المتكاملة من سلالات النعيمي والنجدي والعارضي.',
    subtitleEn:
      'Browse certified sires, pregnant ewes, and productive herds across Saudi purebred lines.',
    defaultAgeLabelAr: 'ثني / رباع منتج',
    defaultAgeLabelEn: 'Productive Adult',
    directoryFilterPatch: { subCategoryId: 'sub_breeding' },
    specs: [
      { labelAr: 'التركيز', labelEn: 'Focus', valueAr: 'النسب والإنتاجية والصنف', valueEn: 'Lineage & Productivity' },
      { labelAr: 'الفحص', labelEn: 'Screening', valueAr: 'تحصين شامل وخلو أمراض', valueEn: 'Full vaccination check' },
      { labelAr: 'السلالات البارزة', labelEn: 'Lead Breeds', valueAr: 'نجدي · نعيمي · عارضي', valueEn: 'Najdi · Naimi · Ardhi' },
      { labelAr: 'المعاينة', labelEn: 'Inspection', valueAr: 'فيديو ومعاينة بالمراح', valueEn: 'Video & Ranch Visit' },
    ],
    checklistTitleAr: 'معايير شراء الفحول وإناث التربية',
    checklistTitleEn: 'Breeding Stock Inspection Guide',
    checklistAr: [
      'مراجعة أصل السلالة وإنتاج الفحل السابق إن وُجد بالصور.',
      'التأكد من خلو القطيع من الطفيليات والتحصينات الدورية الأساسية.',
      'الاتفاق المسبق على شرط الفحص أو المشاهدة الميدانية في المراح.',
    ],
    checklistEn: [
      'Inspect pedigree traits and offspring quality photos where available.',
      'Confirm routine vaccinations and parasite treatment history.',
      'Arrange on-site ranch inspection for high-value breeding stock.',
    ],
    faqs: [
      {
        questionAr: 'ما الفرق بين قسم التربية وقسم الذبائح؟',
        questionEn: 'What separates breeding stock from slaughter listings?',
        answerAr: 'تركز عروض التربية على الأعمار المنتجة والدفيع والفحول ذات السلالة المتميزة، بينما تركز عروض الذبائح على الجاهزية الفورية للولائم.',
        answerEn: 'Breeding listings highlight reproductive potential, lineage, and pregnant herds, whereas slaughter listings focus on ready meat yield.',
      },
    ],
  },
];

export const OCCASION_BY_SLUG: Record<OccasionSlug, OccasionDefinition> = {
  aqiqa: OCCASION_DEFINITIONS[0],
  'ramadan-eid': OCCASION_DEFINITIONS[1],
  hospitality: OCCASION_DEFINITIONS[2],
  'breeding-sires': OCCASION_DEFINITIONS[3],
};

export function parseOccasionSlug(raw: string | null | undefined): OccasionSlug | null {
  if (!raw) return null;
  const v = raw.trim().toLowerCase();
  if (v === 'aqiqa' || v === 'ramadan-eid' || v === 'hospitality' || v === 'breeding-sires') {
    return v;
  }
  return null;
}

export function scoreListingForOccasion(
  listing: Listing,
  slug: OccasionSlug,
  breeds: Breed[],
  sellers: SellerProfile[]
): number {
  let score = 0;
  const seller = sellers.find((s) => s.userId === listing.sellerId);
  const breed = breeds.find((b) => b.id === listing.breedId);
  const hay = `${listing.title} ${listing.description} ${listing.ageMonths} ${breed?.name || ''}`.toLowerCase();

  if (listing.isFeatured) score += 20;
  if (seller?.verificationStatus === 'Verified' || seller?.verified) score += 15;
  if (listing.vaccinated) score += 10;

  if (slug === 'breeding-sires') {
    if (listing.subCategoryId === 'sub_breeding' || listing.categoryId === 'cat_breeding') score += 45;
    if (/فحل|دفيع|متابيع|تربية|إنتاج|صنف/.test(hay)) score += 25;
  } else {
    if (listing.subCategoryId === 'sub_slaughter') score += 35;
    if (listing.categoryId === 'cat_sheep' || listing.categoryId === 'cat_goats') score += 20;
    if (slug === 'aqiqa' && /نعيمي|حري|نجدي|جذع|عقيقة|طلي/.test(hay)) score += 25;
    if (slug === 'ramadan-eid' && /أضحية|اضحية|جذع|ثني|نعيمي|حري|نجدي|عارضي/.test(hay)) score += 25;
    if (slug === 'hospitality' && /هرفي|وليمة|ولائم|مناسبة|ذبيحة|كامل/.test(hay)) score += 25;
  }

  return score;
}

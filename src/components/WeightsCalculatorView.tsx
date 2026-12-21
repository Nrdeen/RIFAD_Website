import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Banknote,
  BookOpen,
  Calculator,
  Check,
  ChevronDown,
  Copy,
  HelpCircle,
  Info,
  Maximize2,
  MessageCircle,
  Minus,
  Plus,
  PlusCircle,
  RotateCcw,
  Ruler,
  Scale,
  SlidersHorizontal,
  Sparkles,
  Stethoscope,
  Wheat,
  X,
} from 'lucide-react';
import { useI18n } from '../lib/i18n';
import type { PageView } from '../lib/router';
import { SafeImage } from './SafeImage';
import { InnerPageBanner } from './InnerPageBanner';

interface WeightsCalculatorViewProps {
  onNavigate: (page: PageView) => void;
}

type AnimalTypeId = 'sheep' | 'goat' | 'camel' | 'cattle' | 'cow';
type BodyConditionId = 'lean' | 'average' | 'fattened';

interface LivestockBreedOption {
  id: string;
  labelAr: string;
  labelEn: string;
  descAr: string;
  descEn: string;
  constant: number;
  baseDressing: number;
}

interface QuickPresetOption {
  id: string;
  labelAr: string;
  labelEn: string;
  approxKg: number;
  chestGirth: number;
  bodyLength: number;
}

interface LivestockCategorySpec {
  id: AnimalTypeId;
  shortLabelAr: string;
  shortLabelEn: string;
  subLabelAr: string;
  subLabelEn: string;
  guideImage: string;
  hasBakedArabicArrows?: boolean;
  defaultChestGirth: number;
  defaultBodyLength: number;
  minChestGirth: number;
  maxChestGirth: number;
  minBodyLength: number;
  maxBodyLength: number;
  defaultPricePerKgSar: number;
  chestTipAr: string;
  chestTipEn: string;
  lengthTipAr: string;
  lengthTipEn: string;
  vetTipAr: string;
  vetTipEn: string;
  breeds: LivestockBreedOption[];
  presets: QuickPresetOption[];
}

const SAUDI_WEIGHT_SPECS: LivestockCategorySpec[] = [
  {
    id: 'sheep',
    shortLabelAr: 'خروف / كبش',
    shortLabelEn: 'Sheep / Ram',
    subLabelAr: 'نعيمي · نجدي · حري · سواكني',
    subLabelEn: 'Naimi · Najdi · Harri · Sawakni',
    guideImage: '/assets/aistudio/image_00240e45.png',
    hasBakedArabicArrows: true,
    defaultChestGirth: 89,
    defaultBodyLength: 71,
    minChestGirth: 55,
    maxChestGirth: 135,
    minBodyLength: 45,
    maxBodyLength: 110,
    defaultPricePerKgSar: 40,
    chestTipAr: 'لف المتر حول الصدر مباشرة خلف القوائم الأمامية، واضغط شريط القياس قليلاً لعزل الصوف.',
    chestTipEn: 'Wrap the tape directly behind the forelegs and press gently through thick wool to skin level.',
    lengthTipAr: 'قس المسافة المستقيمة من مفصل رأس الكتف حتى عظمة الدبوس (قاعدة الذيل).',
    lengthTipEn: 'Measure straight from the point of the shoulder to the pin bone at the tail base.',
    vetTipAr: 'احرص على أخذ القياس في الصباح الباكر والحيوان واقف باستواء على قوائمه الأربع قبل شرب كميات كبيرة من الماء لتجنب انتفاخ الكرش.',
    vetTipEn: 'Take measurements early in the morning with the animal standing squarely before heavy watering.',
    breeds: [
      {
        id: 'naimi',
        labelAr: 'النعيمي السعودي (الأكثر انتشاراً)',
        labelEn: 'Saudi Naimi Sheep',
        descAr: 'السلالة الأكثر طلباً للولائم والأضاحي في المملكة بنسبة تصافي متوازنة',
        descEn: 'Most popular Saudi breed for feasts and balanced carcass yield',
        constant: 10700,
        baseDressing: 0.5,
      },
      {
        id: 'najdi',
        labelAr: 'النجدي الأصيل (هيكل طويل ولحم فاخر)',
        labelEn: 'Authentic Najdi Sheep',
        descAr: 'سلالة وسط المملكة ذات القامة المرتفعة والوزن القائم الوافر',
        descEn: 'Tall Central Arabian heritage breed with strong frame',
        constant: 10800,
        baseDressing: 0.49,
      },
      {
        id: 'harri',
        labelAr: 'الحري الحجازي (مكتنز وتصافي عالية)',
        labelEn: 'Harri Sheep (Hijaz & Taif)',
        descAr: 'سلالة الحجاز والطائف المعروفة بطراوة اللحم وارتفاع نسبة التصافي',
        descEn: 'Hijaz highland breed known for tender meat and high yield',
        constant: 10600,
        baseDressing: 0.51,
      },
      {
        id: 'sawakni',
        labelAr: 'السواكني المربى محلياً',
        labelEn: 'Locally Raised Sawakni',
        descAr: 'خيار عملي للولائم الكبيرة والمناسبات بأسعار اقتصادية',
        descEn: 'Practical choice for large feasts and events',
        constant: 10900,
        baseDressing: 0.48,
      },
      {
        id: 'baladi_mix',
        labelAr: 'بلدي هجين / سلالات أخرى',
        labelEn: 'Local Crossbreed',
        descAr: 'متوسط الأغنام المحلية والهجينة في مزارع المملكة',
        descEn: 'Average crossbreed sheep specs across Saudi ranches',
        constant: 10838,
        baseDressing: 0.49,
      },
    ],
    presets: [
      { id: 'sheep-small', labelAr: 'هرفي لباني', labelEn: 'Milk Lamb', approxKg: 32, chestGirth: 74, bodyLength: 62 },
      { id: 'sheep-medium', labelAr: 'جذع متوسط', labelEn: 'Medium Yearling', approxKg: 52, chestGirth: 89, bodyLength: 71 },
      { id: 'sheep-ram', labelAr: 'كبش وافي', labelEn: 'Prime Ram', approxKg: 74, chestGirth: 101, bodyLength: 80 },
      { id: 'sheep-large', labelAr: 'فحل كبير', labelEn: 'Heavy Sire', approxKg: 92, chestGirth: 109, bodyLength: 86 },
    ],
  },
  {
    id: 'goat',
    shortLabelAr: 'ماعز / جدي',
    shortLabelEn: 'Goat / Buck',
    subLabelAr: 'عارضي · شامي · حجازي',
    subLabelEn: 'Ardhi · Shami · Hijazi',
    guideImage: '/src/assets/images/breed_ardhi_goat_1794608169786.jpg',
    defaultChestGirth: 75,
    defaultBodyLength: 65,
    minChestGirth: 48,
    maxChestGirth: 115,
    minBodyLength: 42,
    maxBodyLength: 98,
    defaultPricePerKgSar: 45,
    chestTipAr: 'لف شريط القياس حول الصدر وراء الأرجل الأمامية مباشرة والحيوان مسترخٍ.',
    chestTipEn: 'Wrap tape around chest right behind forelegs while the goat stands calm.',
    lengthTipAr: 'قس المسافة المستقيمة من عظمة مفصل الكتف حتى عظمة الكفل الخلفية.',
    lengthTipEn: 'Measure straight horizontally from shoulder joint to pin bone.',
    vetTipAr: 'نسبة التصافي في الماعز والعارضي تميل للانخفاض قليلاً مقارنة بالضأن لكنها تعطي لحماً أحمر قليل الشحم ومطلوباً للمندي.',
    vetTipEn: 'Goats typically yield lean red meat ideal for traditional roasting.',
    breeds: [
      {
        id: 'ardhi',
        labelAr: 'الماعز العارضي السعودي',
        labelEn: 'Saudi Ardhi Goat',
        descAr: 'السلالة السعودية الأصيلة للتربية والمندي والولائم',
        descEn: 'Authentic Saudi Ardhi breed for rearing and feasts',
        constant: 11250,
        baseDressing: 0.47,
      },
      {
        id: 'shami',
        labelAr: 'الماعز الشامي / الدمشقي',
        labelEn: 'Shami / Damascus Goat',
        descAr: 'حجم كبير وهيكل عريض مكتنز ونسبة تصافي ممتازة',
        descEn: 'Large frame and robust carcass yield',
        constant: 11150,
        baseDressing: 0.49,
      },
      {
        id: 'hijazi',
        labelAr: 'الماعز الحجازي / الجبلي',
        labelEn: 'Hijazi Mountain Goat',
        descAr: 'هيكل رشيق متكيف مع المرتفعات وجودة لحم عالية',
        descEn: 'Agile highland frame with lean meat quality',
        constant: 11350,
        baseDressing: 0.46,
      },
      {
        id: 'tihami',
        labelAr: 'الماعز التهامي / البلدي',
        labelEn: 'Tihami Local Goat',
        descAr: 'ماعز محلي خفيف العظم ومطلوب للشواء والذبائح الخفيفة',
        descEn: 'Light-boned local goat suited for grilling & light feasts',
        constant: 11400,
        baseDressing: 0.45,
      },
    ],
    presets: [
      { id: 'goat-kid', labelAr: 'جدي لباني', labelEn: 'Young Kid', approxKg: 19, chestGirth: 61, bodyLength: 55 },
      { id: 'goat-medium', labelAr: 'تيس بلدي', labelEn: 'Local Buck', approxKg: 33, chestGirth: 75, bodyLength: 65 },
      { id: 'goat-ardhi', labelAr: 'فحل عارضي', labelEn: 'Ardhi Buck', approxKg: 52, chestGirth: 88, bodyLength: 75 },
      { id: 'goat-shami', labelAr: 'تيس شامي', labelEn: 'Large Shami', approxKg: 68, chestGirth: 97, bodyLength: 82 },
    ],
  },
  {
    id: 'camel',
    shortLabelAr: 'إبل / حاشي',
    shortLabelEn: 'Camels / Hashi',
    subLabelAr: 'مجاهيم · مغاتير · حاشي',
    subLabelEn: 'Majaheem · Maghateer · Hashi',
    guideImage: '/src/assets/images/breed_sawakni_camels_1794608171012.jpg',
    defaultChestGirth: 158,
    defaultBodyLength: 126,
    minChestGirth: 115,
    maxChestGirth: 230,
    minBodyLength: 95,
    maxBodyLength: 175,
    defaultPricePerKgSar: 32,
    chestTipAr: 'قس محيط الصدر خلف القوائم الأمامية مروراً بمنطقة ما قبل السنام مع ثبات الحاشي.',
    chestTipEn: 'Measure chest girth right behind the forelegs in front of the hump.',
    lengthTipAr: 'من مقدمة عظمة الكتف حتى مؤخرة الحوض بخط مائل مستقيم دون تتبع ارتفاع السنام.',
    lengthTipEn: 'Measure straight from shoulder point to pin bone without tracing over the hump.',
    vetTipAr: 'في الحيران والقعدان (الحاشي) يؤثر امتلاء السنام والشحم على المردود؛ اختر حالة الامتلاء بدقة للحصول على وزن ذبيحة واقعي.',
    vetTipEn: 'In young camels (Hashi), hump finish affects carcass yield; select body condition carefully.',
    breeds: [
      {
        id: 'hashi_baladi',
        labelAr: 'حاشي بلدي للتسمين والذبح',
        labelEn: 'Fattening Local Hashi',
        descAr: 'حيران وقعدان مسمنة تعطي أعلى مردود من اللحم الصافي الطري',
        descEn: 'Fattened young camels with tender meat yield',
        constant: 11450,
        baseDressing: 0.56,
      },
      {
        id: 'majaheem',
        labelAr: 'المجاهيم الأصيلة',
        labelEn: 'Majaheem Camels',
        descAr: 'إبل ضخمة الجرم وفيرة اللحم والحليب في السوق السعودي',
        descEn: 'Heavy-framed black Majaheem prized for yield & milk',
        constant: 11500,
        baseDressing: 0.55,
      },
      {
        id: 'maghateer',
        labelAr: 'المغاتير (الوضح والشعل والصفر)',
        labelEn: 'Maghateer (Wadh/Shaal)',
        descAr: 'السلالات الأصيلة في نجد والشمال بمقاييس جسم متناسقة',
        descEn: 'Prized Central & Northern Saudi camel lines',
        constant: 11650,
        baseDressing: 0.54,
      },
      {
        id: 'saheli',
        labelAr: 'الإبل الساحلية / الأوراك',
        labelEn: 'Coastal Camels',
        descAr: 'سلالات ساحل تهامة والحجاز ذات القامة الخفيفة',
        descEn: 'Lighter-framed coastal Hijaz camel lines',
        constant: 11800,
        baseDressing: 0.53,
      },
    ],
    presets: [
      { id: 'camel-mafrud', labelAr: 'مفرود صغير', labelEn: 'Small Hashi', approxKg: 185, chestGirth: 138, bodyLength: 112 },
      { id: 'camel-laqi', labelAr: 'حاشي وافي', labelEn: 'Prime Hashi', approxKg: 275, chestGirth: 158, bodyLength: 126 },
      { id: 'camel-jath', labelAr: 'حقة / جذع', labelEn: 'Young Camel', approxKg: 365, chestGirth: 175, bodyLength: 138 },
      { id: 'camel-adult', labelAr: 'بعير بالغ', labelEn: 'Mature Camel', approxKg: 485, chestGirth: 194, bodyLength: 150 },
    ],
  },
  {
    id: 'cattle',
    shortLabelAr: 'عجل تسمين',
    shortLabelEn: 'Fattening Calf',
    subLabelAr: 'بلدي · هولشتاين · لحم',
    subLabelEn: 'Local · Holstein · Beef',
    guideImage: '/src/assets/images/hero_photo_ranch_sunrise_1795297964222.jpg',
    defaultChestGirth: 162,
    defaultBodyLength: 135,
    minChestGirth: 100,
    maxChestGirth: 245,
    minBodyLength: 90,
    maxBodyLength: 195,
    defaultPricePerKgSar: 28,
    chestTipAr: 'مرّر الشريط مباشرة خلف المرفقين وأعلى الكاهل عند الزفير الطبيعي للعجل.',
    chestTipEn: 'Pass the tape directly behind elbows and over the withers on natural exhale.',
    lengthTipAr: 'من رأس عظمة الكتف الأمامية إلى عظمة الورك الخلفية بزاوية مستقيمة.',
    lengthTipEn: 'Measure from the front shoulder point straight back to the pin bone.',
    vetTipAr: 'أفضل وقت لقياس عجول التسمين هو الصباح الباكر قبل تقديم العلف والماء لتفادي تضخم الكرش الذي يؤثر على دقة قراءة محيط الصدر.',
    vetTipEn: 'Weigh and measure calves before morning feeding and watering for reliable girth accuracy.',
    breeds: [
      {
        id: 'local_calf',
        labelAr: 'عجل بلدي محلي',
        labelEn: 'Local Saudi Calf',
        descAr: 'عجول المزارع السعودية المتوازنة في النمو ونسبة اللحم الصافي',
        descEn: 'Balanced local ranch calves with steady meat yield',
        constant: 10840,
        baseDressing: 0.55,
      },
      {
        id: 'beef_calf',
        labelAr: 'سلالات اللحم (شارولي / ليموزين)',
        labelEn: 'Beef Calf (Charolais/Limousin)',
        descAr: 'أعلى نسبة تصافي سقيطة واكتناز عضلي في الأرباع الخلفية',
        descEn: 'Highest carcass dressing percentage and dense muscle',
        constant: 10600,
        baseDressing: 0.59,
      },
      {
        id: 'holstein_calf',
        labelAr: 'هولشتاين مسمّن',
        labelEn: 'Fattened Holstein Calf',
        descAr: 'عجول مزارع الألبان المسمنة في مشاريع التسمين بالمملكة',
        descEn: 'Dairy-farm calves finished for beef production',
        constant: 10950,
        baseDressing: 0.54,
      },
      {
        id: 'cross_calf',
        labelAr: 'عجل هجين (كروازي)',
        labelEn: 'Crossbreed Calf',
        descAr: 'هجين يجمع بين سرعة النمو والتأقلم مع أجواء المملكة',
        descEn: 'Crossbreed combining fast growth and heat adaptation',
        constant: 10800,
        baseDressing: 0.56,
      },
    ],
    presets: [
      { id: 'cattle-young', labelAr: 'عجل رضيع', labelEn: 'Weaned Calf', approxKg: 150, chestGirth: 124, bodyLength: 106 },
      { id: 'cattle-mid', labelAr: 'تسمين متوسط', labelEn: 'Mid Fattening', approxKg: 325, chestGirth: 162, bodyLength: 135 },
      { id: 'cattle-ready', labelAr: 'جاهز للذبح', labelEn: 'Market Ready', approxKg: 465, chestGirth: 184, bodyLength: 150 },
      { id: 'cattle-bull', labelAr: 'ثور وافي', labelEn: 'Prime Bull', approxKg: 610, chestGirth: 204, bodyLength: 162 },
    ],
  },
  {
    id: 'cow',
    shortLabelAr: 'بقرة بالغة',
    shortLabelEn: 'Mature Cow',
    subLabelAr: 'حلوب · بلدي · تناسل',
    subLabelEn: 'Dairy · Local · Breeding',
    guideImage: '/src/assets/images/hero_seller_ranch_1795031279075.jpg',
    defaultChestGirth: 189,
    defaultBodyLength: 152,
    minChestGirth: 140,
    maxChestGirth: 255,
    minBodyLength: 120,
    maxBodyLength: 200,
    defaultPricePerKgSar: 25,
    chestTipAr: 'ارفع رأس البقرة للأمام وقس محيط الصدر خلف الأرجل الأمامية دون شد مفرط.',
    chestTipEn: 'Keep the head facing straight forward and measure girth right behind the forelegs.',
    lengthTipAr: 'قس طول الجذع من مقدمة الكتف وحتى حافة المؤخرة بدقة.',
    lengthTipEn: 'Measure trunk length horizontally from shoulder point to pin bone.',
    vetTipAr: 'في الأبقار الحوامل (العشار) قد تزيد القراءة الإجمالية بمقدار 25 إلى 45 كجم حسب شهر الحمل.',
    vetTipEn: 'In pregnant cows, gestational weight can add 25–45 kg depending on stage.',
    breeds: [
      {
        id: 'holstein',
        labelAr: 'هولشتاين حلوب',
        labelEn: 'Holstein Dairy Cow',
        descAr: 'الأكثر شيوعاً في مزارع الألبان الكبرى في المملكة',
        descEn: 'Most common high-milk dairy breed in Saudi farms',
        constant: 10840,
        baseDressing: 0.52,
      },
      {
        id: 'baladi_cow',
        labelAr: 'بقرة بلدية سعودية',
        labelEn: 'Saudi Local Cow',
        descAr: 'متكيفة مع البيئة المحلية في الجنوب والمناطق الزراعية',
        descEn: 'Adapted local breed in Southern & agricultural regions',
        constant: 11100,
        baseDressing: 0.5,
      },
      {
        id: 'montbeliarde',
        labelAr: 'مونتبليارد / سويسري (ثنائية الغرض)',
        labelEn: 'Montbeliarde / Swiss',
        descAr: 'تجمع بين إنتاج الحليب الوفير وجودة اللحم الممتازة',
        descEn: 'Dual-purpose dairy and strong meat yield',
        constant: 10750,
        baseDressing: 0.54,
      },
      {
        id: 'mature_bull',
        labelAr: 'فحل / ثور بالغ',
        labelEn: 'Mature Breeding Bull',
        descAr: 'ثور بالغ مكتنز العضلات ومرتفع الوزن القائم',
        descEn: 'Heavy-muscled mature breeding bull',
        constant: 10550,
        baseDressing: 0.57,
      },
    ],
    presets: [
      { id: 'cow-heifer', labelAr: 'بقرة شابة', labelEn: 'Young Cow', approxKg: 375, chestGirth: 170, bodyLength: 142 },
      { id: 'cow-mid', labelAr: 'بقرة متوسطة', labelEn: 'Medium Cow', approxKg: 495, chestGirth: 189, bodyLength: 152 },
      { id: 'cow-dairy', labelAr: 'بقرة حلوب', labelEn: 'Heavy Dairy Cow', approxKg: 585, chestGirth: 201, bodyLength: 160 },
      { id: 'cow-large', labelAr: 'بقرة كبيرة', labelEn: 'Large Cow', approxKg: 680, chestGirth: 212, bodyLength: 168 },
    ],
  },
];

const BODY_CONDITIONS: Array<{
  id: BodyConditionId;
  labelAr: string;
  labelEn: string;
  noteAr: string;
  noteEn: string;
  constMult: number;
  dressingDelta: number;
}> = [
  {
    id: 'lean',
    labelAr: 'نحيف',
    labelEn: 'Lean',
    noteAr: 'خفيف (-2.5%)',
    noteEn: 'Light (-2.5%)',
    constMult: 1.015,
    dressingDelta: -0.025,
  },
  {
    id: 'average',
    labelAr: 'متوازن',
    labelEn: 'Average',
    noteAr: 'المعدل القياسي',
    noteEn: 'Standard',
    constMult: 1,
    dressingDelta: 0,
  },
  {
    id: 'fattened',
    labelAr: 'مسمّن',
    labelEn: 'Fattened',
    noteAr: 'مكتنز (+2.5%)',
    noteEn: 'Finished (+2.5%)',
    constMult: 0.985,
    dressingDelta: 0.025,
  },
];

const FORMULA_CARDS = [
  {
    nameAr: 'الخروف والكبش',
    nameEn: 'Sheep & Rams',
    subAr: 'النعيمي والنجدي والحري',
    subEn: 'Naimi, Najdi & Harri',
    constant: '10,700',
    dressing: '48% - 53%',
  },
  {
    nameAr: 'الماعز والجدي',
    nameEn: 'Goats & Kids',
    subAr: 'العارضي والشامي والحجازي',
    subEn: 'Ardhi, Shami & Hijazi',
    constant: '11,250',
    dressing: '45% - 49%',
  },
  {
    nameAr: 'الإبل / الحاشي',
    nameEn: 'Camels / Hashi',
    subAr: 'المجاهيم والمغاتير',
    subEn: 'Majaheem & Maghateer',
    constant: '11,500',
    dressing: '53% - 56%',
  },
  {
    nameAr: 'عجول التسمين',
    nameEn: 'Fattening Calves',
    subAr: 'بلدي وهولشتاين واللحم',
    subEn: 'Local, Holstein & Beef',
    constant: '10,800',
    dressing: '54% - 59%',
  },
  {
    nameAr: 'الأبقار البالغة',
    nameEn: 'Mature Cattle',
    subAr: 'حلوب وتناسل',
    subEn: 'Dairy & Breeding',
    constant: '10,840',
    dressing: '50% - 57%',
    isFifth: true,
  },
];

function AnimalMedallionIcon({
  kind,
  className,
}: {
  kind: AnimalTypeId;
  className?: string;
}) {
  if (kind === 'sheep') {
    return (
      <svg
        viewBox="0 0 512 512"
        fill="currentColor"
        className={className ?? 'w-7 h-7 sm:w-8 sm:h-8'}
        aria-hidden="true"
      >
        <path d="M392.8 107.5c9.3 5.3 25.8 9.3 40 9.2 7.7-.1 14.6-1.2 19.5-3.2 5-1.8 6.9-4.9 8.9-8.8-9.2-6.08-22.1-12.27-31.8-12.87-14.9.53-28.8 8.13-36.6 15.67zm-253 20.2c-1.7 5.5-7.9 8.1-13 5.4-26.5-14.5-50.46-6.9-67.71 8.7-35.93 32.6-45.13 87.3-32.47 145.7 7.31 33.6 18.99 53 41.29 62.8 0 .1.1.1.15.1 2.22 1 4.21 1.9 6.09 2.8l4.61-22c1.02-4.9 5.8-8 10.66-7s7.98 5.8 6.96 10.7l-23.5 112c4.79 7.2 16.4 1.2 21.3-1.2l38.12-106.5c10.8-9.4 21.2-19 28.7-29.2 6.6-9.1 10.4-18.4 10.6-23.5.2-5 4.4-8.9 9.4-8.7 5 .2 9 4.6 8.6 9.6-.6 11.2-6.2 22.4-14 33.2-7.3 10-16.7 19.6-27.2 27.2l-3.3 8.9c6.9 8.7 13.4 13.8 19.6 16.8 8.8 4.1 17.7 4.6 28.5 3.3 16.4-1.9 34.6-12.9 43.5-37.2 2.8-7.7 13.6-8 16.8-.5 7.7 21.2 36.1 32.6 55.1 24l-3.9-23.3c-.8-4.9 2.5-9.6 7.4-10.4 4.9-.9 9.6 2.5 10.4 7.4l17.6 105.9c9.2 6.3 14.5 2.4 19.9-4.4l-13.8-114.4c-.7-5.3 3.3-10 8.6-10.2 4.8-.2 8.8 3.3 9.3 8l4.3 35.7c5.1-1.2 9.1-2.5 12.4-5 4.3-3.2 8.5-8.7 12.1-21.5 1.7-6 9-8.5 14.1-4.7 13.6 8.3 27.4-1.8 35.6-12.2 12.9-16.5 14.7-42.4 13.2-69.2-2.1.3-4.2.5-6.3.6-8.8.5-17.9-.9-25.7-4.4-12.4-7-22-18.4-28.2-28.9-3.9-6.8-7.3-13.7-10.5-20-5.4 9.9-11 23.1-19.2 25-12.5 2.1-23.9-3.7-29.8-12.7-5.9-8.9-7.4-20.2-4.8-31.1 2.7-11.7 9.8-38.3 22.6-56.1 2.2-2.9 4.5-5.3 6.8-7.4-7.5-3.1-16.2-3.8-22.9-3.8-5.8 0-13.5 1.8-19.7 5-6.2 3.3-10.7 7.8-12.2 11.8-3.2 8.5-15.5 7.5-17.3-1.3-3.8-22.78-53.9-17.8-65.6 2-3.8 7-14.1 5.9-16.5-1.7-8.1-22.61-62.7-21.3-66.7 5.9zm345-1.5c1.7 16.4 3.5 32.2 4.2 45.6 1.8 6.5 6 18.9 8.7 7.3.9-4.1.8-11-.4-18.6-.1-7.1-14.5-47.3-12.5-34.3zm-112.7-2.5c-11.9 15-19.2 37.4-23.3 53.7-.6 5.8-.6 12.6 2.3 17.1 2.3 3.4 4.8 5.2 9.4 5 5.8-9.4 12.1-19.8 15.6-28.2-1.2-7.9-2.8-19.9-3.6-31.4-.4-5.8-.6-11.2-.4-16.2zm94.4 2.4c-2.4 1.6-4.8 3.1-7.5 4.1-7.8 3.2-16.8 4.4-26 4.5-14.8.1-30.2-2.7-42.9-8.4 0 3.6.1 7.7.4 12.3.9 12.6 3 27.2 4 33.5 10.5 16.6 19.9 44.4 36.8 52.5 5.8 2 11.9 3.1 17.2 2.9 6-.4 10.6-2.6 11.5-3.7 3.5-8 5.9-15.2 7.3-22.3 2.1-10.9 3.4-23.3 3.6-31.6.3-6.4-.6-13.3-1.1-18.7-1.4 4.1-5.7 6.6-10 5.9-4.3-.7-7.5-4.4-7.5-8.8 0-5.1 4.2-9.2 9.3-9 3 0 5.8 1.7 7.4 4.3-.9-6.1-1.4-12-2.5-17.5zm-58.3 16.5c4.9.2 8.7 4.2 8.7 9 0 5-4 9-9 9-4.9 0-9-4-9-9s4.2-9.1 9.3-9zm47.5 48.3c3.7-.1 6.5 1.9 6.5 6.2 0 7.8-5.8 15-12.7 19l-1-23.1c2.5-1.4 5-2.1 7.2-2.1zm-24.1 2c1.8-.1 3.9.4 5.8 1.3l3.8 22.5c-6-3.7-15.4-3.6-16.5-16.1-.5-5.2 2.8-7.7 6.9-7.7zm-30.9 164.2c-3.7 5.1-7.6 9.1-12.6 12.1l16.6 62c7.6 1.5 15.9 1 19.2-5.1zm-241.2 33.7l1.5 46.8c7.9 7.9 12.9 4.8 19.7-3l-3.7-39.5c-6.3-.9-12.6-2.2-17.5-4.3z" />
      </svg>
    );
  }
  if (kind === 'goat') {
    return (
      <svg
        viewBox="0 0 512 512"
        fill="currentColor"
        className={className ?? 'w-7 h-7 sm:w-8 sm:h-8'}
        aria-hidden="true"
      >
        <path d="M273 459l7.79-20 6.21 20 5.79-23.33-4.25-48c-7.76 7.94-17.54 17.85-29.74 30.27zm38.5-380.86a115.06 115.06 0 0 0-21.13-19.6c-17.315-11.88-35.418-18.913-55.08-22.14-18.751-3.067-37.99-2.743-56.33.12A203.86 203.86 0 0 0 133 49.42a184.2 184.2 0 0 0-29.62 15.36c-12.304 8.597-10.431 6.828.95 1.82a179.6 179.6 0 0 1 30.9-10c50.427-4.832 98.41-7.579 134.17 27.17a80 80 0 0 1 12.28 16c4.714 8.06 7.805 16.877 9.66 25.59l45.69 2.84c-5.032-17.752-15.256-37.574-25.53-50.06zm50.05 26.63c-8.531-13.217-18.495-25.428-29.66-34.88a78.24 78.24 0 0 0-15.79-10.38c2.67 2.68 5.22 5.45 7.61 8.32a138.13 138.13 0 0 1 9.13 12.11l.1.14.09.14c9.772 15.14 17.164 33.862 20.78 49.15l22.19 1.3a253.49 253.49 0 0 0-14.43-25.91zm29.89 43l70 179.4-11.82 28.37-65.77-37.94-8 13.86 67.56 39-4.327 5.754L394.12 372l-65.33-31.47a42.41 42.41 0 0 0-9.29-1.43c-5.71 0-9.52 2.06-12.71 6.62-2.53 3.61-78.5 80.52-147.64 150.28H16V243.73l92.85 3.85 96.61-33.26 10.13-11a214.71 214.71 0 0 1 38 24.27 18.57 18.57 0 0 0 11.61 3.93c13.792-1.574 22.025-9.12 32.83-17.83-3.267-21.244-6.724-43.71-9.56-62.1-6.463-2.155-12.926-4.308-19.39-6.46l4.39-4.78zm-37.25 65.02c-4.024-14.705-20.114-19.427-30.58-18.14-3.073.432-6.167 1.427-8.77 2.68.868 3.09 2.17 7.87 3.79 10.35 6.527 9.211 17.348 13.898 27.64 12.51 3.967-.672 8.94-3.676 7.92-7.4zm61.63 105.47l19 20 11.6-11-19-20zM475 172.99s-40.54-27.8-57-1.2l11.25 28.83zM294 382.05l13.4 22.28-.4-35.64c-3.29 3.45-7.53 7.82-12.95 13.36zm-30.6-167c5.858 1.872 17.61-6.048 17.33-8.01l-6.67-43.33-28-9.31c-17.65-2.861-58.224-4.989-67.27 9.28 39.596 39.732 39.526 16.87 84.61 51.37zm127.08 172.89c-15.313-7.704-30.838-14.996-46.28-22.44 5.153 29.387 10.895 58.672 15.75 88.11l25.26 37.33-2.6-34L400 469.61v-28.67l10.19-41.95 6.67-11.05z" />
      </svg>
    );
  }
  if (kind === 'camel') {
    return (
      <svg
        viewBox="0 0 512 512"
        fill="currentColor"
        fillRule="evenodd"
        className={className ?? 'w-7 h-7 sm:w-8 sm:h-8'}
        aria-hidden="true"
      >
        <path d="M401 104c-8-14-22-12-24 2-2 11-10 18-13 28-4 13-1 30 7 41 3 4 4 9 0 21-7 22-17 41-29 49-13 8-26-5-34-28-9-26-17-58-34-80-17-22-41-33-69-31-31 2-56 20-73 48-15 24-26 53-35 76-15 6-26 23-29 45-3 22-5 44-8 60l15 5c5-18 9-42 12-62 2-12 6-19 11-23 3 23 11 45 20 65l8 119h23l5-102c9 2 18 2 28 2l13 100h23l-5-101c22-2 45-9 63-20 8 36 10 81 12 121h23l1-125c7 30 14 73 20 125h22c-3-47-6-101-13-141 12-5 24-13 33-24 21-25 32-58 37-87 16 1 32 4 44-1 14-6 17-19 10-29-6-9-19-16-34-21-5-12-13-16-22-16-4 0-6 1-8 3zm17 20a7 7 0 1 1 0 14 7 7 0 0 1 0-14z" />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 512 512"
      fill="currentColor"
      className={className ?? (kind === 'cattle' ? 'w-6 h-6 sm:w-7 sm:h-7' : 'w-7 h-7 sm:w-8 sm:h-8')}
      aria-hidden="true"
    >
      <path d="M468.958 108.958c-27.507 2.08-48.997 7.94-71.375 22.572-5.333-2.214-12.62-17.738-16-16-11.82 6.08-14.892 19.555-4.916 32.817l-59.084 9.916c-24.776 3.341-49.567 4.838-74.187 5.334 1.326 3.832 2.96 7.636 4.812 10.05 5.219 6.802 20.323 6.21 21.07 14.75 1.935 22.098-24.876 47.415-47.056 47.057-15.401-.248-17.017-28.762-31.604-33.713-19.097-6.482-41.62 18.77-59.699 9.832-15.267-7.547-24.992-39.8-27.836-50.41-10.213-.127-20.327-.142-30.316.035-12.564.366-22.902 5.645-29.408 14.239-8.676 11.458-11.652 26.658-13.254 42.925-1.78 18.057 6.147 53.007 5.517 70.282-.504 13.85-7.493 11.87-11.912 18.888-13.52 21.47 8.894 20.83 17.014 5.56 12.482-23.473 4.253-63.11 7.195-92.974 1.855-35.76 10.597-23.937 15.664-24.588-4.2 13.065-6.21 30.962-7 51.334 6.895-2.342 36.498-11.6 42.73-.174 6.872 12.598-27.802 22.016-23.878 35.819 2.464 8.666 22.95 2.378 24.582 11.238 3.322 18.035-32.13 38.713-42.236 44.209.812 23.329 1.564 45.567 1.238 65.086H88.91c-4.234-16.543-12.038-49.944-4.06-55.084 21.425-18.091 29.836-37.484 42.732-56.428 8.755 2.556 16.92 4.787 24.782 6.672 3.553.972 7.244 1.771 10.984 2.44 24.859 4.967 61.553 5.678 90.783-.172 3.76 34.12 7.263 68.452 4.602 102.572h28.957c-12.375-26.902-4.263-65.044 13.892-86.27l44.934-33.462c24.881-16.384 42.93-37.996 55.982-63.38 30.402 3.413 57.086 3.29 77.192-.786l12.84-19.55c-24.257-17.857-43.3-36.585-62.948-58.13 10.063-14.533 25.027-22.765 39.375-32.506zm-39.375 54.572a8 8 0 1 1 0 16 8 8 0 0 1 0-16zM366.2 183.481c5.029 9.822-26.17 10.808-24.933 21.772.998 8.847 22.204 3.839 23.53 12.643 3.818 25.373-28.44 53.805-54.08 54.78-14.262.544-34.902-14.06-32.308-28.093 2.605-14.092 34.551-1.657 40.383-14.748 4.724-10.603-18.352-22.01-12.992-32.307 6.264-12.032 30.364-22.553 41.934-22.646 11.57-.093 15.606 3.347 18.466 8.6zm-26.585 126.346l-34.707 23.96 6.464 69.255h34.414c-11.783-22.454-15.58-55.506-6.171-93.215zm-204.561 1.41c-6.047 12.184-14.147 21.97-22.174 31.242 5.97 3.235 11.648 5.414 17.154 6.614 11.218 2.443 21.636.333 29.948-4.408 10.056-5.737 17.521-14.452 24.115-23.368-14.615-.869-32.96-2.962-49.043-10.08zm24.252 52c-8.737 2.585-17.452 3.7-25.566 2.96 5.167 12.624 10.45 24.152 15.824 36.845h28.306c-10.393-18.48-16.148-29.285-18.564-39.805z" />
    </svg>
  );
}

function StepHeading({
  step,
  title,
  subtitle,
}: {
  step: number;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[var(--color-green)] text-white font-extrabold text-sm sm:text-base flex items-center justify-center shrink-0 shadow-xs">
        {step}
      </div>
      <div className="min-w-0">
        <h2 className="font-display text-base sm:text-lg font-extrabold text-[var(--color-ink)] leading-snug">
          {title}
        </h2>
        <p className="text-[11px] sm:text-xs text-[var(--color-muted)] mt-0.5 truncate">
          {subtitle}
        </p>
      </div>
    </div>
  );
}

function PhotoMeasurementGuide({
  spec,
  isEn,
}: {
  spec: LivestockCategorySpec;
  isEn: boolean;
}) {
  const showOverlayArrows = !spec.hasBakedArabicArrows || isEn;

  return (
    <>
      <SafeImage
        src={spec.guideImage}
        alt={
          isEn
            ? `Measurement guide for ${spec.shortLabelEn}`
            : `صورة توضيحية لقياس ${spec.shortLabelAr}`
        }
        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.01]"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/25 pointer-events-none" />

      {showOverlayArrows && (
        <svg
          viewBox="0 0 640 360"
          className="absolute inset-0 w-full h-full pointer-events-none select-none"
          aria-hidden="true"
        >
          {/* Horizontal Dashed Green Double Arrow — Body Length */}
          <line
            x1="215"
            y1="158"
            x2="470"
            y2="158"
            stroke="#3D2E20"
            strokeWidth="4.5"
            strokeDasharray="8 6"
          />
          <polygon points="205,158 223,147 223,169" fill="#3D2E20" stroke="#3D2E20" strokeWidth="1.5" />
          <polygon points="480,158 462,147 462,169" fill="#3D2E20" stroke="#3D2E20" strokeWidth="1.5" />
          <rect x="292" y="170" width="112" height="30" rx="15" fill="#3D2E20" fillOpacity="0.92" stroke="#3D2E20" strokeWidth="2" />
          <text x="348" y="189" textAnchor="middle" fill="#FFFFFF" fontSize="13.5" fontWeight="800">
            {isEn ? 'Body Length' : 'طول الجسم'}
          </text>

          {/* Vertical Dashed Green Double Arrow — Chest Girth */}
          <line
            x1="286"
            y1="98"
            x2="286"
            y2="255"
            stroke="#3D2E20"
            strokeWidth="4.5"
            strokeDasharray="8 6"
          />
          <polygon points="286,88 275,106 297,106" fill="#3D2E20" stroke="#3D2E20" strokeWidth="1.5" />
          <polygon points="286,265 275,247 297,247" fill="#3D2E20" stroke="#3D2E20" strokeWidth="1.5" />
          <rect x="228" y="274" width="116" height="30" rx="15" fill="#3D2E20" fillOpacity="0.92" stroke="#3D2E20" strokeWidth="2" />
          <text x="286" y="293" textAnchor="middle" fill="#FFFFFF" fontSize="13.5" fontWeight="800">
            {isEn ? 'Chest Girth' : 'محيط الصدر'}
          </text>
        </svg>
      )}
    </>
  );
}

export function WeightsCalculatorView({ onNavigate }: WeightsCalculatorViewProps) {
  const { lang, dir } = useI18n();
  const isEn = lang === 'en';
  const ArrowIcon = dir === 'rtl' ? ArrowLeft : ArrowRight;

  const [animalId, setAnimalId] = useState<AnimalTypeId>('sheep');
  const [breedId, setBreedId] = useState<string>('naimi');
  const [bodyCondition, setBodyCondition] = useState<BodyConditionId>('average');
  const [chestGirth, setChestGirth] = useState<number>(89);
  const [bodyLength, setBodyLength] = useState<number>(71);
  const [pricePerKgSar, setPricePerKgSar] = useState<number>(40);
  const [includePrice, setIncludePrice] = useState<boolean>(true);
  const [headCount, setHeadCount] = useState<number>(1);

  const [advancedOpen, setAdvancedOpen] = useState<boolean>(false);
  const [breedMenuOpen, setBreedMenuOpen] = useState<boolean>(false);
  const [formulaModalOpen, setFormulaModalOpen] = useState<boolean>(false);
  const [diagramModalOpen, setDiagramModalOpen] = useState<boolean>(false);
  const [copiedReport, setCopiedReport] = useState<boolean>(false);

  const spec = useMemo(
    () => SAUDI_WEIGHT_SPECS.find((s) => s.id === animalId) ?? SAUDI_WEIGHT_SPECS[0],
    [animalId]
  );

  const activeBreed = useMemo(
    () => spec.breeds.find((b) => b.id === breedId) ?? spec.breeds[0],
    [spec, breedId]
  );

  const activeCondition = useMemo(
    () => BODY_CONDITIONS.find((c) => c.id === bodyCondition) ?? BODY_CONDITIONS[1],
    [bodyCondition]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setFormulaModalOpen(false);
        setDiagramModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleSelectAnimal = (nextSpec: LivestockCategorySpec) => {
    setAnimalId(nextSpec.id);
    setBreedId(nextSpec.breeds[0].id);
    setBreedMenuOpen(false);
    setChestGirth(nextSpec.defaultChestGirth);
    setBodyLength(nextSpec.defaultBodyLength);
    setPricePerKgSar(nextSpec.defaultPricePerKgSar);
    setBodyCondition('average');
  };

  const handleReset = () => {
    setChestGirth(spec.defaultChestGirth);
    setBodyLength(spec.defaultBodyLength);
    setBodyCondition('average');
    setBreedId(spec.breeds[0].id);
    setPricePerKgSar(spec.defaultPricePerKgSar);
    setHeadCount(1);
    setIncludePrice(true);
    setBreedMenuOpen(false);
  };

  const stepMeasurement = (field: 'hg' | 'bl', delta: number) => {
    if (field === 'hg') {
      setChestGirth((prev) =>
        Math.min(spec.maxChestGirth, Math.max(spec.minChestGirth, prev + delta))
      );
    } else {
      setBodyLength((prev) =>
        Math.min(spec.maxBodyLength, Math.max(spec.minBodyLength, prev + delta))
      );
    }
  };

  const chestPct = Math.min(
    100,
    Math.max(
      0,
      ((chestGirth - spec.minChestGirth) / (spec.maxChestGirth - spec.minChestGirth || 1)) * 100
    )
  );
  const lengthPct = Math.min(
    100,
    Math.max(
      0,
      ((bodyLength - spec.minBodyLength) / (spec.maxBodyLength - spec.minBodyLength || 1)) * 100
    )
  );

  // Crévat & Schaeffer Barymetric Weight Calculation
  const results = useMemo(() => {
    const hg = Math.min(
      spec.maxChestGirth,
      Math.max(spec.minChestGirth, Number(chestGirth) || spec.defaultChestGirth)
    );
    const bl = Math.min(
      spec.maxBodyLength,
      Math.max(spec.minBodyLength, Number(bodyLength) || spec.defaultBodyLength)
    );
    const count = Math.min(500, Math.max(1, Math.round(Number(headCount) || 1)));
    const safePrice = Math.max(5, Number(pricePerKgSar) || spec.defaultPricePerKgSar);

    const effectiveConstant = activeBreed.constant * activeCondition.constMult;
    const rawWeight = (hg * hg * bl) / effectiveConstant;

    const liveWeight = Math.max(5, Math.round(rawWeight));
    const minLiveWeight = Math.max(4, Math.round(rawWeight * 0.95));
    const maxLiveWeight = Math.round(rawWeight * 1.05);

    const effectiveDressing = Math.max(
      0.4,
      Math.min(0.65, activeBreed.baseDressing + activeCondition.dressingDelta)
    );
    const dressingPercentage = Math.round(effectiveDressing * 100);
    const carcassWeight = Math.round(rawWeight * effectiveDressing * 10) / 10;

    const totalLiveWeight = liveWeight * count;
    const estimatedHeadPrice = includePrice ? Math.round(rawWeight * safePrice) : null;
    const estimatedTotalPrice = estimatedHeadPrice !== null ? estimatedHeadPrice * count : null;
    const carcassCostPerKg =
      estimatedHeadPrice !== null && carcassWeight > 0
        ? Math.round(estimatedHeadPrice / carcassWeight)
        : null;

    return {
      hg,
      bl,
      count,
      liveWeight,
      minLiveWeight,
      maxLiveWeight,
      dressingPercentage,
      carcassWeight,
      totalLiveWeight,
      estimatedTotalPrice,
      carcassCostPerKg,
    };
  }, [spec, activeBreed, activeCondition, chestGirth, bodyLength, headCount, includePrice, pricePerKgSar]);

  const reportText = useMemo(() => {
    if (isEn) {
      return [
        `RIFAD — Weight Estimate Report (${spec.shortLabelEn})`,
        `Breed: ${activeBreed.labelEn} (${activeCondition.labelEn})`,
        `1. Chest Girth: ${results.hg} cm`,
        `2. Body Length: ${results.bl} cm`,
        `----------------------------------`,
        `Estimated Live Weight: ${results.liveWeight} kg (${results.minLiveWeight} - ${results.maxLiveWeight} kg)`,
        `Net Carcass Meat: ~${results.carcassWeight} kg`,
        `Dressing Yield: ${results.dressingPercentage}%`,
        results.count > 1 ? `Total Batch (${results.count} heads): ${results.totalLiveWeight} kg` : null,
        results.estimatedTotalPrice
          ? `Estimated Market Value: ~${results.estimatedTotalPrice.toLocaleString('en-US')} SAR (${pricePerKgSar} SAR/kg)`
          : null,
      ]
        .filter(Boolean)
        .join('\n');
    }

    return [
      `تقرير تقدير وزن ${spec.shortLabelAr} عبر منصة رِفاد:`,
      `• السلالة: ${activeBreed.labelAr.split(' (')[0]} (${activeCondition.labelAr})`,
      `• ① محيط الصدر: ${results.hg} سم`,
      `• ② طول الجسم: ${results.bl} سم`,
      `----------------------------------`,
      `الوزن الحي التقديري للرأس: ${results.liveWeight} كجم (النطاق: بين ${results.minLiveWeight} و ${results.maxLiveWeight} كجم)`,
      `كمية اللحم الصافي (الذبيحة): ~${results.carcassWeight} كجم`,
      `نسبة التصافي: ${results.dressingPercentage}%`,
      results.count > 1
        ? `إجمالي القطيع (${results.count} رأس): ${results.totalLiveWeight.toLocaleString('en-US')} كجم`
        : null,
      results.estimatedTotalPrice
        ? `القيمة السوقية التقديرية: ~${results.estimatedTotalPrice.toLocaleString('en-US')} ر.س (${pricePerKgSar} ر.س/كجم)`
        : null,
    ]
      .filter(Boolean)
      .join('\n');
  }, [isEn, spec, activeBreed, activeCondition, results, pricePerKgSar]);

  const whatsappHref = useMemo(
    () => `https://api.whatsapp.com/send?text=${encodeURIComponent(reportText)}`,
    [reportText]
  );

  const handleCopyReport = async () => {
    try {
      await navigator.clipboard.writeText(reportText);
      setCopiedReport(true);
      window.setTimeout(() => setCopiedReport(false), 2500);
    } catch {
      // Ignore clipboard failure silently
    }
  };

  const trackDir = isEn ? 'to right' : 'to left';

  return (
    <div
      dir={dir}
      className="min-h-screen flex flex-col bg-[var(--color-canvas)] text-[var(--color-ink)] pb-24 lg:pb-16 transition-colors"
    >
      {/* Unified Inner Page Banner */}
      <InnerPageBanner
        pageKey="weights"
        headingId="weights-calculator-heading"
        eyebrow={isEn ? 'Livestock Weight & Yield Tool' : 'أداة حساب التصافي واللحم الصافي'}
        title={
          isEn
            ? 'Smart Livestock Weight & Yield Calculator'
            : 'حاسبة وزن المواشي والتصافي الذكية'
        }
        description={
          isEn
            ? 'Accurate scientific estimation of live weight in kg, dressed carcass meat, and SAR market value using a standard measuring tape—no truck scale needed.'
            : 'تقدير علمي دقيق للوزن القائم بالكيلوغرام، كمية اللحم الصافي، والقيمة التقديرية بالريال بشريط القياس العادي دون الحاجة لميزان شاحنات.'
        }
      />

      {/* Utility Action & Quick Stats Strip */}
      <div className="w-full border-b border-[var(--color-border)] bg-[var(--color-canvas)]">
        <div className="mx-auto flex max-w-[1104px] w-full flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="hidden min-[980px]:flex items-center gap-3 text-[12.5px] text-[var(--color-muted)]">
            <div className="flex items-center gap-1.5">
              <span className="font-extrabold text-[var(--color-green-ink)] tabular-nums" dir="ltr">
                5
              </span>
              <span>{isEn ? 'Saudi livestock categories' : 'أصناف مواشي سعودية'}</span>
            </div>
            <span className="h-3.5 w-px bg-[var(--color-border)]" aria-hidden="true" />
            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-[var(--color-ink)]">
                {isEn ? 'Certified veterinary equations' : 'قواعد بيطرية معتمدة'}
              </span>
              <span>{isEn ? '(instant result)' : '(حساب فوري)'}</span>
            </div>
            <span className="h-3.5 w-px bg-[var(--color-border)]" aria-hidden="true" />
            <div className="flex items-center gap-1.5">
              <span>{isEn ? 'Field accuracy' : 'دقة ميدانية'}</span>
              <span className="font-extrabold text-[var(--color-green-ink)] tabular-nums" dir="ltr">
                95%
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setFormulaModalOpen(true)}
            className="inline-flex min-h-[40px] items-center gap-2 px-3.5 py-2 rounded-xl bg-[var(--color-surface)] hover:bg-[var(--color-surface-warm)] border border-[var(--color-border)]/60 text-xs font-bold text-[var(--color-ink)] hover:text-[var(--color-green-ink)] transition-colors shadow-xs cursor-pointer"
          >
            <HelpCircle size={14} className="text-[var(--color-gold-hover)] dark:text-[var(--color-gold)] shrink-0" aria-hidden="true" />
            <span>{isEn ? 'How is it calculated? (Vet Rules)' : 'كيف تُحسب؟ (القواعد البيطرية)'}</span>
          </button>
        </div>
      </div>

      {/* Main 2-Column Interactive Layout (Exact Nasl max-w-[1104px] 7+5 Grid) */}
      <div className="max-w-[1104px] mx-auto w-full px-4 mt-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start justify-center">
          {/* Left/Main Column: Step 1 + Step 2 (7 Cols) */}
          <div className="lg:col-span-7 flex flex-col gap-5">
            {/* Step 1 Card: Animal Category & Quick Presets */}
            <div className="bg-[var(--color-surface)] rounded-3xl p-4 sm:p-6 border border-[var(--color-border)] shadow-sm">
              <div className="mb-5">
                <StepHeading
                  step={1}
                  title={isEn ? 'Livestock Category' : 'نوع الحيوان'}
                  subtitle={
                    isEn
                      ? 'Veterinary formula & dressing yield per category'
                      : 'المعادلة البيطرية ونسبة التصافي لكل صنف'
                  }
                />
              </div>

              {/* 5 Saudi Livestock Category Cards with Circular Medallions */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 sm:gap-3.5 justify-items-stretch">
                {SAUDI_WEIGHT_SPECS.map((item) => {
                  const selected = animalId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectAnimal(item)}
                      className={`group relative flex flex-col items-center justify-center gap-2 sm:gap-0 w-full py-3 px-2 sm:pt-4 sm:pb-3.5 sm:px-3 rounded-2xl [&:last-child:nth-child(odd)]:col-span-2 sm:[&:last-child:nth-child(odd)]:col-span-1 border text-center transition-all duration-200 cursor-pointer select-none ${
                        selected
                          ? 'bg-[var(--color-cream)] border-2 border-[var(--color-border)] shadow-sm ring-2 ring-[var(--color-gold)]/15'
                          : 'bg-[var(--color-surface)] border-[var(--color-border)] text-[var(--color-ink)] hover:border-[var(--color-border)]/60 hover:bg-[var(--color-canvas)] shadow-xs hover:shadow-sm'
                      }`}
                    >
                      <div
                        className={`w-10 h-10 sm:w-16 sm:h-16 rounded-full flex items-center justify-center transition-all duration-200 group-hover:scale-105 shrink-0 ${
                          selected
                            ? 'bg-[var(--color-green)] text-white shadow-md ring-4 ring-[var(--color-gold)]/25'
                            : 'bg-[var(--color-cream)] text-[#1A140D] dark:text-[#E6D9C4] group-hover:bg-[var(--color-gold-soft)] group-hover:text-[var(--color-green)]'
                        }`}
                      >
                        <AnimalMedallionIcon kind={item.id} />
                      </div>
                      <span
                        className={`mt-0 sm:mt-3.5 text-center text-[13px] font-bold leading-normal sm:leading-none whitespace-nowrap ${
                          selected ? 'text-[var(--color-green-ink)] font-extrabold' : 'text-[var(--color-ink)]'
                        }`}
                      >
                        {isEn ? item.shortLabelEn : item.shortLabelAr}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Quick Presets Strip */}
              <div className="mt-4 pt-3.5 border-t border-[var(--color-border)]">
                <div className="flex items-center justify-between mb-2.5 px-0.5">
                  <span className="text-xs font-bold text-[var(--color-ink)] flex items-center gap-1.5">
                    <Sparkles size={13} className="text-[var(--color-gold)]" aria-hidden="true" />
                    <span>{isEn ? 'Quick Typical Presets' : 'قياسات نموذجية سريعة'}</span>
                  </span>
                  <span className="text-[11px] text-[var(--color-muted)] font-medium hidden sm:inline">
                    {isEn ? 'Click to apply' : 'انقر للتطبيق الفوري'}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5">
                  {spec.presets.map((preset) => {
                    const isMatch =
                      chestGirth === preset.chestGirth && bodyLength === preset.bodyLength;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          setChestGirth(preset.chestGirth);
                          setBodyLength(preset.bodyLength);
                        }}
                        className={`w-full flex flex-row sm:flex-col items-center justify-between sm:justify-center sm:text-center gap-1.5 px-2.5 py-2 sm:py-2.5 sm:px-2 rounded-xl sm:rounded-2xl border transition-all duration-150 cursor-pointer shadow-2xs hover:shadow-xs group select-none active:scale-95 ${
                          isMatch
                            ? 'bg-[var(--color-gold-soft)] border-[var(--color-border)]'
                            : 'bg-[var(--color-canvas)] hover:bg-[var(--color-cream)] border-[var(--color-border)] hover:border-[var(--color-border)]/55'
                        }`}
                      >
                        <span className="font-bold text-[11.5px] sm:text-[12.5px] text-[var(--color-ink)] group-hover:text-[var(--color-green-ink)] transition-colors whitespace-nowrap">
                          {isEn ? preset.labelEn : preset.labelAr}
                        </span>
                        <span className="px-1.5 py-0.5 sm:px-2 rounded-md sm:rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] text-[10.5px] sm:text-[11px] font-extrabold text-[var(--color-green-ink)] tabular-nums shrink-0">
                          ~{preset.approxKg} {isEn ? 'kg' : 'كجم'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Step 2 Card: Measuring Tape Inputs + Photo Guide + Price + Advanced */}
            <div className="bg-[var(--color-surface)] rounded-3xl p-4 sm:p-6 border border-[var(--color-border)] shadow-sm">
              <div className="flex items-start justify-between gap-3 mb-4 sm:mb-5">
                <StepHeading
                  step={2}
                  title={isEn ? 'Measuring Tape Inputs' : 'القياسات بشريط المتر'}
                  subtitle={
                    isEn
                      ? 'Chest girth & body length in cm'
                      : 'محيط الصدر وطول الجسم بالسنتمتر'
                  }
                />
                <button
                  type="button"
                  onClick={handleReset}
                  aria-label={isEn ? 'Reset' : 'إعادة ضبط'}
                  title={isEn ? 'Reset' : 'إعادة ضبط'}
                  className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] px-2.5 py-1.5 text-[11px] text-[var(--color-muted)] hover:text-[var(--color-green-ink)] hover:border-[var(--color-border)] font-semibold transition-colors cursor-pointer"
                >
                  <RotateCcw size={13} aria-hidden="true" />
                  <span className="hidden sm:inline">{isEn ? 'Reset' : 'إعادة ضبط'}</span>
                </button>
              </div>

              {/* Photo Guide Card (Exact Nasl Structure + User's Photo for Sheep) */}
              <div className="rounded-2xl border border-[var(--color-border)]/45 bg-[var(--color-surface)] mb-5 overflow-hidden shadow-xs relative group">
                <div className="relative w-full aspect-[16/9] sm:aspect-[16/8.5] bg-[var(--color-cream)]">
                  <PhotoMeasurementGuide spec={spec} isEn={isEn} />

                  {/* Top Start Label */}
                  <div
                    className={`absolute top-2.5 ${
                      isEn ? 'left-2.5' : 'right-2.5'
                    } bg-[#3D2E20]/80 backdrop-blur-xs text-white text-[10px] sm:text-xs font-bold px-2.5 py-1 rounded-xl border border-white/20 flex items-center gap-1.5 max-w-[calc(100%-60px)] truncate`}
                  >
                    <Ruler size={13} className="text-[#E4D1AB] shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {isEn
                        ? `Measurement guide: ${spec.shortLabelEn}`
                        : `دليل قياس ${spec.shortLabelAr}`}
                    </span>
                  </div>

                  {/* Top End Zoom Button */}
                  <button
                    type="button"
                    onClick={() => setDiagramModalOpen(true)}
                    className={`absolute top-2.5 ${
                      isEn ? 'right-2.5' : 'left-2.5'
                    } bg-white/90 hover:bg-white text-[#1A140D] p-1.5 sm:p-2 rounded-xl backdrop-blur-xs shadow-xs transition-transform active:scale-95 cursor-pointer`}
                    title={isEn ? 'Enlarge diagram' : 'تكبير الصورة'}
                    aria-label={isEn ? 'Enlarge measurement guide' : 'تكبير مخطط القياس'}
                  >
                    <Maximize2 size={14} aria-hidden="true" />
                  </button>

                  {/* Bottom Live Readout Badges */}
                  <div className="absolute bottom-2.5 inset-x-2.5 flex items-center justify-between gap-1.5 pointer-events-none">
                    <div className="bg-[#3D2E20]/90 backdrop-blur-xs text-white text-[10px] sm:text-xs font-extrabold px-2.5 py-1 rounded-xl border border-white/20 flex items-center gap-1.5 shadow-md tabular-nums">
                      <span className="w-4 h-4 rounded-full bg-[#C79A54] text-[#1A140D] font-black text-[10px] flex items-center justify-center shrink-0">
                        1
                      </span>
                      <span>{isEn ? `Chest: ${chestGirth} cm` : `الصدر: ${chestGirth} سم`}</span>
                    </div>

                    <div className="bg-[#3D2E20]/90 backdrop-blur-xs text-white text-[10px] sm:text-xs font-extrabold px-2.5 py-1 rounded-xl border border-white/20 flex items-center gap-1.5 shadow-md tabular-nums">
                      <span className="w-4 h-4 rounded-full bg-[#C79A54] text-[#1A140D] font-black text-[10px] flex items-center justify-center shrink-0">
                        2
                      </span>
                      <span>{isEn ? `Length: ${bodyLength} cm` : `الطول: ${bodyLength} سم`}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Input 1: Chest Girth (cm) */}
              <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3.5 sm:p-5 shadow-xs hover:border-[var(--color-border)]/55 transition-colors mb-3.5">
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <div className="min-w-0 flex-1">
                    <label
                      htmlFor="input-hg"
                      className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[var(--color-ink)] flex-wrap"
                    >
                      <span className="w-5 h-5 rounded-full bg-[var(--color-gold-soft)] text-[var(--color-gold-hover)] dark:text-[var(--color-gold)] text-xs font-black flex items-center justify-center shrink-0">
                        1
                      </span>
                      <span className="whitespace-nowrap">
                        {isEn ? 'Chest Girth' : 'محيط الصدر'}
                      </span>
                      <span className="text-[var(--color-gold)] text-xs">*</span>
                      <span className="text-[var(--color-muted)] font-medium text-[11px] hidden min-[360px]:inline">
                        (Tour de poitrine)
                      </span>
                    </label>
                  </div>

                  <div className="flex items-center rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] p-0.5 shadow-2xs shrink-0">
                    <button
                      type="button"
                      onClick={() => stepMeasurement('hg', 1)}
                      className="w-10 h-10 sm:w-9 sm:h-9 rounded-lg hover:bg-[var(--color-surface)] text-[var(--color-ink)] hover:text-[var(--color-green-ink)] font-bold flex items-center justify-center transition-colors cursor-pointer active:scale-95"
                      title={isEn ? 'Increase 1 cm' : 'زيادة 1 سم'}
                      aria-label={isEn ? 'Increase chest girth' : 'زيادة محيط الصدر 1 سم'}
                    >
                      <Plus size={15} strokeWidth={2.5} />
                    </button>
                    <span className="w-px h-4 bg-[var(--color-border)] mx-0.5" />
                    <button
                      type="button"
                      onClick={() => stepMeasurement('hg', -1)}
                      className="w-10 h-10 sm:w-9 sm:h-9 rounded-lg hover:bg-[var(--color-surface)] text-[var(--color-ink)] hover:text-[var(--color-green-ink)] font-bold flex items-center justify-center transition-colors cursor-pointer active:scale-95"
                      title={isEn ? 'Decrease 1 cm' : 'إنقاص 1 سم'}
                      aria-label={isEn ? 'Decrease chest girth' : 'إنقاص محيط الصدر 1 سم'}
                    >
                      <Minus size={15} strokeWidth={2.5} />
                    </button>
                  </div>
                </div>

                <div className="relative">
                  <input
                    id="input-hg"
                    type="number"
                    inputMode="numeric"
                    min={spec.minChestGirth}
                    max={spec.maxChestGirth}
                    value={chestGirth}
                    onChange={(e) => setChestGirth(Number(e.target.value) || 0)}
                    onBlur={() =>
                      setChestGirth((prev) =>
                        Math.min(spec.maxChestGirth, Math.max(spec.minChestGirth, prev || spec.defaultChestGirth))
                      )
                    }
                    className="min-h-[46px] sm:min-h-[50px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] hover:bg-[var(--color-surface)] focus:bg-[var(--color-surface)] px-3.5 sm:px-4 py-2 text-lg sm:text-xl font-bold tabular-nums text-[var(--color-ink)] transition-colors focus:border-[var(--color-border)] focus:outline-none pe-12 shadow-2xs"
                  />
                  <span className="pointer-events-none absolute inset-y-0 end-4 flex items-center text-xs sm:text-sm font-bold text-[var(--color-muted)] select-none">
                    {isEn ? 'cm' : 'سم'}
                  </span>
                </div>

                <div className="mt-3">
                  <input
                    type="range"
                    aria-label={isEn ? 'Chest girth slider' : 'شريط تمرير محيط الصدر'}
                    min={spec.minChestGirth}
                    max={spec.maxChestGirth}
                    value={results.hg}
                    onChange={(e) => setChestGirth(Number(e.target.value))}
                    style={
                      {
                        '--slider-accent': '#3D2E20',
                        background: `linear-gradient(${trackDir}, #3D2E20 0%, #3D2E20 ${chestPct}%, var(--color-border) ${chestPct}%, var(--color-border) 100%)`,
                      } as CSSProperties
                    }
                    className="souq-range-slider"
                  />
                  <div className="flex justify-between items-center text-[10.5px] sm:text-[11px] font-bold text-[var(--color-muted)] mt-2 px-1 select-none tabular-nums">
                    <span>{spec.minChestGirth} {isEn ? 'cm' : 'سم'}</span>
                    <span className="text-[10px] sm:text-[11px] font-bold text-[var(--color-ink)] bg-[var(--color-cream)] px-2.5 py-0.5 rounded-lg border border-[var(--color-border)] truncate">
                      {isEn ? `Avg: ${spec.defaultChestGirth} cm` : `المتوسط: ${spec.defaultChestGirth} سم`}
                    </span>
                    <span>{spec.maxChestGirth} {isEn ? 'cm' : 'سم'}</span>
                  </div>
                </div>

                <div className="mt-3 p-2.5 sm:p-3 rounded-xl bg-[var(--color-canvas)] border border-[var(--color-border)] text-[11px] sm:text-xs text-[var(--color-muted)] font-medium flex items-start gap-2 leading-relaxed">
                  <Info size={14} className="text-[var(--color-gold)] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{isEn ? spec.chestTipEn : spec.chestTipAr}</span>
                </div>
              </div>

              {/* Input 2: Body Length (cm) */}
              <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3.5 sm:p-5 shadow-xs hover:border-[var(--color-green-ink)]/55 transition-colors mb-3.5">
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <div className="min-w-0 flex-1">
                    <label
                      htmlFor="input-bl"
                      className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[var(--color-ink)] flex-wrap"
                    >
                      <span className="w-5 h-5 rounded-full bg-[var(--color-green)]/12 text-[var(--color-green-ink)] text-xs font-black flex items-center justify-center shrink-0">
                        2
                      </span>
                      <span className="whitespace-nowrap">
                        {isEn ? 'Body Length' : 'طول الجسم'}
                      </span>
                      <span className="text-[var(--color-gold)] text-xs">*</span>
                      <span className="text-[var(--color-muted)] font-medium text-[11px] hidden min-[360px]:inline">
                        (Longueur corporelle)
                      </span>
                    </label>
                  </div>

                  <div className="flex items-center rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] p-0.5 shadow-2xs shrink-0">
                    <button
                      type="button"
                      onClick={() => stepMeasurement('bl', 1)}
                      className="w-10 h-10 sm:w-9 sm:h-9 rounded-lg hover:bg-[var(--color-surface)] text-[var(--color-ink)] hover:text-[var(--color-green-ink)] font-bold flex items-center justify-center transition-colors cursor-pointer active:scale-95"
                      title={isEn ? 'Increase 1 cm' : 'زيادة 1 سم'}
                      aria-label={isEn ? 'Increase body length' : 'زيادة طول الجسم 1 سم'}
                    >
                      <Plus size={15} strokeWidth={2.5} />
                    </button>
                    <span className="w-px h-4 bg-[var(--color-border)] mx-0.5" />
                    <button
                      type="button"
                      onClick={() => stepMeasurement('bl', -1)}
                      className="w-10 h-10 sm:w-9 sm:h-9 rounded-lg hover:bg-[var(--color-surface)] text-[var(--color-ink)] hover:text-[var(--color-green-ink)] font-bold flex items-center justify-center transition-colors cursor-pointer active:scale-95"
                      title={isEn ? 'Decrease 1 cm' : 'إنقاص 1 سم'}
                      aria-label={isEn ? 'Decrease body length' : 'إنقاص طول الجسم 1 سم'}
                    >
                      <Minus size={15} strokeWidth={2.5} />
                    </button>
                  </div>
                </div>

                <div className="relative">
                  <input
                    id="input-bl"
                    type="number"
                    inputMode="numeric"
                    min={spec.minBodyLength}
                    max={spec.maxBodyLength}
                    value={bodyLength}
                    onChange={(e) => setBodyLength(Number(e.target.value) || 0)}
                    onBlur={() =>
                      setBodyLength((prev) =>
                        Math.min(spec.maxBodyLength, Math.max(spec.minBodyLength, prev || spec.defaultBodyLength))
                      )
                    }
                    className="min-h-[46px] sm:min-h-[50px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] hover:bg-[var(--color-surface)] focus:bg-[var(--color-surface)] px-3.5 sm:px-4 py-2 text-lg sm:text-xl font-bold tabular-nums text-[var(--color-ink)] transition-colors focus:border-[var(--color-green-ink)] focus:outline-none pe-12 shadow-2xs"
                  />
                  <span className="pointer-events-none absolute inset-y-0 end-4 flex items-center text-xs sm:text-sm font-bold text-[var(--color-muted)] select-none">
                    {isEn ? 'cm' : 'سم'}
                  </span>
                </div>

                <div className="mt-3">
                  <input
                    type="range"
                    aria-label={isEn ? 'Body length slider' : 'شريط تمرير طول الجسم'}
                    min={spec.minBodyLength}
                    max={spec.maxBodyLength}
                    value={results.bl}
                    onChange={(e) => setBodyLength(Number(e.target.value))}
                    style={
                      {
                        '--slider-accent': '#3D2E20',
                        background: `linear-gradient(${trackDir}, #3D2E20 0%, #3D2E20 ${lengthPct}%, var(--color-border) ${lengthPct}%, var(--color-border) 100%)`,
                      } as CSSProperties
                    }
                    className="souq-range-slider"
                  />
                  <div className="flex justify-between items-center text-[10.5px] sm:text-[11px] font-bold text-[var(--color-muted)] mt-2 px-1 select-none tabular-nums">
                    <span>{spec.minBodyLength} {isEn ? 'cm' : 'سم'}</span>
                    <span className="text-[10px] sm:text-[11px] font-bold text-[var(--color-green-ink)] bg-[var(--color-cream)] px-2.5 py-0.5 rounded-lg border border-[var(--color-border)] truncate">
                      {isEn ? `Avg: ${spec.defaultBodyLength} cm` : `المتوسط: ${spec.defaultBodyLength} سم`}
                    </span>
                    <span>{spec.maxBodyLength} {isEn ? 'cm' : 'سم'}</span>
                  </div>
                </div>

                <div className="mt-3 p-2.5 sm:p-3 rounded-xl bg-[var(--color-canvas)] border border-[var(--color-border)] text-[11px] sm:text-xs text-[var(--color-muted)] font-medium flex items-start gap-2 leading-relaxed">
                  <Info size={14} className="text-[var(--color-green-ink)] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{isEn ? spec.lengthTipEn : spec.lengthTipAr}</span>
                </div>
              </div>

              {/* Input 3: Current Live Price per kg (SAR) & Optional Head Count */}
              <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3.5 sm:p-5 shadow-xs hover:border-[var(--color-border)]/55 transition-colors mb-3.5 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <label
                      htmlFor="input-price"
                      className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[var(--color-ink)]"
                    >
                      <span className="w-5 h-5 rounded-full bg-[var(--color-gold-soft)] text-[var(--color-gold-hover)] dark:text-[var(--color-gold)] text-xs font-black flex items-center justify-center shrink-0">
                        3
                      </span>
                      <span className="whitespace-nowrap">
                        {isEn ? 'Current Live Weight Price' : 'سعر الكيلوغرام الحي الحالي'}
                      </span>
                    </label>
                    <span className="text-[var(--color-muted)] font-medium text-[11.5px] block mt-0.5 ps-6 truncate">
                      {isEn ? '(Saudi Market - SAR / Live kg)' : '(في السوق السعودي - ر.س / كجم قائم)'}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setPricePerKgSar((v) => Math.max(10, v - 1))}
                      className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] hover:bg-[var(--color-cream)] text-[var(--color-ink)] font-bold flex items-center justify-center cursor-pointer active:scale-95"
                      title={isEn ? 'Decrease 1 SAR' : 'إنقاص 1 ر.س'}
                      aria-label={isEn ? 'Decrease price per kg' : 'إنقاص سعر الكيلو'}
                    >
                      <Minus size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPricePerKgSar((v) => Math.min(250, v + 1))}
                      className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] hover:bg-[var(--color-cream)] text-[var(--color-ink)] font-bold flex items-center justify-center cursor-pointer active:scale-95"
                      title={isEn ? 'Increase 1 SAR' : 'زيادة 1 ر.س'}
                      aria-label={isEn ? 'Increase price per kg' : 'زيادة سعر الكيلو'}
                    >
                      <Plus size={15} />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="relative">
                    <input
                      id="input-price"
                      type="number"
                      inputMode="numeric"
                      min={10}
                      max={250}
                      disabled={!includePrice}
                      value={pricePerKgSar}
                      onChange={(e) => setPricePerKgSar(Math.max(5, Number(e.target.value) || 0))}
                      className="min-h-[46px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] focus:bg-[var(--color-surface)] px-3.5 py-2 text-lg font-bold tabular-nums text-[var(--color-ink)] focus:border-[var(--color-border)] focus:outline-none pe-20 disabled:opacity-50"
                    />
                    <span className="pointer-events-none absolute inset-y-0 end-3.5 flex items-center text-xs font-bold text-[var(--color-muted)]">
                      {isEn ? 'SAR/kg' : 'ر.س/كجم'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] px-3 py-1.5">
                    <label htmlFor="input-heads" className="text-xs font-bold text-[var(--color-muted)] whitespace-nowrap">
                      {isEn ? 'Head Count:' : 'عدد الرؤوس:'}
                    </label>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setHeadCount((c) => Math.max(1, c - 1))}
                        className="w-8 h-8 rounded-lg hover:bg-[var(--color-surface)] text-[var(--color-ink)] flex items-center justify-center cursor-pointer"
                        aria-label={isEn ? 'Decrease heads' : 'إنقاص عدد الرؤوس'}
                      >
                        <Minus size={13} />
                      </button>
                      <input
                        id="input-heads"
                        type="number"
                        min={1}
                        max={500}
                        value={headCount}
                        onChange={(e) => setHeadCount(Math.max(1, Number(e.target.value) || 1))}
                        className="w-12 text-center bg-transparent text-sm font-extrabold text-[var(--color-ink)] tabular-nums focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setHeadCount((c) => Math.min(500, c + 1))}
                        className="w-8 h-8 rounded-lg hover:bg-[var(--color-surface)] text-[var(--color-ink)] flex items-center justify-center cursor-pointer"
                        aria-label={isEn ? 'Increase heads' : 'زيادة عدد الرؤوس'}
                      >
                        <Plus size={13} />
                      </button>
                    </div>
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--color-muted)] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={includePrice}
                    onChange={(e) => setIncludePrice(e.target.checked)}
                    className="w-4 h-4 rounded accent-[var(--color-green)] cursor-pointer"
                  />
                  <span>
                    {isEn
                      ? 'Include estimated SAR market value in report'
                      : 'احتساب القيمة السوقية التقديرية وسعر الكيلو الصافي'}
                  </span>
                </label>
              </div>

              {/* Collapsible Accordion: Advanced Customization (Breed & Body Condition) */}
              <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden transition-colors">
                <button
                  type="button"
                  onClick={() => setAdvancedOpen((prev) => !prev)}
                  className="w-full p-3.5 sm:p-4 flex items-center justify-between gap-2 text-start cursor-pointer hover:bg-[var(--color-canvas)] transition-colors group"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-[var(--color-cream)] border border-[var(--color-border)] text-[var(--color-green-ink)] flex items-center justify-center shrink-0">
                      <SlidersHorizontal size={16} aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs sm:text-sm font-bold text-[var(--color-ink)] leading-snug">
                          {isEn ? 'Advanced Customization' : 'تخصيص متقدم'}
                        </span>
                        <span className="text-[10px] sm:text-[11px] font-medium text-[var(--color-muted)] hidden min-[360px]:inline">
                          {isEn ? '(Breed & Body Condition)' : '(السلالة والامتلاء)'}
                        </span>
                        <span className="text-[10px] font-semibold text-[var(--color-muted)] hidden sm:inline">
                          · {isEn ? 'Optional' : 'اختياري'}
                        </span>
                      </div>
                      <p className="text-[10.5px] sm:text-[11.5px] text-[var(--color-green-ink)] mt-0.5 font-medium truncate">
                        {(isEn ? activeBreed.labelEn : activeBreed.labelAr).split(' (')[0]} ·{' '}
                        {isEn ? 'Condition: ' : 'حالة: '}
                        {isEn ? activeCondition.labelEn : activeCondition.labelAr}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={`text-[11px] sm:text-xs font-bold transition-colors ${
                        advancedOpen
                          ? 'text-[var(--color-green-ink)]'
                          : 'text-[var(--color-muted)] group-hover:text-[var(--color-green-ink)]'
                      }`}
                    >
                      {advancedOpen ? (isEn ? 'Hide' : 'إخفاء') : isEn ? 'Edit' : 'تعديل'}
                    </span>
                    <div
                      className={`w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-[var(--color-canvas)] flex items-center justify-center text-[var(--color-muted)] transition-transform duration-200 ${
                        advancedOpen ? 'rotate-180 text-[var(--color-green-ink)]' : ''
                      }`}
                    >
                      <ChevronDown size={14} strokeWidth={2.5} aria-hidden="true" />
                    </div>
                  </div>
                </button>

                {advancedOpen && (
                  <div className="p-4 sm:p-5 border-t border-[var(--color-border)] bg-[var(--color-canvas)] space-y-5">
                    {/* Saudi Breed Selector */}
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs sm:text-[13px] font-bold text-[var(--color-ink)] flex items-center gap-1.5">
                          <Sparkles size={13} className="text-[var(--color-gold)]" aria-hidden="true" />
                          <span>
                            {isEn ? 'Approved Saudi Breed' : 'السلالة السعودية المعتمدة'}
                          </span>
                        </span>
                        <span className="text-[10.5px] font-bold text-[var(--color-green-ink)]">
                          {isEn ? 'Calibrates vet coefficient' : 'يضبط المعامل البيطري'}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => setBreedMenuOpen((prev) => !prev)}
                        className={`min-h-[48px] w-full rounded-2xl border bg-[var(--color-surface)] px-4 py-2.5 flex items-center justify-between text-start cursor-pointer transition-all shadow-2xs ${
                          breedMenuOpen
                            ? 'border-[var(--color-border)] ring-2 ring-[var(--color-gold)]/15'
                            : 'border-[var(--color-border)] hover:border-[var(--color-border)]/60'
                        }`}
                      >
                        <span className="text-xs sm:text-sm font-bold text-[var(--color-ink)] truncate">
                          {isEn ? activeBreed.labelEn : activeBreed.labelAr}
                        </span>
                        <ChevronDown
                          size={15}
                          className={`shrink-0 text-[var(--color-muted)] transition-transform duration-150 ${
                            breedMenuOpen ? 'rotate-180 text-[var(--color-green-ink)]' : ''
                          }`}
                          aria-hidden="true"
                        />
                      </button>

                      {breedMenuOpen && (
                        <div className="mt-2 bg-[var(--color-surface)] rounded-2xl border border-[var(--color-border)] shadow-sm p-1.5 space-y-1">
                          {spec.breeds.map((b) => {
                            const active = b.id === activeBreed.id;
                            return (
                              <button
                                key={b.id}
                                type="button"
                                onClick={() => {
                                  setBreedId(b.id);
                                  setBreedMenuOpen(false);
                                }}
                                className={`w-full p-3 rounded-xl text-start flex items-center justify-between transition-colors cursor-pointer ${
                                  active
                                    ? 'bg-[var(--color-cream)] text-[var(--color-green-ink)] font-bold border border-[var(--color-border)]/45'
                                    : 'text-[var(--color-ink)] hover:bg-[var(--color-canvas)] border border-transparent'
                                }`}
                              >
                                <div className="flex-1 min-w-0 me-3">
                                  <span className="text-xs sm:text-[13.5px] font-bold block truncate">
                                    {isEn ? b.labelEn : b.labelAr}
                                  </span>
                                  <span className="text-[11px] text-[var(--color-muted)] block mt-0.5">
                                    {isEn ? b.descEn : b.descAr}
                                  </span>
                                </div>
                                {active && (
                                  <span className="w-5 h-5 rounded-full bg-[var(--color-green)] text-white flex items-center justify-center shrink-0">
                                    <Check size={11} strokeWidth={3} aria-hidden="true" />
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      <div className="text-xs text-[var(--color-muted)] mt-2 flex items-center gap-2 bg-[var(--color-surface)] px-3 py-2 rounded-xl border border-[var(--color-border)]">
                        <Info size={14} className="text-[var(--color-gold)] shrink-0" aria-hidden="true" />
                        <span className="leading-relaxed">
                          {isEn ? activeBreed.descEn : activeBreed.descAr}
                        </span>
                      </div>
                    </div>

                    {/* Body Condition 3-Button Selector */}
                    <div>
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-2">
                        <span className="text-xs sm:text-[13px] font-bold text-[var(--color-ink)]">
                          {isEn ? 'Body Condition & Finish' : 'الحالة البدنية ومستوى الاكتناز'}
                        </span>
                        <span className="text-[10.5px] sm:text-[11px] font-medium text-[var(--color-muted)]">
                          {isEn ? 'Adjusts dressing percentage' : 'تؤثر على نسبة تصافي الذبيحة'}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5 sm:gap-2 p-1.5 bg-[var(--color-cream)] rounded-2xl border border-[var(--color-border)]">
                        {BODY_CONDITIONS.map((cond) => {
                          const selected = bodyCondition === cond.id;
                          return (
                            <button
                              key={cond.id}
                              type="button"
                              onClick={() => setBodyCondition(cond.id)}
                              className={`py-2 px-1.5 sm:px-2 text-center rounded-xl transition-all cursor-pointer select-none ${
                                selected
                                  ? 'bg-[var(--color-surface)] text-[var(--color-green-ink)] font-bold border border-[var(--color-border)]/55 shadow-xs'
                                  : 'border border-transparent text-[var(--color-muted)] hover:text-[var(--color-ink)] hover:bg-[var(--color-surface)]/50 font-semibold'
                              }`}
                            >
                              <span className="block text-xs sm:text-[13.5px] font-bold whitespace-nowrap">
                                {isEn ? cond.labelEn : cond.labelAr}
                              </span>
                              <span
                                className={`block text-[10px] mt-0.5 whitespace-nowrap truncate ${
                                  selected
                                    ? 'text-[var(--color-gold-hover)] dark:text-[var(--color-gold)] font-bold'
                                    : 'text-[var(--color-muted)] font-medium'
                                }`}
                              >
                                {isEn ? cond.noteEn : cond.noteAr}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Sticky Column: Executive Results Board + Vet Guidance + Next Tool (5 Cols) */}
          <div id="live-results" className="lg:col-span-5 flex flex-col gap-4 lg:sticky lg:top-24 scroll-mt-24">
            {/* Dark Emerald Executive Results Board */}
            <div
              id="results-board"
              className="bg-gradient-to-b from-[#3D2E20] via-[#3D2E20] to-[#3D2E20] text-white rounded-3xl p-4 sm:p-6 shadow-2xl relative overflow-hidden border border-[#E7E2DB]/35 scroll-mt-24"
              aria-live="polite"
            >
              <div className="pointer-events-none absolute -top-16 -end-16 w-52 h-52 rounded-full bg-[#3D2E20]/15 blur-3xl" />
              <div className="pointer-events-none absolute -bottom-16 -start-16 w-52 h-52 rounded-full bg-[#3D2E20]/10 blur-3xl" />

              {/* Top Header Line */}
              <div className="relative flex items-center justify-between gap-2 pb-3 border-b border-white/10">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-white whitespace-nowrap shrink-0">
                  <Scale size={14} className="text-[#E4D1AB] shrink-0" aria-hidden="true" />
                  <span>{isEn ? 'Instant Estimated Result' : 'النتيجة التقديرية الفورية'}</span>
                </div>
                <div className="text-[11px] font-semibold text-[#E4D1AB]/90 whitespace-nowrap truncate min-w-0 max-w-[52%]">
                  <span>
                    {isEn ? spec.shortLabelEn : spec.shortLabelAr} •{' '}
                    {(isEn ? activeBreed.labelEn : activeBreed.labelAr).split(' (')[0]}
                  </span>
                </div>
              </div>

              <div className="space-y-3.5 mt-4 relative">
                {/* Main Live Weight Display */}
                <div className="p-4 sm:p-5 rounded-2xl bg-white/[0.05] border border-white/10 text-center relative overflow-hidden">
                  <span className="text-xs sm:text-[13px] font-semibold text-[#E4D1AB]/90 block mb-1">
                    {isEn
                      ? 'Estimated Total Live Weight (Poids Vif)'
                      : 'الوزن الحي الإجمالي المتوقع للرأس'}
                  </span>
                  <div className="flex items-baseline justify-center gap-2 my-1">
                    <span className="font-display text-4xl sm:text-5xl lg:text-6xl font-black text-white tracking-tight tabular-nums drop-shadow-sm">
                      {results.liveWeight}
                    </span>
                    <span className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-[#E4D1AB]">
                      {isEn ? 'kg' : 'كجم'}
                    </span>
                  </div>
                  <div className="inline-flex flex-wrap items-center justify-center gap-1.5 mt-2 px-3 py-1 rounded-lg bg-black/40 border border-white/10 text-xs font-semibold text-white tabular-nums">
                    <span>{isEn ? 'Probable range:' : 'النطاق المرجح:'}</span>
                    <span className="font-bold text-white">
                      {results.minLiveWeight} - {results.maxLiveWeight} {isEn ? 'kg' : 'كجم'}
                    </span>
                    <span className="text-[#E4D1AB] font-bold text-[11px]">±5%</span>
                  </div>
                </div>

                {/* Multi-head Batch Bar when headCount > 1 */}
                {results.count > 1 && (
                  <div className="p-3 rounded-xl bg-white/[0.06] border border-white/12 flex items-center justify-between text-xs tabular-nums">
                    <span className="text-[#E4D1AB]/90">
                      {isEn ? `Batch (${results.count} heads)` : `إجمالي المجموعة (${results.count} رأس)`}
                    </span>
                    <strong className="text-[#E4D1AB] font-extrabold">
                      {results.totalLiveWeight.toLocaleString('en-US')} {isEn ? 'kg' : 'كجم'}
                    </strong>
                  </div>
                )}

                {/* Carcass & Dressing Subcards */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="p-3 sm:p-4 rounded-2xl bg-white/[0.05] border border-white/10 text-center flex flex-col justify-between">
                    <span className="text-[11px] sm:text-xs font-semibold text-[#C79A54]/90 block mb-1">
                      {isEn ? 'Net Carcass Meat' : 'لحم صافي (الذبيحة)'}
                    </span>
                    <div className="font-display text-xl sm:text-2xl lg:text-[26px] font-black my-1 tabular-nums text-white">
                      ~{results.carcassWeight}{' '}
                      <span className="text-xs font-normal text-[#C79A54]/70">
                        {isEn ? 'kg' : 'كجم'}
                      </span>
                    </div>
                    <span className="text-[10px] sm:text-[10.5px] text-[#C79A54]/60 block">
                      {isEn ? 'Without head & offal' : 'بدون رأس وأحشاء'}
                    </span>
                  </div>

                  <div className="p-3 sm:p-4 rounded-2xl bg-white/[0.05] border border-white/10 text-center flex flex-col justify-between">
                    <span className="text-[11px] sm:text-xs font-semibold text-[#C79A54]/90 block mb-1">
                      {isEn ? 'Dressing Yield' : 'نسبة التصافي'}
                    </span>
                    <div className="font-display text-xl sm:text-2xl lg:text-[26px] font-black my-1 tabular-nums text-white">
                      {results.dressingPercentage}%
                    </div>
                    <span className="text-[10px] sm:text-[10.5px] text-[#C79A54]/60 block">
                      {isEn ? 'Net slaughter yield' : 'مردودية الذبح الصافي'}
                    </span>
                  </div>
                </div>

                {/* Estimated Market Value in SAR */}
                {results.estimatedTotalPrice !== null && (
                  <div className="p-4 rounded-2xl bg-white/[0.04] border border-[#E7E2DB]/45 relative overflow-hidden">
                    <div className="flex items-center justify-between text-xs font-semibold mb-1">
                      <span className="flex items-center gap-1.5 text-[#E4D1AB]">
                        <Banknote size={14} className="text-[#E4D1AB]" aria-hidden="true" />
                        <span>
                          {results.count > 1
                            ? isEn
                              ? `Est. Market Value (${results.count} heads)`
                              : `القيمة السوقية التقديرية (${results.count} رأس)`
                            : isEn
                            ? 'Estimated Market Value'
                            : 'القيمة السوقية التقديرية'}
                        </span>
                      </span>
                      <span className="text-[11px] font-semibold text-[#E4D1AB] bg-white/10 px-2 py-0.5 rounded-lg border border-white/10 tabular-nums">
                        {pricePerKgSar} {isEn ? 'SAR/kg' : 'ر.س/كجم'}
                      </span>
                    </div>

                    <div className="flex items-baseline justify-between mt-1.5 gap-2">
                      <div className="font-display text-2xl sm:text-3xl font-black text-white tracking-tight tabular-nums">
                        ~{results.estimatedTotalPrice.toLocaleString('en-US')}{' '}
                        <span className="text-sm font-bold text-[#E4D1AB]">
                          {isEn ? 'SAR' : 'ر.س'}
                        </span>
                      </div>
                      {results.carcassCostPerKg !== null && (
                        <div className="text-[11px] text-[#E4D1AB] bg-black/40 px-2.5 py-1 rounded-lg border border-white/10 font-medium tabular-nums">
                          <span>{isEn ? 'Net kg: ' : 'الكيلو صافي: '}</span>
                          <span className="font-bold text-white">
                            ~{results.carcassCostPerKg} {isEn ? 'SAR' : 'ر.س'}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Share & Marketplace CTA Row */}
                <div className="pt-1.5 space-y-2.5">
                  <div className="flex items-center gap-2">
                    <a
                      href={whatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 min-h-[48px] py-3 px-4 rounded-2xl bg-[#C79A54] hover:bg-[#D4AA68] text-[#1A140D] text-xs sm:text-sm font-extrabold transition-colors shadow-md flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] select-none"
                    >
                      <MessageCircle size={17} strokeWidth={2.4} className="shrink-0" aria-hidden="true" />
                      <span>{isEn ? 'Share Report via WhatsApp' : 'مشاركة التقرير عبر واتساب'}</span>
                    </a>
                    <button
                      type="button"
                      onClick={handleCopyReport}
                      title={copiedReport ? (isEn ? 'Copied!' : 'تم نسخ التقرير!') : isEn ? 'Copy report' : 'نسخ نص التقرير'}
                      aria-label={isEn ? 'Copy report text' : 'نسخ نص التقرير'}
                      className={`w-12 h-12 min-w-[48px] rounded-2xl flex items-center justify-center transition-all cursor-pointer active:scale-95 border select-none shrink-0 ${
                        copiedReport
                          ? 'bg-[#C79A54] border-[#E4D1AB] text-[#1A140D]'
                          : 'bg-white/10 hover:bg-white/20 text-white border-white/15'
                      }`}
                    >
                      {copiedReport ? <Check size={18} strokeWidth={3} /> : <Copy size={18} strokeWidth={2.2} />}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onNavigate('add')}
                    className="w-full min-h-[46px] py-2.5 px-4 rounded-2xl bg-white/[0.08] hover:bg-white/[0.14] text-white text-xs sm:text-[13px] font-bold transition-all border border-white/15 hover:border-[#E4D1AB]/55 flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] select-none group"
                  >
                    <PlusCircle size={15} strokeWidth={2.2} className="text-[#E4D1AB] shrink-0" aria-hidden="true" />
                    <span>{isEn ? 'List this livestock for sale on RIFAD' : 'اعرض هذا الحيوان للبيع على رِفاد'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Veterinary Field Tip Card */}
            <div className="bg-[var(--color-surface)] rounded-2xl p-4 sm:p-5 border border-[var(--color-border)] shadow-2xs text-start">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-[var(--color-cream)] border border-[var(--color-border)] text-[var(--color-green-ink)] flex items-center justify-center shrink-0 mt-0.5">
                  <Stethoscope size={17} aria-hidden="true" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <h4 className="font-bold text-[13px] text-[var(--color-ink)]">
                      {isEn ? 'Field Guidance for Accuracy' : 'توجيه ميداني لدقة الحساب'}
                    </h4>
                    <span className="text-[11px] font-bold text-[var(--color-green-ink)] shrink-0">
                      {isEn ? 'Vet Advice' : 'توصية بيطرية'}
                    </span>
                  </div>
                  <p className="text-[12px] text-[var(--color-muted)] leading-relaxed">
                    {isEn ? spec.vetTipEn : spec.vetTipAr}
                  </p>
                </div>
              </div>
            </div>

            {/* Next Step Integrated Tool Card (RIFAD Cream & Gold) */}
            <button
              type="button"
              onClick={() => onNavigate('feed')}
              className="group relative overflow-hidden bg-gradient-to-l from-[var(--color-cream)] to-[var(--color-surface)] hover:border-[var(--color-border)] border border-[var(--color-border)] rounded-2xl p-4 sm:p-4.5 text-[var(--color-ink)] flex items-center justify-between gap-3 transition-all shadow-2xs hover:shadow-md active:scale-[0.99] text-start cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[var(--color-green)] text-white flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 transition-transform">
                  <Wheat size={18} aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10.5px] font-bold text-[var(--color-gold-hover)] dark:text-[var(--color-gold)] block mb-0.5">
                    {isEn ? 'Next Step • Integrated Tool' : 'الخطوة التالية • أداة متكاملة'}
                  </span>
                  <span className="text-[13.5px] sm:text-[14.5px] font-bold text-[var(--color-ink)] group-hover:text-[var(--color-green-ink)] transition-colors block truncate">
                    {isEn ? 'Herd & Feed Fattening Planner' : 'مخطط الأعلاف وتراكيب التسمين'}
                  </span>
                  <span className="text-[11px] text-[var(--color-muted)] block truncate mt-0.5">
                    {isEn
                      ? 'Adjust daily barley & alfalfa ration for this weight'
                      : 'اضبط كمية العلف اليومي المناسبة لهذا الوزن'}
                  </span>
                </div>
              </div>
              <div className="w-8 h-8 rounded-full bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-green-ink)] group-hover:bg-[var(--color-green)] group-hover:text-[#FFFFFF] flex items-center justify-center shrink-0 transition-all">
                <ArrowIcon size={13} aria-hidden="true" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('feast')}
              className="w-full py-2.5 px-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-border)] text-xs font-bold text-[var(--color-green-ink)] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Calculator size={14} aria-hidden="true" />
              <span>{isEn ? 'Open Smart Feast Calculator' : 'انتقل إلى حاسبة الولائم الذكية'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Slim Mobile Bottom Sticky Result Bar */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#3D2E20]/95 backdrop-blur border-t border-[#E7E2DB]/40 px-4 py-2.5 text-white flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 tabular-nums min-w-0">
          <span className="font-display text-lg font-extrabold text-[#E4D1AB] shrink-0">
            ~{results.liveWeight} {isEn ? 'kg' : 'كجم'}
          </span>
          {results.estimatedTotalPrice ? (
            <span className="text-[11px] text-[#E4D1AB]/85 truncate">
              {isEn
                ? `Est. ~${results.estimatedTotalPrice.toLocaleString('en-US')} SAR`
                : `القيمة ~${results.estimatedTotalPrice.toLocaleString('en-US')} ر.س`}
            </span>
          ) : (
            <span className="text-[11px] text-[#E4D1AB]/85 truncate">
              {isEn
                ? `Carcass ${results.carcassWeight} kg`
                : `الذبيحة ${results.carcassWeight} كجم`}
            </span>
          )}
        </div>
        <a
          href="#live-results"
          className="px-3.5 py-1.5 rounded-xl bg-[#C79A54] hover:bg-[#D4AA68] text-[#1A140D] text-xs font-extrabold shrink-0"
        >
          {isEn ? 'Full Result' : 'عرض النتيجة'}
        </a>
      </div>

      {/* Scientific Formula Modal (Exact Nasl Stacked Fraction + 5 Saudi Cards) */}
      {formulaModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="formula-modal-title"
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setFormulaModalOpen(false)}
        >
          <div
            className="w-full max-w-2xl rounded-3xl bg-[var(--color-surface)] border border-[var(--color-border)] p-5 sm:p-6 space-y-4 shadow-2xl text-[var(--color-ink)] max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-[var(--color-border)]">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[var(--color-cream)] border border-[var(--color-border)] text-[var(--color-green-ink)] flex items-center justify-center">
                  <BookOpen size={18} aria-hidden="true" />
                </div>
                <div>
                  <h3 id="formula-modal-title" className="font-display text-base sm:text-lg font-extrabold">
                    {isEn ? 'Certified Veterinary Equation' : 'المعادلة البيطرية المعتمدة'}
                  </h3>
                  <p className="text-[11px] text-[var(--color-muted)]">
                    Barymétrie Vétérinaire (Crévat & Schaeffer)
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label={isEn ? 'Close' : 'إغلاق'}
                onClick={() => setFormulaModalOpen(false)}
                className="w-9 h-9 rounded-xl hover:bg-[var(--color-cream)] flex items-center justify-center cursor-pointer"
              >
                <X size={17} aria-hidden="true" />
              </button>
            </div>

            {/* Visual Stacked Fraction Card */}
            <div className="bg-[var(--color-canvas)] border border-[var(--color-border)] rounded-2xl p-3.5 sm:p-4 flex flex-col md:flex-row items-center justify-between gap-3 text-center sm:text-start">
              <div>
                <span className="text-[11px] font-black text-[var(--color-gold-hover)] dark:text-[var(--color-gold)] block mb-0.5">
                  {isEn ? 'Field Tape Formula:' : 'صيغة الحساب الميداني بشريط المتر:'}
                </span>
                <span className="text-[11px] sm:text-xs text-[var(--color-muted)] leading-relaxed">
                  {isEn
                    ? 'Measurements in centimeters (cm) give an accurate live weight estimate in kilograms (kg).'
                    : 'تُقاس المسافات بالسنتمتر (cm) للحصول على تقدير دقيق للوزن بالكيلوغرام (kg).'}
                </span>
              </div>

              <div
                className="w-full md:w-auto bg-[var(--color-surface)] px-4 py-3 rounded-2xl border border-[var(--color-border)] shadow-2xs text-xs sm:text-sm text-[var(--color-ink)] flex items-center justify-center gap-2 sm:gap-3 font-bold select-none"
                dir={dir}
              >
                <span className="font-black text-[var(--color-ink)] shrink-0 whitespace-nowrap">
                  {isEn ? 'Live Weight (kg)' : 'الوزن الحي (كجم)'}
                </span>
                <span className="text-[var(--color-muted)] font-bold shrink-0">=</span>
                <div className="inline-flex flex-col items-center leading-tight shrink-0">
                  <div className="border-b-2 border-[var(--color-border)] pb-1 px-2 text-[var(--color-ink)] font-bold text-center whitespace-nowrap text-[11px] sm:text-xs">
                    <span>{isEn ? '(Chest Girth)²' : '(محيط الصدر)²'}</span>
                    <span className="mx-1 text-[var(--color-gold)]">×</span>
                    <span>{isEn ? 'Body Length' : 'طول الجسم'}</span>
                  </div>
                  <div className="pt-1 text-[var(--color-green-ink)] font-extrabold text-center text-[10.5px] sm:text-xs whitespace-nowrap">
                    {isEn ? 'Veterinary Constant (C)' : 'المعامل البيطري (C)'}
                  </div>
                </div>
              </div>
            </div>

            {/* 5 Saudi Livestock Summary Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 sm:gap-2.5">
              {FORMULA_CARDS.map((card) => (
                <div
                  key={card.nameAr}
                  className={`bg-[var(--color-surface)] rounded-xl p-2.5 sm:p-3 border border-[var(--color-border)] shadow-2xs text-center flex hover:border-[var(--color-border)]/60 transition-colors ${
                    card.isFifth
                      ? 'col-span-2 sm:col-span-1 flex-row sm:flex-col items-center justify-between'
                      : 'flex-col justify-between'
                  }`}
                >
                  <div className={card.isFifth ? 'text-start sm:text-center' : ''}>
                    <span className="text-xs font-bold text-[var(--color-ink)] block">
                      {isEn ? card.nameEn : card.nameAr}
                    </span>
                    <span className="text-[10px] text-[var(--color-muted)] block mt-0.5">
                      {isEn ? card.subEn : card.subAr}
                    </span>
                  </div>
                  <div
                    className={
                      card.isFifth
                        ? 'text-end sm:text-center'
                        : 'mt-2 pt-1.5 border-t border-[var(--color-border)]'
                    }
                  >
                    <span className="text-xs font-black text-[var(--color-green-ink)] block tabular-nums">
                      {card.constant}
                    </span>
                    <span className="text-[9.5px] text-[var(--color-muted)] block font-medium mt-0.5 tabular-nums">
                      {isEn ? `Yield: ${card.dressing}` : `تصافي: ${card.dressing}`}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-1 flex justify-end">
              <button
                type="button"
                onClick={() => setFormulaModalOpen(false)}
                className="min-h-[40px] px-5 py-2 rounded-xl bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] text-white text-xs font-bold cursor-pointer"
              >
                {isEn ? 'Close' : 'فهمت المعادلة'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Enlarged Photo Lightbox Modal (Exact Nasl Lightbox) */}
      {diagramModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="diagram-modal-title"
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setDiagramModalOpen(false)}
        >
          <div
            className="relative max-w-4xl w-full bg-[var(--color-surface)] rounded-3xl overflow-hidden shadow-2xl border border-[var(--color-border)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative w-full aspect-[16/9] bg-black">
              <PhotoMeasurementGuide spec={spec} isEn={isEn} />
            </div>
            <div className="p-4 bg-[var(--color-surface)] flex items-center justify-between gap-3">
              <div>
                <h3 id="diagram-modal-title" className="text-sm font-bold text-[var(--color-ink)]">
                  {isEn
                    ? `${spec.shortLabelEn} Measurement Guide (cm)`
                    : `مخطط قياس ${spec.shortLabelAr} بالسنتمتر`}
                </h3>
                <p className="text-xs text-[var(--color-muted)] mt-0.5">
                  {isEn
                    ? 'Place measuring tape along the dashed green arrows for chest girth and body length.'
                    : 'ضع شريط المتر عند الخط الأخضر المنقط لقياس محيط الصدر وطول الجسم.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDiagramModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-[var(--color-cream)] hover:bg-[var(--color-cream-hover)] text-[var(--color-ink)] font-bold text-xs flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <X size={15} aria-hidden="true" />
                <span>{isEn ? 'Close' : 'إغلاق'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

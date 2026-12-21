export function normalizeSaudiPhoneDigits(raw: string): string {
  const western = String(raw || '')
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
  const digits = western.replace(/\D+/g, '');
  if (digits.startsWith('00966') && digits.length === 14) {
    return `0${digits.slice(5)}`;
  }
  if (digits.startsWith('966') && digits.length === 12) {
    return `0${digits.slice(3)}`;
  }
  if (digits.startsWith('5') && digits.length === 9) {
    return `0${digits}`;
  }
  return digits;
}

export function isValidSaudiMobile(raw: string): boolean {
  const norm = normalizeSaudiPhoneDigits(raw);
  return /^05[0-9]{8}$/.test(norm);
}

export const SAUDI_REGIONS_13 = [
  'الرياض',
  'مكة المكرمة',
  'المدينة المنورة',
  'القصيم',
  'المنطقة الشرقية',
  'عسير',
  'تبوك',
  'حائل',
  'الحدود الشمالية',
  'جازان',
  'نجران',
  'الباحة',
  'الجوف',
] as const;

export const SERVICE_PARTNER_TYPES = [
  'نقل مواشي مجهز بين المناطق',
  'فحص وتحصين بيطري ميداني',
  'توريد أعلاف وشعير وبرسيم',
  'ذبح وتجهيز وتوصيل للولائم',
] as const;

export function computeSeasonalPriceSeries(
  baseAvgPrice: number
): Array<{ month: string; priceSar: number }> {
  const arabicMonths = [
    'يناير',
    'فبراير',
    'مارس',
    'أبريل',
    'مايو',
    'يونيو',
    'يوليو',
    'أغسطس',
    'سبتمبر',
    'أكتوبر',
    'نوفمبر',
    'ديسمبر',
  ];
  // Seasonal multipliers peaking around Ramadan / Eid Al-Fitr / Eid Al-Adha
  const multipliers = [0.95, 0.97, 1.03, 1.06, 1.12, 1.16, 1.04, 0.96, 0.95, 0.98, 1.01, 1.03];
  const safeBase = Math.max(1, Number(baseAvgPrice) || 1500);

  return arabicMonths.map((month, idx) => {
    const raw = safeBase * (multipliers[idx] ?? 1);
    const priceSar = safeBase < 100 ? Number(raw.toFixed(1)) : Math.round(raw / 5) * 5;
    return { month, priceSar };
  });
}

export type FeastOccasion = 'family' | 'aqeeqah' | 'wedding' | 'banquet';
export type FeastAnimal = 'sheep' | 'goat';

export const FEAST_OCCASION_PORTIONS: Array<{
  id: FeastOccasion;
  label: string;
  labelEn: string;
  defaultPortionGrams: number;
}> = [
  { id: 'family', label: 'عزيمة عائلية / استراحة', labelEn: 'Family Gathering', defaultPortionGrams: 450 },
  { id: 'aqeeqah', label: 'وليمة عقيقة / تمايم', labelEn: 'Aqeeqah Celebration', defaultPortionGrams: 500 },
  { id: 'wedding', label: 'مناسبة زواج / كبرى', labelEn: 'Wedding / Large Banquet', defaultPortionGrams: 550 },
  { id: 'banquet', label: 'ضيافة رسمية ومجالس', labelEn: 'Official Majlis Banquet', defaultPortionGrams: 600 },
];

export const FEAST_PORTION_OPTIONS: Array<{ grams: number; label: string; labelEn: string }> = [
  { grams: 400, label: '400 جم صافي / ضيف (تقديم اقتصادي)', labelEn: '400g net / guest' },
  { grams: 450, label: '450 جم صافي / ضيف (معتدل)', labelEn: '450g net / guest' },
  { grams: 500, label: '500 جم صافي / ضيف (كرم الضيافة)', labelEn: '500g net / guest (Standard)' },
  { grams: 550, label: '550 جم صافي / ضيف (وليمة فاخرة)', labelEn: '550g net / guest (Generous)' },
  { grams: 600, label: '600 جم صافي / ضيف (ضيافة كبرى)', labelEn: '600g net / guest (Royal)' },
];

export const FEAST_ANIMAL_SPECS: Record<
  FeastAnimal,
  {
    categoryId: string;
    label: string;
    labelEn: string;
    recommendedBreedNote: string;
    weightsKg: number[];
    yieldRatio: number;
    defaultWeightKg: number;
    defaultPriceSar: number;
  }
> = {
  sheep: {
    categoryId: 'cat_sheep',
    label: 'خروف (نعيمي / حري / نجدي)',
    labelEn: 'Sheep (Naimi / Harri / Najdi)',
    recommendedBreedNote: 'الأنسب للضيافة السعودية: الهرفي والجذع النعيمي أو الحري بعمر 5 إلى 8 أشهر.',
    weightsKg: [36, 44, 48, 56],
    yieldRatio: 0.48,
    defaultWeightKg: 48,
    defaultPriceSar: 1750,
  },
  goat: {
    categoryId: 'cat_goats',
    label: 'تيس عارضي / بلدي',
    labelEn: 'Goat (Ardhi / Baladi)',
    recommendedBreedNote: 'الأنسب للولائم الخفيفة والمندي: تيس عارضي أو بلدي بعمر 5 إلى 9 أشهر.',
    weightsKg: [24, 30, 34, 40],
    yieldRatio: 0.45,
    defaultWeightKg: 34,
    defaultPriceSar: 1350,
  },
};

export function calculateFeastEstimate(input: {
  guests: number;
  occasion: FeastOccasion;
  portionGrams: number;
  animalType: FeastAnimal;
  weightKg: number;
  headPriceSar: number;
  includeSpare: boolean;
}) {
  const guests = Math.max(1, Math.trunc(input.guests || 1));
  const spec = FEAST_ANIMAL_SPECS[input.animalType] || FEAST_ANIMAL_SPECS.sheep;
  const portionGrams = Math.max(250, Number(input.portionGrams) || 500);
  const weightKg = Math.max(15, Number(input.weightKg) || spec.defaultWeightKg);
  const headPriceSar = Math.max(100, Number(input.headPriceSar) || spec.defaultPriceSar);

  const meatKg = Math.round(((guests * portionGrams) / 1000) * 10) / 10;
  const netMeatPerHeadKg = Math.max(8, weightKg * spec.yieldRatio);
  const baseHeads = Math.max(1, Math.ceil(meatKg / netMeatPerHeadKg));
  const spareHeads = input.includeSpare ? 1 : 0;
  const totalHeads = baseHeads + spareHeads;
  const riceKg = Math.max(2, Math.ceil(guests * 0.25));
  const totalCostSar = Math.round(totalHeads * headPriceSar);
  const costPerGuestSar = Math.round(totalCostSar / guests);

  return {
    guests,
    baseHeads,
    spareHeads,
    totalHeads,
    meatKg,
    netMeatPerHeadKg: Math.round(netMeatPerHeadKg * 10) / 10,
    riceKg,
    totalCostSar,
    costPerGuestSar,
    recommendedLiveWeightKg: Math.round(totalHeads * weightKg),
    isLargeFeast: guests > 1500,
  };
}

export type FeedHerdSpecies = 'sheep' | 'goat';
export type FeedProgramGoal = 'maintenance' | 'fattening' | 'lactating';

export const FEED_PROGRAM_PROFILES: Record<
  FeedHerdSpecies,
  Record<
    FeedProgramGoal,
    {
      labelAr: string;
      labelEn: string;
      grainKgPerDay: number;
      forageKgPerDay: number;
    }
  >
> = {
  sheep: {
    maintenance: { labelAr: 'تربية / حفظ وزن', labelEn: 'Maintenance', grainKgPerDay: 0.55, forageKgPerDay: 0.9 },
    fattening: { labelAr: 'تسمين وتجهيز للذبح', labelEn: 'Fattening', grainKgPerDay: 0.95, forageKgPerDay: 0.75 },
    lactating: { labelAr: 'دفيع ومولّدات', labelEn: 'Pregnant & Lactating', grainKgPerDay: 0.85, forageKgPerDay: 1.15 },
  },
  goat: {
    maintenance: { labelAr: 'تربية / حفظ وزن', labelEn: 'Maintenance', grainKgPerDay: 0.45, forageKgPerDay: 0.8 },
    fattening: { labelAr: 'تسمين جفار / تيوس', labelEn: 'Fattening', grainKgPerDay: 0.8, forageKgPerDay: 0.7 },
    lactating: { labelAr: 'مواليد وحلوب', labelEn: 'Lactating & Dairy', grainKgPerDay: 0.75, forageKgPerDay: 1.05 },
  },
};

export function calculateHerdFeedEstimate(input: {
  species: FeedHerdSpecies;
  goal: FeedProgramGoal;
  headCount: number;
  days: number;
  barleySackPriceSar: number;
  alfalfaBalePriceSar: number;
}) {
  const headCount = Math.max(1, Math.trunc(input.headCount || 1));
  const days = Math.max(1, Math.trunc(input.days || 1));
  const profile = FEED_PROGRAM_PROFILES[input.species]?.[input.goal] || FEED_PROGRAM_PROFILES.sheep.fattening;

  const totalGrainKg = Math.round(headCount * days * profile.grainKgPerDay);
  const totalForageKg = Math.round(headCount * days * profile.forageKgPerDay);
  const barleySacksNeeded = Math.ceil(totalGrainKg / 50);
  const alfalfaBalesNeeded = Math.ceil(totalForageKg / 18);

  const barleyCostSar = Math.round(barleySacksNeeded * Math.max(1, input.barleySackPriceSar || 68));
  const alfalfaCostSar = Math.round(alfalfaBalesNeeded * Math.max(1, input.alfalfaBalePriceSar || 28));
  const mineralsAndWaterCostSar = Math.round(headCount * days * 0.15);
  const totalCostSar = barleyCostSar + alfalfaCostSar + mineralsAndWaterCostSar;
  const costPerHeadPerDaySar = Math.round((totalCostSar / (headCount * days)) * 100) / 100;
  const costPerHeadPerMonthSar = Math.round(costPerHeadPerDaySar * 30);

  return {
    headCount,
    days,
    totalGrainKg,
    totalForageKg,
    barleySacksNeeded,
    alfalfaBalesNeeded,
    barleyCostSar,
    alfalfaCostSar,
    mineralsAndWaterCostSar,
    totalCostSar,
    costPerHeadPerDaySar,
    costPerHeadPerMonthSar,
  };
}

export type TransportVehicleType = 'pickup' | 'medium_truck' | 'heavy_trailer';

export const TRANSPORT_VEHICLE_SPECS: Record<
  TransportVehicleType,
  {
    labelAr: string;
    labelEn: string;
    capacityHeads: number;
    baseDispatchSar: number;
    baseFeeSar: number;
    perKmSar: number;
  }
> = {
  pickup: {
    labelAr: 'وانيت / دينا صغيرة (حتى 12 رأس)',
    labelEn: 'Pickup / Small Carrier (up to 12)',
    capacityHeads: 12,
    baseDispatchSar: 140,
    baseFeeSar: 140,
    perKmSar: 2.1,
  },
  medium_truck: {
    labelAr: 'دينا مجهزة 4م (حتى 45 رأس)',
    labelEn: 'Equipped Medium Truck (up to 45)',
    capacityHeads: 45,
    baseDispatchSar: 260,
    baseFeeSar: 260,
    perKmSar: 2.8,
  },
  heavy_trailer: {
    labelAr: 'تريلا / شاحنة طابقين (حتى 180 رأس)',
    labelEn: 'Double-Deck Livestock Trailer (up to 180)',
    capacityHeads: 180,
    baseDispatchSar: 520,
    baseFeeSar: 520,
    perKmSar: 4.2,
  },
};

export function calculateTransportEstimate(input: {
  distanceKm: number;
  headCount: number;
  vehicleType: TransportVehicleType;
  includeVetCare: boolean;
  includeFeedWaterStop: boolean;
}) {
  const distanceKm = Math.max(10, Math.round(input.distanceKm || 100));
  const headCount = Math.max(1, Math.trunc(input.headCount || 1));
  const spec = TRANSPORT_VEHICLE_SPECS[input.vehicleType] || TRANSPORT_VEHICLE_SPECS.medium_truck;

  const recommendedVehicle: TransportVehicleType =
    headCount <= 12 ? 'pickup' : headCount <= 45 ? 'medium_truck' : 'heavy_trailer';

  const tripsNeeded = Math.max(1, Math.ceil(headCount / spec.capacityHeads));
  const baseDispatchSar = Math.round(spec.baseDispatchSar * tripsNeeded);
  const distanceChargeSar = Math.round(distanceKm * spec.perKmSar * tripsNeeded);
  const baseAndDistanceSar = baseDispatchSar + distanceChargeSar;
  const vetCareFeeSar = input.includeVetCare ? Math.round(80 + headCount * 4) : 0;
  const feedWaterFeeSar =
    input.includeFeedWaterStop && distanceKm >= 150 ? Math.round(50 + headCount * 2.5) : 0;
  const careAddonsSar = vetCareFeeSar + feedWaterFeeSar;
  const totalEstimatedSar = baseAndDistanceSar + careAddonsSar;
  const perHeadSar = Math.round((totalEstimatedSar / headCount) * 10) / 10;
  const estimatedHours = Math.max(0.5, Math.round((distanceKm / 85) * 10) / 10);

  return {
    distanceKm,
    headCount,
    tripsNeeded,
    recommendedVehicle,
    baseDispatchSar,
    distanceChargeSar,
    careAddonsSar,
    baseAndDistanceSar,
    vetCareFeeSar,
    feedWaterFeeSar,
    totalEstimatedSar,
    perHeadSar,
    estimatedHours,
  };
}

export interface PricingPlanItem {
  id: 'free' | 'featured' | 'merchant';
  title: string;
  subtitle: string;
  badge?: string;
  monthlyPrice: number;
  annualPrice: number;
  highlighted?: boolean;
  features: string[];
  ctaLabel: string;
}

export function getPricingPlans(lang: 'ar' | 'en' = 'ar'): PricingPlanItem[] {
  const isEn = lang === 'en';
  return [
    {
      id: 'free',
      title: isEn ? 'Aseel Plan (Free)' : 'باقة أصيل (المجانية)',
      subtitle: isEn
        ? 'Essential publishing for individual breeders and buyers across Saudi Arabia'
        : 'النشر الأساسي والتواصل المباشر للمربين والمشترين في كافة مناطق المملكة',
      monthlyPrice: 0,
      annualPrice: 0,
      features: isEn
        ? [
            'Standard listings with up to 8 photos & video',
            'Instant chat & structured price offers',
            'Launch promo exemption on early sales',
          ]
        : [
            'نشر الإعلانات القياسية مع 8 صور وفيديو',
            'محادثات فورية وعروض سوم مباشرة',
            'إعفاء ترويجي للمبيعات الأولى وفق سياسة الإطلاق',
          ],
      ctaLabel: isEn ? 'Post a Listing Free' : 'أضف إعلانك مجاناً',
    },
    {
      id: 'featured',
      title: isEn ? 'Breeder Pro' : 'باقة مربي برو',
      subtitle: isEn
        ? 'Priority placement and verification tools for active livestock sellers'
        : 'أولوية الظهور والتمييز وإحصائيات الأداء للمربين النشطين',
      badge: isEn ? 'Most Popular' : 'الأكثر طلباً',
      monthlyPrice: 99,
      annualPrice: 79,
      highlighted: true,
      features: isEn
        ? [
            'Priority listing review & approval',
            'Verified breeder badge & advanced analytics',
            'Monthly featured boost credit',
          ]
        : [
            'أولوية في مراجعة واعتماد الإعلانات',
            'شارة مربي موثق وتقارير أداء وتحليلات متقدمة',
            'رصيد إعلان مميز شهري لرفع المشاهدات',
          ],
      ctaLabel: isEn ? 'Explore Featured Plans' : 'استكشف باقة التمييز',
    },
    {
      id: 'merchant',
      title: isEn ? 'Enterprise Herds' : 'باقة المراحات الكبرى',
      subtitle: isEn
        ? 'Tailored scale, bulk herd management, and dedicated settlement tools'
        : 'إدارة شاملة للقطعان الكبيرة والمراحات متعددة الفروع',
      monthlyPrice: 299,
      annualPrice: 239,
      features: isEn
        ? [
            'Unlimited herd listings & dedicated support',
            'Multi-operator farm sales workflow',
            'Priority commission & settlement reports',
          ]
        : [
            'إدارة غير محدودة للقطعان والمزادات الخاصة',
            'حسابات متعددة لفريق المبيعات والمزرعة',
            'دعم مخصص وربط تقارير المبيعات والعمولات',
          ],
      ctaLabel: isEn ? 'View Enterprise Benefits' : 'عرض مزايا المراحات',
    },
  ];
}

import type { Language } from './i18n';

const BREED_EN_MAP: Record<string, string> = {
  نعيمي: 'Naimi Sheep',
  نجدي: 'Najdi Sheep',
  حري: 'Harri Sheep',
  عارضي: 'Ardhi Goat',
  سواكني: 'Sawakni Sheep',
  رفيدي: 'Rafidi Sheep',
  شامي: 'Shami Goat',
  حبصي: 'Habsi Goat',
  تيس: 'Buck Goat',
  مغاتير: 'Maghateer Camel',
  مجاهيم: 'Majaheem Camel',
  وضح: 'Wadh Camel',
  حمر: 'Homor Camel',
  شعل: 'Shoal Camel',
  صفر: 'Sofr Camel',
  هولشتاين: 'Holstein Cattle',
  بلدي: 'Local Breed',
};

const BREED_ORIGIN_EN_MAP: Record<string, string> = {
  'نجد والشمال': 'Najd & Northern Region',
  'نجد ووسط المملكة': 'Najd & Central KSA',
  'الحجاز والمنطقة الغربية': 'Hijaz & Western Region',
  'منطقة عسير والجنوب': 'Asir & Southern Region',
  'وسط وشمال المملكة': 'Central & Northern KSA',
  'المملكة العربية السعودية': 'Kingdom of Saudi Arabia',
};

const CATEGORY_EN_MAP: Record<string, string> = {
  الأغنام: 'Sheep',
  الضأن: 'Sheep',
  الماعز: 'Goats',
  الإبل: 'Camels',
  الأبقار: 'Cattle',
  'فحول للإنتاج': 'Breeding Rams',
  ذبائح: 'Slaughter & Feasts',
  تربية: 'Herd Breeding',
  'للعرض والصنف': 'Show & Pedigree',
  'خيل وطيور': 'Horses & Poultry',
};

const CATEGORY_DESC_EN_MAP: Record<string, string> = {
  'عروض الأغنام بأنواعها في المملكة': 'Sheep listings across Saudi regions',
  'عروض الماعز بأنواعها في المملكة': 'Goat listings across Saudi regions',
  'عروض الإبل والنوق والحيران في المملكة': 'Camel listings across Saudi regions',
  'عروض الأبقار والعجول في المملكة': 'Cattle and calf listings across Saudi regions',
  'عروض الفحول والسلالات المتميزة للإنتاج': 'Breeding sires and purebred stock',
};

const REGION_EN_MAP: Record<string, string> = {
  الرياض: 'Riyadh',
  'منطقة الرياض': 'Riyadh Region',
  'مكة المكرمة': 'Makkah',
  'منطقة مكة المكرمة': 'Makkah Region',
  'المدينة المنورة': 'Madinah',
  'منطقة المدينة المنورة': 'Madinah Region',
  القصيم: 'Qassim',
  'منطقة القصيم': 'Qassim Region',
  الشرقية: 'Eastern Province',
  'المنطقة الشرقية': 'Eastern Province',
  عسير: 'Asir',
  'منطقة عسير': 'Asir Region',
  تبوك: 'Tabuk',
  'منطقة تبوك': 'Tabuk Region',
  حائل: 'Hail',
  'منطقة حائل': 'Hail Region',
  'الحدود الشمالية': 'Northern Borders',
  جازان: 'Jazan',
  'منطقة جازان': 'Jazan Region',
  نجران: 'Najran',
  'منطقة نجران': 'Najran Region',
  الباحة: 'Al-Baha',
  'منطقة الباحة': 'Al-Baha Region',
  الجوف: 'Al-Jouf',
  'منطقة الجوف': 'Al-Jouf Region',
};

const CITY_EN_MAP: Record<string, string> = {
  الرياض: 'Riyadh',
  الخرج: 'Al-Kharj',
  المجمعة: 'Al-Majmaah',
  الدوادمي: 'Al-Dawadmi',
  الزلفي: 'Al-Zulfi',
  شقراء: 'Shaqra',
  بريدة: 'Buraydah',
  عنيزة: 'Unaizah',
  الرس: 'Al-Rass',
  مكة: 'Makkah',
  'مكة المكرمة': 'Makkah',
  جدة: 'Jeddah',
  الطائف: 'Taif',
  'المدينة المنورة': 'Madinah',
  ينبع: 'Yanbu',
  الدمام: 'Dammam',
  الخبر: 'Khobar',
  الأحساء: 'Al-Ahsa',
  حفرالباطن: 'Hafar Al-Batin',
  'حفر الباطن': 'Hafar Al-Batin',
  الجبيل: 'Jubail',
  أبها: 'Abha',
  'خميس مشيط': 'Khamis Mushait',
  بيشة: 'Bisha',
  تبوك: 'Tabuk',
  حائل: 'Hail',
  عرعر: 'Arar',
  رفحاء: 'Rafha',
  سكاكا: 'Sakaka',
  نجران: 'Najran',
  الباحة: 'Al-Baha',
  جازان: 'Jazan',
};

const SPECIALTY_EN_MAP: Record<string, string> = {
  'تربية الأغنام النعيمية والنجدية': 'Naimi & Najdi Sheep Breeder',
  'تربية وإنتاج الأغنام الحرية': 'Harri Sheep Breeder',
  'فحول الإنتاج والسلالات الأصيلة': 'Pedigree Sires & Breeding Stock',
  'ماعز عارضي ومشاريع تربية': 'Ardhi Goats & Herd Breeding',
  'تجارة الإبل والمواشي': 'Camels & Livestock Trader',
  'مواشي للذبائح والولائم': 'Feast & Slaughter Livestock',
};

export function trBreedName(name: string | undefined | null, lang: Language): string {
  const val = (name || '').trim();
  if (!val) return lang === 'en' ? 'Breed' : 'سلالة';
  if (lang !== 'en') return val;
  for (const [ar, en] of Object.entries(BREED_EN_MAP)) {
    if (val === ar || val.includes(ar)) return en;
  }
  return val;
}

export function trBreedOrigin(origin: string | undefined | null, lang: Language): string {
  const val = (origin || '').trim();
  if (!val) return '';
  if (lang !== 'en') return val;
  return BREED_ORIGIN_EN_MAP[val] || val;
}

export function trCategoryName(name: string | undefined | null, lang: Language): string {
  const val = (name || '').trim();
  if (!val) return lang === 'en' ? 'Livestock' : 'المواشي';
  if (lang !== 'en') return val;
  return CATEGORY_EN_MAP[val] || val;
}

export function trCategoryDesc(desc: string | undefined | null, lang: Language): string {
  const val = (desc || '').trim();
  if (!val) return '';
  if (lang !== 'en') return val;
  return CATEGORY_DESC_EN_MAP[val] || val;
}

export function trRegionName(name: string | undefined | null, lang: Language): string {
  const val = (name || '').trim();
  if (!val) return '';
  if (lang !== 'en') return val;
  return REGION_EN_MAP[val] || val;
}

export function trCityName(city: string | undefined | null, lang: Language): string {
  const val = (city || '').trim();
  if (!val) return '';
  if (lang !== 'en') return val;
  return CITY_EN_MAP[val] || val;
}

export function trSellerSpecialty(specialty: string | undefined | null, lang: Language): string {
  const val = (specialty || '').trim();
  if (!val) return '';
  if (lang !== 'en') return val;
  return SPECIALTY_EN_MAP[val] || val;
}

export function trUnitString(unit: string | undefined | null, lang: Language): string {
  const val = (unit || '').trim();
  if (!val || lang !== 'en') return val;
  return val
    .replace(/رأس/g, 'head')
    .replace(/رؤوس/g, 'heads')
    .replace(/ذبيحة/g, 'head')
    .replace(/كجم/g, 'kg')
    .replace(/أشهر/g, 'months')
    .replace(/شهر/g, 'month')
    .replace(/سنة/g, 'year')
    .replace(/سنوات/g, 'years');
}

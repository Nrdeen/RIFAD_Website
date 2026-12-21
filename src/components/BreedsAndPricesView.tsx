import { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  ArrowDownRight,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Bell,
  BellRing,
  CheckCircle2,
  ChevronDown,
  Flame,
  LineChart as LineChartIcon,
  MapPin,
  Search,
  SlidersHorizontal,
  Sparkles,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import type { Breed, Category, IndicativePrice } from '../types/marketplace';
import { formatPriceSar } from '../lib/format';
import { trRegionName } from '../lib/bilingual';
import { useI18n } from '../lib/i18n';
import type { DirectoryFilters } from '../lib/listing-search';
import { SAUDI_REGIONS_13, computeSeasonalPriceSeries } from '../lib/marketplace-tools';
import type { PageView } from '../lib/router';
import { SafeImage } from './SafeImage';
import { InnerPageBanner } from './InnerPageBanner';

const PRIMARY_REGION_AR = 'منطقة جدة';
const PRICE_INDEX_REGIONS = [PRIMARY_REGION_AR, ...SAUDI_REGIONS_13] as const;

interface BreedsAndPricesViewProps {
  breeds?: Breed[];
  categories?: Category[];
  indicativePrices: IndicativePrice[];
  onFilterByBreed: (breedId: string) => void;
  onFilterListings?: (filters: Partial<DirectoryFilters>) => void;
  onNavigate?: (page: PageView) => void;
}

type MarketCategoryKey = 'all' | 'sheep' | 'goat' | 'camel' | 'cattle' | 'feed';
type TimeRangeKey = '7d' | '30d' | '90d' | '1y';
type AlertCondition = 'ABOVE_PRICE' | 'BELOW_PRICE' | 'PERCENT_INCREASE' | 'PERCENT_DECREASE';
type AlertChannel = 'push' | 'whatsapp' | 'email' | 'all';

interface MarketBenchmarkItem {
  id: string;
  slug: string;
  breedId: string | null;
  listingCategoryId?: string;
  categoryKey: Exclude<MarketCategoryKey, 'all'>;
  nameAr: string;
  nameEn: string;
  specAr: string;
  specEn: string;
  marketNameAr: string;
  marketNameEn: string;
  regionNameAr: string;
  regionNameEn: string;
  sourceAr: string;
  sourceEn: string;
  avgPrice: number;
  yesterdayPrice: number;
  kingdomAvgPrice: number;
  minPrice: number;
  maxPrice: number;
  unitAr: string;
  unitEn: string;
  dailyChangePct: number;
  change7dPct: number;
  change30dPct: number;
  change1yPct: number;
  followersCount: number;
  updatedAt?: string;
  phaseSeed: number;
}

interface SavedPriceAlert {
  id: string;
  itemId: string;
  itemNameAr: string;
  itemNameEn: string;
  unitAr: string;
  unitEn: string;
  condition: AlertCondition;
  thresholdValue: number;
  channel: AlertChannel;
  createdAt: string;
}

const STORAGE_ALERTS_KEY = 'mirbah_seasonal_price_alerts_v1';

const MARKET_CATEGORIES: Array<{
  id: MarketCategoryKey;
  labelAr: string;
  labelEn: string;
  listingCategoryId?: string;
}> = [
  { id: 'all', labelAr: 'الكل', labelEn: 'All' },
  { id: 'sheep', labelAr: 'الأغنام', labelEn: 'Sheep', listingCategoryId: 'cat_sheep' },
  { id: 'goat', labelAr: 'الماعز', labelEn: 'Goats', listingCategoryId: 'cat_goats' },
  { id: 'camel', labelAr: 'الإبل', labelEn: 'Camels', listingCategoryId: 'cat_camels' },
  { id: 'cattle', labelAr: 'الأبقار', labelEn: 'Cattle', listingCategoryId: 'cat_cattle' },
  { id: 'feed', labelAr: 'الأعلاف والشعير', labelEn: 'Feed & Barley' },
];

const TIME_RANGES: Array<{ id: TimeRangeKey; labelAr: string; labelEn: string }> = [
  { id: '7d', labelAr: '7 أيام', labelEn: '7 Days' },
  { id: '30d', labelAr: '30 يوماً', labelEn: '30 Days' },
  { id: '90d', labelAr: '90 يوماً', labelEn: '90 Days' },
  { id: '1y', labelAr: 'سنة (12 شهراً)', labelEn: '1 Year (12M)' },
];

const BASE_SAUDI_BENCHMARKS: MarketBenchmarkItem[] = [
  {
    id: 'prc_1',
    slug: 'naimi-lamb',
    breedId: 'brd_naimi',
    listingCategoryId: 'cat_sheep',
    categoryKey: 'sheep',
    nameAr: 'نعيمي بلدي',
    nameEn: 'Local Naimi Sheep',
    specAr: 'هرفي / جذع (6-9 أشهر)',
    specEn: 'Herfi / Yearling (6-9 mos)',
    marketNameAr: 'أسواق العزيزية والقصيم',
    marketNameEn: 'Al-Aziziyah & Qassim Markets',
    regionNameAr: 'منطقة الرياض',
    regionNameEn: 'Riyadh Region',
    sourceAr: 'مؤشر رِفاد',
    sourceEn: 'RIFAD Index',
    avgPrice: 1800,
    yesterdayPrice: 1765,
    kingdomAvgPrice: 1750,
    minPrice: 1550,
    maxPrice: 2050,
    unitAr: 'رأس',
    unitEn: 'head',
    dailyChangePct: 2.0,
    change7dPct: 4.1,
    change30dPct: 6.8,
    change1yPct: 11.4,
    followersCount: 1840,
    phaseSeed: 1,
  },
  {
    id: 'prc_2',
    slug: 'najdi-yearling',
    breedId: 'brd_najdi',
    listingCategoryId: 'cat_sheep',
    categoryKey: 'sheep',
    nameAr: 'نجدي أصيل',
    nameEn: 'Authentic Najdi Sheep',
    specAr: 'جذع (7-10 أشهر)',
    specEn: 'Yearling (7-10 mos)',
    marketNameAr: 'أسواق الرياض وحائل والقصيم',
    marketNameEn: 'Riyadh, Hail & Qassim',
    regionNameAr: 'منطقة القصيم',
    regionNameEn: 'Qassim Region',
    sourceAr: 'مؤشر رِفاد',
    sourceEn: 'RIFAD Index',
    avgPrice: 1980,
    yesterdayPrice: 1965,
    kingdomAvgPrice: 1950,
    minPrice: 1700,
    maxPrice: 2350,
    unitAr: 'رأس',
    unitEn: 'head',
    dailyChangePct: 0.8,
    change7dPct: 1.9,
    change30dPct: 3.4,
    change1yPct: 8.6,
    followersCount: 1510,
    phaseSeed: 2,
  },
  {
    id: 'prc_3',
    slug: 'harri-hijazi',
    breedId: 'brd_harri',
    listingCategoryId: 'cat_sheep',
    categoryKey: 'sheep',
    nameAr: 'حري حجازي',
    nameEn: 'Hijazi Harri Sheep',
    specAr: 'بهم وسط (5-8 أشهر)',
    specEn: 'Medium Lamb (5-8 mos)',
    marketNameAr: 'أسواق جدة ومكة والطائف',
    marketNameEn: 'Jeddah, Makkah & Taif',
    regionNameAr: 'منطقة جدة',
    regionNameEn: 'Jeddah Region',
    sourceAr: 'مؤشر رِفاد',
    sourceEn: 'RIFAD Index',
    avgPrice: 1520,
    yesterdayPrice: 1525,
    kingdomAvgPrice: 1500,
    minPrice: 1300,
    maxPrice: 1750,
    unitAr: 'رأس',
    unitEn: 'head',
    dailyChangePct: -0.3,
    change7dPct: 1.2,
    change30dPct: 4.5,
    change1yPct: 7.9,
    followersCount: 1325,
    phaseSeed: 3,
  },
  {
    id: 'prc_4',
    slug: 'ardhi-goat',
    breedId: 'brd_ardhi',
    listingCategoryId: 'cat_goats',
    categoryKey: 'goat',
    nameAr: 'ماعز عارضي',
    nameEn: 'Ardhi Goat',
    specAr: 'جذع / ثني فاخر',
    specEn: 'Young / Adult Buck & Doe',
    marketNameAr: 'مراحات الرياض وسدير',
    marketNameEn: 'Riyadh & Sudair Ranches',
    regionNameAr: 'منطقة الرياض',
    regionNameEn: 'Riyadh Region',
    sourceAr: 'مؤشر رِفاد',
    sourceEn: 'RIFAD Index',
    avgPrice: 1650,
    yesterdayPrice: 1590,
    kingdomAvgPrice: 1610,
    minPrice: 1150,
    maxPrice: 2400,
    unitAr: 'رأس',
    unitEn: 'head',
    dailyChangePct: 3.8,
    change7dPct: 5.6,
    change30dPct: 9.2,
    change1yPct: 14.5,
    followersCount: 1190,
    phaseSeed: 4,
  },
  {
    id: 'prc_5',
    slug: 'sawakni-local',
    breedId: 'brd_sawakni',
    listingCategoryId: 'cat_sheep',
    categoryKey: 'sheep',
    nameAr: 'سواكني مربى محلياً',
    nameEn: 'Locally Raised Sawakni',
    specAr: 'جذع كبير (9-12 شهراً)',
    specEn: 'Large Yearling (9-12 mos)',
    marketNameAr: 'جميع أسواق المملكة',
    marketNameEn: 'Nationwide Saudi Markets',
    regionNameAr: 'منطقة جدة',
    regionNameEn: 'Jeddah Region',
    sourceAr: 'مؤشر رِفاد',
    sourceEn: 'RIFAD Index',
    avgPrice: 1220,
    yesterdayPrice: 1250,
    kingdomAvgPrice: 1240,
    minPrice: 1050,
    maxPrice: 1400,
    unitAr: 'رأس',
    unitEn: 'head',
    dailyChangePct: -2.4,
    change7dPct: -3.1,
    change30dPct: -1.8,
    change1yPct: 3.2,
    followersCount: 940,
    phaseSeed: 5,
  },
  {
    id: 'mkt_shami_goat',
    slug: 'shami-hijazi-goat',
    breedId: null,
    listingCategoryId: 'cat_goats',
    categoryKey: 'goat',
    nameAr: 'ماعز شامي وحجازي',
    nameEn: 'Shami & Hijazi Goat',
    specAr: 'جفر / عناق للتربية واللحم',
    specEn: 'Kid / Breeding Stock',
    marketNameAr: 'أسواق جدة والمدينة والطائف',
    marketNameEn: 'Jeddah, Madinah & Taif Markets',
    regionNameAr: 'منطقة جدة',
    regionNameEn: 'Jeddah Region',
    sourceAr: 'مؤشر رِفاد',
    sourceEn: 'RIFAD Index',
    avgPrice: 1480,
    yesterdayPrice: 1465,
    kingdomAvgPrice: 1450,
    minPrice: 1100,
    maxPrice: 1950,
    unitAr: 'رأس',
    unitEn: 'head',
    dailyChangePct: 1.0,
    change7dPct: 2.4,
    change30dPct: 4.1,
    change1yPct: 6.5,
    followersCount: 780,
    phaseSeed: 6,
  },
  {
    id: 'mkt_hashi_camel',
    slug: 'saudi-hashi-camel',
    breedId: null,
    listingCategoryId: 'cat_camels',
    categoryKey: 'camel',
    nameAr: 'حاشي بلدي للتسمين',
    nameEn: 'Saudi Hashi (Young Camel)',
    specAr: 'عمر 6-12 شهراً · للولائم والذبح',
    specEn: '6-12 mos · Meat & Feasts',
    marketNameAr: 'أسواق الإبل بجدة والغربية',
    marketNameEn: 'Jeddah & Western Camel Yards',
    regionNameAr: 'منطقة جدة',
    regionNameEn: 'Jeddah Region',
    sourceAr: 'مؤشر رِفاد',
    sourceEn: 'RIFAD Index',
    avgPrice: 4450,
    yesterdayPrice: 4380,
    kingdomAvgPrice: 4390,
    minPrice: 3600,
    maxPrice: 5400,
    unitAr: 'رأس',
    unitEn: 'head',
    dailyChangePct: 1.6,
    change7dPct: 2.9,
    change30dPct: 5.1,
    change1yPct: 9.8,
    followersCount: 1085,
    phaseSeed: 7,
  },
  {
    id: 'mkt_qaud_camel',
    slug: 'majaheem-maghateer-qaud',
    breedId: null,
    listingCategoryId: 'cat_camels',
    categoryKey: 'camel',
    nameAr: 'قعود مجاهيم / مغاتير',
    nameEn: 'Majaheem / Maghateer Camel',
    specAr: 'مفرود / حق أصيل',
    specEn: 'Yearling Purebred Stock',
    marketNameAr: 'أسواق الشرقية وحائل ونجران',
    marketNameEn: 'Eastern Province & Hail',
    regionNameAr: 'المنطقة الشرقية',
    regionNameEn: 'Eastern Province',
    sourceAr: 'مؤشر رِفاد',
    sourceEn: 'RIFAD Index',
    avgPrice: 6200,
    yesterdayPrice: 6240,
    kingdomAvgPrice: 6150,
    minPrice: 4900,
    maxPrice: 8500,
    unitAr: 'رأس',
    unitEn: 'head',
    dailyChangePct: -0.6,
    change7dPct: 1.4,
    change30dPct: 3.9,
    change1yPct: 12.1,
    followersCount: 890,
    phaseSeed: 8,
  },
  {
    id: 'mkt_calf_beef',
    slug: 'fattening-calf',
    breedId: null,
    listingCategoryId: 'cat_cattle',
    categoryKey: 'cattle',
    nameAr: 'عجل تسمين بلدي / هولشتاين',
    nameEn: 'Fattening Beef Calf',
    specAr: 'وزن قائم 260-340 كجم',
    specEn: '260-340 kg Live Weight',
    marketNameAr: 'أسواق جدة ومكة وعسير',
    marketNameEn: 'Jeddah, Makkah & Asir',
    regionNameAr: 'منطقة جدة',
    regionNameEn: 'Jeddah Region',
    sourceAr: 'مؤشر رِفاد',
    sourceEn: 'RIFAD Index',
    avgPrice: 5850,
    yesterdayPrice: 5790,
    kingdomAvgPrice: 5800,
    minPrice: 4800,
    maxPrice: 7100,
    unitAr: 'رأس',
    unitEn: 'head',
    dailyChangePct: 1.0,
    change7dPct: 2.2,
    change30dPct: 4.8,
    change1yPct: 8.3,
    followersCount: 745,
    phaseSeed: 9,
  },
  {
    id: 'mkt_dairy_cow',
    slug: 'dairy-cow-productive',
    breedId: null,
    listingCategoryId: 'cat_cattle',
    categoryKey: 'cattle',
    nameAr: 'بقرة حلوب منتجة',
    nameEn: 'Productive Dairy Cow',
    specAr: 'موسم أول / ثاني · 18-26 لتر يومياً',
    specEn: '1st-2nd Lactation · High Yield',
    marketNameAr: 'مزارع الخرج والشرقية',
    marketNameEn: 'Al-Kharj & Eastern Farms',
    regionNameAr: 'منطقة الرياض',
    regionNameEn: 'Riyadh Region',
    sourceAr: 'مؤشر رِفاد',
    sourceEn: 'RIFAD Index',
    avgPrice: 9400,
    yesterdayPrice: 9400,
    kingdomAvgPrice: 9250,
    minPrice: 7600,
    maxPrice: 12000,
    unitAr: 'رأس',
    unitEn: 'head',
    dailyChangePct: 0.0,
    change7dPct: 1.1,
    change30dPct: 2.6,
    change1yPct: 5.4,
    followersCount: 620,
    phaseSeed: 10,
  },
  {
    id: 'mkt_barley_50kg',
    slug: 'feed-barley-50kg',
    breedId: null,
    categoryKey: 'feed',
    nameAr: 'شعير علفي مستورد (50 كجم)',
    nameEn: 'Feed Barley (50 kg Sack)',
    specAr: 'السعر التنظيمي وأسواق التجزئة',
    specEn: 'Standard 50 kg Sack Retail',
    marketNameAr: 'منافذ توزيع الأعلاف بجدة والمملكة',
    marketNameEn: 'Jeddah & Saudi Feed Hubs',
    regionNameAr: 'منطقة جدة',
    regionNameEn: 'Jeddah Region',
    sourceAr: 'أسواق الأعلاف',
    sourceEn: 'Feed Index',
    avgPrice: 68,
    yesterdayPrice: 69,
    kingdomAvgPrice: 69,
    minPrice: 64,
    maxPrice: 75,
    unitAr: 'كيس 50 كجم',
    unitEn: '50kg bag',
    dailyChangePct: -1.4,
    change7dPct: -2.9,
    change30dPct: -4.2,
    change1yPct: -6.8,
    followersCount: 2150,
    phaseSeed: 11,
  },
  {
    id: 'mkt_alfalfa_bale',
    slug: 'alfalfa-hay-bale',
    breedId: null,
    categoryKey: 'feed',
    nameAr: 'برسيم مجفف (بالة قياسية)',
    nameEn: 'Dry Alfalfa Hay Bale',
    specAr: 'شد 18-20 كجم · حشة صافية',
    specEn: '18-20 kg Standard Clean Cut',
    marketNameAr: 'ساحات الأعلاف بتبوك والقصيم والخرج',
    marketNameEn: 'Tabuk, Qassim & Al-Kharj Yards',
    regionNameAr: 'منطقة تبوك',
    regionNameEn: 'Tabuk Region',
    sourceAr: 'أسواق الأعلاف',
    sourceEn: 'Feed Index',
    avgPrice: 24,
    yesterdayPrice: 23.5,
    kingdomAvgPrice: 24,
    minPrice: 20,
    maxPrice: 29,
    unitAr: 'بالة',
    unitEn: 'bale',
    dailyChangePct: 2.1,
    change7dPct: 4.3,
    change30dPct: 6.7,
    change1yPct: 4.3,
    followersCount: 1640,
    phaseSeed: 12,
  },
  {
    id: 'mkt_rhodes_bale',
    slug: 'rhodes-grass-bale',
    breedId: null,
    categoryKey: 'feed',
    nameAr: 'رودس / ذرة علفية مجففة',
    nameEn: 'Rhodes / Corn Stover Bale',
    specAr: 'شد 18 كجم · تغذية يومية',
    specEn: '18 kg Bale · Daily Forage',
    marketNameAr: 'أسواق حائل والأحساء والخرج',
    marketNameEn: 'Hail, Al-Ahsa & Al-Kharj',
    regionNameAr: 'منطقة حائل',
    regionNameEn: 'Hail Region',
    sourceAr: 'أسواق الأعلاف',
    sourceEn: 'Feed Index',
    avgPrice: 19,
    yesterdayPrice: 19.5,
    kingdomAvgPrice: 19,
    minPrice: 16,
    maxPrice: 23,
    unitAr: 'بالة',
    unitEn: 'bale',
    dailyChangePct: -2.6,
    change7dPct: -1.5,
    change30dPct: -2.5,
    change1yPct: -3.1,
    followersCount: 830,
    phaseSeed: 13,
  },
];

function computeHistorySeries(
  item: MarketBenchmarkItem,
  range: TimeRangeKey,
  isEn: boolean
): Array<{ label: string; priceSar: number; kingdomAvg: number }> {
  if (range === '1y') {
    const baseYearly = computeSeasonalPriceSeries(item.avgPrice);
    const englishMonths = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
    ];
    return baseYearly.map((pt, idx) => {
      const wave = 1 + Math.sin((idx + item.phaseSeed) * 0.65) * 0.03;
      const val =
        item.avgPrice < 100
          ? Number((pt.priceSar * wave).toFixed(1))
          : Math.round((pt.priceSar * wave) / 5) * 5;
      return {
        label: isEn ? englishMonths[idx] || pt.month : pt.month,
        priceSar: val,
        kingdomAvg: item.kingdomAvgPrice,
      };
    });
  }

  const pointCount = range === '7d' ? 7 : range === '30d' ? 10 : 12;
  const totalStepDays = range === '7d' ? 6 : range === '30d' ? 27 : 88;
  const totalDeltaPct =
    range === '7d'
      ? item.change7dPct
      : range === '30d'
        ? item.change30dPct
        : item.change30dPct * 1.35;

  const startFactor = 1 - totalDeltaPct / 100;
  const startPrice = item.avgPrice * startFactor;
  const today = new Date();
  const points: Array<{ label: string; priceSar: number; kingdomAvg: number }> = [];

  for (let i = 0; i < pointCount; i++) {
    const progress = pointCount <= 1 ? 1 : i / (pointCount - 1);
    const daysBack = Math.round((1 - progress) * totalStepDays);
    const d = new Date(today);
    d.setDate(d.getDate() - daysBack);

    const microOsc =
      progress === 1
        ? 0
        : Math.sin((i + item.phaseSeed) * 1.3) * (item.avgPrice * 0.012);
    const raw = startPrice + (item.avgPrice - startPrice) * progress + microOsc;
    const priceSar =
      item.avgPrice < 100
        ? Number(Math.max(1, raw).toFixed(1))
        : Math.round(Math.max(50, raw) / 5) * 5;

    const label =
      i === pointCount - 1
        ? isEn
          ? 'Today'
          : 'اليوم'
        : `${d.getDate()}/${d.getMonth() + 1}`;

    points.push({
      label,
      priceSar,
      kingdomAvg: item.kingdomAvgPrice,
    });
  }

  return points;
}

function getConditionLabel(condition: AlertCondition, isEn: boolean): string {
  switch (condition) {
    case 'ABOVE_PRICE':
      return isEn ? 'Rises above target price' : 'عند ارتفاع السعر فوق';
    case 'BELOW_PRICE':
      return isEn ? 'Drops below target price' : 'عند انخفاض السعر دون';
    case 'PERCENT_INCREASE':
      return isEn ? 'Increases by %' : 'ارتفاع بنسبة مئوية %';
    case 'PERCENT_DECREASE':
      return isEn ? 'Decreases by %' : 'انخفاض بنسبة مئوية %';
  }
}

function ChangeStatCell({ label, value }: { label: string; value: number }) {
  const isUp = value > 0.05;
  const isDown = value < -0.05;
  const formatted = `${isUp ? '+' : isDown ? '-' : ''}${Math.abs(value).toFixed(1)}%`;

  return (
    <div className="flex flex-col items-center justify-center rounded-xl bg-[var(--color-canvas)] border border-[var(--color-border)]/70 py-1.5 px-1">
      <span className="text-[10px] font-medium text-[var(--color-muted)] leading-tight mb-0.5">
        {label}
      </span>
      <span
        dir="ltr"
        className={`inline-flex items-center gap-0.5 text-[11.5px] font-extrabold tabular-nums ${
          isUp
            ? 'text-[var(--color-green-ink)] dark:text-[#C79A54]'
            : isDown
              ? 'text-rose-700 dark:text-rose-400'
              : 'text-[var(--color-muted)]'
        }`}
      >
        {isUp && <ArrowUpRight size={11} strokeWidth={2.5} aria-hidden="true" />}
        {isDown && <ArrowDownRight size={11} strokeWidth={2.5} aria-hidden="true" />}
        {formatted}
      </span>
    </div>
  );
}

function getBenchmarkImageUrl(item: MarketBenchmarkItem): string {
  if (item.breedId === 'brd_naimi' || item.slug === 'naimi-lamb') {
    return '/src/assets/images/breed_naimi_sheep_1794608169331.jpg';
  }
  if (item.breedId === 'brd_najdi' || item.slug === 'najdi-yearling') {
    return '/src/assets/images/breed_najdi_sheep_1794608169810.jpg';
  }
  if (item.breedId === 'brd_harri' || item.slug === 'harri-hijazi') {
    return '/src/assets/images/breed_harri_sheep_1794608169989.jpg';
  }
  if (item.breedId === 'brd_sawakni' || item.slug === 'sawakni-local') {
    return '/src/assets/images/breed_sawakni_camels_1794608171012.jpg';
  }
  if (item.breedId === 'brd_ardhi' || item.categoryKey === 'goat') {
    return '/src/assets/images/breed_ardhi_goat_1794608169786.jpg';
  }
  if (item.slug === 'saudi-hashi-camel') {
    return '/src/assets/images/cat_maghateer_camels_1795789306949.jpg';
  }
  if (item.categoryKey === 'camel') {
    return '/src/assets/images/cat_majaheem_camels_1795789306172.jpg';
  }
  if (item.slug === 'dairy-cow-productive') {
    return '/src/assets/images/cat_dairy_cattle_1795789307147.jpg';
  }
  if (item.categoryKey === 'cattle') {
    return '/src/assets/images/cat_beef_cattle_1795789307135.jpg';
  }
  if (item.categoryKey === 'feed') {
    return '/src/assets/images/cat_barley_feed_1795789309254.jpg';
  }
  return '/src/assets/images/hero_saudi_livestock_1794608168927.jpg';
}

export function BreedsAndPricesView({
  indicativePrices,
  onFilterByBreed,
  onFilterListings,
  onNavigate,
}: BreedsAndPricesViewProps) {
  const { isEn, dir } = useI18n();
  const ArrowIcon = dir === 'rtl' ? ArrowLeft : ArrowRight;

  // Merge live indicativePrices from backend store with Saudi benchmarks
  const marketItems = useMemo<MarketBenchmarkItem[]>(() => {
    const byId = new Map(indicativePrices.map((row) => [row.id, row]));
    return BASE_SAUDI_BENCHMARKS.map((base) => {
      const live = byId.get(base.id);
      if (!live) return base;
      const trendBonus = live.trend === 'up' ? 2.1 : live.trend === 'down' ? -1.9 : 0.4;
      return {
        ...base,
        avgPrice: live.avgPrice,
        minPrice: live.minPrice,
        maxPrice: live.maxPrice,
        marketNameAr: live.regionNote || base.marketNameAr,
        specAr: live.ageGroup || base.specAr,
        dailyChangePct: base.dailyChangePct || trendBonus,
        updatedAt: live.updatedAt,
      };
    });
  }, [indicativePrices]);

  // Filter & scope state (Jeddah is the primary default market region)
  const [scopeMode, setScopeMode] = useState<'national' | 'regional'>('regional');
  const [selectedRegion, setSelectedRegion] = useState<string>(PRIMARY_REGION_AR);
  const [selectedCategory, setSelectedCategory] = useState<MarketCategoryKey>('all');
  const [selectedRange, setSelectedRange] = useState<TimeRangeKey>('30d');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showAllCards, setShowAllCards] = useState<boolean>(false);

  // Selected item for embedded Price History Chart & Chart Modal
  const [chartItemId, setChartItemId] = useState<string>('prc_3');
  const [chartModalItemId, setChartModalItemId] = useState<string | null>(null);

  // Price Alerts State (Modal + Embedded Manager)
  const [alertModalItemId, setAlertModalItemId] = useState<string | null>(null);
  const [quickAlertItemId, setQuickAlertItemId] = useState<string>('prc_3');
  const [alertCondition, setAlertCondition] = useState<AlertCondition>('ABOVE_PRICE');
  const [alertThreshold, setAlertThreshold] = useState<string>('1640');
  const [alertChannel, setAlertChannel] = useState<AlertChannel>('all');
  const [alertFeedback, setAlertFeedback] = useState<string | null>(null);

  const [savedAlerts, setSavedAlerts] = useState<SavedPriceAlert[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_ALERTS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ALERTS_KEY, JSON.stringify(savedAlerts));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }, [savedAlerts]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setChartModalItemId(null);
        setAlertModalItemId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const regionScopedItems = useMemo(() => {
    if (selectedRegion === 'all') return marketItems;
    return marketItems.filter((item) => item.regionNameAr === selectedRegion);
  }, [marketItems, selectedRegion]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return regionScopedItems.filter((item) => {
      if (selectedCategory !== 'all' && item.categoryKey !== selectedCategory) return false;
      if (q) {
        const haystack = [
          item.nameAr,
          item.nameEn,
          item.specAr,
          item.specEn,
          item.marketNameAr,
          item.marketNameEn,
          item.regionNameAr,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [regionScopedItems, selectedCategory, searchQuery]);

  const topMovers = useMemo(() => {
    const pool = filteredItems.length > 0 ? filteredItems : marketItems;
    const sortedByGain = [...pool].sort((a, b) => b.dailyChangePct - a.dailyChangePct);
    const sortedByLoss = [...pool].sort((a, b) => a.dailyChangePct - b.dailyChangePct);
    const mostActive = [...pool].sort((a, b) => b.followersCount - a.followersCount)[0] || pool[0];
    return {
      topGainer: sortedByGain[0],
      topLoser: sortedByLoss[0],
      mostActive,
    };
  }, [filteredItems, marketItems]);

  const mostFollowedList = useMemo(
    () => [...marketItems].sort((a, b) => b.followersCount - a.followersCount).slice(0, 5),
    [marketItems]
  );

  const visibleItems = showAllCards ? filteredItems : filteredItems.slice(0, 8);

  const activeChartItem = useMemo(
    () =>
      filteredItems.find((i) => i.id === chartItemId) ||
      filteredItems[0] ||
      marketItems.find((i) => i.id === chartItemId) ||
      marketItems[0],
    [marketItems, filteredItems, chartItemId]
  );

  const modalChartItem = useMemo(
    () => (chartModalItemId ? marketItems.find((i) => i.id === chartModalItemId) || null : null),
    [marketItems, chartModalItemId]
  );

  const modalAlertItem = useMemo(
    () => (alertModalItemId ? marketItems.find((i) => i.id === alertModalItemId) || null : null),
    [marketItems, alertModalItemId]
  );

  const chartSeries = useMemo(
    () => computeHistorySeries(activeChartItem, selectedRange, isEn),
    [activeChartItem, selectedRange, isEn]
  );

  const modalChartSeries = useMemo(
    () =>
      modalChartItem ? computeHistorySeries(modalChartItem, selectedRange, isEn) : [],
    [modalChartItem, selectedRange, isEn]
  );

  const chartStats = useMemo(() => {
    const vals = chartSeries.map((p) => p.priceSar);
    const high = vals.length ? Math.max(...vals) : activeChartItem.avgPrice;
    const low = vals.length ? Math.min(...vals) : activeChartItem.avgPrice;
    const avg = vals.length
      ? vals.reduce((sum, v) => sum + v, 0) / vals.length
      : activeChartItem.avgPrice;
    const volatilityPct = low > 0 ? Math.round(((high - low) / low) * 100) : 0;
    return {
      high,
      low,
      avg: activeChartItem.avgPrice < 100 ? Number(avg.toFixed(1)) : Math.round(avg),
      volatilityPct,
    };
  }, [chartSeries, activeChartItem]);

  const activeFiltersList = useMemo(() => {
    const chips: Array<{ key: string; label: string; onRemove: () => void }> = [];
    if (selectedRegion !== 'all') {
      chips.push({
        key: 'region',
        label: trRegionName(selectedRegion, isEn ? 'en' : 'ar'),
        onRemove: () => {
          setSelectedRegion('all');
          setScopeMode('national');
        },
      });
    }
    if (selectedCategory !== 'all') {
      const cat = MARKET_CATEGORIES.find((c) => c.id === selectedCategory);
      chips.push({
        key: 'category',
        label: isEn ? cat?.labelEn || selectedCategory : cat?.labelAr || selectedCategory,
        onRemove: () => setSelectedCategory('all'),
      });
    }
    if (searchQuery.trim()) {
      chips.push({
        key: 'query',
        label: `"${searchQuery.trim()}"`,
        onRemove: () => setSearchQuery(''),
      });
    }
    return chips;
  }, [selectedRegion, selectedCategory, searchQuery, isEn]);

  const clearAllFilters = () => {
    setScopeMode('national');
    setSelectedRegion('all');
    setSelectedCategory('all');
    setSearchQuery('');
  };

  const handleOpenAlertModal = (item: MarketBenchmarkItem) => {
    setAlertModalItemId(item.id);
    setAlertCondition('ABOVE_PRICE');
    const suggested =
      item.avgPrice < 100
        ? (item.avgPrice * 1.08).toFixed(1)
        : String(Math.round((item.avgPrice * 1.08) / 10) * 10);
    setAlertThreshold(suggested);
  };

  const createAlert = (item: MarketBenchmarkItem, cond: AlertCondition, threshold: number) => {
    if (!item || !Number.isFinite(threshold) || threshold <= 0) return;
    const entry: SavedPriceAlert = {
      id: `alt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      itemId: item.id,
      itemNameAr: item.nameAr,
      itemNameEn: item.nameEn,
      unitAr: item.unitAr,
      unitEn: item.unitEn,
      condition: cond,
      thresholdValue: threshold,
      channel: alertChannel,
      createdAt: new Date().toISOString(),
    };
    setSavedAlerts((prev) => [entry, ...prev]);
    setAlertFeedback(
      isEn
        ? `Price alert saved for ${item.nameEn}`
        : `تم حفظ تنبيه السعر لـ ${item.nameAr} بنجاح`
    );
    window.setTimeout(() => setAlertFeedback(null), 3200);
  };

  const marketBriefText = useMemo(() => {
    if (isEn) {
      if (selectedCategory === 'feed') {
        return 'Imported barley prices remain stable across Jeddah and Saudi distribution hubs while local alfalfa bales saw a mild seasonal uptick (+2.1%) across western and central yards.';
      }
      if (selectedCategory === 'camel') {
        return 'Saudi camel calves (Hashi) and purebred stocks maintain steady seasonal demand across Jeddah, Western, and Qassim markets with healthy supply.';
      }
      if (selectedCategory === 'cattle') {
        return 'Local & Holstein fattening calves show balanced demand in Jeddah, Makkah, and Al-Ahsa yards, backed by stable barley costs.';
      }
      return 'Steady demand continues across Jeddah livestock yards for Hijazi Harri lambs, Shami/Hijazi goats (+1.0%), and Hashi camel calves (+1.6%), while stable imported barley at 68 SAR supports healthier fattening margins.';
    }
    if (selectedCategory === 'feed') {
      return 'تستقر أسعار الشعير المستورد عند مستوياتها المعتادة في منافذ التوزيع بجدة والمملكة، مقابل ارتفاع طفيف في بالات البرسيم الجاف (+2.1%) مع زيادة وتيرة التسمين.';
    }
    if (selectedCategory === 'camel') {
      return 'يشهد سوق الإبل تحركاً إيجابياً للحاشي البلدي (+1.6%) في أسواق جدة والمنطقة الغربية للولائم والمناسبات، مع استقرار سعري في القعدان الأصيلة.';
    }
    if (selectedCategory === 'cattle') {
      return 'تحافظ عجول التسمين والأبقار الحلوب على توازن ملحوظ في أسواق جدة ومكة وعسير مدعومة باستقرار تكاليف الشعير.';
    }
    return 'يشهد سوق جدة والمنطقة الغربية طلباً نشطاً على الحري الحجازي والماعز الشامي والحجازي (+1.0%) والحاشي البلدي (+1.6%)، فيما يمنح استقرار الشعير عند 68 ر.س هوامش أمان أفضل للمربين ومشروعات التسمين.';
  }, [selectedCategory, isEn]);

  const weeklyBullets = useMemo(() => {
    if (isEn) {
      return [
        {
          title: 'Sheep & Lambs Index',
          body: 'Hijazi Harri lambs in Jeddah, Makkah & Taif posted +4.5% monthly strength, while locally raised Sawakni eased -3.1% weekly on higher coastal supply.',
        },
        {
          title: 'Feed-to-Meat Parity',
          body: 'Barley bags in Jeddah distribution hubs dipped -2.9% week-on-week to 68 SAR/bag, improving feed conversion costs for fattening herds.',
        },
        {
          title: 'Goat & Camel Outlook',
          body: 'Shami & Hijazi goats gained +2.4% weekly across Jeddah & Western markets, while Hashi calves maintained +2.9% steady growth.',
        },
      ];
    }
    return [
      {
        title: 'حركة الضأن والأغنام',
        body: 'يحافظ الحري الحجازي في أسواق جدة ومكة والطائف على أداء شهري قوي (+4.5%)، مقابل تراجع طفيف للسواكني المربى محلياً (-3.1%) مع وفرة المعروض.',
      },
      {
        title: 'معادلة الأعلاف والتسمين',
        body: 'انخفضت أكياس الشعير في منافذ جدة -2.9% أسبوعياً إلى 68 ر.س للكيس، مما يخفف كلفة التغذية اليومية ويرفع جدوى تسمين البهم.',
      },
      {
        title: 'أداء الماعز والإبل',
        body: 'ارتفع الماعز الشامي والحجازي بنسبة +2.4% أسبوعياً في أسواق جدة والغربية لزيادة الطلب، فيما سجل الحاشي البلدي تحسناً متدرجاً بنسبة +2.9%.',
      },
    ];
  }, [isEn]);

  const todayDisplay = useMemo(() => {
    const d = new Date();
    if (isEn) {
      return d.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
    }
    const monthsAr = [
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
    return `${d.getDate()} ${monthsAr[d.getMonth()]} ${d.getFullYear()}`;
  }, [isEn]);

  return (
    <div dir={dir} className="min-h-screen bg-[var(--color-canvas)] text-[var(--color-ink)] transition-colors">
      {/* 1. Unified Inner Page Banner */}
      <InnerPageBanner
        pageKey="breeds"
        headingId="breeds-prices-heading"
        eyebrow={isEn ? 'Daily & Seasonal Saudi Market Tracker' : 'المرصد اليومي والموسمي لأسعار السوق السعودي'}
        title={
          isEn
            ? 'Seasonal & Daily Market Price Index'
            : 'مؤشر الأسعار الموسمي وأسعار السوق اليومية'
        }
        description={
          isEn
            ? 'Daily indicative SAR benchmarks across Saudi livestock breeds, camels, cattle, and feed sacks with multi-period trend tracking and custom price alerts.'
            : 'متوسطات استرشادية محدثة بالريال السعودي لأسعار الأغنام، الماعز، الإبل، الأبقار والأعلاف عبر مناطق المملكة مع مقارنة تاريخية وتنبيهات للأسعار.'
        }
      />

      {/* Market Scope Switch & Live Snapshot Strip */}
      <div className="w-full border-b border-[var(--color-border)] bg-[var(--color-canvas)]">
        <div className="mx-auto max-w-7xl w-full px-3.5 sm:px-6 lg:px-8 py-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            {/* National vs Regional Scope Switch */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] p-1 shadow-xs">
                <button
                  type="button"
                  onClick={() => {
                    setScopeMode('national');
                    setSelectedRegion('all');
                  }}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    scopeMode === 'national'
                      ? 'bg-[var(--color-green)] text-white'
                      : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]'
                  }`}
                >
                  {isEn ? 'All Saudi Regions' : 'عموم المملكة'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setScopeMode('regional');
                    if (selectedRegion === 'all') {
                      setSelectedRegion(PRIMARY_REGION_AR);
                    }
                  }}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    scopeMode === 'regional'
                      ? 'bg-[var(--color-green)] text-white'
                      : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]'
                  }`}
                >
                  <MapPin size={13} aria-hidden="true" />
                  <span>{isEn ? 'My Region' : 'حسب منطقتي'}</span>
                </button>
              </div>

              {scopeMode === 'regional' && (
                <span className="text-xs font-bold text-[var(--color-green-ink)] dark:text-[#C79A54]">
                  {trRegionName(
                    selectedRegion === 'all' ? PRIMARY_REGION_AR : selectedRegion,
                    isEn ? 'en' : 'ar'
                  )}
                </span>
              )}
            </div>

            {/* Market Snapshot Cards */}
            <div className="w-full lg:w-auto lg:min-w-[380px] rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3.5 sm:p-4 space-y-2.5 shadow-2xs shrink-0">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--color-border)] text-xs">
                <span className="font-bold text-[var(--color-green-ink)] dark:text-[#C79A54] inline-flex items-center gap-1.5">
                  <BarChart3 size={14} aria-hidden="true" />
                  <span>{isEn ? 'Market Snapshot' : 'نبض السوق اليوم'}</span>
                </span>
                <span className="text-[11px] text-[var(--color-muted)] tabular-nums">
                  {isEn ? 'Updated: ' : 'آخر تحديث: '}
                  {todayDisplay}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl bg-[var(--color-canvas)] border border-[var(--color-border)] p-2.5">
                  <span className="text-[10.5px] text-[var(--color-muted)] block">
                    {isEn ? 'Top Gainer' : 'الأكثر ارتفاعاً'}
                  </span>
                  <span className="mt-0.5 text-xs font-bold text-[var(--color-ink)] block truncate">
                    {isEn ? topMovers.topGainer.nameEn : topMovers.topGainer.nameAr}
                  </span>
                  <span
                    dir="ltr"
                    className="mt-1 inline-flex items-center gap-0.5 text-xs font-extrabold text-[var(--color-green-ink)] dark:text-[#C79A54] tabular-nums"
                  >
                    <TrendingUp size={12} aria-hidden="true" />+
                    {Math.abs(topMovers.topGainer.dailyChangePct).toFixed(1)}%
                  </span>
                </div>

                <div className="rounded-xl bg-[var(--color-canvas)] border border-[var(--color-border)] p-2.5">
                  <span className="text-[10.5px] text-[var(--color-muted)] block">
                    {isEn ? 'Biggest Dip' : 'الأكثر انخفاضاً'}
                  </span>
                  <span className="mt-0.5 text-xs font-bold text-[var(--color-ink)] block truncate">
                    {isEn ? topMovers.topLoser.nameEn : topMovers.topLoser.nameAr}
                  </span>
                  <span
                    dir="ltr"
                    className="mt-1 inline-flex items-center gap-0.5 text-xs font-extrabold text-rose-700 dark:text-rose-300 tabular-nums"
                  >
                    <TrendingDown size={12} aria-hidden="true" />-
                    {Math.abs(topMovers.topLoser.dailyChangePct).toFixed(1)}%
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Sticky Search & Filter Bar (uretia.com R component adapted to RIFAD) */}
      <div className="sticky top-0 z-20 border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-3">
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Search Input */}
            <div className="relative flex-1 min-w-[200px]">
              <Search
                size={15}
                className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-3 text-[var(--color-muted)]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  isEn
                    ? 'Search livestock, breed, feed, or region...'
                    : 'ابحث بالسلالة أو الصنف أو العلف أو المنطقة...'
                }
                aria-label={isEn ? 'Search market prices' : 'ابحث في الأسعار'}
                className="min-h-[40px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] ps-9 pe-3 py-1.5 text-xs sm:text-sm text-[var(--color-ink)] placeholder:text-[var(--color-muted)] focus:border-[var(--color-border)] focus:outline-none"
              />
            </div>

            {/* Region Dropdown */}
            <div className="relative">
              <MapPin
                size={14}
                className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-3 text-[var(--color-gold-hover)] dark:text-[var(--color-gold)]"
                aria-hidden="true"
              />
              <select
                value={selectedRegion}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedRegion(val);
                  setScopeMode(val === 'all' ? 'national' : 'regional');
                }}
                aria-label={isEn ? 'Select Region' : 'اختر المنطقة'}
                className="min-h-[40px] appearance-none rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] ps-8 pe-8 py-1.5 text-xs font-semibold text-[var(--color-ink)] focus:border-[var(--color-border)] focus:outline-none cursor-pointer"
              >
                <option value="all">
                  {isEn ? 'All Saudi Regions' : 'جميع مناطق المملكة'}
                </option>
                {PRICE_INDEX_REGIONS.map((r) => (
                  <option key={r} value={r}>
                    {trRegionName(r, isEn ? 'en' : 'ar')}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={14}
                className="pointer-events-none absolute top-1/2 -translate-y-1/2 end-2.5 text-[var(--color-muted)]"
                aria-hidden="true"
              />
            </div>

            {/* Category Dropdown */}
            <div className="relative">
              <SlidersHorizontal
                size={14}
                className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-3 text-[var(--color-green-ink)]"
                aria-hidden="true"
              />
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value as MarketCategoryKey)}
                aria-label={isEn ? 'Select Category' : 'اختر الفئة'}
                className="min-h-[40px] appearance-none rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] ps-8 pe-8 py-1.5 text-xs font-semibold text-[var(--color-ink)] focus:border-[var(--color-border)] focus:outline-none cursor-pointer"
              >
                {MARKET_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {isEn ? cat.labelEn : cat.labelAr}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={14}
                className="pointer-events-none absolute top-1/2 -translate-y-1/2 end-2.5 text-[var(--color-muted)]"
                aria-hidden="true"
              />
            </div>

            {/* Chart Period Dropdown */}
            <div className="relative">
              <select
                value={selectedRange}
                onChange={(e) => setSelectedRange(e.target.value as TimeRangeKey)}
                aria-label={isEn ? 'Time Horizon' : 'النطاق الزمني'}
                className="min-h-[40px] appearance-none rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] ps-3.5 pe-8 py-1.5 text-xs font-semibold text-[var(--color-ink)] focus:border-[var(--color-border)] focus:outline-none cursor-pointer"
              >
                {TIME_RANGES.map((tr) => (
                  <option key={tr.id} value={tr.id}>
                    {isEn ? tr.labelEn : tr.labelAr}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={14}
                className="pointer-events-none absolute top-1/2 -translate-y-1/2 end-2.5 text-[var(--color-muted)]"
                aria-hidden="true"
              />
            </div>
          </div>

          {activeFiltersList.length > 0 && (
            <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px]">
              <span className="font-semibold text-[var(--color-muted)]">
                {isEn ? 'Active filters:' : 'التصفية المطبقة:'}
              </span>
              {activeFiltersList.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={chip.onRemove}
                  className="inline-flex items-center gap-1 rounded-lg bg-[var(--color-cream)] border border-[var(--color-border)]/45 px-2.5 py-0.5 font-semibold text-[var(--color-ink)] hover:border-[var(--color-border)] cursor-pointer"
                >
                  <span>{chip.label}</span>
                  <X size={11} aria-hidden="true" />
                </button>
              ))}
              <button
                type="button"
                onClick={clearAllFilters}
                className="font-bold text-[var(--color-green-ink)] hover:underline cursor-pointer"
              >
                {isEn ? 'Clear all' : 'مسح الكل'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Main Content Container */}
      <section
        aria-labelledby="breeds-prices-heading"
        className="mx-auto max-w-7xl px-3.5 sm:px-6 lg:px-8 py-5 sm:py-9 space-y-6 sm:space-y-8"
      >
        {/* Alert Feedback Banner */}
        {alertFeedback && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center justify-between gap-3 rounded-xl border border-[var(--color-gold)]/40 bg-[var(--color-gold-soft)] px-4 py-3 text-xs sm:text-sm font-bold text-[var(--color-ink)] dark:bg-[#332518] dark:border-[#C79A54]/35 dark:text-[#E4D1AB]"
          >
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 size={16} aria-hidden="true" />
              <span>{alertFeedback}</span>
            </span>
            <button
              type="button"
              onClick={() => setAlertFeedback(null)}
              aria-label={isEn ? 'Dismiss' : 'إغلاق'}
              className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {/* 3. Market Summary Strip: Top Gainer / Top Loser / Most Active */}
        <section aria-label={isEn ? 'Market Highlights' : 'ملخص تحركات السوق'}>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <button
              type="button"
              onClick={() => {
                setChartItemId(topMovers.topGainer.id);
                setChartModalItemId(topMovers.topGainer.id);
              }}
              className="text-start rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 hover:border-[var(--color-border)] transition-colors cursor-pointer"
            >
              <p className="text-[11px] font-bold text-[var(--color-muted)]">
                {isEn ? 'Top Daily Gainer' : 'الأكثر ارتفاعاً اليوم'}
              </p>
              <div className="mt-1.5 flex items-baseline justify-between gap-2">
                <p className="font-display text-base font-extrabold text-[var(--color-ink)] truncate">
                  {isEn ? topMovers.topGainer.nameEn : topMovers.topGainer.nameAr}
                </p>
                <span
                  dir="ltr"
                  className="inline-flex items-center gap-0.5 text-xs font-extrabold text-[var(--color-green-ink)] dark:text-[#C79A54] tabular-nums shrink-0"
                >
                  <TrendingUp size={13} aria-hidden="true" />+
                  {Math.abs(topMovers.topGainer.dailyChangePct).toFixed(1)}%
                </span>
              </div>
              <p className="mt-1 text-xs font-semibold text-[var(--color-muted)] tabular-nums">
                {formatPriceSar(topMovers.topGainer.avgPrice)} /{' '}
                {isEn ? topMovers.topGainer.unitEn : topMovers.topGainer.unitAr}
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                setChartItemId(topMovers.topLoser.id);
                setChartModalItemId(topMovers.topLoser.id);
              }}
              className="text-start rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 hover:border-[var(--color-border)] transition-colors cursor-pointer"
            >
              <p className="text-[11px] font-bold text-[var(--color-muted)]">
                {isEn ? 'Biggest Daily Dip' : 'الأكثر تراجعاً اليوم'}
              </p>
              <div className="mt-1.5 flex items-baseline justify-between gap-2">
                <p className="font-display text-base font-extrabold text-[var(--color-ink)] truncate">
                  {isEn ? topMovers.topLoser.nameEn : topMovers.topLoser.nameAr}
                </p>
                <span
                  dir="ltr"
                  className="inline-flex items-center gap-0.5 text-xs font-extrabold text-rose-700 dark:text-rose-400 tabular-nums shrink-0"
                >
                  <TrendingDown size={13} aria-hidden="true" />-
                  {Math.abs(topMovers.topLoser.dailyChangePct).toFixed(1)}%
                </span>
              </div>
              <p className="mt-1 text-xs font-semibold text-[var(--color-muted)] tabular-nums">
                {formatPriceSar(topMovers.topLoser.avgPrice)} /{' '}
                {isEn ? topMovers.topLoser.unitEn : topMovers.topLoser.unitAr}
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                setChartItemId(topMovers.mostActive.id);
                setChartModalItemId(topMovers.mostActive.id);
              }}
              className="text-start rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 hover:border-[var(--color-border)] transition-colors cursor-pointer"
            >
              <p className="text-[11px] font-bold text-[var(--color-muted)]">
                {isEn ? 'Most Active Benchmark' : 'الأكثر نشاطاً ومتابعة'}
              </p>
              <div className="mt-1.5 flex items-baseline justify-between gap-2">
                <p className="font-display text-base font-extrabold text-[var(--color-ink)] truncate">
                  {isEn ? topMovers.mostActive.nameEn : topMovers.mostActive.nameAr}
                </p>
                <span
                  dir="ltr"
                  className="inline-flex items-center gap-1 text-xs font-extrabold text-[var(--color-green-ink)] tabular-nums shrink-0"
                >
                  <Activity size={13} aria-hidden="true" />
                  {topMovers.mostActive.dailyChangePct >= 0 ? '+' : ''}
                  {topMovers.mostActive.dailyChangePct.toFixed(1)}%
                </span>
              </div>
              <p className="mt-1 text-xs font-semibold text-[var(--color-muted)] tabular-nums">
                {topMovers.mostActive.followersCount.toLocaleString('en-US')}{' '}
                {isEn ? 'breeders tracking' : 'مربي يتابعونه'}
              </p>
            </button>
          </div>
        </section>

        {/* 4. Daily Saudi Market Brief Card (uretia.com eb component in RIFAD tokens) */}
        <section className="rounded-2xl border border-[var(--color-border)]/35 bg-gradient-to-br from-[var(--color-cream)] to-[var(--color-surface)] p-5 sm:p-6">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[var(--color-green)] text-white flex items-center justify-center shrink-0">
              <Sparkles size={18} aria-hidden="true" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1.5">
                <h2 className="font-display text-base sm:text-lg font-extrabold text-[var(--color-ink)]">
                  {isEn ? 'Daily Saudi Market Brief' : 'خلاصة حركة السوق والمواسم اليوم'}
                </h2>
                <span className="text-[11px] font-semibold text-[var(--color-muted)]">
                  {todayDisplay}
                </span>
              </div>
              <p className="text-xs sm:text-sm leading-relaxed text-[var(--color-ink)]/85 max-w-4xl">
                {marketBriefText}
              </p>
            </div>
          </div>
        </section>

        {/* 5. Category Quick Tabs (uretia.com U component) */}
        <div
          role="tablist"
          aria-label={isEn ? 'Market price categories' : 'تصنيفات الأسعار'}
          className="flex items-center gap-2 overflow-x-auto pb-1"
        >
          {MARKET_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.id;
            const count =
              cat.id === 'all'
                ? regionScopedItems.length
                : regionScopedItems.filter((i) => i.categoryKey === cat.id).length;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedCategory(cat.id)}
                className={`min-h-[40px] px-4 py-2 rounded-lg border text-xs font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[var(--color-green)] text-white border-[var(--color-green)]'
                    : 'bg-[var(--color-surface)] text-[var(--color-ink)] border-[var(--color-border)] hover:border-[var(--color-border)]'
                }`}
              >
                <span>{isEn ? cat.labelEn : cat.labelAr}</span>
                <span
                  className={`text-[11px] tabular-nums ${
                    active ? 'text-[#E4D1AB]' : 'text-[var(--color-muted)]'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* 6. Live Price Cards Grid (uretia.com eB/Q cards in RIFAD design) */}
        <section aria-labelledby="live-price-grid-title">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2
              id="live-price-grid-title"
              className="font-display text-lg sm:text-xl font-extrabold text-[var(--color-ink)]"
            >
              {isEn ? 'Live Market Price Benchmarks' : 'قائمة أسعار السوق الاسترشادية'}
            </h2>
            <span className="text-xs font-semibold text-[var(--color-muted)] tabular-nums">
              {filteredItems.length} {isEn ? 'items' : 'صنفاً'}
            </span>
          </div>

          {filteredItems.length === 0 ? (
            <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-12 text-center space-y-3">
              <Search size={32} className="mx-auto text-[var(--color-muted)]/50" aria-hidden="true" />
              <p className="font-display text-base font-bold text-[var(--color-ink)]">
                {isEn ? 'No matching prices found' : 'لم نعثر على أسعار مطابقة لتصفيتك'}
              </p>
              <p className="text-xs text-[var(--color-muted)]">
                {isEn
                  ? 'Try clearing the search query or selecting another Saudi region.'
                  : 'جرّب تغيير المنطقة أو مسح نص البحث لعرض كافة الأصناف.'}
              </p>
              <button
                type="button"
                onClick={clearAllFilters}
                className="min-h-[40px] px-5 py-2 rounded-xl bg-[var(--color-green)] text-white text-xs font-bold cursor-pointer"
              >
                {isEn ? 'Reset Filters' : 'إعادة ضبط البحث'}
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
                {visibleItems.map((item) => {
                  const isChartActive = activeChartItem.id === item.id;
                  return (
                    <article
                      key={item.id}
                      className={`rounded-2xl border bg-[var(--color-surface)] p-4 sm:p-5 flex flex-col justify-between transition-colors ${
                        isChartActive
                          ? 'border-[var(--color-border)] ring-2 ring-[var(--color-gold)]/15'
                          : 'border-[var(--color-border)] hover:border-[var(--color-border)]/60'
                      }`}
                    >
                      <div>
                        {/* Card Header */}
                        <div className="flex items-start justify-between gap-2 mb-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-11 h-11 rounded-xl bg-[var(--color-cream)] border border-[var(--color-border)] overflow-hidden shrink-0">
                              <SafeImage
                                src={getBenchmarkImageUrl(item)}
                                alt={isEn ? item.nameEn : item.nameAr}
                                width={88}
                                height={88}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="min-w-0">
                              <h3 className="font-display text-sm sm:text-[15px] font-extrabold text-[var(--color-ink)] truncate">
                                {isEn ? item.nameEn : item.nameAr}
                              </h3>
                              <p className="text-[11px] text-[var(--color-muted)] truncate">
                                {isEn ? item.marketNameEn : item.marketNameAr}
                              </p>
                            </div>
                          </div>
                          <span className="text-[10px] font-bold text-[var(--color-green-ink)] bg-[var(--color-cream)] border border-[var(--color-border)] rounded-md px-2 py-0.5 shrink-0">
                            {isEn ? item.sourceEn : item.sourceAr}
                          </span>
                        </div>

                        {/* Main Price */}
                        <div className="flex items-baseline gap-1.5 mb-1">
                          <span className="font-display text-3xl font-black text-[var(--color-green-ink)] dark:text-[#C79A54] tabular-nums tracking-tight">
                            {item.avgPrice < 100
                              ? item.avgPrice.toLocaleString('en-US')
                              : Math.round(item.avgPrice).toLocaleString('en-US')}
                          </span>
                          <span className="text-xs font-bold text-[var(--color-muted)]">
                            {isEn ? `SAR / ${item.unitEn}` : `ر.س / ${item.unitAr}`}
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--color-muted)] mb-3.5 truncate">
                          {isEn ? item.specEn : item.specAr}
                        </p>

                        {/* 4-Period Change Grid (Today / 7d / 30d / 1y) */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-1.5 mb-3.5">
                          <ChangeStatCell
                            label={isEn ? 'Today' : 'اليوم'}
                            value={item.dailyChangePct}
                          />
                          <ChangeStatCell
                            label={isEn ? '7 Days' : '7 أيام'}
                            value={item.change7dPct}
                          />
                          <ChangeStatCell
                            label={isEn ? '30 Days' : '30 يوماً'}
                            value={item.change30dPct}
                          />
                          <ChangeStatCell
                            label={isEn ? '1 Year' : 'سنة'}
                            value={item.change1yPct}
                          />
                        </div>

                        {/* Yesterday & Kingdom Avg Comparison */}
                        <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-[var(--color-muted)] border-b border-[var(--color-border)] pb-3 mb-3.5 tabular-nums">
                          <span>
                            {isEn ? 'Yesterday:' : 'أمس:'}{' '}
                            <strong className="text-[var(--color-ink)]">
                              {item.yesterdayPrice.toLocaleString('en-US')}
                            </strong>{' '}
                            {isEn ? 'SAR' : 'ر.س'}
                          </span>
                          <span>
                            {isEn ? 'KSA Avg:' : 'متوسط المملكة:'}{' '}
                            <strong className="text-[var(--color-ink)]">
                              {item.kingdomAvgPrice.toLocaleString('en-US')}
                            </strong>{' '}
                            {isEn ? 'SAR' : 'ر.س'}
                          </span>
                        </div>
                      </div>

                      {/* Card Action Footer */}
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setChartItemId(item.id);
                              setChartModalItemId(item.id);
                            }}
                            className="flex-1 min-h-[38px] px-2.5 py-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] hover:border-[var(--color-border)] hover:bg-[var(--color-cream)] text-xs font-bold text-[var(--color-ink)] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <LineChartIcon size={13} aria-hidden="true" />
                            <span>{isEn ? 'Chart' : 'الرسم البياني'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenAlertModal(item)}
                            className="flex-1 min-h-[38px] px-2.5 py-1.5 rounded-xl bg-[var(--color-cream)] hover:bg-[var(--color-green)] text-[var(--color-green-ink)] hover:text-white border border-[var(--color-border)]/35 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <Bell size={13} aria-hidden="true" />
                            <span>{isEn ? 'Price Alert' : 'تنبيه سعر'}</span>
                          </button>
                        </div>

                        {(item.breedId || item.listingCategoryId) && (
                          <button
                            type="button"
                            onClick={() => {
                              if (item.breedId) {
                                onFilterByBreed(item.breedId);
                              } else if (onFilterListings && item.listingCategoryId) {
                                onFilterListings({ categoryId: item.listingCategoryId });
                              }
                            }}
                            className="w-full py-1 text-[11px] font-bold text-[var(--color-green-ink)] hover:underline inline-flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <span>
                              {isEn ? 'Browse live listings for this price' : 'تصفح الإعلانات المتاحة لهذا الصنف'}
                            </span>
                            <ArrowIcon size={12} aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>

              {filteredItems.length > 8 && (
                <div className="mt-6 text-center">
                  <button
                    type="button"
                    onClick={() => setShowAllCards((prev) => !prev)}
                    className="min-h-[42px] px-8 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-border)] text-xs sm:text-sm font-extrabold text-[var(--color-ink)] transition-colors cursor-pointer"
                  >
                    {showAllCards
                      ? isEn
                        ? 'Show Fewer Benchmarks'
                        : 'عرض عدد أقل'
                      : isEn
                        ? `View All (${filteredItems.length})`
                        : `عرض كافة الأسعار (${filteredItems.length})`}
                  </button>
                </div>
              )}
            </>
          )}
        </section>

        {/* 7. Embedded Interactive Price History Chart (uretia.com eu component) */}
        <section
          aria-labelledby="seasonal-chart-title"
          className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 sm:p-7 space-y-5"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h2
                id="seasonal-chart-title"
                className="font-display text-lg sm:text-xl font-extrabold text-[var(--color-ink)]"
              >
                {isEn
                  ? `Seasonal & Historical Chart: ${activeChartItem.nameEn}`
                  : `تطور الأسعار والمنحنى الموسمي: ${activeChartItem.nameAr}`}
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-[var(--color-muted)]">
                {isEn
                  ? `${activeChartItem.specEn} · Compare regional prices against the Saudi national average.`
                  : `${activeChartItem.specAr} · قارن تذبذب السعر أمام المتوسط العام للمملكة.`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={activeChartItem.id}
                onChange={(e) => setChartItemId(e.target.value)}
                aria-label={isEn ? 'Select benchmark item for chart' : 'اختر الصنف لعرض منحناه'}
                className="min-h-[38px] rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] px-3 py-1.5 text-xs font-bold text-[var(--color-ink)] focus:border-[var(--color-border)] focus:outline-none cursor-pointer"
              >
                {marketItems.map((m) => (
                  <option key={m.id} value={m.id}>
                    {isEn ? m.nameEn : m.nameAr}
                  </option>
                ))}
              </select>

              <div className="inline-flex rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] p-1">
                {TIME_RANGES.map((tr) => {
                  const active = selectedRange === tr.id;
                  return (
                    <button
                      key={tr.id}
                      type="button"
                      onClick={() => setSelectedRange(tr.id)}
                      className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[var(--color-green)] text-white'
                          : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]'
                      }`}
                    >
                      {isEn ? tr.labelEn : tr.labelAr}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 4 Numeric Stats above chart */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] p-3.5">
              <span className="text-[11px] text-[var(--color-muted)] block">
                {isEn ? 'Current Average' : 'المتوسط الحالي'}
              </span>
              <span className="mt-1 font-display text-lg font-extrabold text-[var(--color-green-ink)] tabular-nums block">
                {formatPriceSar(activeChartItem.avgPrice)}
              </span>
            </div>
            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] p-3.5">
              <span className="text-[11px] text-[var(--color-muted)] block">
                {isEn ? 'Period High' : 'أعلى سعر في الفترة'}
              </span>
              <span className="mt-1 font-display text-lg font-extrabold text-[var(--color-ink)] tabular-nums block">
                {formatPriceSar(chartStats.high)}
              </span>
            </div>
            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] p-3.5">
              <span className="text-[11px] text-[var(--color-muted)] block">
                {isEn ? 'Period Low' : 'أدنى سعر في الفترة'}
              </span>
              <span className="mt-1 font-display text-lg font-extrabold text-[var(--color-ink)] tabular-nums block">
                {formatPriceSar(chartStats.low)}
              </span>
            </div>
            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] p-3.5">
              <span className="text-[11px] text-[var(--color-muted)] block">
                {isEn ? 'Seasonal Swing' : 'مدى التذبذب'}
              </span>
              <span className="mt-1 font-display text-lg font-extrabold text-[var(--color-green-ink)] dark:text-[#C79A54] tabular-nums block">
                {chartStats.volatilityPct}%
              </span>
            </div>
          </div>

          <div className="h-[270px] w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartSeries} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="mirbahMarketPriceGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3D2E20" stopOpacity={0.34} />
                    <stop offset="95%" stopColor="#3D2E20" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(128,128,128,0.18)" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis
                  tick={{ fontSize: 11 }}
                  width={54}
                  domain={['dataMin - 10', 'dataMax + 10']}
                />
                <Tooltip
                  formatter={(val: unknown) => [
                    `${Number(val).toLocaleString('en-US')} ${isEn ? 'SAR' : 'ر.س'}`,
                    isEn ? 'Estimated Benchmark' : 'السعر التقديري',
                  ]}
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #E4D1AB',
                    fontSize: '12px',
                    direction: isEn ? 'ltr' : 'rtl',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="priceSar"
                  stroke="#3D2E20"
                  strokeWidth={2.5}
                  fill="url(#mirbahMarketPriceGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* 8. Weekly Summary + Most Tracked + Interactive Price Alert Manager (uretia.com G + eH layout) */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Left 2 Columns: Weekly Summary + Most Tracked */}
          <div className="lg:col-span-2 space-y-6">
            <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 sm:p-7">
              <div className="flex items-center gap-2.5 mb-5">
                <div className="w-9 h-9 rounded-xl bg-[var(--color-cream)] border border-[var(--color-border)]/35 text-[var(--color-gold-hover)] dark:text-[var(--color-gold)] flex items-center justify-center">
                  <TrendingUp size={18} aria-hidden="true" />
                </div>
                <h2 className="font-display text-lg sm:text-xl font-extrabold text-[var(--color-ink)]">
                  {isEn ? 'Weekly Market Summary' : 'ملخص حركة السوق الأسبوعية'}
                </h2>
              </div>

              <ul className="space-y-4">
                {weeklyBullets.map((b) => (
                  <li
                    key={b.title}
                    className="rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)]/70 p-4"
                  >
                    <h3 className="font-display text-sm font-extrabold text-[var(--color-green-ink)]">
                      {b.title}
                    </h3>
                    <p className="mt-1 text-xs sm:text-sm text-[var(--color-muted)] leading-relaxed">
                      {b.body}
                    </p>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 sm:p-7">
              <div className="flex items-center gap-2.5 mb-5">
                <div className="w-9 h-9 rounded-xl bg-[var(--color-cream)] border border-[var(--color-border)]/35 text-[var(--color-gold-hover)] dark:text-[var(--color-gold)] flex items-center justify-center">
                  <Flame size={18} aria-hidden="true" />
                </div>
                <h2 className="font-display text-lg sm:text-xl font-extrabold text-[var(--color-ink)]">
                  {isEn ? 'Most Followed by Breeders' : 'الأصناف الأكثر متابعة لدى المربين'}
                </h2>
              </div>

              <div className="divide-y divide-[var(--color-border)]">
                {mostFollowedList.map((m, idx) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setChartItemId(m.id);
                      setChartModalItemId(m.id);
                    }}
                    className="w-full py-3 flex items-center justify-between gap-3 text-start hover:bg-[var(--color-canvas)]/60 px-2 rounded-lg transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-6 h-6 rounded-full bg-[var(--color-cream)] text-[var(--color-green-ink)] text-xs font-extrabold flex items-center justify-center shrink-0 tabular-nums">
                        {idx + 1}
                      </span>
                      <span className="text-sm font-bold text-[var(--color-ink)] truncate">
                        {isEn ? m.nameEn : m.nameAr}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-xs font-extrabold text-[var(--color-green-ink)] dark:text-[#C79A54] tabular-nums">
                        {formatPriceSar(m.avgPrice)}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] text-[var(--color-muted)] tabular-nums">
                        <BellRing size={12} aria-hidden="true" />
                        {m.followersCount.toLocaleString('en-US')}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right 1 Column: Interactive Price Alert Creator & Active List (uretia.com eH component) */}
          <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 sm:p-6 space-y-5">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[var(--color-green)] text-white flex items-center justify-center shrink-0">
                <BellRing size={18} aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-display text-base sm:text-lg font-extrabold text-[var(--color-ink)]">
                  {isEn ? 'Smart Price Alerts' : 'تنبيهات تغير الأسعار'}
                </h2>
                <p className="text-[11px] text-[var(--color-muted)]">
                  {isEn
                    ? 'Track target buy/sell levels in SAR'
                    : 'حدد السعر المستهدف لتلقي تنبيه فوري'}
                </p>
              </div>
            </div>

            <form
              className="space-y-3.5"
              onSubmit={(e) => {
                e.preventDefault();
                const targetItem =
                  marketItems.find((m) => m.id === quickAlertItemId) || marketItems[0];
                createAlert(targetItem, alertCondition, parseFloat(alertThreshold));
              }}
            >
              <div>
                <label className="block text-xs font-bold text-[var(--color-ink)] mb-1">
                  {isEn ? 'Livestock or Feed Item' : 'الصنف أو العلف'}
                </label>
                <select
                  value={quickAlertItemId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setQuickAlertItemId(nextId);
                    const nextItem = marketItems.find((m) => m.id === nextId);
                    if (nextItem) {
                      setAlertThreshold(
                        nextItem.avgPrice < 100
                          ? (nextItem.avgPrice * 1.08).toFixed(1)
                          : String(Math.round((nextItem.avgPrice * 1.08) / 10) * 10)
                      );
                    }
                  }}
                  className="min-h-[42px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] px-3 py-2 text-xs font-semibold text-[var(--color-ink)] focus:border-[var(--color-border)] focus:outline-none"
                >
                  {marketItems.map((m) => (
                    <option key={m.id} value={m.id}>
                      {isEn ? m.nameEn : m.nameAr} ({m.avgPrice} {isEn ? 'SAR' : 'ر.س'})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[var(--color-ink)] mb-1">
                  {isEn ? 'Alert Condition' : 'شرط التنبيه'}
                </label>
                <select
                  value={alertCondition}
                  onChange={(e) => setAlertCondition(e.target.value as AlertCondition)}
                  className="min-h-[42px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] px-3 py-2 text-xs font-semibold text-[var(--color-ink)] focus:border-[var(--color-border)] focus:outline-none"
                >
                  <option value="ABOVE_PRICE">
                    {isEn ? 'Rises above target price' : 'عند ارتفاع السعر فوق'}
                  </option>
                  <option value="BELOW_PRICE">
                    {isEn ? 'Drops below target price' : 'عند انخفاض السعر دون'}
                  </option>
                  <option value="PERCENT_INCREASE">
                    {isEn ? 'Weekly increase by (%)' : 'ارتفاع بنسبة مئوية (%)'}
                  </option>
                  <option value="PERCENT_DECREASE">
                    {isEn ? 'Weekly drop by (%)' : 'انخفاض بنسبة مئوية (%)'}
                  </option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[var(--color-ink)] mb-1">
                  {alertCondition.startsWith('PERCENT')
                    ? isEn
                      ? 'Percentage (%)'
                      : 'النسبة المستهدفة (%)'
                    : isEn
                      ? 'Target Price (SAR)'
                      : 'السعر المستهدف (ر.س)'}
                </label>
                <input
                  type="number"
                  min="1"
                  step="any"
                  value={alertThreshold}
                  onChange={(e) => setAlertThreshold(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] px-3 py-2 text-sm font-bold tabular-nums text-[var(--color-ink)] focus:border-[var(--color-border)] focus:outline-none"
                />
              </div>

              <div>
                <span className="block text-xs font-bold text-[var(--color-ink)] mb-2">
                  {isEn ? 'Notification Channel' : 'طريقة التنبيه'}
                </span>
                <div className="flex flex-wrap gap-3 text-xs">
                  {(
                    [
                      { id: 'push', labelAr: 'إشعار المنصة', labelEn: 'In-App' },
                      { id: 'whatsapp', labelAr: 'واتساب', labelEn: 'WhatsApp' },
                      { id: 'email', labelAr: 'البريد', labelEn: 'Email' },
                      { id: 'all', labelAr: 'الكل', labelEn: 'All' },
                    ] as const
                  ).map((ch) => (
                    <label key={ch.id} className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        name="mirbah-alert-channel"
                        checked={alertChannel === ch.id}
                        onChange={() => setAlertChannel(ch.id)}
                        className="accent-[var(--color-green)]"
                      />
                      <span>{isEn ? ch.labelEn : ch.labelAr}</span>
                    </label>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                className="w-full min-h-[44px] rounded-xl bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] text-white text-xs sm:text-sm font-extrabold transition-colors cursor-pointer"
              >
                {isEn ? 'Create Price Alert' : 'حفظ وتفعيل التنبيه'}
              </button>
            </form>

            {/* Saved Alerts List */}
            <div className="pt-4 border-t border-[var(--color-border)] space-y-2.5">
              <div className="flex items-center justify-between text-[11px] font-bold text-[var(--color-muted)]">
                <span>{isEn ? 'ACTIVE ALERTS' : 'التنبيهات النشطة'}</span>
                <span className="tabular-nums">{savedAlerts.length}</span>
              </div>

              {savedAlerts.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[var(--color-border)] bg-[var(--color-canvas)]/60 p-4 text-center text-xs text-[var(--color-muted)]">
                  {isEn
                    ? 'No active alerts yet. Set your first threshold above.'
                    : 'لا توجد تنبيهات نشطة حالياً. أضف أول تنبيه من الأعلى.'}
                </div>
              ) : (
                <div className="space-y-2 max-h-[260px] overflow-y-auto">
                  {savedAlerts.map((alt) => (
                    <div
                      key={alt.id}
                      className="rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] p-3 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-[var(--color-ink)] truncate">
                          {isEn ? alt.itemNameEn : alt.itemNameAr}
                        </p>
                        <p className="text-[11px] text-[var(--color-muted)] tabular-nums truncate">
                          {getConditionLabel(alt.condition, isEn)}:{' '}
                          <strong className="text-[var(--color-green-ink)]">
                            {alt.thresholdValue}{' '}
                            {alt.condition.startsWith('PERCENT')
                              ? '%'
                              : isEn
                                ? 'SAR'
                                : 'ر.س'}
                          </strong>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setSavedAlerts((prev) => prev.filter((item) => item.id !== alt.id))
                        }
                        aria-label={isEn ? 'Delete alert' : 'حذف التنبيه'}
                        className="p-1.5 rounded-lg text-[var(--color-muted)] hover:text-rose-600 hover:bg-[var(--color-surface)] cursor-pointer shrink-0"
                      >
                        <X size={14} aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      </section>

      {/* 9. Bottom Marketplace Discovery Strip (Open-Canvas Light/Dark Surface Tokens) */}
      <section className="mt-8 bg-[var(--color-canvas)] dark:bg-[#211810] text-[var(--color-ink)] border-t border-[var(--color-border)] py-9 sm:py-11">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col items-start gap-5">
          <h2 className="font-display text-xl sm:text-2xl font-black text-[var(--color-ink)]">
            {isEn
              ? 'Discover live Saudi listings matching these market prices'
              : 'تصفح الإعلانات الموافقة لهذه الأسعار الآن'}
          </h2>
          <div className="flex flex-wrap gap-3">
            {[
              { catId: 'cat_sheep', labelAr: 'إعلانات الأغنام', labelEn: 'Sheep Listings' },
              { catId: 'cat_goats', labelAr: 'إعلانات الماعز', labelEn: 'Goat Listings' },
              { catId: 'cat_camels', labelAr: 'إعلانات الإبل', labelEn: 'Camel Listings' },
              { catId: 'cat_cattle', labelAr: 'إعلانات الأبقار', labelEn: 'Cattle Listings' },
            ].map((cta) => (
              <button
                key={cta.catId}
                type="button"
                onClick={() => {
                  if (onFilterListings) {
                    onFilterListings({ categoryId: cta.catId });
                  } else {
                    onNavigate?.('listings');
                  }
                }}
                className="min-h-[42px] px-5 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-green)] hover:border-[var(--color-green)] hover:text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer shadow-xs"
              >
                <span>{isEn ? cta.labelEn : cta.labelAr}</span>
                <ArrowIcon size={14} aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Interactive Price Chart Modal (uretia.com ef modal) */}
      {modalChartItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="chart-modal-title"
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setChartModalItemId(null)}
        >
          <div
            className="w-full max-w-3xl rounded-3xl bg-[var(--color-surface)] border border-[var(--color-border)] shadow-2xl overflow-hidden text-[var(--color-ink)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-[var(--color-border)] bg-[var(--color-cream)]/60">
              <div>
                <h3 id="chart-modal-title" className="font-display text-base sm:text-lg font-extrabold">
                  {isEn
                    ? `Price Chart — ${modalChartItem.nameEn}`
                    : `الرسم البياني — ${modalChartItem.nameAr}`}
                </h3>
                <p className="text-xs text-[var(--color-muted)]">
                  {isEn ? modalChartItem.marketNameEn : modalChartItem.marketNameAr}
                </p>
              </div>
              <button
                type="button"
                aria-label={isEn ? 'Close' : 'إغلاق'}
                onClick={() => setChartModalItemId(null)}
                className="w-9 h-9 rounded-full hover:bg-[var(--color-surface)] flex items-center justify-center cursor-pointer"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-baseline gap-2">
                  <span className="font-display text-2xl sm:text-3xl font-black text-[var(--color-green-ink)] dark:text-[#C79A54] tabular-nums">
                    {formatPriceSar(modalChartItem.avgPrice)}
                  </span>
                  <span className="text-xs text-[var(--color-muted)]">
                    / {isEn ? modalChartItem.unitEn : modalChartItem.unitAr}
                  </span>
                </div>

                <div className="inline-flex rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] p-1">
                  {TIME_RANGES.map((tr) => (
                    <button
                      key={tr.id}
                      type="button"
                      onClick={() => setSelectedRange(tr.id)}
                      className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                        selectedRange === tr.id
                          ? 'bg-[var(--color-green)] text-white'
                          : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]'
                      }`}
                    >
                      {isEn ? tr.labelEn : tr.labelAr}
                    </button>
                  ))}
                </div>
              </div>

              <div className="h-[260px] w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={modalChartSeries} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="mirbahModalChartGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3D2E20" stopOpacity={0.38} />
                        <stop offset="95%" stopColor="#3D2E20" stopOpacity={0.03} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(128,128,128,0.18)" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis
                      tick={{ fontSize: 11 }}
                      width={54}
                      domain={['dataMin - 10', 'dataMax + 10']}
                    />
                    <Tooltip
                      formatter={(val: unknown) => [
                        `${Number(val).toLocaleString('en-US')} ${isEn ? 'SAR' : 'ر.س'}`,
                        isEn ? 'Estimated Price' : 'السعر التقديري',
                      ]}
                    />
                    <Area
                      type="monotone"
                      dataKey="priceSar"
                      stroke="#3D2E20"
                      strokeWidth={2.5}
                      fill="url(#mirbahModalChartGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--color-border)] text-xs">
                <span className="text-[var(--color-muted)] tabular-nums">
                  {isEn ? 'Range:' : 'النطاق المعتاد:'}{' '}
                  <strong className="text-[var(--color-ink)]">
                    {formatPriceSar(modalChartItem.minPrice)} —{' '}
                    {formatPriceSar(modalChartItem.maxPrice)}
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const target = modalChartItem;
                    setChartModalItemId(null);
                    handleOpenAlertModal(target);
                  }}
                  className="px-4 py-2 rounded-xl bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Bell size={14} aria-hidden="true" />
                  <span>{isEn ? 'Set Price Alert' : 'إنشاء تنبيه سعر'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Individual Card Price Alert Modal (uretia.com ed modal) */}
      {modalAlertItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="alert-modal-title"
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setAlertModalItemId(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-[var(--color-surface)] border border-[var(--color-border)] shadow-2xl overflow-hidden text-[var(--color-ink)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#3D2E20] text-white p-5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center text-[#E4D1AB]">
                  <Bell size={18} aria-hidden="true" />
                </div>
                <div>
                  <h3 id="alert-modal-title" className="font-display text-base font-extrabold">
                    {isEn ? 'Set Price Alert' : 'إنشاء تنبيه سعر'}
                  </h3>
                  <p className="text-xs text-[#E4D1AB]/85">
                    {isEn ? modalAlertItem.nameEn : modalAlertItem.nameAr}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label={isEn ? 'Close' : 'إغلاق'}
                onClick={() => setAlertModalItemId(null)}
                className="w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center cursor-pointer"
              >
                <X size={17} aria-hidden="true" />
              </button>
            </div>

            <form
              className="p-5 space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                createAlert(modalAlertItem, alertCondition, parseFloat(alertThreshold));
                setAlertModalItemId(null);
              }}
            >
              <div className="rounded-xl bg-[var(--color-canvas)] border border-[var(--color-border)] p-3 text-xs flex items-center justify-between">
                <span className="text-[var(--color-muted)]">
                  {isEn ? 'Current Average Price' : 'السعر الحالي بالمنصة'}
                </span>
                <span className="font-display font-extrabold text-[var(--color-green-ink)] tabular-nums">
                  {formatPriceSar(modalAlertItem.avgPrice)} /{' '}
                  {isEn ? modalAlertItem.unitEn : modalAlertItem.unitAr}
                </span>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">
                  {isEn ? 'Condition' : 'شرط التفعيل'}
                </label>
                <select
                  value={alertCondition}
                  onChange={(e) => setAlertCondition(e.target.value as AlertCondition)}
                  className="min-h-[42px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] px-3 py-2 text-xs font-semibold"
                >
                  <option value="ABOVE_PRICE">
                    {isEn ? 'Price goes above' : 'عند ارتفاع السعر فوق'}
                  </option>
                  <option value="BELOW_PRICE">
                    {isEn ? 'Price drops below' : 'عند انخفاض السعر دون'}
                  </option>
                  <option value="PERCENT_INCREASE">
                    {isEn ? 'Percentage increase (%)' : 'زيادة بنسبة (%)'}
                  </option>
                  <option value="PERCENT_DECREASE">
                    {isEn ? 'Percentage decrease (%)' : 'انخفاض بنسبة (%)'}
                  </option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">
                  {alertCondition.startsWith('PERCENT')
                    ? isEn
                      ? 'Target Percentage (%)'
                      : 'النسبة (%)'
                    : isEn
                      ? 'Target Price (SAR)'
                      : 'السعر المستهدف (ر.س)'}
                </label>
                <input
                  type="number"
                  min="1"
                  step="any"
                  value={alertThreshold}
                  onChange={(e) => setAlertThreshold(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] px-3 py-2 text-sm font-bold tabular-nums"
                />
              </div>

              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setAlertModalItemId(null)}
                  className="flex-1 min-h-[42px] rounded-xl border border-[var(--color-border)] text-xs font-bold cursor-pointer"
                >
                  {isEn ? 'Cancel' : 'إلغاء'}
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[42px] rounded-xl bg-[var(--color-green)] hover:bg-[var(--color-green-hover)] text-white text-xs font-extrabold cursor-pointer"
                >
                  {isEn ? 'Save Alert' : 'تفعيل التنبيه'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

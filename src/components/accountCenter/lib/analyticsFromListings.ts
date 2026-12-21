import type { Listing } from '../../../types/marketplace';
import type { AnalyticsPoint } from '../types/account';

type RangeKey = '7d' | '30d' | '90d' | '12m';

function bucketLabels(range: RangeKey): { ar: string; en: string }[] {
  switch (range) {
    case '7d':
      return [
        { ar: 'السبت', en: 'Sat' },
        { ar: 'الأحد', en: 'Sun' },
        { ar: 'الاثنين', en: 'Mon' },
        { ar: 'الثلاثاء', en: 'Tue' },
        { ar: 'الأربعاء', en: 'Wed' },
        { ar: 'الخميس', en: 'Thu' },
        { ar: 'الجمعة', en: 'Fri' },
      ];
    case '30d':
      return [
        { ar: 'أسبوع 1', en: 'Wk 1' },
        { ar: 'أسبوع 2', en: 'Wk 2' },
        { ar: 'أسبوع 3', en: 'Wk 3' },
        { ar: 'أسبوع 4', en: 'Wk 4' },
      ];
    case '90d':
      return [
        { ar: 'شهر 1', en: 'M1' },
        { ar: 'شهر 2', en: 'M2' },
        { ar: 'شهر 3', en: 'M3' },
      ];
    case '12m':
      return [
        { ar: 'ربع 1', en: 'Q1' },
        { ar: 'ربع 2', en: 'Q2' },
        { ar: 'ربع 3', en: 'Q3' },
        { ar: 'ربع 4', en: 'Q4' },
      ];
    default:
      return [];
  }
}

export function buildAnalyticsSeriesFromListings(
  listings: Listing[],
): Record<RangeKey, AnalyticsPoint[]> {
  const totalViews = listings.reduce((s, l) => s + (l.viewsCount ?? 0), 0);
  const totalInquiries = listings.reduce((s, l) => s + (l.bidsCount ?? 0), 0);
  const soldRevenue = listings
    .filter((l) => l.status === 'Sold')
    .reduce((s, l) => s + (l.priceAmount ?? 0), 0);
  const activeCount = listings.filter((l) => l.status === 'Published').length;

  const makeSeries = (range: RangeKey): AnalyticsPoint[] => {
    const labels = bucketLabels(range);
    const n = labels.length || 1;
    return labels.map((label, i) => {
      const weight = (i + 1) / n;
      return {
        periodAr: label.ar,
        periodEn: label.en,
        views: Math.round((totalViews * weight) / n),
        inquiries: Math.round((totalInquiries * weight) / n),
        salesSar: Math.round((soldRevenue * weight) / n),
        listingsCount: activeCount,
      };
    });
  };

  return {
    '7d': makeSeries('7d'),
    '30d': makeSeries('30d'),
    '90d': makeSeries('90d'),
    '12m': makeSeries('12m'),
  };
}

export function buildCategoryBreakdown(
  listings: Listing[],
  categoryNameById: Map<string, { ar: string; en: string }>,
) {
  const totals = new Map<string, { revenueSar: number; count: number }>();
  for (const l of listings) {
    const key = l.categoryId || 'other';
  const entry = totals.get(key) || { revenueSar: 0, count: 0 };
    entry.count += 1;
    if (l.status === 'Sold') entry.revenueSar += l.priceAmount ?? 0;
    totals.set(key, entry);
  }
  const grand = Array.from(totals.values()).reduce((s, v) => s + v.count, 0) || 1;
  return Array.from(totals.entries()).map(([categoryId, val]) => {
    const names = categoryNameById.get(categoryId) || {
      ar: 'أخرى',
      en: 'Other',
    };
    return {
      nameAr: names.ar,
      nameEn: names.en,
      share: Math.round((val.count / grand) * 100),
      revenueSar: val.revenueSar,
    };
  });
}
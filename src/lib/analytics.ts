import type { Conversation, Listing, Region } from '../types/marketplace';

export type AnalyticsDateRangeDays = 7 | 14 | 30;
export type AnalyticsStatusScope =
  | 'all'
  | 'Published'
  | 'Pending'
  | 'Rejected'
  | 'Draft'
  | 'Expired'
  | 'Sold';

export interface DailyAnalyticsPoint {
  dateKey: string;
  label: string;
  count: number;
  published: number;
  pending: number;
}

export interface RegionAnalyticsPoint {
  regionId: string;
  name: string;
  count: number;
  sharePercent: number;
  totalHeads: number;
  avgPrice: number;
}

export interface AnalyticsSummary {
  totalListings: number;
  publishedCount: number;
  pendingCount: number;
  rejectedCount: number;
  draftCount: number;
  expiredCount: number;
  soldCount: number;
  totalHeads: number;
  averagePrice: number;
  totalLikes: number;
  sellerConversationsCount: number;
}

export function scopeAnalyticsDataset({
  userId,
  isAdmin,
  allListings,
  conversations,
}: {
  userId: string;
  isAdmin: boolean;
  allListings: Listing[];
  conversations: Conversation[];
}): {
  listings: Listing[];
  conversations: Conversation[];
} {
  if (isAdmin) {
    return {
      listings: allListings,
      conversations,
    };
  }
  const ownListings = allListings.filter((l) => l.sellerId === userId);
  const ownListingIds = new Set(ownListings.map((l) => l.id));
  const ownConvs = conversations.filter(
    (c) => c.sellerId === userId || ownListingIds.has(c.listingId)
  );
  return {
    listings: ownListings,
    conversations: ownConvs,
  };
}

export function computeAnalyticsSummary({
  listings,
  conversations = [],
}: {
  listings: Listing[];
  conversations?: Conversation[];
}): AnalyticsSummary {
  let publishedCount = 0;
  let pendingCount = 0;
  let rejectedCount = 0;
  let draftCount = 0;
  let expiredCount = 0;
  let soldCount = 0;
  let totalHeads = 0;
  let totalLikes = 0;
  let priceSum = 0;
  let priceCount = 0;

  for (const l of listings) {
    if (l.status === 'Published') publishedCount += 1;
    else if (l.status === 'Pending') pendingCount += 1;
    else if (l.status === 'Rejected') rejectedCount += 1;
    else if (l.status === 'Draft') draftCount += 1;
    else if (l.status === 'Expired') expiredCount += 1;
    else if (l.status === 'Sold') soldCount += 1;

    totalHeads += Number.isFinite(l.quantity) && l.quantity > 0 ? l.quantity : 1;
    totalLikes += Number.isFinite(l.likesCount) ? l.likesCount ?? 0 : 0;
    if (Number.isFinite(l.priceAmount) && l.priceAmount > 0) {
      priceSum += l.priceAmount;
      priceCount += 1;
    }
  }

  return {
    totalListings: listings.length,
    publishedCount,
    pendingCount,
    rejectedCount,
    draftCount,
    expiredCount,
    soldCount,
    totalHeads,
    averagePrice: priceCount > 0 ? Math.round(priceSum / priceCount) : 0,
    totalLikes,
    sellerConversationsCount: conversations.length,
  };
}

export function buildDailyAnalyticsSeries({
  allScopedListings: _allScopedListings,
  filteredListings,
  rangeDays,
}: {
  allScopedListings: Listing[];
  filteredListings: Listing[];
  rangeDays: AnalyticsDateRangeDays;
}): DailyAnalyticsPoint[] {
  const now = new Date();
  const points: DailyAnalyticsPoint[] = [];
  const byDay = new Map<string, DailyAnalyticsPoint>();

  for (let i = rangeDays - 1; i >= 0; i -= 1) {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const dateKey = `${yyyy}-${mm}-${dd}`;
    const label = `${dd}/${mm}`;
    const point: DailyAnalyticsPoint = {
      dateKey,
      label,
      count: 0,
      published: 0,
      pending: 0,
    };
    points.push(point);
    byDay.set(dateKey, point);
  }

  for (const item of filteredListings) {
    const ts = Date.parse(item.createdAt || item.publishedAt || '');
    if (!Number.isFinite(ts)) continue;
    const d = new Date(ts);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
    const bucket = byDay.get(key);
    if (!bucket) continue;
    bucket.count += 1;
    if (item.status === 'Published') bucket.published += 1;
    if (item.status === 'Pending') bucket.pending += 1;
  }

  return points;
}

export function buildRegionAnalyticsSeries({
  filteredListings,
  regions,
}: {
  filteredListings: Listing[];
  regions: Region[];
}): RegionAnalyticsPoint[] {
  const map = new Map<
    string,
    { count: number; totalHeads: number; priceSum: number; priceCount: number; name: string }
  >();

  for (const r of regions) {
    map.set(r.id, { count: 0, totalHeads: 0, priceSum: 0, priceCount: 0, name: r.name });
  }

  for (const l of filteredListings) {
    const existing = map.get(l.regionId) || {
      count: 0,
      totalHeads: 0,
      priceSum: 0,
      priceCount: 0,
      name: l.regionId || 'أخرى',
    };
    existing.count += 1;
    existing.totalHeads += Number.isFinite(l.quantity) && l.quantity > 0 ? l.quantity : 1;
    if (Number.isFinite(l.priceAmount) && l.priceAmount > 0) {
      existing.priceSum += l.priceAmount;
      existing.priceCount += 1;
    }
    map.set(l.regionId, existing);
  }

  const total = Math.max(1, filteredListings.length);
  const series: RegionAnalyticsPoint[] = Array.from(map.entries()).map(([regionId, v]) => ({
    regionId,
    name: v.name,
    count: v.count,
    sharePercent: Math.round((v.count / total) * 100),
    totalHeads: v.totalHeads,
    avgPrice: v.priceCount > 0 ? Math.round(v.priceSum / v.priceCount) : 0,
  }));

  series.sort((a, b) => b.count - a.count || b.totalHeads - a.totalHeads);
  return series;
}

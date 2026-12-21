import type { AdminOverviewStats } from '../../admin';
import type { MarketplaceRepository } from '../../repositories/types';
import metricCatalog from './adminMetricCatalog.json' with { type: 'json' };
import {
  eventBetween,
  eventInPeriod,
  parseAdminAnalyticsPeriod,
  resolveAdminPeriod,
  type AdminPeriodPreset,
  type AdminPeriodRequest,
} from './adminPeriodEngine';
import type {
  AdminAnalyticsDomainBlock,
  AdminAnalyticsDomainId,
  AdminAnalyticsPeriod,
  AdminAnalyticsSnapshot,
  AdminCommissionsSampleSummary,
  AdminMetricReading,
  AdminMetricStatus,
} from './types';

const RIYADH_TZ = 'Asia/Riyadh';
const DOMAIN_IDS: AdminAnalyticsDomainId[] = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'];

export { parseAdminAnalyticsPeriod, resolveAdminPeriod, parseAdminPeriodFromHttp } from './adminPeriodEngine';
export type { AdminPeriodPreset, AdminPeriodRequest } from './adminPeriodEngine';

export function formatRiyadhTimestamp(date = new Date()): { iso: string; riyadh: string } {
  const iso = date.toISOString();
  const riyadh = new Intl.DateTimeFormat('ar-SA-u-ca-gregory', {
    timeZone: RIYADH_TZ,
    dateStyle: 'full',
    timeStyle: 'short',
  }).format(date);
  return { iso, riyadh };
}

function legacyNarrowPeriod(preset: AdminPeriodPreset): AdminAnalyticsPeriod {
  if (preset === '7d' || preset === '30d' || preset === 'today') return preset;
  return 'today';
}

function pickPath(obj: unknown, path: string): unknown {
  const parts = path.split('.');
  let cur: unknown = obj;
  for (const p of parts) {
    if (cur == null || typeof cur !== 'object') return undefined;
    if (p === 'length' && Array.isArray(cur)) return cur.length;
    cur = (cur as Record<string, unknown>)[p];
  }
  return cur;
}

async function loadCommissionsSummary(
  repo: MarketplaceRepository
): Promise<AdminCommissionsSampleSummary> {
  const list = await repo.getAdminCommissions({
    status: 'all',
    kind: 'all',
    q: '',
    limit: 50,
    offset: 0,
  });
  const rows =
    (list as { records?: Array<{ status?: string }> }).records ||
    (list as { items?: Array<{ status?: string }> }).items ||
    [];
  const tally = { pendingReview: 0, approved: 0, rejected: 0 };
  for (const row of rows) {
    if (row.status === 'pending_review') tally.pendingReview += 1;
    else if (row.status === 'approved') tally.approved += 1;
    else if (row.status === 'rejected') tally.rejected += 1;
  }
  const sampledTotal = rows.length;
  const status: AdminMetricStatus =
    sampledTotal === 0 ? 'zero' : sampledTotal < 50 ? 'available' : 'partial';
  return { ...tally, sampledTotal, status };
}

function resolveMetricStatus(
  value: unknown,
  def: AdminMetricStatus | undefined,
  source: string
): AdminMetricStatus {
  if (source === 'unavailable') return def || 'missing';
  if (value === undefined || value === null) return 'missing';
  if (typeof value === 'number' && value === 0) return 'zero';
  if (typeof value === 'string' && !value.trim()) return 'zero';
  return 'available';
}

function buildMetricReadings(params: {
  overview: AdminOverviewStats;
  commissions: AdminCommissionsSampleSummary;
  asOfRiyadh: string;
  period: AdminAnalyticsPeriod;
  auditEventsInPeriod: number;
  auditEventsInComparePeriod?: number;
}): AdminMetricReading[] {
  const ctx = {
    overview: params.overview,
    commissions: params.commissions,
    meta: { asOfRiyadh: params.asOfRiyadh, period: params.period },
    historical: {
      auditEventsInPeriod: params.auditEventsInPeriod,
      auditEventsInComparePeriod: params.auditEventsInComparePeriod,
    },
  };
  const defs = metricCatalog.metrics as Array<{
    id: string;
    domain: AdminAnalyticsDomainId;
    labelAr: string;
    labelEn: string;
    source: string;
    defaultStatus?: AdminMetricStatus;
  }>;
  return defs.map((def) => {
    let raw: unknown;
    if (def.source === 'unavailable') raw = null;
    else if (def.id === 'interval_new_users' || def.id === 'interval_new_listings') {
      raw = null;
    } else if (def.id.startsWith('interval_')) {
      raw = params.auditEventsInPeriod;
    } else {
      raw = pickPath(ctx, def.source);
    }
    const status =
      def.id === 'interval_new_users' || def.id === 'interval_new_listings'
        ? 'partial'
        : resolveMetricStatus(raw, def.defaultStatus, def.source);
    let noteAr: string | undefined;
    let noteEn: string | undefined;
    if (def.id === 'interval_new_users' || def.id === 'interval_new_listings') {
      noteAr = 'يتطلب أحداث تسجيل/إعلان (006D) — غير متوفر في اللقطة الحالية.';
      noteEn = 'Requires signup/listing events (006D) — not in current snapshot.';
    }
    if (def.id === 'audit_recent_count' || def.source.includes('interval')) {
      noteAr = noteAr || 'محسوب من سجل التدقيق داخل حدود الفترة.';
      noteEn = noteEn || 'Counted from audit log within period bounds.';
    }
    if (def.id === 'ai_daily_quota_headroom') {
      noteAr = 'يُعرض عبر /admin/ai/status وليس في اللقطة.';
      noteEn = 'Exposed via /admin/ai/status, not snapshot rollup.';
    }
    return {
      id: def.id,
      domain: def.domain,
      labelAr: def.labelAr,
      labelEn: def.labelEn,
      status,
      value: raw === undefined ? null : (raw as number | string | null),
      noteAr,
      noteEn,
    };
  });
}

function groupDomains(metrics: AdminMetricReading[]): Record<AdminAnalyticsDomainId, AdminAnalyticsDomainBlock> {
  const domainMeta = metricCatalog.domains as Record<
    AdminAnalyticsDomainId,
    { titleAr: string; titleEn: string }
  >;
  const out = {} as Record<AdminAnalyticsDomainId, AdminAnalyticsDomainBlock>;
  for (const id of DOMAIN_IDS) {
    out[id] = {
      id,
      titleAr: domainMeta[id].titleAr,
      titleEn: domainMeta[id].titleEn,
      metrics: metrics.filter((m) => m.domain === id),
    };
  }
  return out;
}

export async function buildAdminAnalyticsSnapshot(
  repo: MarketplaceRepository,
  periodInput: AdminAnalyticsPeriod | Partial<AdminPeriodRequest> | string = 'today'
): Promise<AdminAnalyticsSnapshot> {
  const bounds = resolveAdminPeriod(periodInput);
  const { iso, riyadh } = formatRiyadhTimestamp();
  const overview: AdminOverviewStats = await repo.getAdminOverview();
  const commissions = await loadCommissionsSummary(repo);
  const auditEventsInPeriod = overview.recentActivity.filter((e) => eventInPeriod(e.createdAt, bounds)).length;
  let auditEventsInComparePeriod: number | undefined;
  if (bounds.compare) {
    auditEventsInComparePeriod = overview.recentActivity.filter((e) =>
      eventBetween(e.createdAt, bounds.compare!.startUtcIso, bounds.compare!.endUtcIso)
    ).length;
  }
  const narrow = legacyNarrowPeriod(bounds.preset);
  const unavailableMetrics = metricCatalog.metrics
    .filter((m: { source: string }) => m.source === 'unavailable')
    .map((m: { id: string }) => m.id);
  const metrics = buildMetricReadings({
    overview,
    commissions,
    asOfRiyadh: riyadh,
    period: narrow,
    auditEventsInPeriod,
    auditEventsInComparePeriod,
  });
  return {
    asOfIso: iso,
    asOfRiyadh: riyadh,
    timezone: 'Asia/Riyadh',
    period: narrow,
    periodPreset: bounds.preset,
    periodLabelRiyadh: bounds.labelRiyadh,
    periodBounds: bounds,
    reconciliation: {
      dataFreshnessIso: iso,
      compareActive: Boolean(bounds.compare),
      boundsPreset: bounds.preset,
    },
    historical: {
      auditEventsInPeriod,
      auditEventsInComparePeriod,
    },
    overview,
    domains: groupDomains(metrics),
    metrics,
    commissions,
    unavailableMetrics,
  };
}
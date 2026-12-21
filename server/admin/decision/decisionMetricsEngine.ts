import { buildAdminAnalyticsSnapshot } from '../../ai/admin/adminAnalytics';
import type { MarketplaceRepository } from '../../repositories/types';
import catalog from './businessMetricCatalog.json' with { type: 'json' };
import type { DecisionMetricReading, DecisionMetricStatus } from './decisionTypes';

function pickPath(obj: unknown, path: string): unknown {
  const parts = path.split('.');
  let cur: unknown = obj;
  for (const p of parts) {
    if (cur == null || typeof cur !== 'object') return undefined;
    cur = (cur as Record<string, unknown>)[p];
  }
  return cur;
}

export async function buildDecisionMetrics(repo: MarketplaceRepository): Promise<DecisionMetricReading[]> {
  const snapshot = await buildAdminAnalyticsSnapshot(repo, { preset: '7d', compareMode: 'none' });
  const list = await repo.getAdminCommissions({ status: 'all', kind: 'all', q: '', limit: 50, offset: 0 });
  const rows =
    (list as { records?: Array<{ status?: string }> }).records ||
    (list as { items?: Array<{ status?: string }> }).items ||
    [];
  let pendingReview = 0;
  for (const row of rows) {
    if (row.status === 'pending_review') pendingReview += 1;
  }
  const bundle: Record<string, unknown> = {
    overview: snapshot.overview as unknown as Record<string, unknown>,
    commissions: { pendingReview },
  };

  return catalog.metrics.map((m) => {
    const raw = pickPath(bundle, m.sourcePath);
    let status: DecisionMetricStatus = 'available';
    let value: number | null = null;
    if (raw === undefined || raw === null) {
      status = 'missing';
    } else {
      const n = Number(raw);
      if (!Number.isFinite(n)) status = 'missing';
      else {
        value = n;
        if (n === 0 && m.kind === 'stock') status = 'available';
      }
    }
    return {
      id: m.id,
      labelAr: m.labelAr,
      labelEn: m.labelEn,
      value,
      status,
      sourcePath: m.sourcePath,
      noteAr: status === 'missing' ? 'غير متوفر — ليس صفرًا' : undefined,
      noteEn: status === 'missing' ? 'Unavailable — not treated as zero' : undefined,
    };
  });
}
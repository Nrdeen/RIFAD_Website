import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Bell, Loader2, RefreshCw, Shield } from 'lucide-react';
import { api } from '../../lib/api';
import type {
  AdminMonitoringAlertSummary,
  AdminMonitoringOverview,
  AdminMonitoringRuleDefinition,
} from '../../types/marketplace';

interface Props {
  isEn?: boolean;
  onNotify?: (msg: string) => void;
  onOpenReports?: () => void;
}

const SEVERITY_STYLE: Record<string, string> = {
  critical: 'bg-red-600/15 text-red-700',
  high: 'bg-orange-500/15 text-orange-800',
  medium: 'bg-amber-500/15 text-amber-900',
  low: 'bg-sky-500/15 text-sky-900',
  info: 'bg-slate-500/15 text-slate-700',
};

export function AdminMonitoringSection({ isEn = false, onNotify, onOpenReports }: Props) {
  const [overview, setOverview] = useState<AdminMonitoringOverview | null>(null);
  const [alerts, setAlerts] = useState<AdminMonitoringAlertSummary[]>([]);
  const [rules, setRules] = useState<AdminMonitoringRuleDefinition[]>([]);
  const [loading, setLoading] = useState(true);
  const [evaluating, setEvaluating] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [o, a, r] = await Promise.all([
        api.adminMonitoringOverview(),
        api.adminMonitoringAlerts(),
        api.adminMonitoringRules(),
      ]);
      setOverview(o.overview);
      setAlerts(a.alerts);
      setRules(r.rules);
    } catch (e) {
      onNotify?.(e instanceof Error ? e.message : isEn ? 'Failed to load monitoring' : 'تعذر تحميل المراقبة');
    } finally {
      setLoading(false);
    }
  }, [isEn, onNotify]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function runEvaluate() {
    setEvaluating(true);
    try {
      const res = await api.adminMonitoringEvaluate();
      onNotify?.(
        isEn ? `Evaluation complete. New alerts: ${res.raised}.` : `اكتمل التقييم. تنبيهات جديدة: ${res.raised}.`
      );
      await refresh();
    } catch (e) {
      onNotify?.(e instanceof Error ? e.message : 'تعذر التقييم');
    } finally {
      setEvaluating(false);
    }
  }

  async function ack(id: string) {
    try {
      await api.adminMonitoringAcknowledge(id);
      await refresh();
    } catch (e) {
      onNotify?.(e instanceof Error ? e.message : 'تعذر');
    }
  }

  const t = (ar: string, en: string) => (isEn ? en : ar);

  return (
    <div className="space-y-5" data-testid="admin-monitoring-risk-center">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-foreground flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            {t('مركز المراقبة والتنبيهات', 'Monitoring & Risk Center')}
          </h2>
          <p className="text-sm text-muted-foreground mt-1 max-w-2xl">
            {t(
              'محرك حتمي للإشارات فقط — بلا تعليق أو رفض أو عمولات تلقائية. المقاييس غير المتوفرة لا تُعرض كأصفار.',
              'Deterministic signals only — no automatic suspensions, rejects, or commissions. Unavailable metrics are never shown as zero.'
            )}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void refresh()}
            className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm hover:bg-muted/60"
          >
            <RefreshCw className="h-4 w-4" />
            {t('تحديث', 'Refresh')}
          </button>
          <button
            type="button"
            disabled={evaluating}
            onClick={() => void runEvaluate()}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm text-primary-foreground disabled:opacity-60"
          >
            {evaluating ? <Loader2 className="h-4 w-4 animate-spin" /> : <AlertTriangle className="h-4 w-4" />}
            {t('تشغيل التقييم', 'Run evaluation')}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 text-muted-foreground text-sm">
          <Loader2 className="h-4 w-4 animate-spin" />
          {t('جاري التحميل…', 'Loading…')}
        </div>
      ) : (
        <>
          {overview && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                label={t('تنبيهات مفتوحة', 'Open alerts')}
                value={String(overview.openCount)}
              />
              <StatCard
                label={t('المُقيّم الخلفي', 'Background evaluator')}
                value={overview.evaluatorEnabled ? t('مفعّل', 'On') : t('معطّل (افتراضي)', 'Off (default)')}
              />
              <StatCard
                label={t('آخر تقييم', 'Last evaluation')}
                value={overview.lastEvaluationAt ? new Date(overview.lastEvaluationAt).toLocaleString() : '—'}
              />
              <StatCard label={t('قواعد نشطة', 'Active rules')} value={String(rules.length)} />
            </div>
          )}

          <section className="rounded-xl border border-border bg-card p-4">
            <h3 className="font-medium mb-3 flex items-center gap-2">
              <Bell className="h-4 w-4" />
              {t('التنبيهات', 'Alerts')}
            </h3>
            {alerts.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t('لا تنبيهات محفوظة بعد.', 'No stored alerts yet.')}</p>
            ) : (
              <ul className="space-y-2">
                {alerts.map((a) => (
                  <li
                    key={a.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/80 px-3 py-2 text-sm"
                  >
                    <div>
                      <span className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${SEVERITY_STYLE[a.severity]}`}>
                        {a.severity}
                      </span>
                      <span className="mx-2 text-muted-foreground">{a.domain}</span>
                      <span className="font-medium">{isEn ? a.titleEn : a.titleAr}</span>
                      <span className="ml-2 text-xs text-muted-foreground">({a.status})</span>
                    </div>
                    {a.status === 'open' && (
                      <button
                        type="button"
                        onClick={() => void ack(a.id)}
                        className="text-xs rounded border border-border px-2 py-1 hover:bg-muted/50"
                      >
                        {t('إقرار', 'Acknowledge')}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {onOpenReports && (
            <p className="text-sm text-muted-foreground">
              {t('للتقارير المؤرشفة، ', 'For archived reports, ')}
              <button type="button" className="text-primary underline" onClick={onOpenReports}>
                {t('افتح مركز التقارير الذكية', 'open Intelligent Reports')}
              </button>
              .
            </p>
          )}
        </>
      )}
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="mirbah-card p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-lg font-semibold mt-1">{value}</p>
    </div>
  );
}
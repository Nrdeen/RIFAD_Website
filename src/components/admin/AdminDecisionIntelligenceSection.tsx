import { useCallback, useEffect, useState } from 'react';
import { BarChart3, FlaskConical, Lightbulb, Loader2, TrendingUp } from 'lucide-react';
import { api } from '../../lib/api';
import type {
  AdminDecisionForecast,
  AdminDecisionInsight,
  AdminDecisionMetricReading,
  AdminDecisionOverview,
  AdminDecisionPriority,
  AdminDecisionScenarioPreview,
} from '../../types/marketplace';

interface Props {
  isEn?: boolean;
  onNotify?: (msg: string) => void;
  onOpenMonitoring?: () => void;
}

export function AdminDecisionIntelligenceSection({ isEn = false, onNotify, onOpenMonitoring }: Props) {
  const [tab, setTab] = useState<'overview' | 'insights' | 'scenario' | 'forecast'>('overview');
  const [overview, setOverview] = useState<AdminDecisionOverview | null>(null);
  const [metrics, setMetrics] = useState<AdminDecisionMetricReading[]>([]);
  const [insights, setInsights] = useState<AdminDecisionInsight[]>([]);
  const [priorities, setPriorities] = useState<AdminDecisionPriority[]>([]);
  const [forecast, setForecast] = useState<AdminDecisionForecast | null>(null);
  const [scenarioAmount, setScenarioAmount] = useState('5000');
  const [scenarioPreview, setScenarioPreview] = useState<AdminDecisionScenarioPreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const t = (ar: string, en: string) => (isEn ? en : ar);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [o, m, i, p, f] = await Promise.all([
        api.adminDecisionOverview(),
        api.adminDecisionMetrics(),
        api.adminDecisionInsights(),
        api.adminDecisionPriorities(),
        api.adminDecisionForecast(),
      ]);
      setOverview(o.overview);
      setMetrics(m.metrics);
      setInsights(i.insights);
      setPriorities(p.priorities);
      setForecast(f.forecast);
    } catch (e) {
      onNotify?.(e instanceof Error ? e.message : t('تعذر التحميل', 'Load failed'));
    } finally {
      setLoading(false);
    }
  }, [isEn, onNotify]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function runScenarioPreview() {
    const amount = Number(scenarioAmount);
    if (!Number.isFinite(amount) || amount < 0) {
      onNotify?.(t('مبلغ غير صالح', 'Invalid amount'));
      return;
    }
    setBusy(true);
    try {
      const res = await api.adminDecisionScenarioPreview({
        sales: [{ saleAmountSar: amount, soldViaPlatform: true, priorPlatformSalesCount: 2 }],
      });
      setScenarioPreview(res.preview);
    } catch (e) {
      onNotify?.(e instanceof Error ? e.message : 'Error');
    } finally {
      setBusy(false);
    }
  }

  const tabs = [
    { id: 'overview' as const, label: t('نظرة عامة', 'Overview'), icon: BarChart3 },
    { id: 'insights' as const, label: t('رؤى', 'Insights'), icon: Lightbulb },
    { id: 'scenario' as const, label: t('سيناريو مالي', 'Financial scenario'), icon: FlaskConical },
    { id: 'forecast' as const, label: t('توقع', 'Forecast'), icon: TrendingUp },
  ];

  return (
    <div className="space-y-5" data-testid="admin-decision-intelligence-center">
      <div>
        <h2 className="text-xl font-semibold">{t('مركز دعم القرارات', 'Decision Intelligence Center')}</h2>
        <p className="text-sm text-muted-foreground mt-1 max-w-2xl">
          {t(
            'مقاييس وحقائق ورؤى حتمية — السيناريوهات معزولة ولا تُنفَّذ تلقائيًا.',
            'Deterministic metrics, facts, and insights — scenarios are isolated and never auto-executed.'
          )}
        </p>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-border pb-2">
        {tabs.map((x) => (
          <button
            key={x.id}
            type="button"
            onClick={() => setTab(x.id)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm ${
              tab === x.id ? 'bg-primary text-primary-foreground' : 'hover:bg-muted/60'
            }`}
          >
            <x.icon className="h-4 w-4" />
            {x.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          {t('جاري التحميل…', 'Loading…')}
        </div>
      ) : (
        <>
          {tab === 'overview' && overview && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Card label={t('مقاييس', 'Metrics')} value={String(overview.metricCount)} />
              <Card label={t('رؤى نشطة', 'Active insights')} value={String(overview.insightCount)} />
              <Card label={t('تنبيهات مراقبة', 'Monitoring alerts')} value={String(overview.openMonitoringAlerts)} />
              <Card label={t('السيناريو', 'Scenario')} value={t('معزول', 'Isolated')} />
            </div>
          )}

          {tab === 'overview' && (
            <ul className="text-sm space-y-1 mt-4">
              {metrics.map((m) => (
                <li key={m.id} className="flex justify-between border-b border-border/60 py-1">
                  <span>{isEn ? m.labelEn : m.labelAr}</span>
                  <span>
                    {m.value ?? '—'} <span className="text-xs text-muted-foreground">({m.status})</span>
                  </span>
                </li>
              ))}
            </ul>
          )}

          {tab === 'insights' && (
            <ul className="space-y-2">
              {insights.length === 0 ? (
                <li className="text-sm text-muted-foreground">{t('لا رؤى في اللقطة.', 'No insights in snapshot.')}</li>
              ) : (
                insights.map((ins) => (
                  <li key={ins.id} className="rounded-lg border border-border px-3 py-2 text-sm">
                    <span className="text-xs uppercase text-muted-foreground">{ins.kind}</span>
                    <p className="font-medium">{isEn ? ins.titleEn : ins.titleAr}</p>
                    {ins.recommendationAr && (
                      <p className="text-muted-foreground text-xs mt-1">
                        {isEn ? ins.recommendationEn : ins.recommendationAr}
                      </p>
                    )}
                  </li>
                ))
              )}
              {priorities.length > 0 && (
                <li className="text-xs text-muted-foreground pt-2">
                  {t('أولوية:', 'Priority:')}{' '}
                  {priorities.slice(0, 3).map((p) => `#${p.rank}`).join(', ')}
                </li>
              )}
            </ul>
          )}

          {tab === 'scenario' && (
            <div className="space-y-3 max-w-md">
              <label className="text-sm block">
                {t('مبلغ بيع افتراضي (ر.س)', 'Hypothetical sale (SAR)')}
                <input
                  className="mt-1 w-full border border-border rounded-lg px-3 py-2 bg-background"
                  value={scenarioAmount}
                  onChange={(e) => setScenarioAmount(e.target.value)}
                />
              </label>
              <button
                type="button"
                disabled={busy}
                onClick={() => void runScenarioPreview()}
                className="rounded-lg bg-primary text-primary-foreground px-3 py-2 text-sm disabled:opacity-60"
              >
                {busy ? '…' : t('معاينة السيناريو (04A)', 'Preview scenario (04A)')}
              </button>
              {scenarioPreview && (
                <MainscenarioBlock preview={scenarioPreview} isEn={isEn} />
              )}
            </div>
          )}

          {tab === 'forecast' && forecast && (
            <div className="text-sm space-y-2">
              <p>
                {t('المقياس:', 'Metric:')} {forecast.metricId} · {forecast.method}
              </p>
              <ul>
                {forecast.points.map((pt) => (
                  <li key={pt.periodLabel}>
                    {pt.periodLabel}: {pt.value ?? pt.status}
                  </li>
                ))}
              </ul>
              <p className="text-muted-foreground text-xs">{isEn ? forecast.backtestNoteEn : forecast.backtestNoteAr}</p>
            </div>
          )}
        </>
      )}

      {onOpenMonitoring && (
        <button type="button" className="text-sm text-primary underline" onClick={onOpenMonitoring}>
          {t('مركز المراقبة والتنبيهات', 'Monitoring & risk center')}
        </button>
      )}
    </div>
  );
}

function Card({ label, value }: { label: string; value: string }) {
  return (
    <div className="mirbah-card p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-lg font-semibold">{value}</p>
    </div>
  );
}

function MainscenarioBlock({ preview, isEn }: { preview: AdminDecisionScenarioPreview; isEn: boolean }) {
  return (
    <div className="rounded-lg border border-amber-500/40 bg-amber-500/5 p-3 text-sm" data-testid="decision-scenario-preview">
      <p className="font-medium">{isEn ? preview.labelEn : preview.labelAr}</p>
      <p>
        {isEn ? 'Total hypothetical commission' : 'إجمالي عمولة افتراضية'}:{' '}
        <strong>{preview.totalHypotheticalCommissionSar}</strong> SAR
      </p>
      <p className="text-xs text-muted-foreground mt-1">{isEn ? preview.disclaimerEn : preview.disclaimerAr}</p>
    </div>
  );
}
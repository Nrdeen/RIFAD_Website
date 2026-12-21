import type { DecisionForecastBlock, DecisionMetricReading } from './decisionTypes';

/** Naive forecast — no fake confidence percentage. */
export function buildDecisionForecast(metrics: DecisionMetricReading[]): DecisionForecastBlock {
  const target = metrics.find((m) => m.id === 'listings_pending') || metrics[0];
  if (!target || target.status === 'missing' || target.value === null) {
    return {
      metricId: target?.id || 'unknown',
      method: 'naive_last_value',
      points: [
        { periodLabel: 'T+1', value: null, status: 'INSUFFICIENT_DATA' },
        { periodLabel: 'T+2', value: null, status: 'INSUFFICIENT_DATA' },
      ],
      backtestNoteAr: 'بيانات غير كافية للتوقع — لا نسبة ثقة.',
      backtestNoteEn: 'INSUFFICIENT_DATA for projection — no confidence %.',
      confidencePercent: null,
    };
  }
  const v = target.value;
  return {
    metricId: target.id,
    method: 'naive_last_value',
    points: [
      { periodLabel: 'T+1', value: v, status: 'projected' },
      { periodLabel: 'T+2', value: v, status: 'projected' },
    ],
    backtestNoteAr: 'توقع ساذج: يكرر آخر قيمة متاحة؛ أضعف من أي نموذج معايرة.',
    backtestNoteEn: 'Naive backtest: repeats last available value; weaker than a fitted model.',
    confidencePercent: null,
  };
}
import { computeSaleCommissionOutcome } from '../../financial/commissionOutcome';
import { createDefaultCommissionSettings } from '../../../src/lib/commission';
import type { DecisionScenarioPreview, DecisionScenarioSaleInput } from './decisionTypes';

const SCENARIO_SETTINGS = createDefaultCommissionSettings();

export function validateScenarioSales(sales: unknown): DecisionScenarioSaleInput[] {
  if (!Array.isArray(sales) || sales.length === 0) {
    throw new DecisionScenarioValidationError('مبيعات السيناريو مطلوبة.', 'sales_required');
  }
  if (sales.length > 20) {
    throw new DecisionScenarioValidationError('الحد الأقصى 20 عملية بيع افتراضية.', 'sales_limit');
  }
  const out: DecisionScenarioSaleInput[] = [];
  for (const row of sales) {
    if (!row || typeof row !== 'object') {
      throw new DecisionScenarioValidationError('صف غير صالح.', 'invalid_row');
    }
    const amount = Number((row as { saleAmountSar?: unknown }).saleAmountSar);
    if (!Number.isFinite(amount) || amount < 0 || amount > 50_000_000) {
      throw new DecisionScenarioValidationError('مبلغ البيع غير صالح.', 'invalid_amount');
    }
    const soldViaPlatform = (row as { soldViaPlatform?: unknown }).soldViaPlatform === true;
    const prior = Number((row as { priorPlatformSalesCount?: unknown }).priorPlatformSalesCount ?? 0);
    out.push({
      saleAmountSar: amount,
      soldViaPlatform,
      priorPlatformSalesCount: Number.isFinite(prior) ? Math.max(0, Math.floor(prior)) : 0,
    });
  }
  return out;
}

export function previewDecisionScenario(sales: DecisionScenarioSaleInput[]): DecisionScenarioPreview {
  const lineItems = sales.map((s) => {
    const outcome = computeSaleCommissionOutcome({
      settings: SCENARIO_SETTINGS,
      saleAmountSar: s.saleAmountSar,
      soldViaPlatform: s.soldViaPlatform,
      priorPlatformSalesCount: s.priorPlatformSalesCount ?? 0,
      userCreatedAt: new Date().toISOString(),
    });
    return {
      saleAmountSar: s.saleAmountSar,
      commissionAmountSar: outcome.commissionAmountSar,
      status: outcome.status,
      ratePercent: outcome.ratePercent,
    };
  });
  const totalHypotheticalCommissionSar = lineItems.reduce((sum, l) => sum + l.commissionAmountSar, 0);
  return {
    scenarioOnly: true,
    labelAr: 'سيناريو افتراضي — لا يُسجَّل كعمولة حقيقية',
    labelEn: 'Hypothetical scenario — never booked as real commission',
    totalHypotheticalCommissionSar,
    lineItems,
    disclaimerAr: 'المحرك المالي 04A فقط؛ القيم معزولة عن إجماليات التقارير الفعلية.',
    disclaimerEn: 'Uses 04A engine only; values isolated from actual report totals.',
  };
}

export class DecisionScenarioValidationError extends Error {
  constructor(
    message: string,
    public readonly code: string
  ) {
    super(message);
    this.name = 'DecisionScenarioValidationError';
  }
}
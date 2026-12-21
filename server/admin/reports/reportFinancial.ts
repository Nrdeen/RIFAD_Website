import crypto from 'node:crypto';
import { computeSaleCommissionOutcome } from '../../financial/commissionOutcome';
import { createDefaultCommissionSettings, type CommissionSettings } from '../../../src/lib/commission';
import type { AdminReportFinancialTotals, AdminReportReconciliationBlock } from './reportTypes';

export const DEFAULT_COMMISSION_SETTINGS_FIXTURE: CommissionSettings = {
  ...createDefaultCommissionSettings(),
  commissionRatePercent: 1,
};

export interface CommissionSampleRow {
  saleAmountSar: number;
  soldViaPlatform: boolean;
  priorPlatformSalesCount: number;
  userCreatedAt?: string;
  label: string;
}

/** Deterministic rows reused by tests and synthetic samples (no live marketplace). */
export const REPORT_FINANCIAL_FIXTURE_ROWS: CommissionSampleRow[] = [
  { label: 'platform_sale_a', saleAmountSar: 10_000, soldViaPlatform: true, priorPlatformSalesCount: 5 },
  { label: 'platform_sale_b', saleAmountSar: 25_000, soldViaPlatform: true, priorPlatformSalesCount: 0 },
  { label: 'off_platform', saleAmountSar: 50_000, soldViaPlatform: false, priorPlatformSalesCount: 2 },
  { label: 'platform_sale_c', saleAmountSar: 100_000, soldViaPlatform: true, priorPlatformSalesCount: 10 },
];

export function buildFinancialTotalsFromFixture(
  settings: CommissionSettings = DEFAULT_COMMISSION_SETTINGS_FIXTURE
): AdminReportFinancialTotals {
  let totalCommissionSar = 0;
  let exemptCount = 0;
  let pendingReviewCount = 0;
  for (const row of REPORT_FINANCIAL_FIXTURE_ROWS) {
    const outcome = computeSaleCommissionOutcome({
      settings,
      saleAmountSar: row.saleAmountSar,
      soldViaPlatform: row.soldViaPlatform,
      priorPlatformSalesCount: row.priorPlatformSalesCount,
      userCreatedAt: row.userCreatedAt,
    });
    totalCommissionSar += outcome.commissionAmountSar;
    if (outcome.isExempt || outcome.status === 'exempt' || outcome.status === 'not_applicable') {
      exemptCount += 1;
    }
    if (outcome.status === 'pending_review') pendingReviewCount += 1;
  }
  return {
    sampledCommissionRows: REPORT_FINANCIAL_FIXTURE_ROWS.length,
    totalCommissionSar,
    ratePercentApplied: settings.commissionRatePercent,
    exemptCount,
    pendingReviewCount,
  };
}

export function reconciliationChecksum(totals: AdminReportFinancialTotals): string {
  const payload = [
    totals.sampledCommissionRows,
    totals.totalCommissionSar.toFixed(2),
    totals.ratePercentApplied,
    totals.exemptCount,
    totals.pendingReviewCount,
  ].join('|');
  return crypto.createHash('sha256').update(payload).digest('hex').slice(0, 16);
}

export function buildReportReconciliation(
  totals: AdminReportFinancialTotals,
  settings: CommissionSettings = DEFAULT_COMMISSION_SETTINGS_FIXTURE
): AdminReportReconciliationBlock {
  return {
    schemaVersion: '2.2',
    commissionRatePercent: settings.commissionRatePercent,
    financialTotals: totals,
    checksum: reconciliationChecksum(totals),
  };
}
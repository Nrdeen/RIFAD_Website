# Phase 04A — Changelog and rollback (MIRBAH-005A)

Path: `C:\Users\nrdan\Desktop\saudiproje-main`.

## Rolled back (unauthorized Phase 04 gates)

| Gate | Phase 04 | Phase 04A |
| --- | --- | --- |
| &lt;50% of pricing reference | **400 `sale_amount_below_floor`** | Removed — optional admin anomaly note only |
| &lt;85% of reference | **`forcePendingReview` → `pending_review`** | Removed — note on `reviewNote` only, status stays `pending_payment` when commission due |
| Historic declare without listing | `pending_review` | Unchanged |

## Kept

- SEC-COM-01: owner `PATCH` `status=Sold` → **409 `sale_completion_required`**
- SEC-COM-02: `accepted_offer_requires_platform_sale`
- Positive/finite `saleAmountSar`, offer/listing reference math, server 1% commission
- `computeSaleCommissionOutcome` promo OR (days-first, then free listings)

## Changed files

- `server/financial/saleCompletion.ts`
- `server/repositories/jsonRepository.ts` / `postgresRepository.ts` (`forcePendingReview` only for historic declare)
- `src/lib/site-customization.ts` (promo banner copy)
- `tests/unit/sale-completion.test.ts`, `tests/integration/sec-com-regression.test.ts`
- `scripts/playwright-phase04a-financial.mjs`, `scripts/run-phase04a-verification.mjs`

## Rollback

1. Restore `rollback-pre-edit/` repository snapshots from Phase 04 bundle or VCS.
2. Remove optional anomaly helpers if reverting to blocking thresholds (`saleCompletion.phase04-blocking.ts` reference).
3. Re-run `npm test` with and without `DATABASE_URL`.

No commit/deploy in this ticket.
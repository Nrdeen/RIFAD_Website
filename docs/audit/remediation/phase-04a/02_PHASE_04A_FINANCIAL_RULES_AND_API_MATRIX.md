# Phase 04A — Financial rules and API matrix

## Commission

- Default **1%**, server-side `calculateCommissionAmount` + `roundCurrencySar`.
- Unified outcome: `server/financial/commissionOutcome.ts`.

## Promo exemption truth table

Settings: `promoEnabled`, `promoFreeDays` (30), `promoFreeListingsCount` (2).

| Step | Condition | Exempt? | Reason code |
| --- | --- | --- | --- |
| 1 | `promoEnabled=false` | No | — (1% applies) |
| 2 | Days since registration &lt; 30 | Yes | `promo_days` (all platform sales in window) |
| 3 | Else slots `promoFreeListingsCount - priorPlatformSalesCount` &gt; 0 | Yes | `promo_free_listings` |
| 4 | Else | No | 1% |

**Pre vs post Phase 04A on promo:** unchanged logic; Phase 04A only aligned `site-customization.ts` banner with days-first OR.

**Business decision (documented):** Marketing historically implied “2 sales OR 30 days”; code is **OR with days priority** — unlimited exempt sales inside 30 days, then two-sale counter.

## Sale amount (04A)

| Check | Behavior |
| --- | --- |
| Finite amount &gt; 0 | Required (`invalid_sale_amount`) |
| Reference from offer or listing×qty | Required for platform path |
| Deviation from reference | Optional `amountReviewNote` (advisory ratios 0.85 / 0.5) — **non-blocking** |
| Phase 04 &lt;50% reject | **Removed** |
| Phase 04 &lt;85% mandatory review | **Removed** |

## SEC-COM API matrix (HTTP)

| Case | Method | Expected |
| --- | --- | --- |
| SEC-COM-01 | `PATCH /listings/:id` `status=Sold` (owner) | **409** `sale_completion_required` |
| SEC-COM-01 | `POST …/mark-sold` | **200** + commission row |
| SEC-COM-02 | `mark-sold` + accepted offer + `soldViaPlatform:false` | **400** `accepted_offer_requires_platform_sale` |
| SEC-COM-02 | Low declared amount vs reference | **200** + `reviewNote` anomaly + `pending_payment` |
| Admin commissions | `GET /admin/commissions` (seller) | **403** |
| Admin commissions | `GET /admin/commissions` (admin) | **200** |
| Partial sale | `mark-sold` `soldQuantity` &lt; listing qty | **200**, listing **Published**, `isPartialSale=true` |

## Financial precision examples

| Sale (SAR) | Rate | Commission |
| --- | ---: | ---: |
| 5000 | 1% | 50.00 |
| 3333.33 | 1% | 33.33 |
| 1500.55 | 1% | 15.01 (halala rounding) |
| 1 | 1% | 0.01 |

Postgres path uses the same `saleCompletion` + `commissionOutcome` modules (repository parity).
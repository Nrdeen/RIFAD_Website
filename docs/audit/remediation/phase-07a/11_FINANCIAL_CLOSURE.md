# Phase 07A — Financial closure (04A)

| Scenario | Expected | Matrix ID | Result |
|----------|----------|-----------|--------|
| Sale 1400 SAR, promo disabled | 14 SAR commission | `financial_1400_commission_14` | PASS |
| Npromo seed seller | 14 SAR | `financial_npromo_seed_1400_to_14` | PASS |
| New seller with promo on | exempt / comm 0 documented | `financial_new_seller_mark_sold` | PASS (exempt allowed) |

Promo rules remain per `evaluateSellerCommissionEligibility` — proof path disables promo via admin PATCH only in harness.
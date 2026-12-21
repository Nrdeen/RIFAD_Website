# Phase 07 — Financial / commission (04A)

Examples verified on isolated JSON:

| Sale (SAR) | Rate | Expected commission | Check ID |
|------------|------|---------------------|----------|
| 1400 | 1% | 14 | `financial_1400_commission_14`, `financial_npromo_seed_1400_to_14` |

**Note:** Launch promo (`promo_free_listings`) exempts early seller sales unless admin sets `promoEnabled: false` or seller is outside promo window with prior sales consumed. Matrix disables promo via admin PATCH before mark-sold proof.
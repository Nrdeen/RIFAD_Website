# Phase 04A — Browser verification (Playwright)

Script: `scripts/playwright-phase04a-financial.mjs`  
Runner: `scripts/run-phase04a-verification.mjs` (isolated port, synthetic admin seed).

## Results

| ID | Status |
| --- | --- |
| seller_register | PASS |
| admin_login | PASS |
| listing_create | PASS |
| mark_sold_commission (80 SAR @ 1%) | PASS |
| sec_com_01_patch_blocked (409) | PASS |
| playwright_ui_flows desktop+mobile | PASS |

## Screenshots

Directory: `docs/audit/remediation/phase-04a/screenshots/`

| File | Viewport |
| --- | --- |
| `desktop-seller-dashboard.png` | 1280×800 |
| `desktop-seller-commission.png` | 1280×800 |
| `desktop-admin-commissions.png` | 1280×800 |
| `mobile-seller-dashboard.png` | 390×844 |
| `mobile-seller-commission.png` | 390×844 |
| `mobile-admin-commissions.png` | 390×844 |

Machine-readable: `playwright-phase04a-results.json`.
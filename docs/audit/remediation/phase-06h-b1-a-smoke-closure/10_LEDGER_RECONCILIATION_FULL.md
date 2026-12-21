# Full ledger reconciliation (B1 → B1-A → B1-FINAL)

## Cumulative outbound (cap **80**, never reset)

| Phase | Δ | Session total | Notes |
|-------|---|---------------|--------|
| B1 matrix + smokes | +19 | **19** | 2× connectivity + 17 committed case units |
| B1-A customer rerun | +2 | **21** | EV-030, EV-084 only |
| B1-A admin attempts | +0 committed | 21 | First admin hit **429** before `commit()`; 4 skipped (no API) |
| B1-FINAL preflight | +1 | 22 | Minimal `gemini-3.8-flash` smoke |
| B1-FINAL admin PASS ×3 | +3 | **25** | ADM-EV-008, `06ca_commissions_financial_ar`, ADM-EV-010 |
| B1-FINAL admin 503 ×2 | +0 committed | 25 | ADM-EV-190, `06ca_analytics_7d_ar` — error before ledger commit |
| B1-PRIMARY-FINAL | +1 | 26 | `06ca_analytics_7d_ar` PASS on 3.8-flash; ADM-EV-190 503 (no commit) |
| B1-PRIMARY-FINAL + B1-CONTINGENCY | +12 | **38** | +1 admin PASS + 12 contingency (customer-surface quota) |

**Remaining under cap:** 42.

Authoritative post-audit ledger: `16_FINAL_CUMULATIVE_OUTBOUND_LEDGER.json` (includes orphan-run disclosure).

## Provider events counted in narrative (not always in ledger)

| Event | When | Ledger? |
|-------|------|---------|
| Customer connectivity OK | B1 | Yes (`smoke_customer`) |
| Admin connectivity OK / empty body | B1 | Yes (`smoke_admin`) |
| Admin **503** | B1 (5 cases) | Often **no** commit |
| Admin **429** | B1-A | **No** commit on failing attempt |
| Admin **503** | B1-FINAL (2 cases) | **No** commit |

## Smoke cases vs outbound units

- **24** eval cases ≠ 24 ledger rows: admin tool turns may imply multiple HTTP calls per **one** runner commit; failed throws skip commit though upstream may have been contacted.

Authoritative ledger: `06_CUMULATIVE_OUTBOUND_ACCOUNTING.json` → `fullLedger`.
# Functional evidence reconciliation (RIFAD-015 vs 015A)

| RIFAD-015 claim | Prior evidence gap | 015A closure |
|-----------------|-------------------|--------------|
| Responsive 360–1920 AR/EN | Reused auth screenshots | **PASS** — **594** PNGs (`SCREENSHOTS_INDEX.json`); UAC 176 + admin 240 + public/listing/messages on isolated JSON server (`run-rifad-015a-responsive-evidence.mjs`) |
| WCAG contrast | 71 axe nodes BLOCKED | **PASS** — token closure; 0 contrast nodes in 28-scan matrix |
| PG load medium/large | Tier1 only | **PARTIAL** — `04_LOAD_PG_MEDIUM_LARGE.json` 25k/50k listing bulk on disposable PG; ~52% HTTP errors on mixed admin/auth probes (documented) |
| Browser matrix | Playwright smoke | **PASS** — retained `015` `03_BROWSER_MATRIX.json`; 015A server rebuild |
| PDF/XLSX/CSV exports | Not re-run in 015 | **SKIPPED** — no new export files; prior admin report unit/integration suites still in **267** |
| SMS OTP | BLOCKED | **BLOCKED** — unchanged |
| Production deploy | Out of scope | **N/A** |

Synthetic isolated regression added: `tests/unit/rifad-015a-contrast-tokens.test.ts` (gold-hover token lock).
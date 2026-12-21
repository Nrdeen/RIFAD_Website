# 25 — CMS 20 scenarios (§9)

**Source of truth:** `docs/audit/remediation/rifad-dynamic-cms-owner-management/14_OWNER_ACCEPTANCE_SCENARIOS.md`  
**Run:** 2026-12-20 isolated JSON + Playwright — **20/20 PASS** (not re-run this closure; implementation unchanged).

| ID | Name | Status | Evidence |
|---|---|---|---|
| S1 | Promotional bar draft/publish | **PASS** | `rifad-dynamic-cms-.../evidence/acceptance/screenshots/S01-*` |
| S2 | Homepage banner AR/EN | **PASS** | S02 screenshots |
| S3 | Scheduled banner + restart | **PASS** | S03 screenshots |
| S4 | Shared inner banner background | **PASS** | S04 |
| S5 | Page-specific banner | **PASS** | S05 |
| S6 | Mobile-only banner image | **PASS** | S06 |
| S7 | Dark logo only | **PASS** | S07 |
| S8 | Homepage section order | **PASS** | S08 |
| S9 | Contact info footer | **PASS** | S09 |
| S10 | AR/EN independent | **PASS** | S10 |
| S11 | SEO output | **PASS** | S11 |
| S12 | Revision rollback | **PASS** | S12 |
| S13 | Publish persists restart (JSON + **PG re-verified** 2026-12-21) | **PASS** | S13 + `evidence/acceptance-closure-cms-pg-20261221.txt` |
| S14 | No overwrite on startup | **PASS** | S14 |
| S15 | Unauthorized rejected | **PASS** | S15 |
| S16 | Malicious HTML/URLs | **PASS** | S16 |
| S17 | Ordinary users blocked | **PASS** | S17 |
| S18 | Commission unaffected | **PASS** | S18 |
| S19 | Media delete protection | **PASS** | S19 |
| S20 | Default appearance unchanged | **PASS** | S20 |
# RIFAD-014C — Accessibility closure report (WCAG 2.2 AA orientation)

**Canonical repo:** `C:\Users\nrdan\Desktop\saudiproje-main`  
**Scan harness:** Playwright + `@axe-core/playwright` (`scripts/rifad-014c-a11y-matrix.mjs`)  
**Evidence server:** `http://127.0.0.1:3097` (isolated `APP_PORT`, built `dist`, disposable `DATA_DIR` — port **3002** untouched)

## Methodology (014A/014B parity)

- `waitUntil: networkidle`, wait `#main-content` (UAC: `#main-content` or account shell).
- **28 scans:** 7 public routes × AR/EN × mobile (390) / desktop (1280); **11 UAC** `/account/*`; **/admin** when admin login succeeds.
- Seller `0598880204` / admin `0593100100` (synthetic harness credentials — not `khaled.admin`).

## Violation reconciliation

| Rule (node totals) | Before 014C kickoff | After 014C remediation | Owner / visual |
|--------------------|---------------------|-------------------------|----------------|
| `color-contrast` | 70 | 70 | **BLOCKED** — palette/tokens; inventoried in `03_CONTRAST_INVENTORY.json`; no unauthorized color changes |
| `region` | 56 → 28 mid-pass | **0** | Structural landmarks (skip link in site header, `SeoRouteHead` h1 inside `#main-content`, announcement + toast inside `<main>`) |
| `label-content-name-mismatch` | 4 | **0** | Auth social buttons, password label, `IntlPhoneField` country control naming |
| `landmark-unique` | 4 | **0** | Nested duplicate `section` on listings hero — hero wrapper → `div` |
| `dlitem` / `definition-list` | 0 in axe matrix | 0 | Extra hardening: `DashboardView`, calculators, `ListingDetailView` (`contents` pattern), `PageBanner` stats |

**Scan-level violation count sum:** 48 (kickoff) → **12** (after; only `color-contrast` remains).  
**Delta vs 014B full matrix (60):** −48 at node level for non-contrast rules cleared.

## Keyboard / focus / RTL

- Skip link: focusable, moved into site `<header>` with AR/EN copy.
- AR RTL / EN LTR: matrix covers both locales; auth labels localized.
- Touch targets: existing `min-h-[44px]` patterns preserved on primary auth controls.

## Contrast owner approval

No ratio-changing token edits in 014C. Samples captured to `03_CONTRAST_INVENTORY.json` for owner palette decision (same stance as 014B `DOC_ONLY`).

## Regression gate

`npm test`: **266/266** PASS (`00_PHASE0_BASELINE_TEST.txt` + post-fix runs).

## Verdict

| Area | Classification |
|------|----------------|
| Semantic / landmark / naming fixes | **PASS** |
| WCAG 2.2 AA full conformance | **PARTIAL** (contrast **BLOCKED** pending owner) |
| Unified logo trial | **UNCHANGED** — `HEADER_LOGO_TRIAL_ACTIVE`; no unauthorized branding |
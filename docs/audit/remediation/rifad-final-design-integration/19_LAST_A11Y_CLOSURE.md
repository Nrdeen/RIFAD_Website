# 19 — Last closure: accessibility + dynamic routes

**Executed:** 2026-12-20 (Europe/Istanbul)  
**Project:** `C:\Users\nrdan\Desktop\saudiproje-main` (local only, no commit/push)

## 1. Axe remediation (before → after)

| Metric | Before (`artifacts/a11y-axe-before.json`) | After (`artifacts/a11y-axe.json`, core matrix) |
|--------|-------------------------------------------:|-----------------------------------------------:|
| **Total violation nodes (summed)** | **108** | **0** |
| Rules involved | `landmark-one-main`, `page-has-heading-one` only (54 scans × 2) | — |
| Core scan shape | — | 7 routes × 2 viewports × 2 locales (28 cells) |

### Root causes fixed (shared)

| Rule | Root cause | Fix | Files |
|------|------------|-----|-------|
| `landmark-one-main` | Nested `<main>` (App shell + account center / newsletter) | Single app-level `<main id="main-content">`; account panel → `<div>`; newsletter → `<section aria-labelledby>` | `src/App.tsx`, `AccountLayout.tsx`, `NewsletterTokenView.tsx` |
| `page-has-heading-one` | Loading/error shells without `h1`; lazy fallback used `h2`-only pattern | Loading/error states expose visible `h1`; `PageFallback` uses `h1` for loading label | `src/App.tsx` |
| (harness blocker) | Dev `express.static` on `/src/assets/images` served JPEG for Vite `?import` modules → React never mounted | Serve that path via static **only in production**; Vite owns it in dev | `server.ts` |
| `color-contrast` (EN only, post-mount) | Promotional banner CTA gold on brown bar below 4.5:1 | Slightly lighter link token on brown bar tone only | `src/App.tsx` (`SiteAnnouncementBanner`) |

### Harness

- Isolated server: `SERVE_FRONTEND=true`, `DISABLE_HMR=true`, seeded JSON (`isolatedMirbahHarness`).
- Scripts: `run-rifad-final-design-axe-core.mjs`, `rifad-final-design-axe.mjs`, `run-rifad-final-design-dynamic-routes.mjs`.
- Vite middleware HMR: `{ server: httpServer }` when HMR enabled (fixes wrong `:5173` socket in integrated dev).

## 2. Dynamic route verification (Playwright)

**Artifact:** `artifacts/dynamic-routes.json`  
**Last run:** 48 pass, 0 warn, 0 fail, 8 skip

| Probe | Roles / notes |
|-------|----------------|
| `/add`, `/dashboard/profile`, `/messages` | Synthetic seller (`0598880204`) |
| `/sellers/:userId` | Breeder profile from bootstrap sellers |
| `/listings/:id` | **skip** — seed has no published listing in public directory API (`no_published_listings_in_seed`) |
| `/admin/overview`, `/admin/listings` | Synthetic admin |
| Matrices | AR/EN × light/dark × mobile (390) + desktop (1280) |

## 3. Visual protection

- Prod logic unchanged: `src/lib/api.ts` SHA256 unchanged vs integration baseline.
- Tasmem4 pixel parity / live CMS data deltas: unchanged from doc **12**; **owner visual approval remains pending** (not re-run in this closure).

## 4. Regression

| Gate | Result |
|------|--------|
| `npm test` | **292 / 292** pass |
| `npm run lint` | PASS |
| `npm run build` | PASS |
| Playwright visual matrix | **1008 / 1008** (prior closure; not re-run — a11y fixes did not invalidate) |
| Core axe | **0** violations |
| Dynamic routes | **48 pass**, 8 skip (listing id) |

## 5. Modified files (this closure)

```
server.ts
src/App.tsx
src/components/accountCenter/layout/AccountLayout.tsx
src/components/NewsletterTokenView.tsx
scripts/isolated-main-check.mjs
scripts/rifad-final-design-axe.mjs
scripts/rifad-final-design-dynamic-routes.mjs
scripts/rifad-final-design-axe-contrast-debug.mjs
scripts/run-rifad-final-design-axe-core.mjs
tests/unit/rifad-final-design-integration-closure.test.ts
docs/audit/remediation/rifad-final-design-integration/14_ACCESSIBILITY_RESULTS.md
docs/audit/remediation/rifad-final-design-integration/18_FINAL_INTEGRATION_VERDICT.md
docs/audit/remediation/rifad-final-design-integration/19_LAST_A11Y_CLOSURE.md
docs/audit/remediation/rifad-final-design-integration/artifacts/a11y-axe.json
docs/audit/remediation/rifad-final-design-integration/artifacts/a11y-axe-after.json
docs/audit/remediation/rifad-final-design-integration/artifacts/dynamic-routes.json
```

## 6. Remaining limitations

- Full 9×3×2 axe matrix not re-run after **0** on core subset; prior structural issues addressed at shell level.
- Listing detail Playwright probe skipped until seed includes a **Published** public listing.
- Owner preview `:3002` restarted after agent session (local `.env` untouched).
- WCAG conformance not claimed; axe is automated sampling only.

## 7. Technical integration verdict

**CONDITIONAL_PASS**

Technical gates for code, tests, build, core axe, and dynamic routes are met. **Full PASS** is withheld because **owner visual sign-off on Tasmem4 vs prod PNG review remains pending** (explicit product gate), and listing-detail dynamic probe is skipped on synthetic seed.
# §7 — Homepage section audit

Source: `HomeSections.tsx`, `HomeCelebimLowerSections.tsx`, `App.tsx` composition; visuals: `1920_ar_home` full-page capture.

| # | Section (component) | Purpose | Findings |
|---|---------------------|---------|----------|
| 1 | `DynamicHeroBanner` (home) | Value prop + CTA | Strong heritage palette; CTA competes with AI widget (z-index overlap risk on 390px — verify 08C). |
| 2 | `HomeStatsStrip` | Social proof counts | Links to listings/breeders/breeds/regions — good IA anchors. |
| 3 | `HomeCategoriesSection` | Category entry | Uses `SAUDI_CATEGORY_TREE`; dense on 360px — horizontal scroll acceptable. |
| 4 | `HomeBreedsSection` | Breed discovery | Card grid; bilingual via `trBreedName`. |
| 5 | `HomeBreedersSection` | Featured breeders | Shows stars; relies on API rating defaults (see UX-001). |
| 6 | `HomeTrustSection` | Trust pillars | Long copy block; readable Tajawal. |
| 7 | `HomeRegionsSection` | Geo coverage | Map/list hybrid. |
| 8 | `HomeServicesSection` | Services funnel | Routes to `/services`. |
| 9 | `HomePricingSection` | Plans teaser | Routes to `/pricing`. |
| 10 | `HomeNewsletterSection` | Lead capture | Form only — no validation UX audit in 08A. |
| 11 | `HomeQuickContactSection` | Support | Duplicates footer contact — acceptable redundancy. |
| 12 | Footer (global) | Legal/links | Dark shell `#291E14` / tokens in `index.css`. |

**Verdict:** Coherent vertical story; no blocking IA issues. Polish (spacing rhythm EN vs AR) deferred to **08B**.
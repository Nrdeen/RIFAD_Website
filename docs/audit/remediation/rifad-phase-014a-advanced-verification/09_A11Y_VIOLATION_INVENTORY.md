# A11y violation inventory (43 baseline → 48 post-014A scan)

**Baseline:** `rifad-phase-013-compatibility-quality/a11y-axe-matrix.json` (43, `domcontentloaded`).

**After fixes:** `10_A11Y_BEFORE_AFTER_MATRIX.json` (`networkidle`, wait `#main-content`).

**Non-visual fixes applied:**
- Skip link → `#main-content` in `index.html`
- Visually hidden `<h1>` per route in `SeoRouteHead.tsx`
- Harness uses `APP_PORT` to avoid port 3002 / `.env` collision

## Rule totals (post-scan node counts)

| Rule | Nodes | Severity | Root cause | Safe fix in 014A? |
|------|-------|----------|------------|-------------------|
| `color-contrast` | 42 | serious | Theme tokens / marketing colors | **No** (visual) |
| `region` | 40 | moderate | Orphaned content vs landmarks | Partial — needs layout pass |
| `dlitem` | 56 | serious | DL markup in pricing/footer | **No** (structure redesign) |
| `definition-list` | 8 | serious | Same | **No** |
| `landmark-unique` | 4 | moderate | Nested `<main>` in some views | **Deferred** (UI freeze) |

**Removed vs baseline (sample):** `landmark-one-main`, `page-has-heading-one` on several routes.

**No WCAG 2.2 AA conformance claim.**
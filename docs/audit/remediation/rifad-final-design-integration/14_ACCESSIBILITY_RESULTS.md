# 14 — Accessibility (axe) results

**Artifacts:**  
- Before: `artifacts/a11y-axe-before.json` (closure pre-remediation)  
- After: `artifacts/a11y-axe.json` / `artifacts/a11y-axe-after.json` (core matrix, post-remediation)  
**Scripts:** `scripts/run-rifad-final-design-axe-core.mjs` → `scripts/rifad-final-design-axe.mjs` (`@axe-core/playwright`)  
**Scope:** Core matrix = 7 routes × mobile + desktop × AR + EN on isolated seeded JSON server. Not a WCAG conformance audit.

## Before → after

| Metric | Before | After (core) |
|--------|-------:|-------------:|
| **Summed violation nodes** | **108** | **0** |
| Distinct rules | `landmark-one-main`, `page-has-heading-one` | — |
| Scans with errors (harness) | 0 | 0 |

## Before: grouping (108)

| Rule | Count | Root cause | Severity |
|------|------:|------------|----------|
| `landmark-one-main` | 54 | Multiple or missing document `<main>` (nested account/newsletter mains; incomplete shell before bootstrap) | moderate |
| `page-has-heading-one` | 54 | No level-1 heading in document when shell mounted | moderate |

Shared components: `App.tsx` shell, `AccountLayout.tsx`, `NewsletterTokenView.tsx`, loading `PageFallback`.

## After: fixes (no rule disables, no fake sr-only h1)

- Single `main#main-content` in `App.tsx` including loading/error states with visible `h1`.
- Account center inner landmark demoted to `<div id="account-center-panel">`.
- Newsletter token view uses `<section aria-labelledby="…">` instead of `<main>`.
- Dev server: `/src/assets/images` static mount only in production so Vite can compile `?import` image modules (unblocks Playwright/axe on integrated dev).
- EN promotional banner CTA contrast on brown bar (`#DCBA7C` on `#4E3B29`).

Detail log: [19_LAST_A11Y_CLOSURE.md](19_LAST_A11Y_CLOSURE.md).

## Re-run

```bash
node scripts/run-rifad-final-design-axe-core.mjs
```

Full 9×3×2 matrix: omit `RIFAD_AXE_CORE` in runner env and use `scripts/run-rifad-final-design-axe-only.mjs` (longer).
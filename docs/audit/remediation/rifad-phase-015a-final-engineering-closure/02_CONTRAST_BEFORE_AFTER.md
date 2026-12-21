# Contrast closure — before / after (owner-authorized minimal tokens)

**Scope:** Preserve brown/gold/white brand; no page redesign; unified header logo trial unchanged.

## Token adjustments (light theme)

| Token | Before (hex) | After (hex) | Ratio vs `#FFFFFF` | Ratio vs `#F3ECE0` (surface-warm) | Role |
|-------|----------------|-------------|---------------------|-----------------------------------|------|
| `--color-gold-hover` | `#9A7440` | `#7A582B` | 4.25 → **6.45** | 3.62 → **5.49** | Accent text on light surfaces |
| `--color-chart-area` | `#9A7440` | `#7A582B` | (charts only) | — | Chart fill legibility |
| `.owner-console` `--color-gold-hover` | `#9A7440` | `#7A582B` | aligned with root | — | Admin desk shell |

**Unchanged:** `--color-gold` `#C79A54` (fills, rings, dark-mode text on dark canvas), `--color-green` family, canvas/surface creams.

**Component tweak:** `Header.tsx` nav chip `text-[#9A7440]` → `text-[#7A582B]` (one hardcoded legacy match).

## Axe matrix (28 scans, UAC + admin included)

| Metric | Before | After |
|--------|--------|-------|
| Violation sum | 12 scans × contrast only | **0** |
| `color-contrast` nodes | **71** | **0** |
| Other rules | 0 | 0 |

Evidence: `02_A11Y_BEFORE_MATRIX.json`, `02_A11Y_AFTER_MATRIX.json` (port **3098**, built `dist`).

## Screenshots

| File | Notes |
|------|--------|
| `screenshots/contrast-home-ar-mobile-before-ref.png` | Reference palette from rollback build (optional) |
| `screenshots/contrast-home-ar-mobile-after.png` | Post-015A token on `/` AR 390px |
| `screenshots/contrast-pricing-en-desktop-after.png` | Gold accent density on `/pricing` EN 1280px |

Captured via `scripts/rifad-015a-contrast-screenshots.mjs`.

## Visual impact

Gold **fills** and CTA chips (`#C79A54` + `#1A140D` ink) unchanged. Readable gold **labels** shift slightly darker toward existing `--color-green-ink` — still within Saudi heritage brown-gold lane; no new palette family introduced.
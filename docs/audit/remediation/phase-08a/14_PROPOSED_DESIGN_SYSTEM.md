# §14 — Proposed design system (documentation only)

**Status:** NOT IMPLEMENTED — no `src` / CSS edits in phase 08A.  
**Machine-readable sketch:** `artifacts/design-tokens-proposed.json`.

## Goals (08B–08C)

1. **Semantic token names** — map `--color-green` → `--color-brand-primary` without changing HEX initially.
2. **Rating honesty** — distinct visual for “no ratings yet” vs averaged score (pairs with UX-001).
3. **Elevation scale** — 3 shadow steps for cards/modals (today: border-only).
4. **Focus ring token** — single `--focus-ring` applied to mega menu + cards.
5. **Light-first marketing** — optional `:root[data-theme=light]` marketing pages while keeping admin dark.

## Component priorities

| Tier | Components | Rationale |
|------|------------|-----------|
| P0 | `Header`, listing card, breeder card | Highest traffic |
| P1 | `DynamicHeroBanner`, dashboard tables | Conversion + ops |
| P2 | Calculators, AI widget | Secondary journeys |

## Site customization alignment

Keep `site-customization.ts` as runtime theme injector; proposed tokens remain overrides, not hard-coded HEX in TSX.

**Acceptance for 08B:** Figma/CSS token parity doc + Storybook-style swatch page — still read-only until 08B branch opens.
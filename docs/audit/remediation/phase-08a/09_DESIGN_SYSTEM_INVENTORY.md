# §9 — Design system inventory (source-derived)

**Authoritative extract:** `artifacts/design-tokens-current.json` (parsed from `src/index.css` `:root`).  
**Components:** `artifacts/component-inventory.json` (60 TSX clusters).

## Color (HEX from CSS — not guessed)

| Token | HEX | Usage |
|-------|-----|--------|
| `--color-green` | `#6D4E2B` | Primary brand / buttons |
| `--color-gold` | `#C79A54` | Accent, charts |
| `--color-ink` | `#F5EFE4` | Body on dark surfaces |
| `--color-canvas` | `#1E1711` | Page background (dark theme default in extract) |
| `--color-border` | `#423222` | Dividers |
| `--color-footer` | `#16100B` | Footer shell |

Light surfaces also define cream/white pairs in the same file — theme toggle swaps classes at app shell.

## Typography scale

| Token | Value |
|-------|--------|
| `--type-page-size` | `clamp(1.75rem, 1.35rem + 1.4vw, 2.25rem)` |
| `--type-section-size` | `clamp(1.375rem, 1.2rem + 0.6vw, 1.75rem)` |
| `--type-body-size` | `1rem` / leading `1.75` |
| Fonts | Tajawal body; Aref Ruqaa display; JetBrains Mono in admin numerics |

## Layout primitives

- `--bar-height: 72px` sticky header.
- Scrollbar colors tokenized (`--scrollbar-thumb` `#5C432B`).
- Shared cards: `.surface-card`, gold borders — used across listings and breeders.

## Admin vs consumer

- `AdminDashboardPanel` + chart tokens (`--color-chart-bar`, grid `#423222`) form a sub-skin on same token file.

**NOT IMPLEMENTED:** token rename to semantic `--color-primary` — see `14_PROPOSED_DESIGN_SYSTEM.md`.
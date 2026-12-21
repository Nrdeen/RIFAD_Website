# 03 — Mobile design tokens

Declared in `src/index.css` `:root`:

| Token | Value |
|-------|--------|
| `--rifad-page-pad-mobile` | 16px |
| `--rifad-touch-target` | 44px |
| `--rifad-mobile-nav-h` | 3.75rem |
| `--rifad-mobile-header-h` | 3.5rem (applied ≤767px on `.souq-header-inner`) |

Utility: `.rifad-mobile-page-gutter` for page inline padding.

Bottom nav uses `env(safe-area-inset-bottom)` (existing + touch row min-height).
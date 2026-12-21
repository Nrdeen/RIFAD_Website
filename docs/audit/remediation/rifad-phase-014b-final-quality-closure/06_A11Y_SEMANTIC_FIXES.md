# A11y semantic fixes (non-visual)

| Area | Change |
|------|--------|
| `DynamicHeroBanner.tsx` | Valid `dl`/`dt`/`dd` ordering (`contents` + sr-only `dt`) |
| `PricingView.tsx` | Invalid `dl` → semantic `ul`/`li` (same grid classes) |
| `BreedsAndPricesView.tsx` | Nested `<main>` → `<section aria-labelledby>` + heading id |
| `MessagesView.tsx` | Conversation pane `<main>` → `<section>` |
| `MaraiAdminShell.tsx` | Duplicate `<main>` → `<div>` (App `#main-content` retained) |
| `App.tsx` | `Footer` moved inside `#main-content` landmark |
| `index.html` | Removed duplicate skip link (App provides focusable skip) |

**Not changed:** color tokens (`color-contrast` inventoried only in `03_CONTRAST_INVENTORY.json`).
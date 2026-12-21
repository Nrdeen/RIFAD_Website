# 014C semantic / a11y code changes

| File | Change |
|------|--------|
| `App.tsx` | `SeoRouteHead` + announcement + toast inside `<main>`; skip link removed from app root |
| `Header.tsx` | Skip link inside site header; `aria-label` on banner landmark |
| `AuthView.tsx` | Password label structure; social OAuth visible names; phone required asterisk `aria-hidden` |
| `IntlPhoneField.tsx` | Country control `aria-label` includes dial code; document `lang` fallback |
| `ListingsHeroBanner.tsx` | Hero wrapper `section` → `div` (fix duplicate landmark with directory section) |
| `DashboardView.tsx` | Profile stats invalid `dl` → `ul` |
| `FeedCalculatorView.tsx` / `TransportCalculatorView.tsx` | Result breakdown `dl` → `ul` |
| `ListingDetailView.tsx` / `PageBanner.tsx` | `dl` direct children via `contents` |
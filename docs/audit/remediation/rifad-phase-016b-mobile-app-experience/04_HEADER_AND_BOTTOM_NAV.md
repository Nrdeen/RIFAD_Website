# 04 — Header & bottom navigation

- **Header:** Mobile height reduced via `--rifad-mobile-header-h` + 16px horizontal pad; desktop `--bar-height` unchanged.
- **Bottom nav:** Five tabs Home / **Marketplace** (`bottomNavListings` → EN Marketplace, AR السوق) / Add / Messages / Account — `MobileBottomNav.tsx`, `data-testid="mobile-bottom-nav"`.
- **Safe area:** Nav `pb-[max(0.35rem,env(safe-area-inset-bottom))]` preserved.
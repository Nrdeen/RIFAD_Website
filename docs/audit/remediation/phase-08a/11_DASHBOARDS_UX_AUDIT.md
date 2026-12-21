# §11 — Dashboards UX audit

**Captures:** `1920_ar_dashboard_my-listings`, `1920_ar_admin_overview` (synthetic seller + seed admin).

## Seller dashboard (`DashboardView`)

- Tab shell: listings, wallet, commission, settings (router `dashboard/*`).
- My Listings: table/cards with status chips; empty states use illustration + CTA to `/add`.
- **Observation DB-001:** EN locale not captured for dashboard — Arabic RTL layout **PASS** at 1920.

## Admin (`AdminDashboardPanel`)

- Overview KPI cards + charts using chart tokens (`#C79A54` bars).
- Sidebar depth matches `router` admin routes (users, listings moderation, design/site customization).
- **Observation DB-002:** JetBrains Mono numerics improve scanability; contrast on chart grid `#423222` vs muted labels **AA-ish** — formal contrast math in `13_ACCESSIBILITY_PRELIMINARY.md`.

## Site customization (read-only)

- `site-customization.ts` presets (heritage green/gold) align with CSS tokens; admin can override hero copy — no live `data/store.json` touched in 08A.

**NOT IMPLEMENTED:** dashboard information density redux (08E).
# Preservation Report — Account Center Integration

## Preserved (unchanged behavior & components)

- **Header / mobile nav** — `src/components/Header.tsx`; account menu still deep-links to dashboard tabs.
- **Footer** — `src/components/Footer.tsx` + official **BrandLogo** (open silhouette; no medallion CSS).
- **Listing cards** — `src/components/ListingCard.tsx` used in favorites, overview highlights, and seller grid via `AccountListingCard` + listing bridge (no design `PreviewListingCard` in production).
- **Administrator dashboard** — `AdminDashboardPanel` at `/admin`; `DashboardView.tsx` retained on disk but no longer mounted from `App.tsx`.
- **AI assistant widget** — `AiAssistantWidget` unchanged in app shell.
- **Marketplace routes** — listings, detail, auth, commissions page, etc.

## Intentionally not imported from design repo

`TopHeader`, `Footer`, `PreviewToolbar`, `ScreenshotsGallery`, `mockData`, preview auth, role switchers.
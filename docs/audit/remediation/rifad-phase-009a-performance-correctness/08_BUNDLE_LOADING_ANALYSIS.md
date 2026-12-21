# vendor-charts bundle analysis

**Artifact size (post-build):** `vendor-charts-*.js` **486 568 bytes** raw, **~136 KB gzip** (Vite build log).

## Loading behavior

- Chunk is **separate** from `index-*.js` (362 KB raw) and **not** on initial `/` unless a route importing Recharts loads.
- Primary consumers: seller `DashboardView`, admin analytics panels (`AdminDashboardPanel` 250 KB raw lazy chunk).
- **Home / listings directory:** does not need charts chunk on first paint — confirmed via lazy `App.tsx` routes.

## Parse cost

- Lab desktop median FCP **~720 ms** with charts **not** required for homepage (`07`).

## Recommendations (no change in 009A — owner approval)

- Defer admin-only charts behind `AdminDashboardPanel` already split; optional future `manualChunks` to isolate admin charts only.
- No library swap per ticket rules.
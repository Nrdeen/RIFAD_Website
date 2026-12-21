# Root cause — blank `/profile`

## Symptom

Logged-in user navigates to `/profile` → empty `<main>`, no `.account-center-root`, console:

`Failed to fetch dynamically imported module: .../AccountCenterView.tsx`

Network 404s on:

- `src/components/accountCenter/data/format.ts`
- `src/components/accountCenter/data/labels.ts`
- `src/components/accountCenter/data/subscriptionCatalog.ts`

## Cause

`VITE_FS_DENY` / `vite.config.ts` `server.fs.deny` included `**/data/**`. That pattern matches **any** path segment named `data`, including Account Center helpers under `src/components/accountCenter/data/`. Vite correctly refused to serve those files; the lazy chunk for `AccountCenterView` failed.

This was **not** a routing redesign issue: `/profile` → `dashboard` + `dashboardTab: 'profile'` was already correct.

## Fix

1. Relocate helpers to `src/components/accountCenter/catalog/` (outside denied path).
2. Narrow deny list to repository storage only: `data/**` (not `**/data/**`) in `vite.config.ts` and `server.ts`.
3. Defensive tab wiring: `requestedTab={dashboardRequestedTab ?? activeDashboardTab}` in `App.tsx`.

## Verification

`npx tsx scripts/probe-profile-blank.ts` → `root: 1`, `profileHeading: 1`, `mainTextLen > 0`.
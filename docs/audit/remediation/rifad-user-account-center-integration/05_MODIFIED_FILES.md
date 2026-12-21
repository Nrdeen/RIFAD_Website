# Modified / Added Files

## Rollback snapshot

`C:\Users\nrdan\Desktop\RIFAD_ACCOUNT_CENTER_ROLLBACK_20261219.zip` — `DashboardView.tsx`, `App.tsx`, `router.ts` (pre-integration).

## Core integration

- `src/components/AccountCenterView.tsx` (new)
- `src/App.tsx` — lazy-load `AccountCenterView` instead of `DashboardView`
- `src/lib/router.ts` — `/account/:tab` parsing
- `src/lib/account-routes.ts` (new)

## Account center module (from admin2, adapted)

- `src/components/accountCenter/config/routes.ts`
- `src/components/accountCenter/layout/AccountLayout.tsx`
- `src/components/accountCenter/pages/*.tsx` (11 pages)
- `src/components/accountCenter/ui/Primitives.tsx`
- `src/components/accountCenter/dialogs/AccountDialogs.tsx`
- `src/components/accountCenter/types/account.ts`
- `src/components/accountCenter/data/format.ts`, `labels.ts`, `subscriptionCatalog.ts`
- `src/components/accountCenter/lib/mapProduction.ts`, `analyticsFromListings.ts`
- `src/components/accountCenter/adapters/AccountListingCard.tsx`, `listingBridge.tsx`

## Preserved but unused at runtime

- `src/components/DashboardView.tsx` (rollback reference)
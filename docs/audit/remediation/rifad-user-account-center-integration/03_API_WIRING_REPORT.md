# API & Data Wiring Report

## Bootstrap / handlers (from `App.tsx`)

`AccountCenterView` receives the same handler bundle previously passed to `DashboardView`:

- Listings, categories, breeds, regions, sellers
- Favorites / likes IDs
- Conversations, notifications
- Commission settings, eligibility, `myCommissionRecords`
- `onMarkSold`, `onSendMessage`, `onToggleFavorite`, `onRefreshData`, `onOpenPricing`, `onOpenCommissionPage`

## Direct API calls inside account center

| Action | API |
|--------|-----|
| Profile save | `api.completeProfile({ phone, name })` |
| Change password | `api.changePassword({ currentPassword, newPassword })` |

## Mappers (`src/components/accountCenter/lib/mapProduction.ts`)

- `User` + `SellerProfile` → design `UserProfile` / `UserRole`
- `Listing` → `LivestockListing` (for page props)
- `Conversation` → design chat model
- `AppNotification` → design notification cards
- `CommissionRecord` → `FinancialDue`

## Analytics (`analyticsFromListings.ts`)

Halali and Reports charts use **aggregated seller listing metrics** (views, bids, sold revenue), not static mock series.

## Subscription catalog

`subscriptionCatalog.ts` mirrors public tier copy; **current plan** is inferred from seller verification (`basic` vs `breeder_plus`). Plan changes route to marketplace **pricing** (`onOpenPricing`).
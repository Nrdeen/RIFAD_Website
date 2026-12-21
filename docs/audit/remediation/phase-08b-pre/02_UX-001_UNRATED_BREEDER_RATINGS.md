# UX-001 — Unrated breeder ratings (implemented)

## Behaviour

| Case | UI | Data |
|------|-----|------|
| `ratingCount === 0` | AR: **لا توجد تقييمات بعد** · EN: **No reviews yet** · empty star track | `rating: 0` after `loadStore` / hydrate |
| Has reviews | Numeric `X.X` + filled stars | From `sellerReviews` or `ratingCount > 0` |
| Sort by rating | Unrated sort last (`sortKey -1`) | — |
| Hero average | Excludes unrated sellers | `averageRatingAmongSellers()` |

## Touch points

- `src/lib/seller-rating-display.ts`, `src/components/SellerRatingLine.tsx`
- `BreedersAndGuidesView.tsx`, `HomeSections.tsx`, `SellerProfileView.tsx`, `ListingDetailView.tsx`, `App.tsx` search rail
- `server/domain/marketplace.ts` — zero rating when no reviews / zero count
- `tests/helpers/isolatedMirbahHarness.ts` — synthetic seller seed no longer uses fake 5.0

## Evidence

- `screenshots/ux-001/viewport/390_ar_breeders.png`
- Tests: `seller-rating-display.test.ts`, `phase08b-pre-breeders-unrated.test.ts`, updated `phase07a-breeders-rating-default.test.ts`
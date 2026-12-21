# Phase 04 — Financial rules (canonical) and API matrix

Path: `C:\Users\nrdan\Desktop\saudiproje-main`.  
Sources: `src/lib/commission.ts`, `server/financial/*`, repositories.

## Commission rate

- Default **1%** of platform sale amount (`commissionRatePercent`, `calculateCommissionAmount`, `roundCurrencySar`).
- Commission is computed server-side; client amount is validated, not trusted for rate.

## Promo exemption (launch)

Settings: `promoEnabled`, `promoFreeDays` (30), `promoFreeListingsCount` (2).

Evaluation order (`evaluateSellerCommissionEligibility`):

1. If promo disabled → always charge 1%.
2. If **days remaining** since registration &gt; 0 → exempt (`promo_days`), **unlimited** platform sales in window.
3. Else if **free listing slots** remain (`promoFreeListingsCount - priorPlatformSalesCount`) → exempt (`promo_free_listings`).
4. Else → 1%.

### Copy vs code

| Copy (examples) | Code |
| --- | --- |
| `site-customization.ts` banner (updated Phase 04) | OR semantics with **days-first priority** |
| Dashboard «إعفاء الإطلاق» | Matches `eligibility.reasonLabel` from server |

**Conflict (documented):** Older copy implied “first 2 sales” only; during the 30-day window code exempts **all** platform sales. Banner text adjusted in Phase 04.

## Sale completion (only allowed paths)

| Action | Commission row | Listing → Sold |
| --- | --- | --- |
| `POST …/mark-sold` | Yes | Yes (or partial qty) |
| `POST …/commissions/declare` | Yes | No automatic status change |
| `PATCH …` `status=Sold` (owner) | **No — 409 `sale_completion_required`** | No |
| `PATCH …` `status=Sold` (admin) | No automatic row | Allowed (moderation) |

## Sale amount validation (SEC-COM-02)

Module: `server/financial/saleCompletion.ts`.

| Input | Rule |
| --- | --- |
| Accepted offer | Reference = `(offeredPrice / offerQty) * soldQty` |
| No offer | Reference = `listingUnitPrice * soldQty` |
| Declared amount | If &lt; 50% reference → **400 `sale_amount_below_floor`** |
| Declared amount | If &lt; 85% reference → record `reviewNote`, status may be `pending_review` via `forcePendingReview` |
| Accepted offer + `soldViaPlatform: false` | **400 `accepted_offer_requires_platform_sale`** |

Outside-platform sales: `not_applicable` commission status; **not** a commission waiver when an accepted offer exists.

## Financial API matrix

| Method | Path | Auth | Financial notes |
| --- | --- | --- | --- |
| POST | `/api/v1/listings/:id/mark-sold` | owner + CSRF | Requires `soldViaPlatform` boolean; amount validated; creates commission |
| PATCH | `/api/v1/listings/:id` | owner/admin | Owner **cannot** set `Sold` |
| POST | `/api/v1/commissions/declare` | session seller | `soldViaPlatform` required boolean; same amount/channel rules |
| POST | `/api/v1/commissions/submit` | owner of record | Receipt linkage; CSRF |
| GET | `/api/v1/commissions/mine` | session | Own records |
| GET | `/api/v1/admin/commissions` | **admin** | All records |
| PATCH | `/api/v1/admin/commission-settings` | **admin** | Rate, promo, IBAN |
| POST | `/api/v1/admin/commissions/:id/review` | **admin** | Approve/reject |
| GET | `/api/v1/media/:id` | authz by uploader/commission | Receipt access |

Payment gateway: **not implemented** (manual bank transfer + receipt only).
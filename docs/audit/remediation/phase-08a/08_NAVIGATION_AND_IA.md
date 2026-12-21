# §8 — Navigation & information architecture

**Sources:** `Header.tsx` (mega menus), `getRoleAwareNavItems` (`marketplace-helpers`), `router.ts`.

## Primary mega menus

| Key | Editorial focus | Representative targets |
|-----|-----------------|------------------------|
| `categories` | Livestock taxonomy | `/listings` + `listingFilters` per `SAUDI_CATEGORY_TREE` |
| `listings` | Marketplace | directory, add listing (auth), favorites |
| `breeders` | Trust network | `/breeders`, verified guides, seller profiles |
| `services` | Adjacent services | transport, weights, calculators (`/services`, tool routes) |
| `about` | Policy & company | `/about`, `/how`, `/help`, legal |

## Role-aware items

- Guest: login/register, browse-only dashboard guards.
- Seller: dashboard tabs (`my-listings`, wallet, commission).
- Admin: `/admin/*` shell separate from consumer chrome.

## Gaps / observations

| ID | Observation | Phase |
|----|-------------|-------|
| IA-001 | Calculators spread across mega menu + footer — no single hub page in router | 08C |
| IA-002 | Messages icon hidden until auth — expected; no global “contact seller” without listing context | document only |
| IA-003 | Occasions routes exist (`/occasions`) but not in 08A screenshot matrix | 08C |

**Mobile (390px):** Hamburger + condensed mega panels observed in `390_ar_home`; tap targets ≥44px on primary nav icons — **PASS** visually.
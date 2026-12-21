# §10 — Marketplace UX audit

**Pages:** `/listings`, `/listings/:id`, `/breeders`, `/sellers/:id` (+ home breeder widgets).

## Listings directory (`ListingsDirectory`)

- Filter chips + search integrate with `DirectoryFilters` and URL state.
- Cards: image, price, region, verified badge — captured `1920_ar_listings`, `390_ar_listings`.
- **Observation MK-001:** Dense filter row wraps on mobile; consider sticky filter bar in **08B**.

## Listing detail

- Gallery, seller strip, commission CTA — not in 08A matrix; code review only.
- Messaging entry requires auth — consistent with phase-07 messaging tests.

## Breeders (`BreedersAndGuidesView`)

- Hero via `DynamicHeroBanner`; sort modes: sales / rating / experience.
- **UX-001 (OBSERVED):** synthetic sellers without historic ratings render **5.0** stars via `sellerDisplayMetrics()` — visually indistinguishable from rated breeders; documented in ticket folder, **no fix in 08A**.

## Seller profile

- Public reputation metrics mirror breeder cards; same default rating behaviour.

**Verdict:** Functional marketplace flows; trust signalling needs UX copy distinction (08B).
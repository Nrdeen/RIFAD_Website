# Phase 07 — Route matrix, roles, and API touchpoints

Generated during MIRBAH-008 Phase 07. Authoritative router: `src/lib/router.ts`. Server routes: `server.ts` (84 HTTP handlers sampled).

## Legend

| Field | Meaning |
|--------|---------|
| Desktop / Mobile | Exercised in Playwright matrix (1920→360 widths) unless noted |
| ar / en | Locale via `mirbah_locale` + `ar-SA` / `en-US` context |
| APIs | Primary REST used by the page workflow |

## Public & tools

| Path | Role | Key actions | APIs | Desktop | Mobile | ar | en |
|------|------|-------------|------|---------|--------|----|----|
| `/` | guest+ | Browse hero, promos, listings teaser | `GET /api/v1/bootstrap`, listings | PASS | PASS | PASS | PASS |
| `/listings` | guest+ | Search, filters, sort | `GET /api/v1/listings` | PASS | PASS | PASS | PASS |
| `/listings/:id` | guest+ | Detail, contact, offers | `GET /api/v1/listings/:id`, offers | (via search flow) | — | — | — |
| `/breeds` | guest+ | Price indicators | bootstrap catalogs | PASS | PASS | PASS | PASS |
| `/breeders` | guest+ | Directory, verified filter | `GET /api/v1/bootstrap` (sellers) | PARTIAL | PARTIAL | DOM blank isolated | DOM blank isolated |
| `/pricing` | guest+ | Plans | bootstrap commission | PASS | PASS | PASS | PASS |
| `/commission` | seller | Pledge, pay commission | financial APIs | PASS | PASS | PASS | PASS |
| `/weights` … calculators | guest+ | Tool UIs | mostly client | PASS | PASS | PASS | PASS |
| `/help`, `/contact` | guest+ | FAQ, inquiry form | contact/newsletter endpoints | PASS | PASS | PASS | PASS |
| `/login`, `/register` | guest | Auth lifecycle (synthetic) | `POST /api/v1/auth/*` | PASS | PASS | PASS | PASS |

## Authenticated

| Path | Role | Key actions | APIs | Notes |
|------|------|-------------|------|-------|
| `/add` | seller | Create/edit listing | `POST/PATCH /api/v1/listings` | Covered API journey |
| `/dashboard/*` | signed-in | Tabs: listings, financials, subscription | bootstrap + tab APIs | Spot API regression |
| `/messages` | signed-in | Threads | `POST /api/v1/conversations`, WS `/ws` | WS handshake PASS with Origin |
| `/admin/*` | admin | Approve, commissions, users | `/api/v1/admin/*` | Approve listing PASS |

## Seller E2E (API, ticket §9 steps 1–18 mapping)

Synthetic isolated server (`run-phase07-playwright.mjs`): register → login → create listing → admin approve → buyer search → conversation → mark-sold (1400→14 SAR with promo disabled for proof) → AI mock status/chat → `store.json` not served.
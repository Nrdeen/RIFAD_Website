# Phase 07 — Functional coverage (§6–18)

| Area | Method | Result |
|------|--------|--------|
| Public site shell | Playwright matrix 15 paths × 5 VP × 2 locales | PASS except `/breeders` DOM |
| Auth synthetic | `POST register/login` seller+buyer | PASS |
| Search/listings | Create + search by title | PASS |
| Seller journey §9 | API steps 1–18 analog in `sellerBuyerFlows()` | PASS |
| Buyer journey | Register, search, conversation | PASS |
| Messaging WS | Buyer cookie + `/ws` open | PASS |
| Financial 04A | 1400→14 with admin `promoEnabled: false` | PASS |
| Breeders/verification | Bootstrap sellers ≥1 | PASS (API) |
| Calculators | Playwright public paths | PASS |
| Subscriptions | Not full bank UI — mock/bootstrap only | SPOT |
| Admin | Approve listing | PASS |
| AI | `mock`/`fallback`, guest chat 200 | PASS |
| Contact/newsletter/help | Public route HTTP 200 | PASS |
# Phase 07 — Seller journey (ticket §9)

API-driven journey on isolated JSON (`playwright-phase07-matrix.mjs`):

1. Register seller (synthetic phone)
2. Register buyer
3. Login seller / admin
4. Admin PATCH commission settings (`promoEnabled: false` for fee proof)
5. Create listing (Pending)
6. Admin approve → Published
7. Buyer login + search listing
8. Buyer start conversation
9. Seller mark-sold 1400 SAR via platform
10. Assert commission 14 SAR + npromo seed path
11. AI status + guest chat policy
12. `store.json` not publicly served

Browser UI steps (add listing form, mark-sold modal) remain covered by prior phase regressions; Phase 07 emphasizes matrix + API parity with 04A commission rules.
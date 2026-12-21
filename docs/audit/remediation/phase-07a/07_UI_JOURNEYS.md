# Phase 07A — UI journeys

Covered via strict Playwright matrix + API flows in `playwright-phase07a-matrix.mjs`:

- Guest: home, listings, breeds, **breeders** (search, filters, cards), calculators, help/contact, login (ar/en × viewports).
- Seller/buyer: register, listing lifecycle, conversation, mark-sold commission proof.
- WS: buyer socket receives `conversation:updated` or `notification:new` when seller posts message via REST.

Screenshots: `screenshots/png/home-desktop-ar.png`.
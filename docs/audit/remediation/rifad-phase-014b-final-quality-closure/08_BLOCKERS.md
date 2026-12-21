# Blockers

1. **Color contrast (42 public nodes):** inventoried in `03_CONTRAST_INVENTORY.json`; requires owner-approved token/CSS changes — not applied.
2. **`region` / `landmark-unique`:** reduced duplicate mains; remaining issues tied to marketing layout — no full redesign in 014B.
3. **PG mixed-load tier seeding:** synthetic listings live in JSON `store.json`; full PG-row seeding for 10k listings not automated — isolated PG **test suite** passes; load harness uses JSON backend with tier-sized stores (documented in `04_LOAD_MIXED_MEASUREMENTS.json`).

No security or test-gate blockers.
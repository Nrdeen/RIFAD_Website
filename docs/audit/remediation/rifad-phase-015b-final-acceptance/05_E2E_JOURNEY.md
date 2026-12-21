# E2E journey

**Automated:** `tests/integration/rifad-015b-final-e2e-journey.test.ts` — subscribe → confirm → admin overview → campaign → send → schedule-past reject → unauth 401 → webhook bounce.

**Overview regression:** `tests/integration/rifad-015b-final-overview-regression.test.ts` — ensures overview **200** (not 500) with seeded subscribers + **401** unauthenticated.

**Isolated ports only** — owner **3002** untouched.
# Phase 07 — Bug register (template §09)

| ID | Sev | Area | Symptom | Evidence | Status |
|----|-----|------|---------|----------|--------|
| P07-001 | P2 | `/breeders` UI | `#root` text length 0 on direct navigation in isolated Playwright (blank shell); bootstrap API returns sellers | `screenshots/playwright-phase07-results.json` `public_*__breeders`, `layoutNotes.breeders_dom` | OPEN — API OK; regression tests added |
| P07-002 | P3 | Playwright | Firefox/WebKit browsers not installed on worker | `browser_firefox_launch` SKIP | DOCUMENTED — Chromium required |
| P07-003 | P2 | Breeders filter | Missing seller optional fields could throw in search filter | `BreedersAndGuidesView.tsx` | FIXED — null-safe trim |
| P07-004 | P3 | Commission test harness | New seller first sale exempt (`promo_free_listings`) | mark-sold `comm=0`, `exempt=true` | DOCUMENTED — admin disables promo for 1400→14 proof |
| P07-005 | P2 | WebSocket | WS 403 without `Origin`/`Host` on handshake | messaging test | FIXED in matrix script |

## Severity rubric

- **P0/P1**: Blocker — none open after Phase 07 fixes.
- **P2**: Functional/layout with workaround — P07-001 (browse via API; shell loads HTML).
- **P3/P4**: Environment or cosmetic — P07-002.
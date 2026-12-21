# §15 — UX register (findings only)

| ID | Area | Severity | Observation | Evidence | Phase |
|----|------|----------|-------------|----------|-------|
| UX-001 | Breeders | Medium | Default **5.0** star display when `seller.rating` missing — misleading trust signal | `BreedersAndGuidesView.tsx` `sellerDisplayMetrics`; `screenshots/tickets/UX-001/` | 08B |
| UX-002 | Global | Low | AI assistant overlaps mobile footer CTAs | `12_MOBILE_RESPONSIVE_AUDIT.md` MOB-001 | 08B |
| UX-003 | Listings | Low | Filter bar not sticky on scroll mobile | MK-001 | 08B |
| UX-004 | A11y | Medium | Gold on brown CTA contrast below AA for small text | A11Y-001 | 08D |
| UX-005 | A11y | Low | No `prefers-reduced-motion` guard | A11Y-003 | 08D |
| UX-006 | IA | Low | Calculators lack unified hub | IA-001 | 08C |
| UX-007 | Capture | Info | Firefox/WebKit not shot (07A SKIP) | `05_TEST_RECONCILIATION.md` | 08D |

**Rule:** 08A records only — no product changes.
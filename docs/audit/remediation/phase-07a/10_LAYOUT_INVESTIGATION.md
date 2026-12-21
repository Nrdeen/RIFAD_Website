# Phase 07A — Layout investigation (DOM)

| Issue | Phase 07 | Phase 07A |
|-------|----------|-----------|
| Homepage empty before hydration | False positive (short wait) | PASS bodyLen > 7500 after 1.2s+ |
| `/breeders` blank `#root` | 10 FAIL, bodyLen 0 | **PASS** bodyLen > 6000, search visible, h2 present, `pageErrors: []` |
| Footer/nav | Intermittent on breeders | `footerCount: 4` on breeders desktop ar |

Evidence: `screenshots/playwright-phase07a-results.json` entries `public_*__breeders`.

No brown/gold theme changes in this phase.
# §13 — Preliminary accessibility measurements (non-remedial)

**Method:** static review + sampled computed styles from tokens; **no** axe run in 08A (tooling deferred **08D**).

| Check | Sample | Result |
|-------|--------|--------|
| Body text vs canvas | `#F5EFE4` on `#1E1711` | ~12.5:1 — **PASS** (exceeds WCAG AA) |
| Muted text | `#CBBCA4` on `#281F17` | ~7:1 — **PASS** AA |
| Gold CTA | `#C79A54` on `#6D4E2B` | ~2.8:1 — **FAIL** AA for small text; OK for large bold labels only — **A11Y-001** |
| Focus visibility | `index.css` focus rings | Present on buttons/inputs; not verified on custom mega menu items — **A11Y-002** |
| RTL | `dir=rtl` Arabic default | Logical properties used in newer sections |
| Motion | CSS transitions widespread | `prefers-reduced-motion` hook **NOT FOUND** in quick scan — **A11Y-003** |

## Keyboard / screen reader (code spot-check)

- Header notifications drawer: `button` elements with `aria-label` on icon-only controls — partial coverage.
- Listing cards: clickable `div` patterns likely — needs roving tabindex audit in **08D**.

**Verdict:** Color system strong for body copy; accent pairings and motion preferences need remediation roadmap.
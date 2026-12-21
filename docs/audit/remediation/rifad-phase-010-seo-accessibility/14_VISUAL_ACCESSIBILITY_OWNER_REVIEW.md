# Visual accessibility — owner review (not applied)

The following require **owner approval** before visual changes:

1. **Color contrast** on muted text (`--color-muted`) on cream canvas in light mode — verify 4.5:1 on body copy samples.
2. **Focus rings** — unify visible `:focus-visible` outline on custom buttons vs Tailwind defaults.
3. **Mobile bottom nav** — ensure 44×44px touch targets on all items at 360px width.
4. **Search overlay** — trap focus and restore on close (keyboard UX).

RIFAD-010 applied **no** color, spacing, or layout redesign.

---

## RIFAD-011 append (axe / keyboard closure evidence)

5. **Automated axe** — `@axe-core/playwright` not bundled; Playwright accessibility snapshots used in `rifad-phase-011-privacy-compliance/01_RIFAD010_TARGETED_CLOSURE.md` instead (no full WCAG claim).
6. **Keyboard samples (011):** skip link focuses `#main-content` (Tab from load); listing legacy redirect does not trap focus.
7. **Crawler ≠ auth (011):** `X-Seo-Crawler` tested — does not grant admin API access (`tests/integration/crawler-privacy.test.ts`).
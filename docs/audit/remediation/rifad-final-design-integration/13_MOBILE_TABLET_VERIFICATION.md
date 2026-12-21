# 13 — Mobile & tablet verification

**Artifact:** `artifacts/mobile-ux.json`  
**Script:** `scripts/rifad-final-design-mobile-ux.mjs`

## Checks (isolated server)

| Viewport | Pages |
|----------|--------|
| 320, 390, 768, 1024 | `/`, `/listings`, `/login`, `/breeders`, `/messages` (guest) |

Per page:

- Horizontal overflow (`scrollWidth > innerWidth + 2`) on widths &lt; 768
- Bottom nav min touch size on home (390/320) when `[data-testid="mobile-bottom-nav"]` present

## Results

| Status | Count |
|--------|------:|
| Pass | 20 |
| Warn | 0 |
| Fail | 0 |

No integration clipping/overlap defects flagged in automated probes. **Manual** owner pass still recommended for keyboard (`MessagesView` `visualViewport`), drawer stacking (`z-index: 60`), and safe-area on real devices at **http://127.0.0.1:3002**.

## Follow-up

Post-closure script waits for bottom nav on home mobile before measuring touch targets (reduces false `minTouch: null`).
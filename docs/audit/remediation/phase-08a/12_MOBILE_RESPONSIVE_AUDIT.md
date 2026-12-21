# §12 — Mobile responsive audit

**Viewports:** 360, 390, 768 (+ desktop baselines).

| Surface | 360 / 390 | 768 | Notes |
|---------|-----------|-----|--------|
| Home | Captured ar/en | Captured | Hero text scales via clamp(); categories scroll |
| Breeders | Captured | Captured | Filter drawer stacks; star row fits |
| Listings | 390 ar only | — | Grid → single column |
| Login | 390 ar | — | Form full-width; keyboard overlap not tested |
| Header | From home shots | — | Mega menus collapse; search icon visible |

## Touch & overflow

- Primary buttons generally full-width on ≤390px.
- Floating `AiAssistantWidget` overlaps footer CTAs on long home scroll — **MOB-001**, tune offset in **08B**.

## Performance (visual)

- Fonts awaited before screenshot; no Lighthouse run in 08A — defer **08D**.

**Verdict:** Usable breakpoints; polish pass recommended for assistant overlap and filter stickiness.
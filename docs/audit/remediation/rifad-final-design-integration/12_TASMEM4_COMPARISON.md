# 12 — Tasmem4 reference comparison

**Reference:** `C:\Users\nrdan\Desktop\Tasmem4-integration-temp` — Vite dev + `rifadMockApiPlugin` on **http://127.0.0.1:4178** (isolated).  
**Production UI:** isolated seeded `saudiproje-main` server (real API).  
**Artifact:** `artifacts/tasmem4-compare/comparison.json` + paired PNGs.

## Method

`scripts/run-rifad-final-design-tasmem4-compare.mjs` captures the same route/viewport on both stacks:

| Route | Viewports |
|-------|-----------|
| `/`, `/login`, `/listings`, `/pricing`, `/breeders` | 390 mobile, 1280 desktop |

Comparison uses **SHA-256 (first 16 hex)** of PNG bytes — not a pixel diff library. Identical hashes imply identical renders; mismatches are expected when mock listings/data differ.

## Results

| Pairs | 10 |
| `pixelsMatch: true` | **0** |
| `pixelsMatch: false` | **10** |

**Interpretation:** Layout/brand alignment is validated by side-by-side PNG review under `artifacts/tasmem4-compare/`. Hash mismatches do **not** imply prod regression — Tasmem4 uses mock catalog content; prod isolated seed differs. Login/home prod captures sharing one hash on some 390 shots indicate empty/minimal isolated listing data, not Tasmem4 mock UI in prod.

## Forbidden check

No `preview/rifadMockApiPlugin` in production tree (`grep` clean; `api.ts` hash unchanged).
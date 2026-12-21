# Phase 07 — Layout investigation

## Homepage empty (isolated)

**Finding:** After `waitUntil: domcontentloaded` + 1.2s, `#root` text > 7500 chars on `/` — **not reproduced** as functional blocker post-hydration wait. Earlier false positive used `body.innerText` before React paint (bodyLen 28 = promo banner only).

## `/breeders`

**Finding:** `bodyLen: 0`, `footerCount: 0`, `pageErrors` captured in matrix — blank client render on isolated server while `GET /api/v1/bootstrap` succeeds and sellers array non-empty (`phase07-breeders-bootstrap.test.ts`).

**DOM evidence:** `playwright-phase07-results.json` entries `public_*__breeders`; `layoutNotes.breeders_dom`.

**Fix scope:** Null-safe seller filter (`BreedersAndGuidesView.tsx`); no brown/gold theme changes.

## Images / footer / nav / AI blank

No P0/P1 blockers observed on home, login, calculators after hydration. AI widget uses mock fallback mode in isolated runs.
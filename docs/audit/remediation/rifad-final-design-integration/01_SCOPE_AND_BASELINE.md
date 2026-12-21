# 01 — Scope and baseline

## Canonical target

- **Production tree:** `C:\Users\nrdan\Desktop\saudiproje-main`
- **Design source:** `https://github.com/Nrdeen/Tasmem4.git` → `C:\Users\nrdan\Desktop\Tasmem4-integration-temp` (never overlaid on prod root)

## In scope

- Desktop + tablet + mobile visuals from Tasmem4: header/mega, banners, homepage, marketplace, listings, breeders, tools, auth (`IntlPhoneField`), UAC, messages, footer, AI widget, tokens/themes, logos, gold hover borders, bottom nav, drawers, safe-area, PWA shell files where design-aligned.

## Out of scope / forbidden (honored)

- No `git commit`, `push`, or deploy
- No `.env` or live data changes, no destructive DB
- No Tasmem4 `preview/rifadMockApiPlugin.ts` or mock API wiring in prod
- No edits to `souqproje-main` workspace

## Pre-integration baseline (recorded)

| Check | Result |
|-------|--------|
| Automated tests floor | **285** |
| `src/lib/api.ts` SHA256 | `4277DA3C79873E0CFB66413F137400A6EE0D311AE0B67A5BD3D629C39A5ED3C9` (unchanged post-integration) |
| `src/App.tsx` SHA256 (pre) | `53858254728242B6F4389ED8720CF892EBB14FDE47E632D5E44DE14AFC75C377` |
| `src/index.css` SHA256 (pre) | `6D0A3594414C8C6A5B11062A07392E6871EF9D05FC3986CAA78FF5AAB894A050` |
| Typecheck (`tsc --noEmit`) | PASS |

Handover reference: `Tasmem4-integration-temp/FINAL_MOBILE_DESIGN_HANDOVER.md`.
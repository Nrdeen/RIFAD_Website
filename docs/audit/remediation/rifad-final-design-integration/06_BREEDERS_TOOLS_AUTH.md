# 06 — Breeders, tools, auth

- **BreedersHeroBanner.tsx** — full-bleed breeders banner (Tasmem4).
- **Tools calculators** — responsive grids (`grid-cols-2 sm:grid-cols-4` on feast/weights-style selectors where handover specifies).
- **AuthView.tsx** — Tasmem4 mobile card layout; real register/login/MFA flows unchanged server-side.
- **IntlPhoneField.tsx** — Tasmem4 visual polish + **016B** requirements: ISO `font-mono` country code on trigger, searchable country list, mobile bottom sheet with `mobile-sheet-enter`, E.164 via `phone-e164.ts`.
- **PhoneCountryFlagSvg** + `public/assets/phone-flags/*.svg` — Gulf flags present.
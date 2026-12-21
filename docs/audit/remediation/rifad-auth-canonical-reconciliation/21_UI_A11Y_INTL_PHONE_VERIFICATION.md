# UI / A11y — International Phone

## Component

`src/components/IntlPhoneField.tsx` — country button (`aria-expanded`, `aria-controls`, `aria-label` AR/EN), search field with `type="search"`, `role="listbox"` / `role="option"` / `aria-selected`, tel input `dir="ltr"`, `inputMode="tel"`.

## Surfaces (Auth reconciliation)

Registration, login (mobile path), recovery panel, Google/Facebook linking, dashboard profile completion & settings phone fields.

## RTL / LTR

- Dial code and national number: `dir="ltr"` on input and dial span.
- Country list: `text-start`; search placeholder AR/EN via `useI18n`.
- Page chrome remains RTL in Arabic via existing `Header` / `i18n`.

## Keyboard

- Country trigger is focusable `button`; list items are `button` rows (activate to select).
- Search input in dropdown filterable without mouse.

## Visual evidence

- Country selector open: `screenshots/country-selector-open-1280-ar.png`
- Responsive auth: `screenshots/login-*` / `register-*` (AR+EN, 360–1920)
- UAC authenticated: `20_ACCOUNT_CENTER_SCREENSHOTS_COMPLETE/` (profile read-only phone; settings password section)

## Automated

No new axe run this closure; keyboard/search patterns verified by component markup review + manual screenshot pass.

**Status:** **PASS** for scoped intl-phone fields; full-site a11y audit out of scope (RIFAD-015 not started).
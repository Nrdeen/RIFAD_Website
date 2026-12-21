# International Phone (Canonical)

## Library

- `src/lib/phone-e164.ts` — E.164 normalization, `phoneLookupKeys`, `phoneToWhatsappDigits`, paste/injection guards
- `src/components/IntlPhoneField.tsx` — searchable country list, default **SA (+966)**, AR/EN search, keyboard/a11y listbox

## Server

- `server/auth/phone.ts` — `normalizePhoneFromBody({ phone, phoneCountry })`
- `server/repositories/jsonRepository.ts` — `findUserByPhone` via lookup keys; register/complete-profile duplicate checks; WhatsApp digits helper

## UI surfaces

| Surface | Change |
|---------|--------|
| Register | `IntlPhoneField`, label رقم الجوال |
| Login | Mobile path + email toggle |
| Recovery | Panel with intl field (support/social guidance) |
| Google link | `IntlPhoneField` + `phoneCountry` on API |
| Facebook link | Intl phone or email toggle |
| Dashboard complete profile | `IntlPhoneField` |
| Dashboard account settings phone | `IntlPhoneField` |
| Account Center profile | Phone read-only (unchanged layout) |
| Settings password | Client min 8 (server enforces admin 12) |

**Reference:** ideas only from `souqproje-main` — no whole-file copies of routes, App, package files.
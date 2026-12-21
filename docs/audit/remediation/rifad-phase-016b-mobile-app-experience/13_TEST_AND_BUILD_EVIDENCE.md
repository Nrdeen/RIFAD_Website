# 13 — Tests & build

| Gate | Result |
|------|--------|
| Unit+integration | **285/285** pass (`npm test`) |
| New | `tests/unit/rifad-016b-mobile-experience.test.ts` (+10) |
| Typecheck | pass |
| Build | `npm run build` pass |

Key paths:

- `src/components/IntlPhoneField.tsx`
- `src/components/PhoneCountryFlagSvg.tsx`
- `src/lib/phone-country-order.ts`
- `public/sw.js`, `public/site.webmanifest`
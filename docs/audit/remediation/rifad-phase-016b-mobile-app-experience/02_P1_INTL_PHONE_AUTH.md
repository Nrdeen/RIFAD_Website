# 02 — P1 Intl phone & auth

| Requirement | Implementation |
|-------------|----------------|
| ISO + dial (not emoji-only) | `IntlPhoneField.tsx` — `SA` + `+966` trigger |
| Bundled GCC SVG flags | `public/assets/phone-flags/{SA,AE,KW,BH,OM,QA}.svg` + `PhoneCountryFlagSvg.tsx` |
| Gulf pin | `phone-country-order.ts` |
| Search AR/EN/ISO/dial | `nameEn` + `filterPhoneCountries` |
| LTR digits / E.164 | unchanged `normalizePhoneToE164` |
| Desktop dropdown / mobile sheet | `md:` popover + portal bottom sheet ≤767px |
| Icon overlap fix | Phone icon `start-3`; input `ps-9` |
| Password placeholder | `AuthView.tsx` bilingual login/register |
| Policy 8/12 | unchanged server + client policy tests |

**Consumers:** `AuthView.tsx`, `DashboardView.tsx` (existing `IntlPhoneField` imports).
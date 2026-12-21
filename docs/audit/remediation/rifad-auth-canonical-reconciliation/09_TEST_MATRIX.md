# Test Matrix

| Gate | Result |
|------|--------|
| `npm test` | **266 pass / 0 fail / 0 skip** |
| `npm run typecheck` | PASS |
| `npm run lint` | PASS |
| `npm run build` | PASS |
| `npm audit --omit=dev` | 0 vulnerabilities |

## New regression cases

`tests/unit/phone-e164-auth-policy.test.ts` — E.164 Saudi legacy, lookup keys, standard 8 / admin 12, `phoneCountry` body parsing, WhatsApp digits.

## Baseline comparison

| | Pre | Post |
|---|--:|--:|
| Total | 261 | 266 (+5 new) |
| Pass | 245 | 266 |
| Fail | 16 | 0 |
# Concurrent / Duplicate Phone Verification

## Canonical behavior

1. **Normalization:** `normalizePhoneFromBody` / E.164 via `libphonenumber-js` (`src/lib/phone-e164.ts`).
2. **Lookup keys:** `phoneLookupKeys` maps legacy Saudi `05XXXXXXXX`, E.164 `+9665…`, and national variants for DB equality.
3. **JSON store:** `findUserByPhone`, `registerUser`, `completeUserProfile` use lookup-keys (not raw string equality).
4. **Postgres store:** same pattern via `server/repositories/postgresRepository.ts` (pre-existing + aligned).

## Automated evidence

| Check | Location | Result |
|-------|----------|--------|
| Lookup key bridge | `tests/unit/phone-e164-auth-policy.test.ts` | **PASS** |
| Duplicate register ack (no enumeration) | `tests/integration/phase2-security.test.ts` (202 + `REGISTER_ACK_MESSAGE`) | **PASS** |
| AE country body parse | `phone-e164-auth-policy` `normalizePhoneFromBody` | **PASS** |

## Alias collision scenario (logical)

Register user A with stored `0593100100`. Attempt register/login lookup with `+966593100100` → `findUserByPhone` resolves same user → duplicate path / correct login. Fixed root cause of baseline `401` admin logins.

## Concurrent registration

`tests/integration/rifad-014a-pg-concurrency.test.ts` exercises PG serialization under isolated harness (unchanged this closure; **PASS** in 266 suite).

**Intl SMS OTP:** still **BLOCKED** — duplicate prevention is data-layer; OTP send not exercised with live provider ($0).
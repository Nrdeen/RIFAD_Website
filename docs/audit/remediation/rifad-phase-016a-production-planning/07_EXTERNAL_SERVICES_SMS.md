# 07 — External services: SMS & E.164 phone auth

## Phone handling

- **E.164** normalization: `libphonenumber-js`, `src/lib/phone-e164.ts`, server `auth/phone.ts`
- Policy tests: `tests/unit/phone-e164-auth-policy.test.ts` (in 275 suite)

## SMS provider

- **No dedicated Twilio/MessageBird module** found in `server/` grep — phone auth appears **code/OTP storage** oriented without a mandatory third-party SMS integration in repo.
- Production SMS for OTP requires **owner selection** of provider + new env wiring (not implemented in this audit).

## Launch implications

| Item | Blocker level |
|------|----------------|
| Intl E.164 validation | **Ready in code** |
| OTP delivery channel | **Owner decision + integration** |
| KSA/regulatory compliance | **Legal/owner** |
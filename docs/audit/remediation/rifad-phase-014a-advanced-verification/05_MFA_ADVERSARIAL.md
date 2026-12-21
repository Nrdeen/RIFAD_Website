# MFA adversarial (synthetic admins only)

| ID | Scenario | Result |
|----|----------|--------|
| 014A-SEC-MFA-01 | TOTP setup + verify (`secretForSyntheticTestOnly` dev path) | 200 |
| 014A-SEC-MFA-02 | Invalid token `000000` | 400 |

Secrets sealed at rest (`sealTotpSecret`); audit events omit `otpauth` URLs (`014A-SEC-AUDIT-01`).
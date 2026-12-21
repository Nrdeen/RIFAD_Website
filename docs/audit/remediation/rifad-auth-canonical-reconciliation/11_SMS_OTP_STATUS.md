# SMS / OTP Status

| Item | Status |
|------|--------|
| Saudi/local OTP plumbing in codebase | Present for verification flows (unchanged) |
| International SMS provider (Twilio, etc.) | **Not configured** |
| Send real intl OTP in this run | **BLOCKED** — would incur cost and no provider |
| Bypass phone verification for intl | **Refused** — no code path added to skip OTP |
| Recovery UI | Guides users to social login + support; no fake SMS reset |

Mark production intl OTP as **BLOCKED** until owner attaches provider + env secrets on a future approved change.
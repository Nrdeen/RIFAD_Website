# Password Policy

| Role | Minimum | Enforcement |
|------|--------:|-------------|
| Buyer / seller (standard) | **8** | `server/auth/passwordPolicy.ts`, `validatePassword` in `server/auth/phone.ts`, client `validatePasswordClient` |
| Admin / staff | **12** | `validatePasswordWithPolicy({ policy: 'admin' })`, `validateAdminPasswordClient`, `manage-users.ts` |

- Argon2 hashing, compromised-password list, CSRF, sessions, rate limits — unchanged.
- Existing user hashes **not** rotated; no `khaled.admin` MFA/password changes.
- **Tradeoff:** 8-char standard accounts without mandatory MFA for regular users; admins remain at 12.

Tests updated: `admin-password-policy.test.ts`, `phase2-auth-security.test.ts`, `phase3-auth-client-policy.test.ts`, `owner-set-password-workflow.test.ts` (12-char synthetic admin password).
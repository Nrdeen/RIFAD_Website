# Password Policy Acceptance

## Policy matrix

| Role | Min length | Server | Client UI |
|------|-----------:|--------|-----------|
| Buyer / seller (standard) | **8** | `passwordPolicy.ts` `validatePasswordWithPolicy({ policy: 'standard' })` | `validatePasswordClient`, Auth register hint |
| Admin / staff | **12** | `policy: 'admin'` always (no dev-8 bypass) | `validateAdminPasswordClient`, `manage-users.ts` |
| Change password (authenticated) | Role-based | `POST /api/v1/auth/change-password` uses `user.role === 'admin' ? 'admin' : 'standard'` | Account Center Settings + Dashboard |

## Flows verified (tests)

- Standard 8-char: `admin-password-policy.test.ts`, `phase2-auth-security.test.ts`, `phase3-auth-client-policy.test.ts`
- Admin 12-char: `admin-password-policy.test.ts`, `owner-set-password-workflow.test.ts` (`Synth-Owner-Pass12`)
- Username admin unchanged: `auth-username-login.test.ts` (synthetic `khaled.admin` in isolated store only — **no live credential mutation**)

## Privileged bypass attempts (negative)

| Vector | Expected | Evidence |
|--------|----------|----------|
| Client-only 8-char on admin change | Rejected server-side 400 | `validatePasswordWithPolicy` admin min 12 |
| `manage-users set-password` with 8 chars | CLI error 12-char | `owner-set-password-workflow` (fixed synthetic) |
| Standard user via `change-password` with 7 chars | 400 Arabic 8-char message | `validatePassword` unit paths |

Argon2 hashing, rate limits, CSRF, session revoke on password change — covered by existing phase2/phase2b integration tests (**PASS** in acceptance run).

## Tradeoff (documented)

Regular accounts: 8 characters without mandatory MFA on register; admin/staff remain 12+. No forced rotation of existing password hashes.
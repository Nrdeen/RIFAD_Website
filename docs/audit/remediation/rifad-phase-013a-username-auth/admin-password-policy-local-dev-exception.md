# Local development exception — administrator password policy

## Summary

For **administrator** accounts only, when `NODE_ENV !== 'production'`, the minimum password length is **8 characters**. There are **no** requirements for uppercase, digits, or symbols.

**Buyer and seller** accounts remain on the **12-character** minimum via `validatePassword` / `validatePasswordClient`.

## Where enforced

| Surface | Policy |
|---------|--------|
| `scripts/manage-users.ts` (`create-admin`, `set-password`) | `admin` via `validatePasswordWithPolicy` |
| `scripts/owner-set-password.ps1` | Local check 8–128, then same CLI |
| `POST /api/v1/auth/change-password` | `admin` policy when `user.role === 'admin'` |
| `POST /api/v1/auth/login` | No minimum length on login (verification only) |
| `AuthView` register / buyer-seller | Unchanged **12** minimum |
| `validateAdminPasswordClient` | UI helper for admin flows (8 dev / 12 prod build) |

Implementation: `server/auth/passwordPolicy.ts`.

## Production / RIFAD follow-up

Before production deployment:

1. Revisit administrator password policy (recommend **12+** minimum or stronger).
2. Implement **TOTP two-factor authentication** for admin access (planned RIFAD scope).
3. Remove or gate the local dev exception explicitly in configuration reviews.

Argon2 hashing, session handling, CSRF, and login rate limiting are unchanged.
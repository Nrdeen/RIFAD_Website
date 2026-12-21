# TASK 1 — Header account dropdown

## Requirement

Dropdown only:

- الملف الشخصي / My Profile  
- تسجيل الخروج / Sign Out (unchanged, separate control)  
- Admins (RBAC via `hasAdminNav`): لوحة الإدارة / Admin Dashboard  

Removed from dropdown only (routes/components unchanged):

- مركز قيادة حلالي، لوحة البائع، تقاريري، الرسائل الخاصة، اشتراكي

## Implementation

`src/components/Header.tsx` — `accountMenuItems` reduced to `profile` + conditional `admin` (`hasAdminNav` from `getRoleAwareNavItems`, not username hardcode).

Admin label updated to **Admin Dashboard** / **لوحة الإدارة** (was “Admin Control Portal”).

## Verdict

**PASS** — covered by `tests/unit/rifad-account-center-header-vite.test.ts` and updated `post-login-celebim.test.ts`.
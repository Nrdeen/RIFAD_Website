# §1 Audit classification — owner / financial / admin

| Area | Status | Notes |
|------|--------|-------|
| Enterprise RBAC hub (`/admin/admin-access`) | **Fully verified** | Provision, audit, sessions API; UI tabs |
| Staff PATCH / suspend UI | **Gap filled** | API existed; hub still read-only table — *API + tests*; minimal UI defer |
| Admin password reset + `mustChangePassword` | **Gap filled** | `POST …/staff/:id/reset-password`; login returns `mustChangePassword` |
| Ownership transfer | **Gap filled** | `POST …/ownership/transfer`; **blocks `khaled.admin`**; MFA step-up when enabled |
| Platform users `/admin/users` vs enterprise | **Fully verified** | Separate nav labels |
| Commission 1% + promo OR | **Fully verified** | `commissionOutcome` / `sale-completion` tests |
| Commission versioning / schedule / preview | **Gap filled** | Versions store, preview + schedule PATCH, materialize on read |
| Historical commission recalc | **N/A (forbidden)** | Versions affect **new** sales only |
| Subscription authoritative plans | **Gap filled** | JSON store + public/admin APIs + listing cap enforcement |
| Subscription billing / payments | **Missing** | Out of scope — no payment gateway |
| CMS vs financial conflict | **Fully verified** | S18 + editor warnings |
| Finance RBAC on `/commissions` | **Gap filled** | `finance:read` / `finance:manage` route map |
| PG subscription writes | **Incomplete** | Migration `0020`; PG admin plan PATCH returns 501 until wired |
| MFA setup UI in hub | **UI-only** | API exists; no full setup wizard |
| Paid email invites | **Security-restricted** | Copy-only invites tab |
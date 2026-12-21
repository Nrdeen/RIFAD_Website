# Baseline & security gate

- Rollback: `rollback-pre-edit/` (pre-006C-B admin + UI).
- Baseline: **127/127** tests with fresh PG17 + migrations through **0008**.
- Security: postgres persistence fail-closed; admin isolation; CSRF via existing `/api/v1` stack.
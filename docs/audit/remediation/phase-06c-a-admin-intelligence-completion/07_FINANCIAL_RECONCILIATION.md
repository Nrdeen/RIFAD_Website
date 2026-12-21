# Financial reconciliation (admin AI)

Independent fixture: `tests/fixtures/admin-financial-synthetic.json` defines six commission rows and expected tally `{ pendingReview: 2, approved: 3, rejected: 1 }`.

Tests assert:

- `executeAdminTool(..., 'getCommissionPipelineSummary')` matches fixture.
- `buildAdminAnalyticsSnapshot().commissions` aligns on the same injected repo.

No live financial mutation; read-only sampling consistent with 006C tools policy.
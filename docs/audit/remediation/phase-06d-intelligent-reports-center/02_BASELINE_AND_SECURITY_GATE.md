# Baseline and security gate

Pre-edit rollback captured under `rollback-pre-edit/`.

| Gate | Result |
|------|--------|
| PG17 harness | `isolated-harness/harness-manifest.json` |
| Migrations | 0008 + **0009** applied on disposable cluster |
| `npm test` | **137/0** (baseline **127** preserved + 006D suite) |
| `npm run build` | exit 0 |
| Security regressions | Covered in `phase06d` + existing `sec-com-regression` |
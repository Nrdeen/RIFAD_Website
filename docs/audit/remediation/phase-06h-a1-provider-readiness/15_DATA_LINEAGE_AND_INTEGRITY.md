# Data lineage and integrity (H-005)

Regenerate: `node scripts/materialize-gate-a1-datasets.mjs`

| File | Source | Cases |
|------|--------|-------|
| `07_CUSTOMER_EVAL_150.json` | `phase-06b-ai-advanced/08_AI_EVALUATION_DATASET.json` | 150 |
| `08_ADMIN_EVAL_215.json` | `phase-06c-b-final-admin-ai-closure/11_CORRECTED_EVALUATION_RESULTS.json` | 215 |
| `09_SPECIALIZED_EVAL_DATASETS.json` | 006H `08` + `09` + `10` datasets | multi / security / financial blocks |

Each JSON includes `sha256` of upstream file, `executed: false`, and `schemaVersion: 006H-A1.v1`.

No case executed against a live provider in A1 — materialization only.
# Excel regression matrix (8 types × ar/en)

Generator: `scripts/run-phase06db-xlsx-samples.mjs` → `generateReportArtifact(..., 'xlsx', ...)`.

| reportType | ar | en |
|------------|----|----|
| executive | ✓ | ✓ |
| financial | ✓ (+ parser 1100 SAR) | ✓ |
| user | ✓ | ✓ |
| breeder | ✓ | ✓ |
| marketplace | ✓ | ✓ |
| moderation | ✓ | ✓ |
| security_ops | ✓ | ✓ |
| support | ✓ | ✓ |

Post-remediation samples: `post-xlsx-samples/`. Integration tests: `phase06d-intelligent-reports.test.ts`, `phase06db-dependency-security.test.ts`.
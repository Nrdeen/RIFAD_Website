# Pre vs post XLSX comparison

Compared `pre-xlsx-samples/manifest.json` vs `post-xlsx-samples/manifest.json`:

| Check | Result |
|-------|--------|
| `reconciliation.checksum` per sample | **All match** |
| `financialTotalCommissionSar` (financial types) | **1100** both |
| File sizes (bytes) | **Unchanged** per file |
| SHA256 of `.xlsx` bytes | **16/16 differ** |

Binary drift is **expected** after `uuid@11.1.1` override (OOXML ZIP entry metadata / relationship IDs). Business-facing parser (`extractTotalsFromXlsxBuffer`) and checksum fields in sheet content remain consistent.
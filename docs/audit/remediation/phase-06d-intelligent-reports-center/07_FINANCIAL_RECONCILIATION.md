# Financial reconciliation (04A 1%)

Fixture rows in `reportFinancial.ts` use `computeSaleCommissionOutcome` — **1100 SAR** total commission on sample (rate 1%). Checksum `reconciliation.checksum` must match across CSV, XLSX, and API preview.

Tests: `phase06d-intelligent-reports.test.ts` (`financial reconciliation fixtures`, Excel parser).
# Override verification (advisory-aligned, not blind PRE pins)

| Override | Installed | Advisory / issue | Verified via |
|----------|-----------|------------------|--------------|
| `unzipper@0.12.5` | 0.12.5 | GHSA-2756 (Zip Slip) **high**; range `<=0.12.4` | `npm explain`, `phase06db` test, XLSX load/write |
| `uuid@11.1.1` | 11.1.1 | GHSA-w5hq **moderate**; range `<11.1.1` | `npm explain`, workbook generation |
| `glob@14.0.9` | 14.0.9 | GHSA-c6wh **moderate**; range `<=14.0.5` | `npm explain` (>14.0.5), archiver-utils still resolves |
| `rimraf@5.0.10` | (tree removed) | transitive via old unzipper/fstream | No `rimraf@2` / `glob@7` under exceljs after upgrade |

**Direct:** `exceljs@4.4.0` unchanged. **Not used:** `npm audit fix --force` (exceljs 1.7.0 downgrade). **Not restored:** `xlsx` package.

`rimraf` override prevents reintroduction of vulnerable 2.x if a future dep requests it.
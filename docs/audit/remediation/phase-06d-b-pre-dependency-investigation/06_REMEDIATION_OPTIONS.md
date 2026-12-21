# Remediation options (recommendation only — not applied)

| Option | Action | Pros | Cons |
|--------|--------|------|------|
| A | `npm overrides` for `unzipper@>=0.12.5`, `uuid@>=11.1.1`, `glob@>=11` under exceljs subtree | Targets GHSA without swapping exceljs | Requires 006D-B regression (XLSX/PDF/TS/tests) |
| B | Wait for exceljs 4.x release bumping deps | Minimal code change | Timeline uncertain |
| C | Replace exceljs with maintained alternative (e.g. commit to CSV+PDF only, or evaluate `xlsx` community edition with separate audit) | May drop unzipper chain | Feature/regression cost; `xlsx` historically problematic |
| D | `npm audit fix --force` → exceljs@1.7.0 | Clears audit | **Rejected** — breaking downgrade, loses 4.x API |
| E | Isolate report generation to worker + strict path sandbox | Limits zip-slip blast radius | Ops complexity |

**Do not** run `npm audit fix --force` without approval (kickoff + 006D-A doc).
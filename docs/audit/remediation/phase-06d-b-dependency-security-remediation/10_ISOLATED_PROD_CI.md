# Isolated production `npm ci`

Path: `isolated-prod-ci/` — copies of `package.json` + `package-lock.json` after remediation.

```text
npm ci --omit=dev
npm audit --omit=dev → found 0 vulnerabilities
```

Logs: `raw-logs/09_NPM_CI_OMIT_DEV.txt`, `raw-logs/10_NPM_AUDIT_ISOLATED_PROD.txt`.

`node_modules` removed from docs folder after verification (reproducible from lockfile).
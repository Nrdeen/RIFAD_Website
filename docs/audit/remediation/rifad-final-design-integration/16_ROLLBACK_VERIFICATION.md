# 16 — Rollback verification

## Snapshot source

`docs/audit/remediation/rifad-final-design-integration/rollback-pre-integration/`  
(contents: pre-merge `src/`, `public/`, `index.html`)

Earlier Desktop ZIP failed on file lock for `public/assets/aistudio/ads_361ee222.html`.

## Sanitized archive (2026-12-20)

| Item | Value |
|------|--------|
| **Path** | `C:\Users\nrdan\Desktop\RIFAD_INTEGRATION_ROLLBACK_SANITIZED.zip` |
| **Size** | ~84.4 MB |
| **Extract test** | Expand to temp; `src/App.tsx` SHA256 **matches** mirror |

### Restore procedure

1. Stop dev server on port 3002.
2. Copy mirror tree over project `src/`, `public/`, `index.html`.
3. `npm test` + `npm run build`.
4. Restart `APP_PORT=3002 npm run dev`.

No `.env` or live `data/` included in archive.
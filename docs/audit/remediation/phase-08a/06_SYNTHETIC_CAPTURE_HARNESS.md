# §6 — Synthetic capture harness (read-only audit)

| Item | Value |
|------|--------|
| Script | `scripts/capture-phase08a-screenshots.mjs` |
| Writes only | `phase-08a/screenshots/`, `phase-08a/artifacts/` |
| Data | `%TEMP%\mirbah-08a-*` via `seedSyntheticJsonStore` |
| Server | `node --import tsx server.ts` with `STORAGE_BACKEND=json`, `DATA_DIR` isolated |
| Port | Ephemeral loopback; **`APP_PORT` must match `PORT`** (overrides repo `.env`) |
| Browser | Playwright Chromium headless |
| Log on failure | `artifacts/capture-server.log` |

**2025-12-17 run:** `ok: true`, 26 PNG pairs, base `http://127.0.0.1:64846`.

**Handover refs:** phase-07a Playwright harness (`scripts/run-phase07a-playwright.mjs`); integrity pattern `phase-07a/16_DATA_INTEGRITY_MANIFEST.json` (08A makes **no** source edits).
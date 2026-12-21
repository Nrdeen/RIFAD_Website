# PR-02 — `cross-spawn`

## Tree (before)

`argon2` → `cross-env@10.1.0` → `cross-spawn@7.0.6` (Windows CVE range).

## Action

```json
"overrides": { "cross-spawn": "^7.1.1" }
```

Installed: **7.1.2** (also via `eslint`).

## Server exposure

Root `server/` does not call `child_process.spawn` with user-controlled shell; residual risk is **build/test tooling**, not request path.

## Windows

`npm test`, `npm run start` (`tsx scripts/start-production.ts`), and phase verification scripts use `shell: true` only in harness spawns — unchanged; cross-spawn fix addresses transitive install integrity.
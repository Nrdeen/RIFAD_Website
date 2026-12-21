# Phase 06 — Browser smoke + changelog

## Browser

Scripts: `run-phase06-playwright.mjs`, `playwright-phase06-smoke.mjs`  
Screenshots: `screenshots/*-{ar,en}-{home,login,register}.png` (desktop + mobile)  
JSON: `screenshots/playwright-phase06-results.json`  
**exit 0** — mock AI (`AI_PROVIDER=mock`).

## Changelog

- Remove `xlsx`; overrides `cross-spawn` + `esbuild`; `drizzle-kit` → devDep.
- Add `eslint.config.js`, `globals`, Phase 06 scripts.
- Extend `lint` script.

## Rollback

```powershell
$rb = "C:\Users\nrdan\Desktop\saudiproje-main\docs\audit\remediation\phase-06\rollback-pre-edit"
$root = "C:\Users\nrdan\Desktop\saudiproje-main"
Copy-Item "$rb\package.json","$rb\package-lock.json" $root -Force
Remove-Item "$root\eslint.config.js" -Force -ErrorAction SilentlyContinue
Remove-Item "$root\scripts\playwright-phase06-smoke.mjs","$root\scripts\run-phase06-playwright.mjs","$root\scripts\run-phase06-verification.mjs" -Force -ErrorAction SilentlyContinue
npm install
```

Copy fresh lock/json to rollback after final lockfile state if diff grows.
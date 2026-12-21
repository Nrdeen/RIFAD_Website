# PR-03 — esbuild / drizzle-kit

## Problem

`drizzle-kit@0.31.11` pulls `@esbuild-kit/core-utils` with nested `esbuild@0.18.20` (moderate GHSA-67mh-4wv8-2f99).

## Actions (no major drizzle downgrade)

1. Moved `drizzle-kit` to **devDependencies** (not in prod SBOM / `npm audit --omit=dev`).
2. Overrides: `esbuild: 0.25.12`, nested `@esbuild-kit/core-utils.esbuild`, `tsx.esbuild`.
3. Dev direct `esbuild@0.25.12`.

## Migrations

`run-phase03c-rehearsal.mjs` after changes: **exit 0** — migrations `0000–0007` unchanged.

## Residual

`npm audit` (full tree) may still report **4 moderate** on dev-only nested 0.18.20 until drizzle-kit drops `@esbuild-kit/*`. **Not fixed via `0.18.1` npm suggestion** (breaking).
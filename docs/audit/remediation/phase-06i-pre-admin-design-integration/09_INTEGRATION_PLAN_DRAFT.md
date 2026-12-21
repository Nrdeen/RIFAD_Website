# Integration plan draft (006I — not executed)

1. **Baseline** — tag original UI commit; keep A2 server unchanged.
2. **Shell first** — merge `MaraiAdminShell.tsx` styles/nav; add placeholders for monitoring/decision (original components).
3. **Section-by-section** — port design TSX into original paths; retain props/callbacks from original `AdminSection.tsx` wiring.
4. **API** — single `api.ts`; extend mocks only in Storybook/preview, not production bundle.
5. **Verify** — `verify-sections` equivalent on original dev server; PG17 tests + phase06f/06g admin tests.
6. **AI** — no change from design clone; re-test admin AI routes after shell merge.

**Out of scope for 006I-PRE:** file copies into `src/`, dependency downgrades, `.env`, deploy.
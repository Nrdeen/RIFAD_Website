import eslint from '@eslint/js';
import globals from 'globals';

/**
 * Phase 06A:
 * - Active: Node ESM harness scripts (syntax + recommended rules).
 * - TypeScript sources (`src/**`, `server/**`, `tests/**`, `server.ts`, `vite.config.ts`):
 *   type-checking via `npm run typecheck` (tsc). Type-aware ESLint requires `typescript-eslint`,
 *   which declares peer `typescript@">=4.8.4 <6.1.0"` — see phase-06a artifacts (install blocked on TS 7.0.2).
 */
export default [
  {
    ignores: [
      'dist/**',
      'node_modules/**',
      'finalproje/**',
      '_marai_admin_design/**',
      'data/**',
    ],
  },
  eslint.configs.recommended,
  {
    files: ['scripts/**/*.mjs'],
    languageOptions: {
      sourceType: 'module',
      ecmaVersion: 'latest',
      globals: { ...globals.node },
    },
    rules: {
      'no-unused-vars': ['warn', { argsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' }],
      'no-empty': ['error', { allowEmptyCatch: true }],
    },
  },
  {
    files: ['scripts/playwright-*.mjs', 'scripts/*playwright*.mjs'],
    rules: {
      // `page.evaluate()` bodies use browser globals; syntax is checked here, not in Node.
      'no-undef': 'off',
    },
  },
];
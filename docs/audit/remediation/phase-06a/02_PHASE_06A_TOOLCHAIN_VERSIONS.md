# Phase 06A — Toolchain versions (measured)

| Component | Version | How measured |
| --- | --- | --- |
| Node.js | v24.24.0 | `node -v` |
| npm | 11.19.0 | `npm -v` |
| TypeScript | 7.0.2 | `npm ls typescript --depth=0` |
| ESLint | 9.39.5 | `npm ls eslint --depth=0` |
| @eslint/js | 9.39.x (lock) | package-lock |
| globals | 17.15.0 | package-lock |
| React / react-dom | 19.3.1 | `npm ls react --depth=0` |
| Vite | 8.3.8 | `npm ls vite --depth=0` |
| tsx | 4.23.15 | lock (nested esbuild 0.28.2 reported invalid vs override) |
| Express | 4.22.3 | `npm ls express --depth=0` |
| esbuild (direct) | 0.25.12 overridden | `npm ls esbuild` |
| drizzle-kit | 0.31.11 (dev) | devDependencies |
| drizzle-orm | 0.45.4 | dependencies |
| cross-spawn | 7.1.2 | `npm ls cross-spawn` |
| cross-env | 10.1.0 | `npm ls cross-env --depth=2` via argon2 |
| argon2 | 0.45.2 | dependencies |

## typescript-eslint peer conflict (root cause)

Registry metadata (`npm view typescript-eslint@8.76.0 peerDependencies`):

```json
{ "typescript": ">=4.8.4 <6.1.0", "eslint": "^8.57.0 || ^9.0.0 || ^10.0.0" }
```

Project has `typescript@7.0.2` → `npm install typescript-eslint --dry-run` → **ERESOLVE** (log: `artifacts/typescript-eslint-npm-install-dry-run.txt`).

Alpha `8.76.1-alpha.17` carries the **same** peer upper bound (`<6.1.0`).
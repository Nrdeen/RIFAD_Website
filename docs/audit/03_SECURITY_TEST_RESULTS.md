# Security test results — Mirbah

Date: Thursday 17 Dec 2026, about 14:50–15:10 Europe/Istanbul.  
Host: `http://127.0.0.1:3002` (already listening on `0.0.0.0:3002`).  
App root: `C:\Users\nrdan\Desktop\saudiproje-main`.  
No secret values, passwords, tokens, or document bodies are recorded here.

Passing commands are not a security score. The app is not production-ready.

## Command results

Working directory for all commands: `C:\Users\nrdan\Desktop\saudiproje-main`.

| Command | Exit | Result |
| --- | --- | --- |
| `npm run typecheck` (`tsc -p tsconfig.json --noEmit`) | 0 | no diagnostics |
| `npm run lint` | 0 | **same command as typecheck**. `package.json` line 13 is `tsc -p tsconfig.json --noEmit`. No ESLint, no security lint |
| `npm test` | 0 | 8 passed, 0 failed, 0 skipped, duration 489.6 ms. Files actually executed: `tests/unit/post-login-celebim.test.ts`, `tests/unit/site-search.test.ts`. `tests/integration/` does not exist, so the integration glob added nothing |
| `npm run build` (`vite build`, Vite 8.3.8) | 0 | built in 8.26s. Regenerated `dist/`. This was a requested command, not a source patch |
| `npm audit` (no fix) | 1 | critical 1, high 1, moderate 4, low 0, info 0, total 6. Dependencies counted by npm: prod 240, dev 57, optional 154, total 422 |

`npm audit` packages (advisory only; reachability judged separately):

| Package | Severity | Direct? | Advisory | Reachability in this app |
| --- | --- | --- | --- | --- |
| `cross-spawn` 7.0.0–7.1.0 | critical (also high CVEs in the same range) | no | GHSA-ghv9-86vm-4v8m, GHSA-m6qr-m48x-3xhh, GHSA-w3gc-668g-rf8f. `fixAvailable: true` | **Not demonstrated.** No `child_process` use under `server/`. Potential risk PR-02 |
| `xlsx` `<0.19.3` / `<0.20.2` | high | yes (`package.json`) | GHSA-4r6h-8v6p-xvw6 prototype pollution, GHSA-5pgg-2g8v-p4x9 ReDoS. `fixAvailable: false` | **No import** in root `src/` or `server/`. Imports exist only under nested `finalproje/` and `_marai_admin_design/`. Potential risk PR-01 |
| `esbuild` `<=0.24.2` nested under `@esbuild-kit` | moderate | no | GHSA-67mh-4wv8-2f99 dev-server request read | Pulled by `drizzle-kit`. The **running** server sets `allowedHosts: true`, which is a separate confirmed issue (SEC-DEV-01), not this nested esbuild binary by itself |
| `drizzle-kit`, `@esbuild-kit/core-utils`, `@esbuild-kit/esm-loader` | moderate | drizzle-kit is direct | via esbuild | dev/tooling. Suggested npm downgrade to drizzle-kit 0.18.1 is a major downgrade and was not applied |

Windows production script check, not a server start: `cmd /c "NODE_ENV=production echo hi"` exited 1 with `'NODE_ENV' is not recognized`. `package.json` `"start"` uses that Unix prefix. PR-04.

## Runtime probes

Disposable accounts: one buyer, one seller, one `role=admin` request that was stored as buyer. Passwords and phone numbers are omitted. Existing listing title used as a canary was unchanged after a rejected PATCH.

| Id | Expectation | Observed | Verdict |
| --- | --- | --- | --- |
| ready | process identity without secrets | 200, `backend=json`, `media=local`, checks true, keys only ok/status/backend/mediaProvider/checks/uptimeSec | confirmed deployment fact |
| headers-api | prod headers if production | CSP, HSTS, X-Frame-Options absent; `nosniff`; `no-store`; no `X-Powered-By` | process is not in production header mode |
| static store | must not be public | `GET /data/store.json` 200 `application/json`, parsed. Top-level keys include users, credentials, sessions, googleIdentities, conversations. After test signups: 15 users, 10 credential rows, 3 sessions. Hash prefix class is Argon2. Session id is 64 hex chars. No raw `token` field on the session object | **SEC-DEV-01 confirmed** |
| other data files | must not be public | inquiries.json, newsletter-subscribers.json, ai-conversations.json, server.ts, package.json all 200 | **SEC-DEV-01 confirmed** |
| env | must be blocked | `/.env` 403; `/@fs/<project>/.env` 403. Body not stored | control holds for `.env` |
| upload bypass | API ACL is the only read path | a media filename taken from the store, requested as `/data/uploads/<filename>`, returned 200, 153826 bytes, kind image. Directory URL `/data/uploads/` returned the SPA HTML, not a listing | **SEC-DEV-01 confirmed** for known filenames |
| bootstrap | no private seller phones | sellers: 8, keys have no phone/whatsapp/email. `reports` and `auditLogs` length 0 for anonymous. Commission keys include iban; value class empty | control holds |
| anon pending | no unpublished rows | HTTP 200, 5 rows, every status `Published`, total 25 | control holds |
| admin anon / buyer | 401 / 403 | 401 `unauthenticated`; buyer 403 `forbidden` | control holds |
| login origin | reject missing Origin | 403 `bad_origin` | control holds |
| unknown login | generic failure | 401 | control holds |
| honeypot | reject | contact with website field → 400 | control holds |
| ai status | do not leak key | 200, enabled, mode gemini, configured true, model name `gemini-4-hydrogen`, dailyLimit 20. No key field | **SEC-AI-01 confirmed** (open + configured) |
| ai injection | one pattern | 400 `prompt_injection_blocked` | one pattern blocked; bypass not claimed |
| register admin role | cannot become admin | 201, role `buyer` | control holds |
| cookie | HttpOnly | name `sid`, HttpOnly, SameSite=Lax, Secure absent | matches non-production code |
| csrf | session mutations need token and origin | missing token 403 `bad_csrf`; with token 200 on own read-all; evil origin 403 `bad_origin` | control holds |
| IDOR patch | non-owner cannot edit | 403, canary title not applied, status stayed Published | control holds for non-owner |
| contact reveal | authenticated published listing returns phone fields | 200, keys listingId, sellerId, phone, whatsapp. Value not recorded | intended path works; not an IDOR by itself |
| media traversal id | not a filesystem path | 404 | API id check holds |
| offers | hide buyer id | 200, sample keys had no buyerId | control holds |
| activity isolation | new users | seller activity JSON did not contain the buyer id | weak but consistent |
| websocket | origin + cookie | bad origin 403; good cookie message type `notifications:init` | control holds |
| missing conversation | no write | POST message → 404 | no row created |

Not executed, on purpose:

- `POST /listings/:id/mark-sold`, `PATCH` to Sold on an owned published listing, commission declare (would change live ads). SEC-COM-01 and SEC-COM-02 stay code-confirmed on both repositories.
- Comment, offer respond, conversation create against existing listings.
- A successful Gemini completion, STT, or TTS.
- Google or Facebook browser login.
- A second process with `NODE_ENV=production` (store lock; would not prove the dev exposure gone without stopping the current server, which was out of scope).
- `finalproje/tests/integration/security.test.ts` and the other nested suites. They are not what `npm test` runs, and several start their own servers against data directories.

## Counts

Confirmed findings (behavior or unambiguous code on both stores):

| Severity | Count | IDs |
| --- | --- | --- |
| Critical | 1 | SEC-DEV-01 |
| High | 4 | SEC-COM-01, SEC-COM-02, SEC-AI-01, SEC-DATA-01 |
| Medium | 2 | SEC-SPLIT-01, SEC-RATE-01 |
| Low | 1 | SEC-ENUM-01 |
| Total confirmed | 8 | |

Potential risks: **11** (PR-01 through PR-11 in the remediation plan).  
Verified controls: **21** (VC-01 through VC-21 below).  
Untested areas: **12** (section below).

Production readiness: **no**.

## Verified controls

| ID | Control | How it was checked |
| --- | --- | --- |
| VC-01 | Admin API rejects anonymous and non-admin | runtime 401 and 403 |
| VC-02 | Register cannot set role admin | runtime role buyer |
| VC-03 | Argon2id and dummy verify for unknown users | code `server/auth/password.ts`; store hash class Argon2 |
| VC-04 | Session secret stored as SHA-256 only | code `sessions.ts`; store has 64-hex id and no raw token field |
| VC-05 | Session cookie HttpOnly | runtime Set-Cookie |
| VC-06 | Unknown login is 401 | runtime |
| VC-07 | Mutation without Origin is 403 | runtime |
| VC-08 | Authenticated mutation without CSRF is 403 | runtime |
| VC-09 | Cross-site Origin is 403 | runtime |
| VC-10 | Non-owner listing PATCH is 403 and does not write | runtime canary |
| VC-11 | Public seller and listing payloads omit phone | runtime key lists |
| VC-12 | Public bids omit buyerId | runtime |
| VC-13 | Anonymous pending filter does not return Pending rows | runtime |
| VC-14 | Two new accounts do not see each other's ids in activity | runtime |
| VC-15 | WebSocket rejects bad Origin and binds identity at handshake | runtime |
| VC-16 | `.env` is not served | runtime 403 |
| VC-17 | Media API id is not a path | runtime 404 |
| VC-18 | Contact honeypot rejects | runtime 400 |
| VC-19 | API cache no-store and no X-Powered-By | runtime |
| VC-20 | One injection phrase blocked | runtime |
| VC-21 | Production CSP/HSTS/`__Host-` cookie/Secure exist in source and apply only when `NODE_ENV=production` | code `middleware.ts` 103–123 and `config.ts` 304–305. **Inactive on :3002. Production process not started** |

Controls not claimed: Postgres row security, cloud bucket privacy, WAF, TLS, multi-instance rate limits, prompt-injection resistance beyond one phrase, commission enforcement.

## Potential risks

| ID | Topic | Why it is not counted as confirmed |
| --- | --- | --- |
| PR-01 | Direct `xlsx` high CVEs | no root call site |
| PR-02 | Transitive `cross-spawn` critical | app server does not spawn shells |
| PR-03 | Nested esbuild dev-server advisory via drizzle-kit | different binary from the confirmed Vite `allowedHosts: true` setting |
| PR-04 | `npm start` Unix env prefix | Windows `cmd` cannot run it; Linux behavior not executed |
| PR-05 | Regex AI guardrails can be rephrased | only one phrase was sent |
| PR-06 | `resolveRequestOrigin` can return a Host that is not allow-listed (`server/auth/routes.ts` 205–214) before some callers fall back | no OAuth round-trip |
| PR-07 | JSON lock treats another hostname as stale (`server/storage.ts` 67–74) | single machine only |
| PR-08 | `TRUST_PROXY` default 0 behind a proxy merges or mis-keys rate limits | env value not read; no proxy in front of :3002 |
| PR-09 | Password policy is length 10 plus a short denylist (`server/auth/phone.ts` 26–41) | no online guessing beyond the existing login limiter |
| PR-10 | Commission IBAN/account name are in the anonymous bootstrap when set | current value empty; exposure is by design once filled |
| PR-11 | Demo one-time passwords are printed at startup when `DEMO_ACCOUNTS=true` (`server.ts` 368–373), ignored in production | flag not read; log file not opened |

## Untested areas

1. A process actually started with `NODE_ENV=production` (headers, no Vite, Secure cookie).
2. `STORAGE_BACKEND=postgres` against a real database, including SSL mode.
3. Runtime mark-sold, declare, and PATCH Sold on an owned published listing.
4. IDOR on existing conversations, offer responses, comments, and receipts (no receipt rows).
5. Google and Facebook login, link, and callback replay.
6. More than one server instance (rate limits and WebSocket).
7. S3/R2/GCS media adapter.
8. TLS terminator, `TRUST_PROXY`, and real client IPs.
9. The security suites under `finalproje/tests` (not wired to `npm test`).
10. A completed Gemini answer and the output redaction on that answer.
11. Suspend, reactivate, and last-admin rules at runtime.
12. Backup, restore, and article records. Articles were not read for content and were not restored.

## Side effects

Three audit users remain in `data/store.json`. They were not deleted. No existing listing title or status was changed. No article restore. No `npm audit fix`, no dependency upgrade, no commit.

# Production architecture

| Layer | Technology | Notes |
|-------|------------|--------|
| Frontend | Vite/React SPA (`dist/`) | Served by Node when `SERVE_FRONTEND=true` |
| API | Express on `server.ts` | `/api/v1/*`, session cookies + CSRF |
| Primary DB | PostgreSQL (`STORAGE_BACKEND=postgres`) | Drizzle migrations `drizzle/*.sql` |
| Enterprise admin | `admin_*` tables (0016) | RBAC/MFA/audit; PG required in prod |
| Media | Local or configured object storage | Private uploads outside static root |
| Rate limits | `rate_limit_buckets` PG / JSON dev | SEC-RATE-01 shared store |
| AI | Mock or Gemini via env | Gate B2 ledger; quota + outbound privacy gate |
| Workers | Report schedules, monitoring | In-process; graceful shutdown on SIGTERM |
| WebSocket | `/api/v1/ws` | Auth via session cookie |
| DR | Isolated PG rehearsal (012A) | Owner-run restore with superuser disposable DB |

**Dev vs prod:** JSON `DATA_DIR` allowed only non-production; production refuses JSON storage and requires Postgres credentials validation at startup.
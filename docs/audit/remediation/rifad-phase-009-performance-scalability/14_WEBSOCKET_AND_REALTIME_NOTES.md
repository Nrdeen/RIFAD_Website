# WebSocket / realtime

- Realtime messaging remains on existing `/ws` path; not load-tested at 500 concurrent WS in this segment (JSON backend harness).
- **Recommendation:** PG-backed soak with WS fan-out on isolated port in a follow-up; no code change in 009.
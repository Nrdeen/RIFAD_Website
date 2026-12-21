# Emergency stop (Gate B operations)

1. Create `data/.real-ai-gate-b-stop` (or set env `MIRBAH_REAL_AI_GATE=B_STOP`) — runner must check before each request.
2. Lower `AI_GLOBAL_DAILY_PROVIDER_QUOTA` to current usage + small buffer.
3. Set `AI_ASSISTANT_ENABLED=false` on harness server if runaway detected.
4. Kill harness Node process (`SIGTERM`); preserve partial `gate-b-run-log.json`.
5. Owner notification with request count and token tally from sanitized metrics only.

**Gate A:** stop file documented only; not required for mock dry-run.
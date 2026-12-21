# Scheduling (Asia/Riyadh)

- Admin input: `YYYY-MM-DDTHH:mm` wall time in `Asia/Riyadh`
- Storage: `scheduled_at` UTC (`timestamptz`)
- Rejects past schedules (`schedule_past`)
- Due campaigns picked by worker when `status=scheduled` and `scheduled_at <= now`
- Cancel clears pending queue jobs and sets `cancelled`
- Post-confirm content edits on sent/sending campaigns blocked via state checks
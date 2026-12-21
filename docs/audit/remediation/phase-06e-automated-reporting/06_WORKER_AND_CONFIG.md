# Worker and configuration

| Variable | Default | Effect |
|----------|---------|--------|
| `ADMIN_REPORT_SCHEDULER_ENABLED` | **unset / false** | Worker does not tick |
| `ADMIN_REPORT_SCHEDULER_TICK_MS` | 60000 | Poll interval when enabled |
| `ADMIN_REPORT_SCHEDULER_MAX_CONCURRENT` | 2 | Due schedules per tick |

Injectable clock: `AdminReportScheduleWorker(..., clockFn)`.
Idempotent execution id: `sched-run:{executionId}` on report jobs.
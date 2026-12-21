# 07 — Publishing, Scheduling & Revisions

## 1. Lifecycle of a change

```
edit in admin ──► Save draft (validated, audited, private)
                    │
                    ├─► Preview (desktop / tablet / mobile, AR / EN, light / dark, at a future time)
                    ├─► Publish now ── review list of changes ──► new published version (revision)
                    ├─► Schedule ─────────────────────────────► published automatically at the Riyadh time
                    ├─► Discard draft (back to the published version)
                    └─► Restore approved defaults into the draft
published version ──► Unpublish (returns the area to the approved/legacy baseline as a new revision)
any revision ───────► Compare (vs published / draft / defaults) ──► Restore as draft | Restore & publish
```

* Drafts are never visible to visitors. Preview is limited to admin sessions.
* Every publish creates an immutable revision (full payload, action, note, actor, time). 80 revisions are retained per area.
* Publishing re-validates the draft, enforces legal/financial review, invalidates caches immediately and the public site updates on the next request (open tabs refresh on focus or at the next scheduled boundary).

## 2. Scheduling

* Choose a future time (≥ 1 s ahead, ≤ 366 days) in **Riyadh time (UTC+3)**. The current draft is saved first and a snapshot is scheduled.
* A background worker (`server/cms/scheduler.ts`, default every 15 s, `CMS_SCHEDULER_INTERVAL_MS` 200–300000) runs due schedules immediately on startup and then periodically, so schedules survive restarts (S3).
* Exactly-once: claims are locked (PG `SKIP LOCKED`), the revision table has a unique `schedule_id`, stale claims are recovered after 10 minutes, 3 attempts maximum; failures are recorded with the reason and shown in "المسودات والنشر المجدول".
* Scheduled schedules can be cancelled before they run; the draft is kept.
* Independently of schedules, individual items (announcements, slides, home sections, notices) have their own start/end windows that apply automatically without republishing.

## 3. Conflict handling

Two admins editing the same area: the second save with an outdated base revision gets `409`. The admin sees "تم تعديل هذا القسم من مدير آخر" with two choices: load the latest version, or save their edits over it after reviewing (explicit confirmation). Publishing also checks the expected draft revision.

## 4. Legal documents

Rules, privacy, terms and the service agreement are versioned. Changing them requires `cms:legal`, a new version number (e.g. `1.1`) and effective date. On publish, the previous version (heading, sections, rich text, version, effective date, archive time) is archived automatically (up to 20) and can optionally be displayed to visitors ("الإصدارات السابقة").

## 5. Rollback options

| Need | Action |
|---|---|
| Undo unsaved typing | "التراجع عن التعديلات غير المحفوظة" |
| Drop an unpublished draft | "تجاهل المسودة" |
| Go back to the approved design for one area (draft) | "استعادة التصميم المعتمد" then publish |
| Instantly remove customizations from the live site | "إلغاء النشر" (recorded as a new revision) |
| Return to any earlier published state | "الإصدارات" → compare → "استعادة ونشر" (or "استعادة كمسودة" to review first) |
| Code-level rollback | `13_ROLLBACK_GUIDE.md` |

## 6. Evidence

* Integration tests: draft privacy & publish (S1), 409 conflicts, restore (S12), scheduling across restart + exactly-once (S3/S13), cancelled schedules, PG concurrent publish/claims (`tests/integration/cms-*.test.ts`).
* Browser acceptance: S1 (draft → preview → publish via admin UI), S3 (schedule → restart → published once), S12 (compare & restore via admin UI) — see `14_OWNER_ACCEPTANCE_SCENARIOS.md`.

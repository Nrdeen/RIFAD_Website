import type { AdminReportRecurrenceSpec } from './reportScheduleTypes';
import { ADMIN_REPORT_SCHEDULER_TZ } from './reportSchedulerConfig';

function ymdInRiyadh(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: ADMIN_REPORT_SCHEDULER_TZ }).format(date);
}

function parseLocalTime(hhmm: string): { h: number; m: number } {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return { h: 6, m: 0 };
  return { h: Math.min(23, Number(m[1])), m: Math.min(59, Number(m[2])) };
}

function riyadhInstant(ymd: string, h: number, min: number): Date {
  return new Date(`${ymd}T${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}:00+03:00`);
}

function addDaysYmd(ymd: string, delta: number): string {
  const t = riyadhInstant(ymd, 12, 0).getTime() + delta * 86_400_000;
  return ymdInRiyadh(new Date(t));
}

function clampDayOfMonth(y: number, m: number, dom: number): number {
  const last = Number(ymdInRiyadh(new Date(Date.UTC(y, m, 0))).split('-')[2]);
  return Math.min(Math.max(1, dom), Math.min(28, last));
}

/**
 * Computes the next run strictly after `after` (injectable clock).
 */
export function computeNextRunAt(
  spec: AdminReportRecurrenceSpec,
  after: Date = new Date()
): Date | null {
  if (spec.kind === 'one_time') {
    if (!spec.runAtIso) return null;
    const t = new Date(spec.runAtIso);
    return t.getTime() > after.getTime() ? t : null;
  }

  const { h, m } = parseLocalTime(spec.runAtLocalTime || '06:00');
  let cursorYmd = ymdInRiyadh(after);
  let candidate = riyadhInstant(cursorYmd, h, m);
  if (candidate.getTime() <= after.getTime()) {
    cursorYmd = addDaysYmd(cursorYmd, 1);
    candidate = riyadhInstant(cursorYmd, h, m);
  }

  const maxScans = 400;
  for (let i = 0; i < maxScans; i++) {
  const ymd = ymdInRiyadh(candidate);
  const [y, mo, d] = ymd.split('-').map(Number);

    if (spec.kind === 'daily') {
      if (candidate.getTime() > after.getTime()) return candidate;
      candidate = riyadhInstant(addDaysYmd(ymd, 1), h, m);
      continue;
    }

    if (spec.kind === 'weekly') {
      const dow = candidate.getUTCDay();
      const want = spec.dayOfWeek ?? 0;
      if (dow === want && candidate.getTime() > after.getTime()) return candidate;
      candidate = riyadhInstant(addDaysYmd(ymd, 1), h, m);
      continue;
    }

    if (spec.kind === 'monthly') {
      const dom = spec.dayOfMonth ?? 1;
      const safeDom = clampDayOfMonth(y, mo, dom);
      const targetYmd = `${y}-${String(mo).padStart(2, '0')}-${String(safeDom).padStart(2, '0')}`;
      const inst = riyadhInstant(targetYmd, h, m);
      if (inst.getTime() > after.getTime()) return inst;
      const nextMonth = mo === 12 ? `${y + 1}-01-01` : `${y}-${String(mo + 1).padStart(2, '0')}-01`;
      const [ny, nmo] = nextMonth.split('-').map(Number);
      const ndom = clampDayOfMonth(ny, nmo, dom);
      candidate = riyadhInstant(
        `${ny}-${String(nmo).padStart(2, '0')}-${String(ndom).padStart(2, '0')}`,
        h,
        m
      );
      continue;
    }

    if (spec.kind === 'quarterly') {
      const qMonth = Math.floor((mo - 1) / 3) * 3 + 1;
      const dom = spec.dayOfMonth ?? 1;
      let ty = y;
      let tm = qMonth;
      if (mo > qMonth || (mo === qMonth && d >= (spec.dayOfMonth ?? 1))) {
        tm = qMonth + 3;
        if (tm > 12) {
          tm -= 12;
          ty += 1;
        }
      }
      const safeDom = clampDayOfMonth(ty, tm, dom);
      candidate = riyadhInstant(
        `${ty}-${String(tm).padStart(2, '0')}-${String(safeDom).padStart(2, '0')}`,
        h,
        m
      );
      if (candidate.getTime() <= after.getTime()) {
        tm += 3;
        if (tm > 12) {
          tm -= 12;
          ty += 1;
        }
        const sd = clampDayOfMonth(ty, tm, dom);
        candidate = riyadhInstant(
          `${ty}-${String(tm).padStart(2, '0')}-${String(sd).padStart(2, '0')}`,
          h,
          m
        );
      }
      continue;
    }

    if (spec.kind === 'custom_interval') {
      const days = Math.max(1, Math.min(90, spec.intervalDays ?? 7));
      if (candidate.getTime() > after.getTime()) return candidate;
      candidate = riyadhInstant(addDaysYmd(ymd, days), h, m);
      continue;
    }

    return null;
  }
  return null;
}

/** Missed run policy: if more than one interval late, still fire once (documented). */
export function shouldRunMissedCatchUp(
  nextRunAtIso: string | null,
  now: Date,
  graceMs = 15 * 60_000
): boolean {
  if (!nextRunAtIso) return false;
  const due = new Date(nextRunAtIso).getTime();
  return due + graceMs <= now.getTime();
}
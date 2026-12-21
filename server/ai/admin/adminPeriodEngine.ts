const RIYADH_TZ = 'Asia/Riyadh';
export const MAX_CUSTOM_RANGE_DAYS = 366;

export type AdminPeriodPreset =
  | 'today'
  | 'yesterday'
  | '7d'
  | '30d'
  | 'current_month'
  | 'previous_month'
  | 'year'
  | 'custom';

export interface AdminPeriodRequest {
  preset: AdminPeriodPreset;
  rangeStart?: string;
  rangeEnd?: string;
  compareMode: 'none' | 'previous_period';
}

export interface ResolvedAdminPeriodBounds {
  preset: AdminPeriodPreset;
  startUtcIso: string;
  endUtcIso: string;
  labelRiyadh: { start: string; end: string };
  compare?: {
    preset: 'previous_period';
    startUtcIso: string;
    endUtcIso: string;
    labelRiyadh: { start: string; end: string };
  };
}

function ymdInRiyadh(date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: RIYADH_TZ }).format(date);
}

function parseYmd(ymd: string): { y: number; m: number; d: number } {
  const [y, m, d] = ymd.split('-').map(Number);
  return { y, m, d };
}

function riyadhStartUtc(ymd: string): Date {
  return new Date(`${ymd}T00:00:00+03:00`);
}

function addDaysYmd(ymd: string, delta: number): string {
  const start = riyadhStartUtc(ymd);
  const next = new Date(start.getTime() + delta * 86_400_000);
  return ymdInRiyadh(next);
}

function monthStartYmd(ymd: string): string {
  const { y, m } = parseYmd(ymd);
  return `${y}-${String(m).padStart(2, '0')}-01`;
}

function previousMonthRange(referenceYmd: string): { start: string; end: string } {
  const { y, m } = parseYmd(referenceYmd);
  const prevMonth = m === 1 ? 12 : m - 1;
  const prevYear = m === 1 ? y - 1 : y;
  const start = `${prevYear}-${String(prevMonth).padStart(2, '0')}-01`;
  const lastDay = ymdInRiyadh(new Date(riyadhStartUtc(`${y}-${String(m).padStart(2, '0')}-01`).getTime() - 1));
  const end = lastDay;
  return { start, end };
}

function labelRange(startYmd: string, endYmd: string): { start: string; end: string } {
  const fmt = new Intl.DateTimeFormat('ar-SA-u-ca-gregory', { timeZone: RIYADH_TZ, dateStyle: 'medium' });
  return {
    start: fmt.format(riyadhStartUtc(startYmd)),
    end: fmt.format(riyadhStartUtc(endYmd)),
  };
}

function daysInclusive(startYmd: string, endYmd: string): number {
  const a = riyadhStartUtc(startYmd).getTime();
  const b = riyadhStartUtc(endYmd).getTime();
  return Math.floor((b - a) / 86_400_000) + 1;
}

export function resolveAdminPeriod(
  input: Partial<AdminPeriodRequest> | string | undefined,
  now = new Date()
): ResolvedAdminPeriodBounds {
  let preset: AdminPeriodPreset = 'today';
  let rangeStart: string | undefined;
  let rangeEnd: string | undefined;
  let compareMode: 'none' | 'previous_period' = 'none';

  if (typeof input === 'string') {
    preset = normalizeLegacyPreset(input);
  } else if (input && typeof input === 'object') {
    preset = input.preset || normalizeLegacyPreset((input as { period?: string }).period);
    rangeStart = input.rangeStart;
    rangeEnd = input.rangeEnd;
    compareMode = input.compareMode === 'previous_period' ? 'previous_period' : 'none';
  }

  const today = ymdInRiyadh(now);
  let startYmd = today;
  let endYmd = today;

  switch (preset) {
    case 'yesterday':
      startYmd = addDaysYmd(today, -1);
      endYmd = startYmd;
      break;
    case '7d':
      startYmd = addDaysYmd(today, -6);
      endYmd = today;
      break;
    case '30d':
      startYmd = addDaysYmd(today, -29);
      endYmd = today;
      break;
    case 'current_month':
      startYmd = monthStartYmd(today);
      endYmd = today;
      break;
    case 'previous_month': {
      const p = previousMonthRange(today);
      startYmd = p.start;
      endYmd = p.end;
      break;
    }
    case 'year':
      startYmd = `${parseYmd(today).y}-01-01`;
      endYmd = today;
      break;
    case 'custom':
      if (rangeStart && rangeEnd) {
        startYmd = rangeStart;
        endYmd = rangeEnd;
        const span = daysInclusive(startYmd, endYmd);
        if (span > MAX_CUSTOM_RANGE_DAYS) {
          throw new Error(`نطاق التاريخ يتجاوز ${MAX_CUSTOM_RANGE_DAYS} يوماً`);
        }
        if (riyadhStartUtc(startYmd) > riyadhStartUtc(endYmd)) {
          throw new Error('تاريخ البداية بعد النهاية');
        }
      }
      break;
    case 'today':
    default:
      startYmd = today;
      endYmd = today;
      break;
  }

  const startUtc = riyadhStartUtc(startYmd);
  const endUtc = new Date(riyadhStartUtc(endYmd).getTime() + 86_400_000 - 1);
  const resolved: ResolvedAdminPeriodBounds = {
    preset,
    startUtcIso: startUtc.toISOString(),
    endUtcIso: endUtc.toISOString(),
    labelRiyadh: labelRange(startYmd, endYmd),
  };

  if (compareMode === 'previous_period') {
    const spanDays = daysInclusive(startYmd, endYmd);
    const compareEnd = addDaysYmd(startYmd, -1);
    const compareStart = addDaysYmd(compareEnd, -(spanDays - 1));
    resolved.compare = {
      preset: 'previous_period',
      startUtcIso: riyadhStartUtc(compareStart).toISOString(),
      endUtcIso: new Date(riyadhStartUtc(compareEnd).getTime() + 86_400_000 - 1).toISOString(),
      labelRiyadh: labelRange(compareStart, compareEnd),
    };
  }

  return resolved;
}

function normalizeLegacyPreset(raw: unknown): AdminPeriodPreset {
  if (raw === '7d' || raw === '30d' || raw === 'today') return raw;
  if (raw === 'yesterday') return 'yesterday';
  if (raw === 'current_month') return 'current_month';
  if (raw === 'previous_month') return 'previous_month';
  if (raw === 'year') return 'year';
  if (raw === 'custom') return 'custom';
  return 'today';
}

export function parseAdminPeriodFromHttp(query: Record<string, unknown>): Partial<AdminPeriodRequest> {
  const preset = normalizeLegacyPreset(query.preset ?? query.period);
  const compareRaw = query.compare ?? query.compareMode;
  const compareMode =
    compareRaw === 'previous_period' || compareRaw === '1' || compareRaw === true
      ? 'previous_period'
      : 'none';
  return {
    preset,
    rangeStart: typeof query.rangeStart === 'string' ? query.rangeStart : undefined,
    rangeEnd: typeof query.rangeEnd === 'string' ? query.rangeEnd : undefined,
    compareMode,
  };
}

/** @deprecated use resolveAdminPeriod */
export function parseAdminAnalyticsPeriod(raw: unknown): 'today' | '7d' | '30d' {
  const p = normalizeLegacyPreset(raw);
  if (p === '7d' || p === '30d' || p === 'today') return p;
  return 'today';
}

export function eventBetween(iso: string, startUtcIso: string, endUtcIso: string): boolean {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return false;
  return t >= Date.parse(startUtcIso) && t <= Date.parse(endUtcIso);
}

export function eventInPeriod(iso: string, bounds: ResolvedAdminPeriodBounds): boolean {
  return eventBetween(iso, bounds.startUtcIso, bounds.endUtcIso);
}
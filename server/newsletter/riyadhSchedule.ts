/** Admin schedules in Asia/Riyadh; persistence in UTC ISO strings. */
export const NEWSLETTER_ADMIN_TZ = 'Asia/Riyadh';

export function riyadhLocalParts(date: Date): { y: number; m: number; d: number; h: number; min: number } {
  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: NEWSLETTER_ADMIN_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = fmt.formatToParts(date);
  const pick = (t: string) => Number(parts.find((p) => p.type === t)?.value || '0');
  return { y: pick('year'), m: pick('month'), d: pick('day'), h: pick('hour'), min: pick('minute') };
}

/** Parse `YYYY-MM-DDTHH:mm` as Riyadh wall time → UTC Date. */
export function parseRiyadhLocalInput(localIso: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(localIso.trim());
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const h = Number(m[4]);
  const min = Number(m[5]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || min > 59) return null;
  const guess = new Date(Date.UTC(y, mo - 1, d, h - 3, min, 0));
  for (let i = 0; i < 4; i++) {
    const p = riyadhLocalParts(guess);
    const deltaMin =
      (y - p.y) * 525_600 +
      (mo - p.m) * 43_200 +
      (d - p.d) * 1_440 +
      (h - p.h) * 60 +
      (min - p.min);
    if (deltaMin === 0) return guess;
    guess.setUTCMinutes(guess.getUTCMinutes() + deltaMin);
  }
  return guess;
}

export function formatRiyadhForAdmin(utc: Date): string {
  const p = riyadhLocalParts(utc);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${p.y}-${pad(p.m)}-${pad(p.d)}T${pad(p.h)}:${pad(p.min)}`;
}
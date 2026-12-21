/** CSV / spreadsheet formula-injection hardening (006D). */
export function sanitizeSpreadsheetCell(raw: string | number | null | undefined): string {
  if (raw === null || raw === undefined) return '';
  const s = String(raw);
  if (/^[=+\-@\t\r]/.test(s)) return `'${s}`;
  return s;
}

export function csvEscapeCell(raw: string | number | null | undefined): string {
  const s = sanitizeSpreadsheetCell(raw);
  return `"${s.replace(/"/g, '""')}"`;
}

export function csvRow(cells: Array<string | number | null | undefined>): string {
  return cells.map((c) => csvEscapeCell(c)).join(',');
}
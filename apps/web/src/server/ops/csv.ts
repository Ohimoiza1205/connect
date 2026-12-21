/** CSV helpers for Admin downloads. Every cell quoted; formula-like cells made inert. */
export function csvCell(v: unknown): string {
  const text = v instanceof Date ? v.toISOString() : String(v ?? "");
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function toCsv(head: string[], rows: unknown[][]): string {
  return [head.map(csvCell).join(","), ...rows.map((r) => r.map(csvCell).join(","))].join("\r\n");
}

const DAY = 86_400_000;

/**
 * Count dates into UTC days, oldest first, for `days` days ending today. Dates outside the range
 * are ignored.
 */
export function perDay(dates: Date[], days: number, now: Date): Map<string, number> {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const from = today - (days - 1) * DAY;
  const out = new Map<string, number>();
  for (let i = 0; i < days; i++) out.set(new Date(from + i * DAY).toISOString().slice(0, 10), 0);
  for (const d of dates) {
    const key = d.toISOString().slice(0, 10);
    if (out.has(key)) out.set(key, out.get(key)! + 1);
  }
  return out;
}

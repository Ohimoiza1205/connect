/** Time zone and recurrence helpers for scheduled meetings. No date library needed. */

export const RECURRENCES = ["none", "daily", "weekdays", "weekly"] as const;
export type Recurrence = (typeof RECURRENCES)[number];

export function isTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** Making one takes far longer than using it, and there are only so many zones. */
const formats = new Map<string, Intl.DateTimeFormat>();

function formatFor(timeZone: string): Intl.DateTimeFormat {
  let format = formats.get(timeZone);
  if (!format) {
    format = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      weekday: "short",
    });
    if (formats.size > 600) formats.clear();
    formats.set(timeZone, format);
  }
  return format;
}

/** Wall-clock parts of an instant in a time zone. */
function partsIn(date: Date, timeZone: string) {
  const parts = formatFor(timeZone).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "0";
  return {
    year: Number(get("year")),
    month: Number(get("month")),
    day: Number(get("day")),
    hour: Number(get("hour")),
    minute: Number(get("minute")),
    second: Number(get("second")),
    weekday: get("weekday"),
  };
}

/** Offset of a time zone from UTC at an instant, in minutes (Chicago in winter is -360). */
export function offsetMinutes(date: Date, timeZone: string): number {
  const p = partsIn(date, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return Math.round((asUtc - Math.floor(date.getTime() / 1000) * 1000) / 60_000);
}

/**
 * The UTC instant for a wall-clock date and time in a time zone ("2026-12-28", "13:30",
 * "America/Chicago"). Times skipped by a daylight saving change move forward by the gap.
 */
export function zonedToUtc(date: string, time: string, timeZone: string): Date | null {
  const d = date.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const t = time.match(/^(\d{2}):(\d{2})$/);
  if (!d || !t || !isTimeZone(timeZone)) return null;
  const [y, mo, da, h, mi] = [d[1], d[2], d[3], t[1], t[2]].map(Number) as [
    number,
    number,
    number,
    number,
    number,
  ];
  if (mo < 1 || mo > 12 || da < 1 || da > 31 || h > 23 || mi > 59) return null;
  const naive = Date.UTC(y, mo - 1, da, h, mi);
  const check = new Date(naive);
  if (check.getUTCDate() !== da) return null; // 31 February and similar
  // Two passes settle the offset. When the second guess does not land on the asked wall-clock
  // time, the time falls in a daylight saving gap and the first guess moves it forward.
  const first = naive - offsetMinutes(new Date(naive), timeZone) * 60_000;
  const second = naive - offsetMinutes(new Date(first), timeZone) * 60_000;
  const back = utcToZoned(new Date(second), timeZone);
  if (back.date === date && back.time === time) return new Date(second);
  return new Date(Math.max(first, second));
}

/** Wall-clock date ("2026-12-28") and time ("13:30") of an instant in a time zone. */
export function utcToZoned(date: Date, timeZone: string): { date: string; time: string } {
  const p = partsIn(date, timeZone);
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    date: `${p.year}-${pad(p.month)}-${pad(p.day)}`,
    time: `${pad(p.hour)}:${pad(p.minute)}`,
  };
}

/** Whether a repeat that began on `first` (YYYY-MM-DD) has this day. */
function repeatsOn(recurrence: Recurrence, first: string, day: Date): boolean {
  const weekday = day.getUTCDay();
  return (
    recurrence === "daily" ||
    (recurrence === "weekdays" && weekday >= 1 && weekday <= 5) ||
    (recurrence === "weekly" && weekday === new Date(`${first}T00:00:00Z`).getUTCDay())
  );
}

/** The first day from this one on that a repeat can begin on: "every weekday" never on a Saturday. */
export function firstDayOf(recurrence: Recurrence, day: string): string {
  if (recurrence !== "weekdays") return day;
  const d = new Date(`${day}T00:00:00Z`);
  while (!repeatsOn(recurrence, day, d)) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/**
 * The start of the occurrence that is current or next at `now`: an occurrence still running
 * counts, so a meeting in progress stays on the list. Repeats keep the same wall-clock time in
 * the host's time zone across daylight saving changes. Null when a one-off meeting is over.
 */
export function currentOrNextStart(
  first: Date,
  durationMin: number,
  recurrence: Recurrence,
  timeZone: string,
  now: Date = new Date(),
): Date | null {
  const end = (start: Date) => start.getTime() + durationMin * 60_000;
  if (recurrence === "none") return end(first) > now.getTime() ? first : null;
  const { date: firstDay, time } = utcToZoned(first, timeZone);
  const today = utcToZoned(first > now ? first : now, timeZone).date;
  // Start one day before today (an occurrence may still be running) and walk forward.
  const cursor = new Date(`${today}T00:00:00Z`);
  cursor.setUTCDate(cursor.getUTCDate() - 1);
  for (let i = 0; i < 9; i++) {
    const day = cursor.toISOString().slice(0, 10);
    if (repeatsOn(recurrence, firstDay, cursor)) {
      const start = zonedToUtc(day, time, timeZone);
      if (start && start.getTime() >= first.getTime() && end(start) > now.getTime()) return start;
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return null;
}

/**
 * Starts of every occurrence that overlaps [from, to), at most `max`. Repeats keep the same
 * wall-clock time in the meeting's time zone, as in currentOrNextStart.
 */
export function occurrencesBetween(
  first: Date,
  durationMin: number,
  recurrence: Recurrence,
  timeZone: string,
  from: Date,
  to: Date,
  max = 100,
): Date[] {
  const overlaps = (start: Date) =>
    start.getTime() < to.getTime() && start.getTime() + durationMin * 60_000 > from.getTime();
  if (recurrence === "none") return overlaps(first) ? [first] : [];
  const { date: firstDay, time } = utcToZoned(first, timeZone);
  const firstWeekday = new Date(`${firstDay}T00:00:00Z`).getUTCDay();
  const startDay = utcToZoned(
    new Date(Math.max(from.getTime() - 86_400_000, first.getTime())),
    timeZone,
  ).date;
  const cursor = new Date(`${startDay}T00:00:00Z`);
  const out: Date[] = [];
  // Walk day by day; the range is bounded by `to` plus a day and by `max`.
  while (out.length < max && cursor.getTime() <= to.getTime() + 86_400_000) {
    const weekday = cursor.getUTCDay();
    const matches =
      recurrence === "daily" ||
      (recurrence === "weekdays" && weekday >= 1 && weekday <= 5) ||
      (recurrence === "weekly" && weekday === firstWeekday);
    if (matches) {
      const start = zonedToUtc(cursor.toISOString().slice(0, 10), time, timeZone);
      if (start && start.getTime() >= first.getTime() && overlaps(start)) out.push(start);
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return out;
}

/** Default start for a new meeting: the next full hour at least 5 minutes away. */
export function nextFullHour(now: Date = new Date()): Date {
  return new Date(Math.ceil((now.getTime() + 5 * 60_000) / 3_600_000) * 3_600_000);
}

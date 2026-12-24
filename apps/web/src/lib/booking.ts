import { WEEKDAYS, type Weekday } from "./repeat";

/** Booking pages (D-083): the choices, and which times are free. Pure functions. */

export const BOOKING_LENGTHS = [15, 30, 45, 60, 90] as const;
export const BOOKING_BREAKS = [0, 5, 10, 15, 30] as const;
/** The shortest time between booking and meeting, in hours. */
export const BOOKING_NOTICE = [1, 4, 24, 48] as const;
export const BOOKING_AHEAD = [14, 30, 60, 90] as const;

/** From and to for each day that is open, as wall-clock times: { MO: ["09:00", "17:00"] }. */
export type Hours = Partial<Record<Weekday, [string, string]>>;

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
export const minutesOf = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));

/** What the database or a form holds, made safe. Days that make no sense are closed. */
export function readHours(raw: unknown): Hours {
  const from = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const hours: Hours = {};
  for (const d of WEEKDAYS) {
    const v = from[d];
    if (!Array.isArray(v) || v.length !== 2) continue;
    const [a, b] = v as unknown[];
    if (typeof a !== "string" || typeof b !== "string" || !TIME.test(a) || !TIME.test(b)) continue;
    if (minutesOf(b) > minutesOf(a)) hours[d] = [a, b];
  }
  return hours;
}

export type BookingRules = {
  hours: Hours;
  durationMin: number;
  breakMin: number;
  noticeHours: number;
  daysAhead: number;
  timeZone: string;
};

type Span = { start: Date; end: Date };

/** The times that can still be booked, in order. */
export function freeTimes(
  rules: BookingRules,
  busy: Span[],
  now: Date,
  /** Wall clock to an instant, and today's date there (server/meetings/time.ts). */
  clock: {
    toUtc: (date: string, time: string, zone: string) => Date | null;
    dateIn: (at: Date, zone: string) => string;
  },
): Date[] {
  const earliest = now.getTime() + rules.noticeHours * 3_600_000;
  const length = rules.durationMin * 60_000;
  const pause = rules.breakMin * 60_000;
  const today = new Date(`${clock.dateIn(now, rules.timeZone)}T00:00:00Z`);
  const free = new Map<number, Date>();
  for (let i = 0; i <= rules.daysAhead; i++) {
    const day = new Date(today.getTime() + i * 86_400_000);
    const open = rules.hours[WEEKDAYS[day.getUTCDay()]!];
    if (!open) continue;
    const date = day.toISOString().slice(0, 10);
    for (
      let m = minutesOf(open[0]);
      m + rules.durationMin <= minutesOf(open[1]);
      m += rules.durationMin
    ) {
      const time = `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
      const start = clock.toUtc(date, time, rules.timeZone);
      if (!start || start.getTime() < earliest) continue;
      const from = start.getTime() - pause;
      const to = start.getTime() + length + pause;
      if (busy.some((b) => b.start.getTime() < to && b.end.getTime() > from)) continue;
      // When the clocks change, two wall-clock times can be the same moment.
      free.set(start.getTime(), start);
    }
  }
  return [...free.values()].sort((a, b) => a.getTime() - b.getTime());
}

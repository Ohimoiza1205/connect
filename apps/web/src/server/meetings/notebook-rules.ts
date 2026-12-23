import { occurrencesBetween, utcToZoned, zonedToUtc, type Recurrence } from "./time";

/** Which day a meeting's notes belong to, and whose they are to read (D-047). Pure functions. */

const HOUR = 3_600_000;

export type MeetingTimes = {
  startsAt: Date | null;
  durationMin: number;
  recurrence: string;
  timeZone: string;
};

/**
 * The day notes written now go to. A one-off meeting has one day, however late it runs. A
 * repeating one keeps the last time it met until 12 hours after it began, then turns to the next.
 */
export function notesDay(m: MeetingTimes, now: Date): string {
  const zone = m.timeZone;
  // A call without a set time that runs past midnight stays on the day it began.
  if (!m.startsAt) return utcToZoned(new Date(now.getTime() - 4 * HOUR), zone).date;
  if (m.recurrence === "none") return utcToZoned(m.startsAt, zone).date;
  const around = occurrencesBetween(
    m.startsAt,
    m.durationMin,
    m.recurrence as Recurrence,
    zone,
    new Date(now.getTime() - 12 * HOUR),
    new Date(now.getTime() + 8 * 24 * HOUR),
  );
  const recent = around.filter(
    (s) => s.getTime() <= now.getTime() + HOUR && now.getTime() - s.getTime() < 12 * HOUR,
  );
  const start = recent.at(-1) ?? around.find((s) => s > now) ?? m.startsAt;
  return utcToZoned(start, zone).date;
}

/** The day a plan is for: the time it meets next, or the day it is on. */
export function planDay(m: MeetingTimes, now: Date): string {
  const today = notesDay(m, now);
  if (!m.startsAt || m.recurrence === "none") return today;
  const [next] = occurrencesBetween(
    m.startsAt,
    m.durationMin,
    m.recurrence as Recurrence,
    m.timeZone,
    now,
    new Date(now.getTime() + 8 * 24 * HOUR),
    1,
  );
  return next ? utcToZoned(next, m.timeZone).date : today;
}

/**
 * The days someone may read: all of them, every day from one on, or a list. The host reads all.
 * People who were invited or belong to the class read from the day that began, and someone who
 * only came along reads the days they were there, not what was written before or after.
 */
export type Readable = { from: string } | { only: string[] };

export function readableDays(
  who: { isHost: boolean; memberSince: Date | null; there: string[] },
  timeZone: string,
): Readable | null {
  if (who.isHost) return { from: "0000-00-00" };
  if (who.memberSince) {
    const since = utcToZoned(who.memberSince, timeZone).date;
    // Someone invited because they came the first time keeps that first time.
    return { from: [since, ...who.there].sort()[0]! };
  }
  return who.there.length > 0 ? { only: who.there } : null;
}

export function mayReadDay(r: Readable, day: string): boolean {
  return "from" in r ? day >= r.from : r.only.includes(day);
}

/** The end of a day in a time zone, for showing when a to-do is due. */
export function dueMoment(day: string, timeZone: string): Date {
  return zonedToUtc(day, "23:59", timeZone) ?? new Date(`${day}T23:59:00Z`);
}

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
  if (!m.startsAt) return utcToZoned(now, zone).date;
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
 * The days someone may read, both ends included. The host reads all of them. People who were
 * invited or belong to the class read from the day that began, and someone who only came along
 * reads the days they were there, not what was written before or after.
 */
export function readableDays(
  who: { isHost: boolean; memberSince: Date | null; cameFrom: Date | null; cameTo: Date | null },
  timeZone: string,
): { from: string; to: string } | null {
  const day = (d: Date) => utcToZoned(d, timeZone).date;
  if (who.isHost) return { from: "0000-00-00", to: "9999-99-99" };
  if (who.memberSince) {
    const from = who.cameFrom && who.cameFrom < who.memberSince ? who.cameFrom : who.memberSince;
    return { from: day(from), to: "9999-99-99" };
  }
  if (who.cameFrom && who.cameTo) return { from: day(who.cameFrom), to: day(who.cameTo) };
  return null;
}

/** The end of a day in a time zone, for showing when a to-do is due. */
export function dueMoment(day: string, timeZone: string): Date {
  return zonedToUtc(day, "23:59", timeZone) ?? new Date(`${day}T23:59:00Z`);
}

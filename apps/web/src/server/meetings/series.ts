import {
  currentOrNextStart,
  occurrencesBetween,
  utcToZoned,
  zonedToUtc,
  type Recurrence,
} from "./time";

/** The dates of a meeting, with the single dates that were moved or left out (D-065). */

export type DateChange = {
  /** The day the repeat puts it on, YYYY-MM-DD in the meeting's time zone. */
  day: string;
  /** When it is instead, or null when it does not take place. */
  startsAt: Date | null;
  durationMin: number | null;
};

export type Series = {
  startsAt: Date | null;
  durationMin: number;
  recurrence: string;
  timeZone: string;
  changes?: DateChange[];
};

export type Occurrence = {
  /** The day the repeat puts it on, which names it however often it is moved. */
  day: string;
  start: Date;
  durationMin: number;
  moved: boolean;
};

const endOf = (o: { start: Date; durationMin: number }) =>
  o.start.getTime() + o.durationMin * 60_000;
const dayOf = (d: Date, zone: string) => utcToZoned(d, zone).date;

/** A one-off meeting that repeated once keeps the dates it was held on, and nothing else. */
function movedOnes(s: Series): Occurrence[] {
  return (s.changes ?? []).flatMap((c) =>
    c.startsAt
      ? [
          {
            day: c.day,
            start: c.startsAt,
            durationMin: c.durationMin ?? s.durationMin,
            moved: true,
          },
        ]
      : [],
  );
}

/** Every date that overlaps [from, to), earliest first, at most `max`. */
export function occurrencesOf(s: Series, from: Date, to: Date, max = 100): Occurrence[] {
  if (!s.startsAt) return [];
  const changed = new Set(s.recurrence === "none" ? [] : (s.changes ?? []).map((c) => c.day));
  const plain = occurrencesBetween(
    s.startsAt,
    s.durationMin,
    s.recurrence as Recurrence,
    s.timeZone,
    from,
    to,
    max + changed.size,
  ).flatMap((start) => {
    const day = dayOf(start, s.timeZone);
    return changed.has(day) ? [] : [{ day, start, durationMin: s.durationMin, moved: false }];
  });
  const moved = movedOnes(s).filter((o) => o.start < to && endOf(o) > from.getTime());
  return [...plain, ...moved].sort((a, b) => a.start.getTime() - b.start.getTime()).slice(0, max);
}

/** The date that is on now or comes next; null when there is none. */
export function nextOf(s: Series, now = new Date()): Occurrence | null {
  if (!s.startsAt) return null;
  const changed = new Set(s.recurrence === "none" ? [] : (s.changes ?? []).map((c) => c.day));
  let plain: Occurrence | null = null;
  let from = now;
  for (let i = 0; i <= changed.size; i++) {
    const start = currentOrNextStart(
      s.startsAt,
      s.durationMin,
      s.recurrence as Recurrence,
      s.timeZone,
      from,
    );
    if (!start) break;
    const day = dayOf(start, s.timeZone);
    if (!changed.has(day)) {
      plain = { day, start, durationMin: s.durationMin, moved: false };
      break;
    }
    from = new Date(start.getTime() + s.durationMin * 60_000);
  }
  return (
    [...(plain ? [plain] : []), ...movedOnes(s).filter((o) => endOf(o) > now.getTime())].sort(
      (a, b) => a.start.getTime() - b.start.getTime(),
    )[0] ?? null
  );
}

const LONG_CALL_MS = 12 * 3_600_000;

/**
 * The date a call that is going on belongs to. One that runs over its end is still the same one,
 * not already next week's.
 */
export function dateOfCall(s: Series, now = new Date()): Occurrence | null {
  const begun = occurrencesOf(s, new Date(now.getTime() - LONG_CALL_MS), now, 20).filter(
    (o) => now.getTime() - o.start.getTime() < LONG_CALL_MS,
  );
  const next = nextOf(s, now);
  // The next one is near: people are here for that.
  if (next && next.start.getTime() - now.getTime() < 15 * 60_000) return next;
  return begun.at(-1) ?? next;
}

/** When the repeat itself puts this day, whatever was changed about it; null when it does not. */
export function plainStart(s: Series, day: string): Date | null {
  if (!s.startsAt || s.recurrence === "none") return null;
  const time = utcToZoned(s.startsAt, s.timeZone).time;
  const start = zonedToUtc(day, time, s.timeZone);
  if (!start) return null;
  const [found] = occurrencesBetween(
    s.startsAt,
    s.durationMin,
    s.recurrence as Recurrence,
    s.timeZone,
    start,
    new Date(start.getTime() + 60_000),
    2,
  ).filter((o) => dayOf(o, s.timeZone) === day);
  return found ?? null;
}

/** One date by its day, as it takes place; null when it does not. */
export function occurrenceOn(s: Series, day: string): Occurrence | null {
  const change = s.changes?.find((c) => c.day === day);
  if (change) return movedOnes({ ...s, changes: [change] })[0] ?? null;
  const start = plainStart(s, day);
  return start ? { day, start, durationMin: s.durationMin, moved: false } : null;
}

/**
 * The date a repeat is changed from: the one that is on or comes next, unless it is left out. A
 * date that was only moved still stands where the repeat has it.
 */
export function changedFrom(s: Series, now = new Date()): Date | null {
  const left = s.changes?.filter((c) => !c.startsAt);
  return nextOf({ ...s, changes: left }, now)?.start ?? null;
}

/** Both stand for the same dates from now on. */
export function sameSeries(a: Series, b: Series, now = new Date()): boolean {
  if (
    a.durationMin !== b.durationMin ||
    a.recurrence !== b.recurrence ||
    !a.startsAt ||
    !b.startsAt
  )
    return false;
  // The same moment is the same time, in whatever zone it was written down.
  if (a.recurrence === "none") return a.startsAt.getTime() === b.startsAt.getTime();
  if (a.timeZone !== b.timeZone) return false;
  // The form shows the next date, not the first one there ever was. A later one is a later start.
  const from = changedFrom(a, now);
  if (from && b.startsAt > from) return false;
  const day = dayOf(b.startsAt, b.timeZone);
  return plainStart(a, day)?.getTime() === b.startsAt.getTime();
}

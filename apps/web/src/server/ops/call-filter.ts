import { isTimeZone, utcToZoned, zonedToUtc } from "../meetings/time";

/**
 * Which calls are looked at (D-100). Every page about calls reads the same address, so a bar in a
 * chart, a finding and a row in a table can all lead to the calls behind it.
 */

export type CallRow = {
  id: string;
  meetingId: string;
  kind: string;
  hostId: string | null;
  codeEnd: string;
  repeats: boolean;
  plannedAt: Date | null;
  plannedMin: number | null;
  startedAt: Date;
  endedAt: Date | null;
  ending: string | null;
  people: number;
  guests: number;
  phones: number;
  peak: number;
  personSec: number;
  hostWait: number | null;
  troubled: number;
  lost: number;
  seenMin: number;
  peopleMin: number;
  cameraMin: number;
  boardMin: number;
  screenMin: number;
  recordMin: number;
  roomsMin: number;
};

export type Outcome = "now" | "alone" | "short" | "trouble" | "fine";

export const secondsOf = (r: Pick<CallRow, "startedAt" | "endedAt">, now: Date) =>
  Math.max(0, Math.round(((r.endedAt ?? now).getTime() - r.startedAt.getTime()) / 1000));

/** How a call went, by rules that can be explained in a sentence each. */
export function outcomeOf(
  r: Pick<CallRow, "endedAt" | "startedAt" | "people" | "troubled">,
): Outcome {
  if (!r.endedAt) return "now";
  if (r.people < 2) return "alone";
  if (r.endedAt.getTime() - r.startedAt.getTime() < 60_000) return "short";
  return r.troubled > 0 && r.troubled / r.people >= 0.25 ? "trouble" : "fine";
}

/** People met: more than one of them, for a minute or longer. */
export const met = (r: Parameters<typeof outcomeOf>[0]) =>
  outcomeOf(r) === "trouble" || outcomeOf(r) === "fine";

export type Option = { key: string; label: string };
const keyed = (pairs: [string, string][]): Option[] =>
  pairs.map(([key, label]) => ({ key, label }));

export const KINDS = keyed([
  ["instant", "Instant meeting"],
  ["scheduled", "Planned meeting"],
  ["call", "Direct call"],
  ["class", "Class meeting"],
]);
export const OUTCOMES = keyed([
  ["fine", "Went well"],
  ["trouble", "Bad connection"],
  ["alone", "Nobody else came"],
  ["short", "Under a minute"],
  ["now", "Going on"],
]);
export const ENDINGS = keyed([
  ["left", "Everyone left"],
  ["host", "Host ended it"],
  ["hangup", "Hung up"],
  ["staff", "Staff ended it"],
]);
export const LENGTHS = keyed([
  ["0", "Under 1 min"],
  ["1", "1 to 5 min"],
  ["5", "5 to 15 min"],
  ["15", "15 to 30 min"],
  ["30", "30 to 45 min"],
  ["45", "45 to 60 min"],
  ["60", "1 to 2 hours"],
  ["120", "Over 2 hours"],
]);
export const SIZES = keyed([
  ["1", "1"],
  ["2", "2"],
  ["3", "3 to 5"],
  ["6", "6 to 10"],
  ["11", "11 to 25"],
  ["26", "26 or more"],
]);
export const WEEKDAYS = keyed([
  ["1", "Monday"],
  ["2", "Tuesday"],
  ["3", "Wednesday"],
  ["4", "Thursday"],
  ["5", "Friday"],
  ["6", "Saturday"],
  ["7", "Sunday"],
]);
export const HOURS: Option[] = Array.from({ length: 24 }, (_, h) => ({
  key: String(h),
  label: `${String(h).padStart(2, "0")}:00`,
}));
export const USED = keyed([
  ["board", "Whiteboard"],
  ["screen", "Shared screen"],
  ["camera", "Camera"],
  ["rooms", "Breakout rooms"],
  ["recording", "Recording"],
  ["guests", "Guests"],
]);

const band = (options: Option[], n: number) =>
  options.findLast((o) => n >= Number(o.key))?.key ?? options[0]!.key;

/** "YYYY-MM-DD" and the hour, as the clock of the person looking says it. */
export type Clock = { day: string; hour: number; weekday: number };
/** A clock for one zone. Hours are looked up once each: a year of calls has fewer than 9,000. */
export function clockFor(zone: string): (d: Date) => Clock {
  const known = new Map<number, Clock>();
  // Every zone's clock is a whole number of quarters of an hour from UTC.
  const part = 900_000;
  return (d) => {
    const slot = Math.floor(d.getTime() / part);
    let c = known.get(slot);
    if (!c) {
      const z = utcToZoned(new Date(slot * part), zone);
      const weekday = new Date(`${z.date}T12:00:00Z`).getUTCDay() || 7;
      known.set(slot, (c = { day: z.date, hour: Number(z.time.slice(0, 2)), weekday }));
    }
    return c;
  };
}

/** Which of these a call belongs to. "used" can be several, every other is one. */
export const GROUPS = {
  kind: { label: "Kind of call", options: KINDS, of: (r: CallRow) => [r.kind] },
  outcome: { label: "How it went", options: OUTCOMES, of: (r: CallRow) => [outcomeOf(r)] },
  ending: {
    label: "How it ended",
    options: ENDINGS,
    of: (r: CallRow) => (r.endedAt ? [r.ending ?? "left"] : []),
  },
  length: {
    label: "Length",
    options: LENGTHS,
    of: (r: CallRow, _c: Clock, now: Date) => [band(LENGTHS, secondsOf(r, now) / 60)],
  },
  size: { label: "People", options: SIZES, of: (r: CallRow) => [band(SIZES, r.people)] },
  weekday: {
    label: "Day of the week",
    options: WEEKDAYS,
    of: (_r: CallRow, c: Clock) => [String(c.weekday)],
  },
  hour: { label: "Hour", options: HOURS, of: (_r: CallRow, c: Clock) => [String(c.hour)] },
  used: {
    label: "What was used",
    options: USED,
    of: (r: CallRow) =>
      [
        r.boardMin > 0 && "board",
        r.screenMin > 0 && "screen",
        r.cameraMin > 0 && "camera",
        r.roomsMin > 0 && "rooms",
        r.recordMin > 0 && "recording",
        r.guests > 0 && "guests",
      ].filter((x): x is string => Boolean(x)),
  },
} as const satisfies Record<
  string,
  { label: string; options: Option[]; of: (r: CallRow, c: Clock, now: Date) => string[] }
>;
export type GroupKey = keyof typeof GROUPS;
export const GROUP_KEYS = Object.keys(GROUPS) as GroupKey[];

export const PERIODS = [7, 30, 90, 365] as const;

export type CallFilter = Partial<Record<GroupKey, string>> & {
  days: number;
  /** One day or some days instead of the last ones. */
  from: string;
  to: string;
  /** The end of a meeting code, as someone would read it out. */
  code: string;
};

const realDay = (day: string) => {
  if (!/^20\d{2}-\d{2}-\d{2}$/.test(day)) return "";
  const d = new Date(`${day}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === day ? day : "";
};

export function callFilter(get: (key: string) => string): CallFilter {
  const days = Number(get("days"));
  let from = realDay(get("from"));
  let to = realDay(get("to"));
  if (from && to && from > to) [from, to] = [to, from];
  const f: CallFilter = {
    days: (PERIODS as readonly number[]).includes(days) ? days : 30,
    from: from || to,
    to: to || from,
    code: get("code")
      .toLowerCase()
      .replace(/[^a-z]/g, "")
      .slice(-3),
  };
  for (const key of GROUP_KEYS) {
    const v = get(key);
    if (GROUPS[key].options.some((o) => o.key === v)) f[key] = v;
  }
  return f;
}

/** The filter as an address, with some of it changed. */
export function callQuery(f: CallFilter, change: Partial<Record<string, string | number>> = {}) {
  const all: Record<string, string | number | undefined> = {
    ...f,
    days: f.from || f.days === 30 ? "" : f.days,
    ...change,
  };
  const q = new URLSearchParams(
    Object.entries(all).flatMap(([k, v]) => (v || v === 0 ? [[k, String(v)]] : [])),
  ).toString();
  return q ? `?${q}` : "";
}

/** The filter in words, without the days. */
export const filterWords = (f: CallFilter): { key: string; label: string }[] => [
  ...GROUP_KEYS.flatMap((key) => {
    const o = f[key] ? GROUPS[key].options.find((x) => x.key === f[key]) : null;
    return o ? [{ key, label: `${GROUPS[key].label}: ${o.label}` }] : [];
  }),
  ...(f.code ? [{ key: "code", label: `Code ends in ${f.code}` }] : []),
];

export function matches(r: CallRow, f: CallFilter, clock: (d: Date) => Clock, now: Date): boolean {
  if (f.code && r.codeEnd !== f.code) return false;
  const c = clock(r.startedAt);
  return GROUP_KEYS.every((key) => {
    const want = f[key];
    return !want || (GROUPS[key].of(r, c, now) as string[]).includes(want);
  });
}

export const addDays = (day: string, n: number) =>
  new Date(Date.parse(`${day}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** Midnight at the start of a day. Where the clock skips midnight, the first hour there is. */
export function dayStart(day: string, zone: string): Date {
  const z = isTimeZone(zone) ? zone : "UTC";
  return zonedToUtc(day, "00:00", z) ?? zonedToUtc(day, "01:00", z) ?? new Date(`${day}T00:00:00Z`);
}

/**
 * The time the filter covers and an equal time before it. A day that is not over yet is compared
 * with the same part of the day it was before.
 */
export function windowOf(f: CallFilter, zone: string, now: Date) {
  const today = utcToZoned(now, zone).date;
  const last = f.to ? (f.to > today ? today : f.to) : today;
  const first = f.from ? (f.from > last ? last : f.from) : addDays(today, 1 - f.days);
  const days: string[] = [];
  for (let d = first; d <= last && days.length < 400; d = addDays(d, 1)) days.push(d);
  const from = dayStart(first, zone);
  const to = last === today ? now : dayStart(addDays(last, 1), zone);
  const before = addDays(first, -days.length);
  const beforeFrom = dayStart(before, zone);
  const endBefore = addDays(last, -days.length);
  const beforeTo =
    last === today
      ? new Date(
          dayStart(endBefore, zone).getTime() + (now.getTime() - dayStart(today, zone).getTime()),
        )
      : from;
  return { days, from, to, beforeFrom, beforeTo: beforeTo > from ? from : beforeTo, today };
}

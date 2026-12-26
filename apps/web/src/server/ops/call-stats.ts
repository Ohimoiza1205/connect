import {
  GROUPS,
  met,
  outcomeOf,
  secondsOf,
  type CallRow,
  type Clock,
  type GroupKey,
} from "./call-filter";

/** Sums about calls (D-100). Pure functions over rows, so each number is tested by itself. */

export function percentile(values: number[], p: number): number | null {
  if (values.length === 0) return null;
  const s = values.toSorted((a, b) => a - b);
  const at = (s.length - 1) * p;
  const low = Math.floor(at);
  return s[low]! + (s[Math.ceil(at)]! - s[low]!) * (at - low);
}
export const median = (values: number[]) => percentile(values, 0.5);
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

export const MEASURES = {
  calls: {
    label: "Calls",
    unit: "count",
    of: (rows: CallRow[]) => rows.length,
  },
  time: {
    label: "Time in calls",
    unit: "time",
    of: (rows: CallRow[], now: Date) => sum(rows.map((r) => secondsOf(r, now))),
  },
  people: {
    label: "Everyone's time",
    unit: "time",
    of: (rows: CallRow[]) => sum(rows.map((r) => r.personSec)),
  },
  length: {
    label: "Typical length",
    unit: "time",
    of: (rows: CallRow[], now: Date) => median(rows.filter(met).map((r) => secondsOf(r, now))),
  },
  longest: {
    label: "Longest call",
    unit: "time",
    of: (rows: CallRow[], now: Date) =>
      rows.length ? rows.reduce((n, r) => Math.max(n, secondsOf(r, now)), 0) : null,
  },
  size: {
    label: "People in a call",
    unit: "average",
    of: (rows: CallRow[]) => {
      const m = rows.filter(met);
      return m.length ? sum(m.map((r) => r.people)) / m.length : null;
    },
  },
  alone: {
    label: "Nobody else came",
    unit: "share",
    of: (rows: CallRow[]) => share(rows, (r) => outcomeOf(r) === "alone"),
  },
  trouble: {
    label: "Bad connection",
    unit: "share",
    of: (rows: CallRow[]) => share(rows.filter(met), (r) => outcomeOf(r) === "trouble"),
  },
  camera: {
    label: "Cameras on",
    unit: "share",
    of: (rows: CallRow[]) => {
      const people = sum(rows.map((r) => r.peopleMin));
      return people ? sum(rows.map((r) => r.cameraMin)) / people : null;
    },
  },
  wait: {
    label: "Wait for the host",
    unit: "time",
    of: (rows: CallRow[]) =>
      median(rows.filter((r) => met(r) && r.hostWait).map((r) => r.hostWait!)),
  },
} as const satisfies Record<
  string,
  {
    label: string;
    unit: "count" | "time" | "average" | "share";
    of: (rows: CallRow[], now: Date) => number | null;
  }
>;
export type MeasureKey = keyof typeof MEASURES;
export const MEASURE_KEYS = Object.keys(MEASURES) as MeasureKey[];
/** These add up: half of the calls and the other half make all of them. */
export const ADDS_UP: readonly MeasureKey[] = ["calls", "time", "people"];

export function share(rows: CallRow[], is: (r: CallRow) => boolean): number | null {
  return rows.length ? rows.filter(is).length / rows.length : null;
}

/** The rows of each day, empty days included. */
export function byDay(rows: CallRow[], days: string[], clock: (d: Date) => Clock) {
  const groups = Map.groupBy(rows, (r) => clock(r.startedAt).day);
  return days.map((day) => ({ day, rows: groups.get(day) ?? [] }));
}

export type DayGroup = "day" | "week" | "month";
export type AnyGroup = GroupKey | DayGroup;
export const DAY_GROUPS: Record<DayGroup, string> = { day: "Day", week: "Week", month: "Month" };

/** The Monday of a day's week. */
export function weekOf(day: string): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() || 7) - 1));
  return d.toISOString().slice(0, 10);
}
/** One step in time for each bar: a day, or a week where days would be too thin to see. */
export function bySteps(rows: CallRow[], days: string[], clock: (d: Date) => Clock) {
  if (days.length <= 120) return { weeks: false, steps: byDay(rows, days, clock) };
  const groups = Map.groupBy(byDay(rows, days, clock), (d) => weekOf(d.day));
  return {
    weeks: true,
    steps: [...groups].map(([day, l]) => ({ day, rows: l.flatMap((d) => d.rows) })),
  };
}
const dayKey = (g: DayGroup, day: string) =>
  g === "day" ? day : g === "week" ? weekOf(day) : day.slice(0, 7);

/** The groups of a table in their order. Days that had no call are there too, with nothing in them. */
export function groupRows(
  rows: CallRow[],
  by: AnyGroup,
  days: string[],
  clock: (d: Date) => Clock,
  now: Date,
): { key: string; label: string; rows: CallRow[] }[] {
  const groups = new Map<string, CallRow[]>();
  if (by in DAY_GROUPS) {
    for (const d of days) groups.set(dayKey(by as DayGroup, d), []);
    for (const r of rows) groups.get(dayKey(by as DayGroup, clock(r.startedAt).day))?.push(r);
    return [...groups].map(([key, list]) => ({ key, label: key, rows: list }));
  }
  const g = GROUPS[by as GroupKey];
  for (const o of g.options) groups.set(o.key, []);
  for (const r of rows)
    for (const key of g.of(r, clock(r.startedAt), now)) groups.get(key)?.push(r);
  return g.options.map((o) => ({ ...o, rows: groups.get(o.key)! }));
}

/** Calls begun in each hour of each day of the week. */
export function weekGrid(rows: CallRow[], clock: (d: Date) => Clock): number[][] {
  const grid = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
  for (const r of rows) {
    const c = clock(r.startedAt);
    grid[c.weekday - 1]![c.hour]!++;
  }
  return grid;
}

/** Most calls at the same time, and when. */
export function mostAtOnce(rows: CallRow[], now: Date): { calls: number; at: Date } | null {
  const steps = rows
    .flatMap((r) => [
      [r.startedAt.getTime(), 1] as const,
      [(r.endedAt ?? now).getTime(), -1] as const,
    ])
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let open = 0;
  let best: { calls: number; at: Date } | null = null;
  for (const [t, step] of steps) {
    open += step;
    if (open > (best?.calls ?? 0)) best = { calls: open, at: new Date(t) };
  }
  return best;
}

/**
 * Rows for a day drawn as a tape: calls that overlap get their own line, and a line is used again
 * once it is free.
 */
export function lanes<T extends { startedAt: Date; endedAt: Date | null }>(
  rows: T[],
  now: Date,
  gapMs = 0,
): T[][] {
  const out: { free: number; rows: T[] }[] = [];
  for (const r of rows.toSorted((a, b) => a.startedAt.getTime() - b.startedAt.getTime())) {
    const lane = out.find((l) => l.free <= r.startedAt.getTime());
    const free = (r.endedAt ?? now).getTime() + gapMs;
    if (lane) {
      lane.rows.push(r);
      lane.free = free;
    } else out.push({ free, rows: [r] });
  }
  return out.map((l) => l.rows);
}

/** How this call compares with others: the share of them that were shorter. */
export function rank(value: number, others: number[]): number | null {
  if (others.length < 10) return null;
  return others.filter((v) => v < value).length / others.length;
}

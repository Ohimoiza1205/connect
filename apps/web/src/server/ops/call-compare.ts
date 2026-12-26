import { addDays, GROUPS, type CallRow, type Clock, type GroupKey } from "./call-filter";
import {
  DAY_GROUPS,
  groupRows,
  MEASURES,
  type AnyGroup,
  type DayGroup,
  type MeasureKey,
} from "./call-stats";

/** Any measure by any two things (D-100). */

export type Compared = {
  measure: MeasureKey;
  by: AnyGroup;
  split: GroupKey | "";
  byLabel: string;
  columns: { key: string; label: string }[];
  /** `show`: the filter for the calls of that row. The last cell of a split row is all of it. */
  rows: { key: string; label: string; cells: (number | null)[]; show: Record<string, string> }[];
};

export const BY_OPTIONS: { key: AnyGroup; label: string }[] = [
  ...Object.entries(DAY_GROUPS).map(([key, label]) => ({ key: key as DayGroup, label })),
  ...Object.entries(GROUPS).map(([key, g]) => ({ key: key as GroupKey, label: g.label })),
];

const isDays = (by: AnyGroup): by is DayGroup => by in DAY_GROUPS;

function showOf(by: AnyGroup, key: string, days: string[]): Record<string, string> {
  if (!isDays(by)) return { [by]: key };
  const [first, last] = [days[0]!, days.at(-1)!];
  let from = key;
  let to = key;
  if (by === "week") to = addDays(key, 6);
  if (by === "month") {
    from = `${key}-01`;
    const [y, m] = key.split("-").map(Number);
    to = new Date(Date.UTC(y!, m!, 0, 12)).toISOString().slice(0, 10);
  }
  return { from: from < first ? first : from, to: to > last ? last : to };
}

export function compareTable(
  c: { rows: CallRow[]; days: string[]; clock: (d: Date) => Clock; now: Date },
  get: (key: string) => string,
): Compared {
  const has = <T extends string>(all: readonly { key: T }[], v: string, other: T) =>
    all.some((o) => o.key === v) ? (v as T) : other;
  const measure = (
    Object.hasOwn(MEASURES, get("measure")) ? get("measure") : "calls"
  ) as MeasureKey;
  const by = has(BY_OPTIONS, get("by"), "weekday");
  const wanted = get("split");
  const split = Object.hasOwn(GROUPS, wanted) && wanted !== by ? (wanted as GroupKey) : "";
  const value = (rows: CallRow[]) => MEASURES[measure].of(rows, c.now);
  let groups = groupRows(c.rows, by, c.days, c.clock, c.now);
  // The night, when nobody calls, is not worth fourteen empty rows.
  if (by === "hour") {
    const first = groups.findIndex((g) => g.rows.length > 0);
    const last = groups.findLastIndex((g) => g.rows.length > 0);
    groups = groups.slice(Math.max(0, first), last + 1);
  }
  const columns = split
    ? [...GROUPS[split].options, { key: "", label: "All" }]
    : [{ key: "", label: MEASURES[measure].label }];
  return {
    measure,
    by,
    split,
    byLabel: BY_OPTIONS.find((o) => o.key === by)!.label,
    columns,
    rows: groups.map((g) => ({
      key: g.key,
      label: g.label,
      show: showOf(by, g.key, c.days),
      cells: [
        ...(split
          ? groupRows(g.rows, split, c.days, c.clock, c.now).map((s) => value(s.rows))
          : []),
        value(g.rows),
      ],
    })),
  };
}

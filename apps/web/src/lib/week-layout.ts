/** Places a day's events side by side when they overlap. Pure, unit tested. */
export type Span = { startMin: number; endMin: number };
export type Placed<T> = T & { column: number; columns: number };

/** An event shorter than this is drawn, and collides, as if it lasted this long. */
export const MIN_SHOWN = 30;

const endOf = (e: Span) => Math.max(e.endMin, e.startMin + MIN_SHOWN);

export function layoutDay<T extends Span>(events: T[]): Placed<T>[] {
  const sorted = [...events].sort((a, b) => a.startMin - b.startMin || b.endMin - a.endMin);
  const out: Placed<T>[] = [];
  let group: Placed<T>[] = [];
  let groupEnd = -1;
  const close = () => {
    const columns = Math.max(0, ...group.map((g) => g.column + 1));
    for (const g of group) g.columns = columns;
    out.push(...group);
    group = [];
  };
  for (const e of sorted) {
    if (e.startMin >= groupEnd) close();
    const busy = new Set(group.filter((g) => endOf(g) > e.startMin).map((g) => g.column));
    let column = 0;
    while (busy.has(column)) column++;
    group.push({ ...e, column, columns: 1 });
    groupEnd = Math.max(group.length === 1 ? -1 : groupEnd, endOf(e));
  }
  close();
  return out;
}

export type Crowded<T> = { startMin: number; endMin: number; items: T[] };

/**
 * The same, but never more than two side by side, because a third of a day's width holds no
 * title. What does not fit stands together as "3 more", where it overlaps.
 */
export function layoutTwo<T extends Span>(events: T[]): { shown: Placed<T>[]; more: Crowded<T>[] } {
  const shown: Placed<T>[] = [];
  const more: Crowded<T>[] = [];
  const rest: T[] = [];
  for (const e of layoutDay(events)) {
    if (e.columns <= 2) shown.push(e);
    else if (e.column === 0) shown.push({ ...e, columns: 2 });
    else rest.push(e);
  }
  let group: T[] = [];
  let end = -1;
  const close = () => {
    if (group.length === 1) shown.push({ ...group[0]!, column: 1, columns: 2 });
    else if (group.length > 1) {
      more.push({ startMin: group[0]!.startMin, endMin: end, items: group });
    }
    group = [];
  };
  for (const e of rest.sort((a, b) => a.startMin - b.startMin)) {
    if (e.startMin >= end) close();
    end = Math.max(group.length === 0 ? -1 : end, endOf(e));
    group.push(e);
  }
  close();
  return { shown, more };
}

/**
 * A week with nothing before the afternoon opens an hour before its first meeting: who teaches in
 * the evening would otherwise see an empty day and have to scroll.
 */
export function startOfWeek(usual: number, events: Span[]): number {
  const first = Math.min(...events.filter((e) => e.endMin > usual).map((e) => e.startMin));
  if (first < 13 * 60 || first === Infinity) return usual;
  return Math.max(usual, Math.min(Math.floor(first / 60 - 1), 16) * 60);
}

/**
 * Later in the day, this week opens an hour before now when the next meeting of today would
 * otherwise stand below the edge. About eight hours fit on a laptop.
 */
export function startOfToday(usual: number, now: number, today: Span[]): number {
  const next = Math.min(...today.filter((e) => e.endMin > now).map((e) => e.startMin));
  if (next === Infinity || next < usual + 8 * 60) return usual;
  return Math.max(usual, Math.min(Math.floor(now / 60 - 1), 16) * 60);
}

/**
 * The minute the week opens at: never in the middle of a meeting, whose name is at its top. Going
 * up for one meeting can land in another, so it looks again until nothing is cut.
 */
export function openAt(usual: number, events: Span[]): number {
  let open = usual;
  for (;;) {
    const cut = events.filter((e) => e.startMin < open && e.endMin > open).map((e) => e.startMin);
    if (cut.length === 0) return open;
    open = Math.min(...cut);
  }
}

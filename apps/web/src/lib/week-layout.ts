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

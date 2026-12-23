/** Space between tiles, in pixels. */
export const GAP = 8;
const WIDE = 16 / 9;

/** On an upright phone, four people or more are square: two side by side are larger than a wide one. */
export const shapeFor = (n: number, width: number, height: number) =>
  n >= 4 && width < 640 && height > width ? 1 : WIDE;

/**
 * The biggest equal tiles that fit n people into a box: every number of columns is tried
 * and the one with the largest tile wins. The caller centres the last row.
 */
export function bestFit(n: number, width: number, height: number, shape = WIDE) {
  let best = { cols: 1, width: 0, height: 0 };
  for (let cols = 1; cols <= Math.max(n, 1); cols++) {
    const rows = Math.ceil(n / cols);
    const w = Math.min(
      (width - GAP * (cols - 1)) / cols,
      ((height - GAP * (rows - 1)) / rows) * shape,
    );
    if (w > best.width) best = { cols, width: w, height: w / shape };
  }
  return { cols: best.cols, width: Math.floor(best.width), height: Math.floor(best.height) };
}

/** Everyone in a steady order: known people keep their place, newcomers go to the end. */
export function keepOrder(order: readonly string[], present: readonly string[]): string[] {
  const here = new Set(present);
  const known = order.filter((id) => here.has(id));
  const had = new Set(known);
  return [...known, ...present.filter((id) => !had.has(id))];
}

/**
 * When someone out of view starts to talk, they swap places with the person in view who has been
 * silent the longest. Nobody else moves.
 */
export function bringIntoView(
  order: readonly string[],
  speaker: string,
  room: number,
  spokeAt: ReadonlyMap<string, number>,
): string[] {
  const from = order.indexOf(speaker);
  if (from < room || room < 1) return [...order];
  let to = 0;
  for (let i = 1; i < room; i++) {
    if ((spokeAt.get(order[i]!) ?? 0) <= (spokeAt.get(order[to]!) ?? 0)) to = i;
  }
  const next = [...order];
  [next[to], next[from]] = [next[from]!, next[to]!];
  return next;
}

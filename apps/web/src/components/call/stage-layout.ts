/** Space between tiles, in pixels. */
export const GAP = 8;
const WIDE = 16 / 9;
/** The narrowest tile on a phone held upright. */
const TALL = 0.72;

/**
 * The biggest equal tiles that fit n people into a box: every number of columns is tried
 * and the one with the largest tile wins. The caller centres the last row.
 */
export function bestFit(n: number, width: number, height: number) {
  if (width < 640 && height > width) return uprightFit(n, width, height);
  let best = { cols: 1, width: 0, height: 0 };
  for (let cols = 1; cols <= Math.max(n, 1); cols++) {
    const rows = Math.ceil(n / cols);
    const w = Math.min(
      (width - GAP * (cols - 1)) / cols,
      ((height - GAP * (rows - 1)) / rows) * WIDE,
    );
    if (w > best.width) best = { cols, width: w, height: w / WIDE };
  }
  return { cols: best.cols, width: Math.floor(best.width), height: Math.floor(best.height) };
}

/**
 * A phone held upright: tiles may be taller than wide, because what counts is how large a face is,
 * and that follows from the height of a tile. One below the other unless side by side is clearly larger.
 */
function uprightFit(n: number, width: number, height: number) {
  let best = { cols: 1, width: 0, height: 0 };
  for (let cols = 1; cols <= Math.min(Math.max(n, 1), 3); cols++) {
    const rows = Math.ceil(n / cols);
    const w = (width - GAP * (cols - 1)) / cols;
    const h = Math.min((height - GAP * (rows - 1)) / rows, w / TALL);
    if (h > best.height * 1.1) best = { cols, width: Math.min(w, h * WIDE), height: h };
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

type Box = { x: number; y: number; width: number; height: number };
type View = {
  scrollX: number;
  scrollY: number;
  zoom: { value: number };
  width: number;
  height: number;
};

/** Whether every drawn thing is on this screen. */
export function allInView(drawn: readonly Box[], v: View): boolean {
  const left = -v.scrollX;
  const top = -v.scrollY;
  const right = left + v.width / v.zoom.value;
  const bottom = top + v.height / v.zoom.value;
  return drawn.every(
    (e) =>
      Math.min(e.x, e.x + e.width) >= left &&
      Math.min(e.y, e.y + e.height) >= top &&
      Math.max(e.x, e.x + e.width) <= right &&
      Math.max(e.y, e.y + e.height) <= bottom,
  );
}

/** Room for the tools above the drawing, and a little air beside it. */
const TOP = 76;
const SIDE = 12;

/**
 * Where to look when a board opens. The whole drawing when it can be read like that; a pile of
 * pages would be a strip in the middle of a phone, so those open on the first page, as wide as the
 * screen. With `at`, a tall drawing is shown around that height instead.
 */
export function lookAt(
  drawn: readonly Box[],
  screen: { width: number; height: number },
  at?: number,
): { zoom: number; scrollX: number; scrollY: number } | null {
  if (drawn.length === 0) return null;
  const left = Math.min(...drawn.map((e) => Math.min(e.x, e.x + e.width)));
  const top = Math.min(...drawn.map((e) => Math.min(e.y, e.y + e.height)));
  const width = Math.max(...drawn.map((e) => Math.max(e.x, e.x + e.width))) - left;
  const height = Math.max(...drawn.map((e) => Math.max(e.y, e.y + e.height))) - top;
  const across = (screen.width - 2 * SIDE) / Math.max(width, 1);
  const down = (screen.height - 2 * TOP) / Math.max(height, 1);
  const tall = down < across && down * width < screen.width * 0.6 && height > width * 1.5;
  if (!tall) return null;
  const zoom = Math.max(0.1, Math.min(1, across));
  const scrollX = screen.width / 2 / zoom - (left + width / 2);
  const middle = at === undefined ? null : screen.height / 2 / zoom - at;
  return { zoom, scrollX, scrollY: Math.min(middle ?? Infinity, TOP / zoom - top) };
}

/** Moves a board to such a place. */
export function goTo(
  api: {
    updateScene: (s: {
      appState: { zoom: { value: never }; scrollX: number; scrollY: number };
    }) => void;
  },
  to: NonNullable<ReturnType<typeof lookAt>>,
) {
  api.updateScene({
    appState: { zoom: { value: to.zoom as never }, scrollX: to.scrollX, scrollY: to.scrollY },
  });
}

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
const topRoom = (width: number) => (width < 1024 ? 140 : 76);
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
  const above = topRoom(screen.width);
  const across = (screen.width - 2 * SIDE) / Math.max(width, 1);
  const down = (screen.height - 2 * above) / Math.max(height, 1);
  const tall = down < across && down * width < screen.width * 0.6 && height > width * 1.5;
  if (!tall) return null;
  const zoom = Math.max(0.1, Math.min(1, across));
  const scrollX = screen.width / 2 / zoom - (left + width / 2);
  const middle = at === undefined ? null : screen.height / 2 / zoom - at;
  return { zoom, scrollX, scrollY: Math.min(middle ?? Infinity, above / zoom - top) };
}

type Drawn = Box & {
  type: string;
  locked?: boolean;
  frameId?: string | null;
  customData?: Record<string, unknown>;
};

/** The pages and slides on a board, in the order of reading: down, and then the next pile to the right. */
export function pagesOf<T extends Drawn>(drawn: readonly T[]): T[] {
  const pages = drawn.filter(
    (e) =>
      e.type === "frame" ||
      // A worksheet on a slide belongs to the slide.
      (e.type === "image" && (e.locked || e.customData?.page) && !e.customData?.made && !e.frameId),
  );
  const piles: T[][] = [];
  for (const p of pages.toSorted((a, b) => a.x - b.x)) {
    const pile = piles.at(-1);
    if (pile && p.x - pile[0]!.x < p.width / 2) pile.push(p);
    else piles.push([p]);
  }
  return piles.flatMap((pile) => pile.sort((a, b) => a.y - b.y));
}

/** The page that somebody reads: the one under the tools, or else the nearest. */
export function pageInView(pages: readonly Box[], v: View): number {
  const x = v.width / 2 / v.zoom.value - v.scrollX;
  const y = Math.min(topRoom(v.width) + 60, v.height / 2) / v.zoom.value - v.scrollY;
  const away = (at: number, from: number, size: number) => Math.max(from - at, at - from - size, 0);
  const far = pages.map((p) => away(x, p.x, p.width) + away(y, p.y, p.height));
  return far.indexOf(Math.min(...far));
}

/**
 * A page as wide as the screen, from its top. With `keep`, whoever made it larger keeps that. `left` is the room
 * that the colours take on a computer.
 */
export function lookAtPage(
  p: Box,
  v: Omit<View, "scrollX" | "scrollY">,
  left = SIDE,
  keep = false,
  /** Who only watches has no tools above the drawing. */
  watching = false,
) {
  const wide = Math.max(0.1, Math.min(1, (v.width - left - SIDE) / Math.max(p.width, 1)));
  const zoom = keep ? Math.max(wide, Math.min(v.zoom.value, 4 * wide)) : wide;
  const middle = (left + v.width - SIDE) / 2 / zoom - (p.x + p.width / 2);
  return {
    zoom,
    // Larger than the screen: from the left, where the writing starts.
    scrollX: zoom > wide ? left / zoom - p.x : middle,
    scrollY: (watching ? 36 : topRoom(v.width)) / zoom - p.y,
  };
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

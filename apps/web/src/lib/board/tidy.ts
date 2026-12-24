/** "Tidy shapes": what a shaky hand drew, as the shape that was meant (D-081). */
export type Tidy =
  | { type: "line"; points: [Point, Point] }
  | { type: "triangle"; points: [Point, Point, Point] }
  | {
      type: "ellipse" | "rectangle" | "diamond";
      x: number;
      y: number;
      width: number;
      height: number;
    };
type Point = readonly [number, number];

/** Smaller than this it is writing: the ring of an 8, the bar of a t. */
const SMALLEST = 56;
/** How far from the shape the hand may stray, in parts of its size. */
const STRAY = 0.055;

const away = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);

function toSegment(p: Point, a: Point, b: Point): number {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const len = dx * dx + dy * dy;
  const t =
    len === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len));
  return away(p, [a[0] + t * dx, a[1] + t * dy]);
}

/** Points at even distances: a slow corner must not count more than a quick side. */
function even(points: readonly Point[], n: number): Point[] {
  const total = points.reduce((sum, p, i) => (i ? sum + away(points[i - 1]!, p) : 0), 0);
  const out: Point[] = [points[0]!];
  let gone = 0;
  let next = total / (n - 1);
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1]!, points[i]!];
    const d = away(a, b);
    while (d > 0 && gone + d >= next && out.length < n) {
      const t = (next - gone) / d;
      out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
      next += total / (n - 1);
    }
    gone += d;
  }
  while (out.length < n) out.push(points.at(-1)!);
  return out;
}

const mean = (n: number[]) => n.reduce((a, b) => a + b, 0) / n.length;

/** The mean distance to the outline of a polygon, and of its corners to the drawing. */
function strayFrom(points: readonly Point[], corners: readonly Point[]): number {
  const sides = corners.map((c, i) => [c, corners[(i + 1) % corners.length]!] as const);
  const off = mean(points.map((p) => Math.min(...sides.map(([a, b]) => toSegment(p, a, b)))));
  // A shape that leaves out a corner is another shape.
  const missed = mean(corners.map((c) => Math.min(...points.map((p) => away(p, c)))));
  return off + missed * 0.25;
}

/** The three points that span the largest triangle. */
function largestTriangle(points: readonly Point[]): [Point, Point, Point] {
  let best: [Point, Point, Point] = [points[0]!, points[0]!, points[0]!];
  let most = -1;
  for (let i = 0; i < points.length; i++)
    for (let j = i + 1; j < points.length; j++)
      for (let k = j + 1; k < points.length; k++) {
        const [a, b, c] = [points[i]!, points[j]!, points[k]!];
        const area = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]));
        if (area > most) [most, best] = [area, [a, b, c]];
      }
  return best;
}

export function tidyShape(drawn: readonly Point[]): Tidy | null {
  if (drawn.length < 3) return null;
  const xs = drawn.map((p) => p[0]);
  const ys = drawn.map((p) => p[1]);
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  const [width, height] = [Math.max(...xs) - x, Math.max(...ys) - y];
  const size = Math.hypot(width, height);
  if (size < SMALLEST) return null;
  const points = even(drawn, 48);
  const [first, last] = [drawn[0]!, drawn.at(-1)!];
  const gap = away(first, last);

  if (gap > size * 0.8) {
    const bend = Math.max(...points.map((p) => toSegment(p, first, last)));
    if (bend > gap * 0.05) return null;
    // As good as level or upright: then it is.
    const [dx, dy] = [Math.abs(last[0] - first[0]), Math.abs(last[1] - first[1])];
    const end: Point =
      dy < dx * 0.07 ? [last[0], first[1]] : dx < dy * 0.07 ? [first[0], last[1]] : last;
    return { type: "line", points: [first, end] };
  }
  if (gap > size * 0.25 || Math.min(width, height) < size * 0.12) return null;

  const [cx, cy] = [x + width / 2, y + height / 2];
  const round = mean(
    points.map((p) => {
      const far = Math.hypot((p[0] - cx) / (width / 2), (p[1] - cy) / (height / 2));
      return (Math.abs(far - 1) * Math.min(width, height)) / 2;
    }),
  );
  const box: Point[] = [
    [x, y],
    [x + width, y],
    [x + width, y + height],
    [x, y + height],
  ];
  const kite: Point[] = [
    [cx, y],
    [x + width, cy],
    [cx, y + height],
    [x, cy],
  ];
  const three = largestTriangle(points);
  const tries = [
    { type: "ellipse" as const, off: round },
    { type: "rectangle" as const, off: strayFrom(points, box) },
    { type: "diamond" as const, off: strayFrom(points, kite) },
    { type: "triangle" as const, off: strayFrom(points, three) },
  ].sort((a, b) => a.off - b.off);
  const best = tries[0]!;
  if (best.off > size * STRAY) return null;
  if (best.type === "triangle") return { type: "triangle", points: three };
  // Nearly as wide as high: a circle or a square was meant.
  const same = Math.abs(width - height) < Math.max(width, height) * 0.12;
  const side = (width + height) / 2;
  return same
    ? { type: best.type, x: cx - side / 2, y: cy - side / 2, width: side, height: side }
    : { type: best.type, x, y, width, height };
}

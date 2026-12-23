import type { Point } from "./lesson/drawing-model";

/*
 * What Sam adds to a line on the Features pad (round 26). Plain rules on the shape of the line:
 * closed shapes get a face, upright lines a flower, level lines a boat. Anything else, small
 * strokes such as handwriting, and places where something is drawn already are left alone.
 */
export type Answer = { lines: Point[][]; said: string };
type Box = { left: number; top: number; right: number; bottom: number };

const boxOf = (points: readonly Point[]): Box => ({
  left: Math.min(...points.map((p) => p.x)),
  right: Math.max(...points.map((p) => p.x)),
  top: Math.min(...points.map((p) => p.y)),
  bottom: Math.max(...points.map((p) => p.y)),
});
const arc = (cx: number, cy: number, rx: number, ry: number, from: number, to: number) =>
  Array.from({ length: 25 }, (_, i) => {
    const a = ((from + ((to - from) * i) / 24) * Math.PI) / 180;
    return { x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) };
  });
/** Straight pieces with points in between, so they are drawn at the speed of the curves. */
const path = (...corners: [number, number][]) =>
  corners.flatMap(([x, y], i) => {
    const from = corners[i - 1];
    if (!from) return [{ x, y }];
    return [1, 2, 3, 4, 5].map((n) => ({
      x: from[0] + ((x - from[0]) * n) / 5,
      y: from[1] + ((y - from[1]) * n) / 5,
    }));
  });

/**
 * @param line what was just drawn
 * @param others everything else on the board, which is never drawn over
 * @param page the part of the board that can be seen
 * @param small the size below which a stroke is taken for handwriting
 */
export function answerTo(
  line: readonly Point[],
  others: readonly (readonly Point[])[],
  page: Box,
  small: number,
): Answer | null {
  if (line.length < 4) return null;
  const b = boxOf(line);
  const [w, h] = [b.right - b.left, b.bottom - b.top];
  const size = Math.hypot(w, h);
  if (size < small) return null;
  const first = line[0]!;
  const last = line[line.length - 1]!;
  const gap = Math.hypot(last.x - first.x, last.y - first.y);
  const length = line.reduce(
    (n, p, i) => (i ? n + Math.hypot(p.x - line[i - 1]!.x, p.y - line[i - 1]!.y) : 0),
    0,
  );

  let made: Answer | null = null;
  if (gap < size * 0.25 && Math.min(w, h) > size * 0.35 && length < size * 3.4) {
    const [cx, cy] = [(b.left + b.right) / 2, (b.top + b.bottom) / 2];
    const eye = (x: number) => path([x, cy - h * 0.2], [x + w * 0.005, cy - h * 0.07]);
    made = {
      lines: [
        eye(cx - w * 0.15),
        eye(cx + w * 0.15),
        arc(cx, cy + h * 0.05, w * 0.22, h * 0.17, 160, 20),
      ],
      said: "Sam gave it a face.",
    };
  } else if (length < size * 1.35 && h > w * 1.8) {
    const top = first.y < last.y ? first : last;
    const r = Math.min(46, Math.max(18, h * 0.14));
    const petals = [-90, -18, 54, 126, 198].map((a) => {
      const [x, y] = [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)];
      return arc(top.x + x * r * 1.15, top.y + y * r * 1.15, r * 0.72, r * 0.72, a, a + 360);
    });
    made = {
      lines: [arc(top.x, top.y, r * 0.45, r * 0.45, 0, 360), ...petals],
      said: "Sam made it a flower.",
    };
  } else if (length < size * 1.6 && w > h * 1.8) {
    const middle = line.reduce((a, p) =>
      Math.abs(p.x - (b.left + b.right) / 2) < Math.abs(a.x - (b.left + b.right) / 2) ? p : a,
    );
    const s = Math.min(1.5, Math.max(0.5, w / 380));
    const at = (x: number, y: number): [number, number] => [middle.x + x * s, middle.y + y * s];
    made = {
      lines: [
        path(at(-62, -34), at(62, -34), at(40, -6), at(-42, -6), at(-62, -34)),
        path(at(0, -34), at(0, -136)),
        path(at(0, -132), at(52, -50), at(0, -50)),
      ],
      said: "Sam put a boat on it.",
    };
  }
  if (!made) return null;
  const a = boxOf(made.lines.flat());
  const off = a.left < page.left || a.right > page.right || a.top < page.top;
  const taken = others.some((o) =>
    o.some((p) => p.x > a.left && p.x < a.right && p.y > a.top && p.y < a.bottom),
  );
  return off || a.bottom > page.bottom || taken ? null : made;
}

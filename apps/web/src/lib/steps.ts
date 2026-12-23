/**
 * A worked example, taken apart into the steps it was written in (D-071). A whiteboard keeps its
 * strokes in the order they were made, but not when: a step is what stands on one line.
 */
export type Mark = {
  id: string;
  type: string;
  x: number;
  y: number;
  width: number;
  height: number;
  angle?: number;
  locked?: boolean;
  isDeleted?: boolean;
  backgroundColor?: string;
  containerId?: string | null;
  points?: readonly (readonly [number, number])[];
  pressures?: readonly number[];
};

type Box = { left: number; top: number; right: number; bottom: number };

const boxOf = (m: Mark): Box => ({
  left: Math.min(m.x, m.x + m.width),
  top: Math.min(m.y, m.y + m.height),
  right: Math.max(m.x, m.x + m.width),
  bottom: Math.max(m.y, m.y + m.height),
});

/**
 * What is there from the start. Pictures and pages were not written by hand. Something filled in
 * may cover an answer on purpose, and that must not be seen before it is covered. A pen has the
 * background colour that was last used, and covers nothing.
 */
export const isGround = (m: Mark) =>
  m.type === "image" ||
  m.type === "frame" ||
  Boolean(m.locked) ||
  (!["text", "freedraw", "line", "arrow"].includes(m.type) &&
    !["transparent", undefined].includes(m.backgroundColor));

/** The marks of each step, in order. The ground is in none of them. */
export function stepsOf(all: readonly Mark[]): string[][] {
  const marks = all.filter((m) => !m.isDeleted && !isGround(m));
  const heights = marks
    .filter((m) => m.type === "freedraw")
    .map((m) => Math.abs(m.height))
    .filter((h) => h > 4)
    .sort((a, b) => a - b);
  // How tall this person writes.
  const tall = Math.max(16, heights[Math.floor(heights.length / 2)] ?? 40);
  const steps: { ids: string[]; box: Box }[] = [];
  let bar: Box | null = null;
  for (const m of marks) {
    const now = steps.at(-1);
    const b = boxOf(m);
    const middle = (b.top + b.bottom) / 2;
    // What is written right after a bar and under it is the other half of a fraction.
    const under =
      bar &&
      b.top >= bar.top - tall / 4 &&
      b.top - bar.bottom < tall * 1.25 &&
      (b.left + b.right) / 2 > bar.left - tall / 4 &&
      (b.left + b.right) / 2 < bar.right + tall / 4;
    bar = b.bottom - b.top < tall / 4 && b.right - b.left > tall / 2 ? b : null;
    const beneath =
      bar &&
      now &&
      b.top - now.box.bottom < tall * 0.8 &&
      b.top > now.box.top &&
      b.left < now.box.right &&
      b.right > now.box.left;
    const holder = m.containerId ? steps.find((s) => s.ids.includes(m.containerId!)) : undefined;
    const joins =
      now &&
      // On the same line, or as good as: a fraction's bar belongs to what stands on it.
      ((middle > now.box.top - tall / 2 && middle < now.box.bottom + tall / 2) ||
        // Something large around it, such as a ring around the answer.
        (b.top < now.box.top && b.bottom > now.box.bottom)) &&
      // Another column is another thought.
      b.left - now.box.right < tall * 5 &&
      now.box.left - b.right < tall * 5;
    const into = holder ?? (joins || under || beneath ? now : undefined);
    if (!into) {
      steps.push({ ids: [m.id], box: b });
      continue;
    }
    into.ids.push(m.id);
    into.box = {
      left: Math.min(into.box.left, b.left),
      top: Math.min(into.box.top, b.top),
      right: Math.max(into.box.right, b.right),
      bottom: Math.max(into.box.bottom, b.bottom),
    };
  }
  return steps.map((s) => s.ids);
}

const lengthOf = (m: Mark) => {
  if (m.type !== "freedraw" || !m.points || m.angle) return 0;
  let sum = 0;
  for (let i = 1; i < m.points.length; i++) {
    const [a, b] = [m.points[i - 1]!, m.points[i]!];
    sum += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  return sum;
};

/** A calm hand: a short step takes under a second, and none keeps anybody waiting. */
export function stepTime(marks: readonly Mark[]): number {
  const path = marks.reduce((n, m) => n + lengthOf(m) + 40, 0);
  return Math.min(5000, Math.max(500, path * 1.6));
}

/** A step as far as it is written: `part` runs from 0 to 1. */
export function writtenSoFar<T extends Mark>(marks: readonly T[], part: number): T[] {
  if (part >= 1) return [...marks];
  const costs = marks.map((m) => lengthOf(m) + 40);
  let left = costs.reduce((a, b) => a + b, 0) * Math.max(0, part);
  const out: T[] = [];
  for (const [i, m] of marks.entries()) {
    if (left <= 0) break;
    const share = Math.min(1, left / costs[i]!);
    left -= costs[i]!;
    if (share >= 1) out.push(m);
    else if (m.type === "freedraw" && m.points && !m.angle && m.points.length > 2) {
      const n = Math.max(2, Math.ceil(m.points.length * share));
      const points = m.points.slice(0, n);
      const xs = points.map((p) => p[0]);
      const ys = points.map((p) => p[1]);
      out.push({
        ...m,
        points,
        pressures: m.pressures?.slice(0, n),
        width: Math.max(...xs) - Math.min(...xs),
        height: Math.max(...ys) - Math.min(...ys),
      });
    }
  }
  return out;
}

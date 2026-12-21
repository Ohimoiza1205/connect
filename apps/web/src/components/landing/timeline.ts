/**
 * Small, pure helpers for the scripted product film on the home page. Every frame is a function
 * of the time `t` (in seconds), so the film can be paused, scrubbed, shown as a still for
 * reduced motion, and exported frame by frame to a video file (scripts/record-film.mjs).
 */

export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

export const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

/** 0 before `start`, 1 after `end`, linear in between. */
export function progress(t: number, start: number, end: number): number {
  if (end <= start) return t >= end ? 1 : 0;
  return clamp((t - start) / (end - start));
}

export const easeOutCubic = (p: number) => 1 - (1 - p) ** 3;
export const easeInOutCubic = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2);

/** A spring-like overshoot that settles at 1 (for things popping in). */
export function easeOutBack(p: number, overshoot = 1.4): number {
  const c3 = overshoot + 1;
  return 1 + c3 * (p - 1) ** 3 + overshoot * (p - 1) ** 2;
}

/** Eased progress over a window. */
export function ease(
  t: number,
  start: number,
  end: number,
  fn: (p: number) => number = easeInOutCubic,
): number {
  return fn(progress(t, start, end));
}

/** Rises over [inStart, inEnd], holds, then falls over [outStart, outEnd]. */
export function window4(
  t: number,
  inStart: number,
  inEnd: number,
  outStart: number,
  outEnd: number,
): number {
  if (t < outStart) return ease(t, inStart, inEnd, easeOutCubic);
  return 1 - ease(t, outStart, outEnd, easeInOutCubic);
}

export type Point = readonly [x: number, y: number];
export type Key = readonly [time: number, x: number, y: number];

/**
 * Position along a path of timed keys, eased between each pair. Before the first key the first
 * point holds; after the last key the last point holds.
 */
export function along(t: number, keys: readonly Key[]): Point {
  const first = keys[0];
  if (!first) return [0, 0];
  if (t <= first[0]) return [first[1], first[2]];
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1]!;
    const b = keys[i]!;
    if (t <= b[0]) {
      const p = ease(t, a[0], b[0]);
      return [lerp(a[1], b[1], p), lerp(a[2], b[2], p)];
    }
  }
  const last = keys[keys.length - 1]!;
  return [last[1], last[2]];
}

export type Rect = { x: number; y: number; w: number; h: number };

export function mixRect(a: Rect, b: Rect, p: number): Rect {
  return { x: lerp(a.x, b.x, p), y: lerp(a.y, b.y, p), w: lerp(a.w, b.w, p), h: lerp(a.h, b.h, p) };
}

/** Lays out `n` tiles in a centred grid inside `area`, like a call's gallery view. */
export function galleryLayout(n: number, area: Rect, gap = 10): Rect[] {
  if (n <= 0) return [];
  const cols = n <= 1 ? 1 : n <= 4 ? 2 : 3;
  const rows = Math.ceil(n / cols);
  const w = (area.w - gap * (cols - 1)) / cols;
  const h = (area.h - gap * (rows - 1)) / rows;
  const out: Rect[] = [];
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / cols);
    const inRow = row === rows - 1 ? n - row * cols : cols;
    const offset = ((cols - inRow) * (w + gap)) / 2;
    out.push({ x: area.x + offset + (i % cols) * (w + gap), y: area.y + row * (h + gap), w, h });
  }
  return out;
}

/** Stacks `n` tiles in a vertical strip (the layout beside a whiteboard or shared screen). */
export function stripLayout(n: number, area: Rect, gap = 8): Rect[] {
  const h = Math.min((area.h - gap * (n - 1)) / Math.max(n, 1), area.w * 0.66);
  return Array.from({ length: n }, (_, i) => ({
    x: area.x,
    y: area.y + i * (h + gap),
    w: area.w,
    h,
  }));
}

/** Which chapter a time falls in, given chapter start times in ascending order. */
export function chapterAt(t: number, starts: readonly number[]): number {
  let idx = 0;
  for (let i = 0; i < starts.length; i++) if (t >= starts[i]!) idx = i;
  return idx;
}

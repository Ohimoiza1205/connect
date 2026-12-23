import type { KeptDrawing } from "./kept-drawing";

/*
 * The home page's half of keeping a drawing (D-044): packing and storing it in this tab. Kept
 * apart from the checks in kept-drawing.ts so the home page does not load the schema library.
 */
export const KEY = "connect.kept-drawing";
export const MAX_KEPT_STROKES = 300;
export const MAX_POINTS = 500;
export const MAX_POINTS_IN_ALL = 20_000;

/** Thins a line to a number of points, always keeping both ends. */
export function thin<T>(points: readonly T[], max: number): T[] {
  if (points.length <= max) return [...points];
  if (max < 2) return points.slice(0, 1);
  return Array.from(
    { length: max },
    (_, i) => points[Math.round((i * (points.length - 1)) / (max - 1))]!,
  );
}

export function packDrawing(input: {
  scene: KeptDrawing["scene"];
  slices: readonly (string | null)[];
  strokes: readonly { points: readonly { x: number; y: number }[] }[];
}): KeptDrawing {
  const strokes = input.strokes.slice(-MAX_KEPT_STROKES);
  const each = Math.max(
    2,
    Math.min(MAX_POINTS, Math.floor(MAX_POINTS_IN_ALL / Math.max(1, strokes.length))),
  );
  const clamp = (v: number, max: number) => Number(Math.min(max, Math.max(-50, v)).toFixed(1));
  return {
    v: 1,
    key: crypto.randomUUID(),
    scene: input.scene,
    slices: input.slices as KeptDrawing["slices"],
    strokes: strokes.map((s) =>
      thin(s.points, each).map((p): [number, number] => [clamp(p.x, 650), clamp(p.y, 550)]),
    ),
  };
}

/** False when the browser refuses to store anything. */
export function keepDrawing(drawing: KeptDrawing): boolean {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ at: Date.now(), drawing }));
    return true;
  } catch {
    return false;
  }
}

export function forgetDrawing() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Nothing could be stored, so there is nothing to forget.
  }
}

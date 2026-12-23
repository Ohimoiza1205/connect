import { z } from "zod";
import {
  KEY,
  MAX_KEPT_STROKES,
  MAX_POINTS,
  MAX_POINTS_IN_ALL,
  forgetDrawing,
} from "./keep-drawing";

/*
 * The drawing from the home page, on its way to becoming a whiteboard (D-044). It waits in this
 * tab only (sessionStorage), only after the visitor asked to keep it, and for one hour at most.
 * The server treats it as untrusted: plain numbers and names with hard limits, nothing more.
 */
const HOUR = 60 * 60 * 1000;

const quarter = z.enum(["guest", "you"]).nullable();
const point = z.tuple([z.number().min(-50).max(650), z.number().min(-50).max(550)]);

export const keptDrawing = z.strictObject({
  v: z.literal(1),
  /** Made once per kept drawing, so saving twice still gives one whiteboard. */
  key: z.uuid(),
  scene: z.enum(["family", "team", "class"]),
  slices: z.tuple([quarter, quarter, quarter, quarter]),
  strokes: z
    .array(z.array(point).min(1).max(MAX_POINTS))
    .max(MAX_KEPT_STROKES)
    .refine((all) => all.reduce((n, s) => n + s.length, 0) <= MAX_POINTS_IN_ALL),
});
export type KeptDrawing = z.infer<typeof keptDrawing>;

export function readDrawing(now = Date.now()): KeptDrawing | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const { at, drawing } = JSON.parse(raw) as { at: number; drawing: unknown };
    const parsed = keptDrawing.safeParse(drawing);
    if (parsed.success && now - at < HOUR) return parsed.data;
  } catch {
    // Unreadable: treated like nothing kept.
  }
  forgetDrawing();
  return null;
}

import { z } from "zod";
import type { Parts } from "./quiz";

/** What a grade is made of (D-081): rows with levels, each worth some points. */
export type Rubric = {
  id: string;
  title: string;
  /** The best one first. */
  levels: { name: string; points: number }[];
}[];

export const RUBRIC_LIMITS = { rows: 15, levels: 6 };

const rubric = z
  .array(
    z.object({
      id: z.string().regex(/^[a-z0-9-]{1,40}$/),
      title: z.string().trim().max(200),
      levels: z
        .array(
          z.object({
            name: z.string().trim().max(300),
            points: z.number().int().min(0).max(100),
          }),
        )
        .max(RUBRIC_LIMITS.levels),
    }),
  )
  .max(RUBRIC_LIMITS.rows);

export function rubricOf(stored: unknown): Rubric | null {
  const r = rubric.safeParse(stored);
  return r.success && r.data.length > 0 ? r.data : null;
}

/** A rubric from the form, or what is still wrong with it. No rows means no rubric. */
export function readRubric(input: unknown): { rubric: Rubric | null } | { error: string } {
  const r = rubric.safeParse(input);
  if (!r.success) return { error: "Something in the grading table could not be read." };
  const rows: Rubric = [];
  for (const row of r.data) {
    const levels = row.levels.filter((l) => l.name).sort((a, b) => b.points - a.points);
    if (!row.title && levels.length === 0) continue;
    if (!row.title) return { error: "Say what each row of the grading table is about." };
    if (levels.length < 2) return { error: `Give "${row.title}" at least two levels.` };
    rows.push({ id: row.id, title: row.title, levels });
  }
  if (rows.length === 0) return { rubric: null };
  if (new Set(rows.map((x) => x.id)).size !== rows.length)
    return { error: "Two rows of the grading table are the same one. Remove one of them." };
  const most = rubricPoints(rows);
  if (most < 1 || most > 1000) return { error: "All points together must be from 1 to 1000." };
  return { rubric: rows };
}

export const rubricPoints = (r: Rubric) =>
  r.reduce((n, row) => n + Math.max(...row.levels.map((l) => l.points)), 0);

/** The points together, or null while a row has no level. Parts name the place of the level. */
export function rubricTotal(r: Rubric, parts: Parts): number | null {
  let sum = 0;
  for (const row of r) {
    const level = row.levels[parts[row.id] ?? -1];
    if (!level) return null;
    sum += level.points;
  }
  return sum;
}

/**
 * What a teacher puts on handed-in work: notes, ticks and lines. Places are in ten thousandths
 * of a page's width and height, so they stay where they were put at every size.
 */
export type Mark =
  | { id: string; kind: "note"; page: number; x: number; y: number; text: string }
  | { id: string; kind: "tick"; page: number; x: number; y: number }
  /** A line by hand: x and y after each other. */
  | { id: string; kind: "line"; page: number; points: number[] };

export const FULL = 10_000;
/** The same number of pages as a PDF shows. */
export const MAX_PAGES = 30;
/** Every stroke of the pen is one, so a long page of handwriting has many. */
const MAX_MARKS = 2000;
const MAX_NOTE = 2000;
const MAX_LINE = 2000;
const MAX_ALL_POINTS = 20_000;

const place = (n: unknown): n is number =>
  typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= FULL;

/**
 * The marks in one fixed form, or null when any of it is not what this app writes. The same
 * marks always give the same text, whatever stored them.
 */
export function readMarks(raw: unknown): Mark[] | null {
  if (!Array.isArray(raw) || raw.length > MAX_MARKS) return null;
  const seen = new Set<string>();
  const out: Mark[] = [];
  let points = 0;
  for (const m of raw as Record<string, unknown>[]) {
    if (!m || typeof m !== "object") return null;
    const { id, kind, page } = m;
    if (typeof id !== "string" || !/^[a-z0-9]{4,24}$/.test(id) || seen.has(id)) return null;
    seen.add(id);
    if (typeof page !== "number" || !Number.isInteger(page) || page < 1 || page > MAX_PAGES)
      return null;
    if (kind === "line") {
      const p = m.points;
      if (!Array.isArray(p) || p.length < 4 || p.length % 2 || p.length > MAX_LINE * 2) return null;
      if (!p.every(place)) return null;
      points += p.length / 2;
      if (points > MAX_ALL_POINTS) return null;
      out.push({ id, kind, page, points: p });
    } else if (kind === "tick" || kind === "note") {
      const { x, y, text } = m;
      if (!place(x) || !place(y)) return null;
      if (kind === "tick") out.push({ id, kind, page, x, y });
      else {
        if (typeof text !== "string" || text.length > MAX_NOTE) return null;
        // Control characters have no place in a note, new lines do.
        out.push({
          id,
          kind,
          page,
          x,
          y,
          text: text.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ""),
        });
      }
    } else return null;
  }
  return out;
}

/** Marks as a student gets them: a note nobody wrote anything in is not a note. */
export const worthGiving = (marks: Mark[]) =>
  marks.filter((m) => m.kind !== "note" || m.text.trim() !== "");

export const notesOf = (marks: Mark[]) =>
  marks.filter((m): m is Extract<Mark, { kind: "note" }> => m.kind === "note");

/** Leaves out points that make no difference to the eye. Keeps the first and the last. */
export function thin(points: number[], step = 18): number[] {
  const out: number[] = [];
  for (let i = 0; i < points.length; i += 2) {
    const [x, y] = [points[i]!, points[i + 1]!];
    const last = i === points.length - 2;
    const n = out.length;
    if (n === 0 || last || Math.hypot(x - out[n - 2]!, y - out[n - 1]!) >= step) out.push(x, y);
  }
  // A dot is a very short line.
  if (out.length === 2) out.push(out[0]!, out[1]!);
  return out.slice(0, MAX_LINE * 2);
}

/** "3 comments", as people count them. */
export const countNotes = (n: number) => `${n} ${n === 1 ? "comment" : "comments"}`;

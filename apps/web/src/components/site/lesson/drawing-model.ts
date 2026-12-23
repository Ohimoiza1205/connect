/*
 * The one drawing the home page is built around (D-044): a hand-drawn circle in quarters that a
 * visitor shades in a sample call. Everything here is plain geometry and rules, so the same
 * drawing can be shown on the page, saved as a picture and tested without a browser.
 */

export type Who = "guest" | "you";
export type Slices = readonly [Who | null, Who | null, Who | null, Who | null];
export type Point = { x: number; y: number };
export type Stroke = {
  id: number;
  d: string;
  points: readonly Point[];
  /** Drawn by the other person, in their green. Otherwise it is the visitor's own. */
  by?: "guest";
};

export const BOARD = { width: 560, height: 440 };
const C = { x: 200, y: 236, r: 124 };

/** Slice order: top right, bottom right, bottom left, top left. */
export const SLICE_CENTRES: readonly Point[] = [
  { x: C.x + 54, y: C.y - 50 },
  { x: C.x + 54, y: C.y + 54 },
  { x: C.x - 54, y: C.y + 54 },
  { x: C.x - 54, y: C.y - 50 },
];

/** What the other person has shaded: first one quarter, then the half beside it. */
export const GUEST_START: Slices = [null, null, null, "guest"];
export const GUEST_HALF: Slices = [null, null, "guest", "guest"];
/** What travels down the page when the visitor has not drawn anything. */
export const GUEST_DONE: Slices = [null, "guest", "guest", "guest"];
export const BLANK: Slices = [null, null, null, null];

const n = (v: number) => Number(v.toFixed(1));

/** Radius with a little human wobble. */
function radius(angle: number) {
  return C.r + Math.sin(angle * 2 + 0.8) * 2.4 + Math.sin(angle * 3 - 0.4) * 1.6;
}

function smooth(points: readonly Point[]): string {
  const [first, ...rest] = points;
  if (!first) return "";
  if (rest.length === 0) return `M${n(first.x)} ${n(first.y)}l0.1 0.1`;
  let d = `M${n(first.x)} ${n(first.y)}`;
  for (let i = 0; i < rest.length - 1; i++) {
    const p = rest[i]!;
    const q = rest[i + 1]!;
    d += `Q${n(p.x)} ${n(p.y)} ${n((p.x + q.x) / 2)} ${n((p.y + q.y) / 2)}`;
  }
  const last = rest[rest.length - 1]!;
  return `${d}L${n(last.x)} ${n(last.y)}`;
}

/** Turns pointer positions into one smooth pen line. */
export const penPath = smooth;

/** The outline, drawn a little past where it started, the way people close a circle. */
export const CIRCLE_POINTS: readonly Point[] = Array.from({ length: 40 }, (_, i) => {
  const a = -1.9 + (i / 39) * (Math.PI * 2 + 0.22);
  const r = radius(a) + (i > 36 ? (i - 36) * 1.6 : 0);
  return { x: C.x + Math.cos(a) * r, y: C.y + Math.sin(a) * r };
});
export const CIRCLE_PATH = smooth(CIRCLE_POINTS);

/** The two lines that cut it, for the real whiteboard. */
export const CROSS_POINTS: readonly (readonly Point[])[] = [
  [
    { x: C.x + 1, y: C.y - C.r - 3 },
    { x: C.x - 1, y: C.y },
    { x: C.x + 2, y: C.y + C.r + 3 },
  ],
  [
    { x: C.x - C.r - 2, y: C.y + 1 },
    { x: C.x, y: C.y - 1 },
    { x: C.x + C.r + 3, y: C.y + 2 },
  ],
];

export const CROSS_PATHS = [
  `M${C.x + 1} ${C.y - C.r - 3}Q${C.x - 3} ${C.y} ${C.x + 2} ${C.y + C.r + 3}`,
  `M${C.x - C.r - 2} ${C.y + 1}Q${C.x} ${C.y - 3} ${C.x + C.r + 3} ${C.y + 2}`,
];

/** The area of each quarter, from the middle around its arc. */
export const SLICE_POINTS: readonly (readonly Point[])[] = [0, 1, 2, 3].map((i) => {
  const start = -Math.PI / 2 + (i * Math.PI) / 2;
  const arc = Array.from({ length: 13 }, (_, k) => {
    const a = start + (k / 12) * (Math.PI / 2);
    const r = radius(a);
    return { x: C.x + Math.cos(a) * r, y: C.y + Math.sin(a) * r };
  });
  return [{ x: C.x, y: C.y }, ...arc];
});
export const SLICE_PATHS: readonly string[] = SLICE_POINTS.map(
  ([middle, ...arc]) =>
    `M${middle!.x} ${middle!.y}${arc.map((p) => `L${n(p.x)} ${n(p.y)}`).join("")}Z`,
);

/** One continuous back-and-forth scribble per quarter; the quarter's shape clips it. */
export const HATCH_PATHS: readonly string[] = [0, 1, 2, 3].map((i) => {
  const left = i === 0 || i === 1 ? C.x : C.x - C.r - 6;
  const top = i === 1 || i === 2 ? C.y : C.y - C.r - 6;
  const size = C.r + 6;
  let d = "";
  let k = 0;
  for (let s = 6; s < size * 2; s += 10.5, k++) {
    const jitter = Math.sin(s * 1.7 + i) * 1.8;
    const a = { x: left + Math.min(s, size), y: top + Math.max(0, s - size) + jitter };
    const b = { x: left + Math.max(0, s - size), y: top + Math.min(s, size) - jitter };
    const [p, q] = k % 2 === 0 ? [a, b] : [b, a];
    d += `${k === 0 ? "M" : "L"}${n(p.x)} ${n(p.y)}L${n(q.x)} ${n(q.y)}`;
  }
  return d;
});

export function shadedCount(slices: Slices): number {
  return slices.filter(Boolean).length;
}

/** Quarters the visitor changed: shaded by them, or rubbed out. */
export type Edits = { readonly [i: number]: "you" | null };

export function applyEdits(base: Slices, edits: Edits): Slices {
  return base.map((s, i) => (i in edits ? edits[i] : s)) as unknown as Slices;
}

const AMOUNTS = ["nothing", "one quarter", "one half", "three quarters", "the whole circle"];

export function amount(slices: Slices): string {
  return AMOUNTS[shadedCount(slices)]!;
}

/** The sample teacher's note. It says what is on the board; it never scores anyone. */
export function teacherNote(slices: Slices, strokes: number): string {
  const note = [
    "The circle is still empty. Shade three of the four parts and send it back.",
    "That is one quarter. Two more parts and you are there.",
    "That is one half. Add one more quarter.",
    "Three quarters, clearly shown. Nicely done.",
    "That is the whole circle. Rub out one part to leave three quarters.",
  ][shadedCount(slices)]!;
  return strokes > 0 ? `${note} I like that you showed your thinking.` : note;
}

export function describeDrawing(title: string, slices: Slices, strokes: number): string {
  const pen = strokes > 0 ? ` with ${strokes} pen ${strokes === 1 ? "line" : "lines"}` : "";
  return `Whiteboard titled ${title}: a hand-drawn circle in quarters, ${amount(slices)} shaded${pen}.`;
}

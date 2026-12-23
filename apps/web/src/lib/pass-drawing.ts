/*
 * "Pass the pen" (D-044): a whole drawing inside a link, after the #. Browsers do not send that
 * part to any server, so nothing is uploaded or stored. A link can come from anyone, so reading
 * one accepts only small whole numbers within hard limits: there is no text in it at all.
 */
export type PassPoint = { x: number; y: number };
export type PassStroke = { points: PassPoint[] };
export type PassQuarter = "guest" | "you" | null;
export type Passed = {
  scene: (typeof SCENES)[number];
  slices: [PassQuarter, PassQuarter, PassQuarter, PassQuarter];
  strokes: PassStroke[];
};

/** "folded" is a blank page whose top half stays covered until the reader has drawn the rest. */
const SCENES = ["family", "team", "class", "blank", "folded"] as const;
const QUARTERS = [null, "guest", "you"] as const;
const VERSION = 1;
/** Chat apps cut or refuse very long links. */
const MAX_BYTES = 1500;
const MAX_STROKES = 120;
const MAX_POINTS = 127;
const EDGE = { x: 650, y: 550 };
const MARGIN = 50;

export function encodePass(d: {
  scene: Passed["scene"];
  slices: readonly PassQuarter[];
  strokes: readonly { points: readonly PassPoint[] }[];
}): string | null {
  // Keep as much of the hand as fits: first almost everything, then fewer points per line.
  for (let slack = 0.7; slack < 9; slack *= 1.5) {
    const lines = d.strokes.flatMap((s) => pieces(reachable(simplify(s.points.map(whole), slack))));
    if (lines.length > MAX_STROKES) continue;
    const bytes = [
      VERSION,
      SCENES.indexOf(d.scene),
      d.slices.reduce<number>((n, s, i) => n | (QUARTERS.indexOf(s) << (i * 2)), 0),
      lines.length,
    ];
    const fits = lines.every((points) => {
      bytes.push(points.length);
      points.forEach((p, i) => {
        const q = points[i - 1];
        if (q) bytes.push(p.x - q.x + 127, p.y - q.y + 127);
        else bytes.push(p.x >> 8, p.x & 255, p.y >> 8, p.y & 255);
      });
      return bytes.length <= MAX_BYTES;
    });
    if (fits) return toText(bytes);
  }
  return null;
}

/**
 * The drawing in a link, or null when the link is not whole. A link says nothing about who drew
 * what: anyone can write one, so it must not be able to pass off a line as the reader's own.
 */
export function decodePass(text: string): Passed | null {
  if (!/^[A-Za-z0-9_-]+$/.test(text) || text.length > MAX_BYTES * 1.4) return null;
  let bytes: Uint8Array;
  try {
    bytes = Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (c) =>
      c.charCodeAt(0),
    );
  } catch {
    return null;
  }
  let at = 0;
  const next = () => bytes[at++] ?? NaN;
  if (next() !== VERSION) return null;
  const scene = SCENES[next()];
  const packed = next();
  const count = next();
  if (!scene || !(count <= MAX_STROKES)) return null;
  const slices: PassQuarter[] = [];
  for (let i = 0; i < 4; i++) {
    const q = QUARTERS[(packed >> (i * 2)) & 3];
    if (q === undefined) return null;
    slices.push(q && "guest");
  }
  // A blank page has nothing to shade.
  if ((scene === "blank" || scene === "folded") && packed !== 0) return null;
  const strokes: PassStroke[] = [];
  for (let s = 0; s < count; s++) {
    const length = next();
    if (!(length > 0 && length <= MAX_POINTS)) return null;
    const points: PassPoint[] = [];
    let x = next() * 256 + next();
    let y = next() * 256 + next();
    for (let i = 0; i < length; i++) {
      if (i > 0) {
        x += next() - 127;
        y += next() - 127;
      }
      if (!(x >= 0 && x <= EDGE.x + MARGIN && y >= 0 && y <= EDGE.y + MARGIN)) return null;
      points.push({ x: x - MARGIN, y: y - MARGIN });
    }
    strokes.push({ points });
  }
  // A link that was cut short, or has something added, is not shown at all.
  if (at !== bytes.length) return null;
  return { scene, slices: slices as Passed["slices"], strokes };
}

function whole(p: PassPoint): PassPoint {
  const fit = (v: number, max: number) => Math.round(Math.min(max, Math.max(-MARGIN, v))) + MARGIN;
  return { x: fit(p.x, EDGE.x), y: fit(p.y, EDGE.y) };
}

/** Leaves out points that lie within `slack` of the line between their neighbours. */
function simplify(points: PassPoint[], slack: number): PassPoint[] {
  if (points.length < 3) return points;
  const keep = new Set([0, points.length - 1]);
  const open: [number, number][] = [[0, points.length - 1]];
  while (open.length > 0) {
    const [a, b] = open.pop()!;
    const p = points[a]!;
    const q = points[b]!;
    const length2 = (q.x - p.x) ** 2 + (q.y - p.y) ** 2;
    let far = 0;
    let where = -1;
    for (let i = a + 1; i < b; i++) {
      const r = points[i]!;
      // To the piece between the two ends, not past them: a line that doubles back keeps its tip.
      const along = length2 && ((r.x - p.x) * (q.x - p.x) + (r.y - p.y) * (q.y - p.y)) / length2;
      const t = Math.min(1, Math.max(0, along));
      const off = Math.hypot(r.x - p.x - t * (q.x - p.x), r.y - p.y - t * (q.y - p.y));
      if (off > far) [far, where] = [off, i];
    }
    if (far > slack && where > 0) {
      keep.add(where);
      open.push([a, where], [where, b]);
    }
  }
  return points.filter((_, i) => keep.has(i));
}

/** A line with too many turns goes as several, each starting where the last one ended. */
function pieces(points: PassPoint[]): PassPoint[][] {
  const out: PassPoint[][] = [];
  for (let i = 0; i === 0 || i < points.length - 1; i += MAX_POINTS - 1)
    out.push(points.slice(i, i + MAX_POINTS));
  return out;
}

/** Each step between points has to fit in one byte, so long straight lines get a stop on the way. */
function reachable(points: PassPoint[]): PassPoint[] {
  return points.flatMap((p, i) => {
    const q = points[i - 1];
    if (!q) return [p];
    const steps = Math.ceil(Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y)) / 120) || 1;
    return Array.from({ length: steps }, (_, k) => ({
      x: Math.round(q.x + ((p.x - q.x) * (k + 1)) / steps),
      y: Math.round(q.y + ((p.y - q.y) * (k + 1)) / steps),
    }));
  });
}

function toText(bytes: number[]): string {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

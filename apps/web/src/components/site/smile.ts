import type { PassStroke } from "@/lib/pass-drawing";

const arc = (cx: number, cy: number, r: number, from: number, to: number, steps: number) =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const a = ((from + ((to - from) * i) / steps) * Math.PI) / 180;
    // A hand never closes a circle exactly.
    const wobble = r + 2.5 * Math.sin(a * 3) + i * 0.08;
    return { x: cx + wobble * Math.cos(a), y: cy + wobble * Math.sin(a) };
  });

/** A smile, drawn by nobody: what an empty page shows, and what goes along when nothing was drawn. */
export const SMILE: PassStroke[] = [
  { points: arc(290, 220, 112, -95, 272, 40) },
  { points: [0, 1, 2, 3].map((i) => ({ x: 252 + i * 0.6, y: 180 + i * 7 })) },
  { points: [0, 1, 2, 3].map((i) => ({ x: 326 + i * 0.6, y: 178 + i * 7 })) },
  { points: arc(290, 222, 62, 158, 24, 16) },
];

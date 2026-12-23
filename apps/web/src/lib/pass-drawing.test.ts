import { describe, expect, it } from "vitest";
import { decodePass, encodePass, type PassPoint } from "./pass-drawing";

const curve = (n: number, dx = 0): PassPoint[] =>
  Array.from({ length: n }, (_, i) => ({ x: 60 + dx + i * 2, y: 200 + Math.sin(i / 9) * 60 }));
const slices = ["you", null, "guest", "guest"] as const;
const near = (a: PassPoint, points: PassPoint[]) =>
  Math.min(...points.map((p) => Math.hypot(p.x - a.x, p.y - a.y)));

describe("passing a drawing in a link", () => {
  it("arrives whole, and never says who drew what", () => {
    const sent = encodePass({ scene: "team", slices, strokes: [{ points: curve(80) }] })!;
    const got = decodePass(sent)!;
    expect(got.scene).toBe("team");
    expect(got.slices).toEqual(["guest", null, "guest", "guest"]);
    // The line keeps its shape: every point that was kept lies on the line that was drawn.
    for (const p of got.strokes[0]!.points) expect(near(p, curve(80))).toBeLessThan(1.5);

    const back = encodePass({
      ...got,
      strokes: [...got.strokes, { points: curve(20, 100) }],
    })!;
    expect(decodePass(back)!.strokes).toHaveLength(2);
    expect(Object.keys(decodePass(back)!.strokes[1]!)).toEqual(["points"]);
  });

  it("sends a blank page, on which nothing can be shaded", () => {
    const none = [null, null, null, null];
    const page = { scene: "blank" as const, strokes: [{ points: curve(9) }] };
    expect(decodePass(encodePass({ ...page, slices: none })!)!.scene).toBe("blank");
    expect(decodePass(encodePass({ ...page, slices })!)).toBeNull();
    const folded = { ...page, scene: "folded" as const };
    expect(decodePass(encodePass({ ...folded, slices: none })!)!.scene).toBe("folded");
    expect(decodePass(encodePass({ ...folded, slices })!)).toBeNull();
  });

  it("sends one long scribble in pieces that join up", () => {
    const points = Array.from({ length: 320 }, (_, i) => ({
      x: 40 + i * 1.4,
      y: i % 2 ? 100 : 160,
    }));
    const none = [null, null, null, null];
    const got = decodePass(encodePass({ scene: "blank", slices: none, strokes: [{ points }] })!)!;
    expect(got.strokes.length).toBeGreaterThan(1);
    got.strokes.slice(1).forEach((s, i) => {
      expect(s.points[0]).toEqual(got.strokes[i]!.points.at(-1));
    });
  });

  it("keeps the tip of a line that doubles back", () => {
    const points = [100, 300, 500, 300, 110].map((x) => ({ x, y: 100 }));
    const got = decodePass(encodePass({ scene: "family", slices, strokes: [{ points }] })!)!;
    expect(Math.max(...got.strokes[0]!.points.map((p) => p.x))).toBe(500);
    expect(got.strokes[0]!.points.at(-1)).toEqual({ x: 110, y: 100 });
  });

  it("carries dots, long straight lines and points outside the board", () => {
    const sent = encodePass({
      scene: "family",
      slices,
      strokes: [
        { points: [{ x: 10, y: 10 }] },
        {
          points: [
            { x: -900, y: 0 },
            { x: 900, y: 900 },
          ],
        },
      ],
    })!;
    const [dot, line] = decodePass(sent)!.strokes;
    expect(dot!.points).toEqual([{ x: 10, y: 10 }]);
    expect(line!.points[0]).toEqual({ x: -50, y: 0 });
    expect(line!.points.at(-1)).toEqual({ x: 650, y: 550 });
  });

  it("stays short enough for a chat message, or says that it cannot", () => {
    const strokes = Array.from({ length: 30 }, (_, i) => ({
      points: curve(200, i),
    }));
    expect(encodePass({ scene: "family", slices, strokes })!.length).toBeLessThanOrEqual(2000);
    const scribble = Array.from({ length: 110 }, (_, i) => ({
      points: Array.from({ length: 200 }, (_, k) => ({ x: (k * 97 + i) % 500, y: (k * 61) % 400 })),
    }));
    expect(encodePass({ scene: "family", slices, strokes: scribble })).toBeNull();
  });

  it("refuses links that were cut, changed or made up", () => {
    const sent = encodePass({
      scene: "family",
      slices,
      strokes: [{ points: curve(40) }],
    })!;
    for (let cut = 0; cut < sent.length; cut += 3)
      expect(decodePass(sent.slice(0, cut))).toBeNull();
    expect(decodePass(`${sent}AAAA`)).toBeNull();
    for (const bad of ["", "<script>", "AAAA", "%00", "a".repeat(5000)])
      expect(decodePass(bad)).toBeNull();
  });

  it("never throws and never leaves the board, whatever the link says", () => {
    let seed = 7;
    const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    for (let i = 0; i < 4000; i++) {
      const bytes = [1, i % 3, Math.floor(random() * 256), Math.floor(random() * 4)];
      for (let k = 0; k < random() * 40; k++) bytes.push(Math.floor(random() * 256));
      const text = btoa(String.fromCharCode(...bytes))
        .replace(/\+/g, "-")
        .replace(/\//g, "_");
      const got = decodePass(text.replace(/=+$/, ""));
      for (const p of got?.strokes.flatMap((s) => s.points) ?? []) {
        expect(p.x >= -50 && p.x <= 650 && p.y >= -50 && p.y <= 550).toBe(true);
      }
    }
  });
});

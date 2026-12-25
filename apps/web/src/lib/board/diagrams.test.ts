import { describe, expect, it } from "vitest";
import { DIAGRAMS, extent, placed } from "./diagrams";

const all = DIAGRAMS.flatMap((g) => g.items);

describe("diagrams", () => {
  it("have their own id and name, and only parts that can be moved and scaled", () => {
    expect(new Set(all.map((d) => d.id)).size).toBe(all.length);
    expect(new Set(all.map((d) => d.name)).size).toBe(all.length);
    for (const d of all) {
      for (const p of d.parts) expect(["path", "box", "circle", "say"]).toContain(p.kind);
    }
  });

  it("are of a size that fits beside other things", () => {
    for (const d of all) {
      const { width, height } = extent(d.parts);
      expect(width, d.id).toBeGreaterThan(100);
      expect(width, d.id).toBeLessThan(520);
      expect(height, d.id).toBeLessThan(320);
    }
  });

  it("move and grow as one piece", () => {
    for (const d of all) {
      const was = extent(d.parts);
      const is = extent(placed(d.parts, 2, 10 - was.x * 2, 20 - was.y * 2));
      expect(is.x).toBeCloseTo(10);
      expect(is.y).toBeCloseTo(20);
      expect(is.width).toBeCloseTo(was.width * 2);
      expect(is.height).toBeCloseTo(was.height * 2);
    }
  });
});

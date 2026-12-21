import { describe, expect, it } from "vitest";
import {
  along,
  chapterAt,
  easeOutBack,
  galleryLayout,
  progress,
  stripLayout,
  window4,
} from "./timeline";

describe("film timeline", () => {
  it("progress clamps to the window", () => {
    expect(progress(0, 1, 2)).toBe(0);
    expect(progress(1.5, 1, 2)).toBe(0.5);
    expect(progress(3, 1, 2)).toBe(1);
    expect(progress(2, 2, 2)).toBe(1);
  });

  it("a spring ends exactly at 1", () => {
    expect(easeOutBack(0)).toBeCloseTo(0);
    expect(easeOutBack(1)).toBeCloseTo(1);
    expect(easeOutBack(0.6)).toBeGreaterThan(1);
  });

  it("window rises, holds and falls", () => {
    expect(window4(0, 1, 2, 5, 6)).toBe(0);
    expect(window4(3, 1, 2, 5, 6)).toBe(1);
    expect(window4(7, 1, 2, 5, 6)).toBe(0);
  });

  it("along holds before the first key and after the last", () => {
    const keys = [
      [1, 0, 0],
      [2, 10, 20],
    ] as const;
    expect(along(0, keys)).toEqual([0, 0]);
    expect(along(9, keys)).toEqual([10, 20]);
    const [x] = along(1.5, keys);
    expect(x).toBeCloseTo(5);
  });

  it("gallery centres a short last row and stays inside the area", () => {
    const area = { x: 0, y: 0, w: 300, h: 200 };
    const five = galleryLayout(5, area, 0);
    expect(five).toHaveLength(5);
    expect(five[3]!.x).toBeCloseTo(50);
    for (const r of five) {
      expect(r.x + r.w).toBeLessThanOrEqual(300.0001);
      expect(r.y + r.h).toBeLessThanOrEqual(200.0001);
    }
  });

  it("strip tiles never overlap", () => {
    const strip = stripLayout(5, { x: 0, y: 0, w: 100, h: 500 }, 8);
    for (let i = 1; i < strip.length; i++) {
      expect(strip[i]!.y).toBeGreaterThanOrEqual(strip[i - 1]!.y + strip[i - 1]!.h);
    }
  });

  it("finds the chapter for a time", () => {
    expect(chapterAt(0, [0, 2, 5])).toBe(0);
    expect(chapterAt(4.9, [0, 2, 5])).toBe(1);
    expect(chapterAt(8, [0, 2, 5])).toBe(2);
  });
});

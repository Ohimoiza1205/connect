import { describe, expect, it } from "vitest";
import { bestFit, bringIntoView, keepOrder, shapeFor } from "./stage-layout";

describe("bestFit", () => {
  it("fills a wide screen with three over two for five people", () => {
    const f = bestFit(5, 1336, 750);
    expect(f.cols).toBe(3);
    expect(f.width).toBe(440);
  });
  it("uses four columns for twelve people on a computer", () => {
    expect(bestFit(12, 1336, 560).cols).toBe(4);
  });
  it("stacks people on a phone held upright", () => {
    expect(bestFit(3, 366, 740).cols).toBe(1);
    expect(bestFit(6, 366, 640).cols).toBe(2);
  });
  it("shows six people on an upright phone as squares, two by two", () => {
    const f = bestFit(6, 366, 740, shapeFor(6, 366, 740));
    expect(f).toEqual({ cols: 2, width: 179, height: 179 });
    expect(shapeFor(3, 366, 740)).toBeGreaterThan(1);
    expect(shapeFor(6, 844, 330)).toBeGreaterThan(1);
  });
  it("never overflows its box", () => {
    for (let n = 1; n <= 25; n++) {
      const f = bestFit(n, 900, 500);
      const rows = Math.ceil(n / f.cols);
      expect(f.width * f.cols + 8 * (f.cols - 1)).toBeLessThanOrEqual(900);
      expect(f.height * rows + 8 * (rows - 1)).toBeLessThanOrEqual(500);
    }
  });
});

describe("who is in view", () => {
  it("keeps places when people come and go", () => {
    expect(keepOrder(["a", "b", "c"], ["c", "d", "a"])).toEqual(["a", "c", "d"]);
  });
  it("swaps a hidden speaker with the person silent the longest", () => {
    const spoke = new Map([
      ["a", 30],
      ["b", 10],
      ["c", 20],
    ]);
    expect(bringIntoView(["a", "b", "c", "d", "e"], "e", 3, spoke)).toEqual([
      "a",
      "e",
      "c",
      "d",
      "b",
    ]);
  });
  it("moves nobody when the speaker is already in view", () => {
    expect(bringIntoView(["a", "b", "c"], "b", 2, new Map())).toEqual(["a", "b", "c"]);
  });
});

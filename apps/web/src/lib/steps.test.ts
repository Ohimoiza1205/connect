import { describe, expect, it } from "vitest";
import { stepTime, stepsOf, writtenSoFar, type Mark } from "./steps";

let n = 0;
const pen = (x: number, y: number, width = 20, height = 40, more: Partial<Mark> = {}): Mark => ({
  id: `m${n++}`,
  type: "freedraw",
  x,
  y,
  width,
  height,
  points: Array.from({ length: 11 }, (_, i) => [(width * i) / 10, (height * i) / 10] as const),
  pressures: Array.from({ length: 11 }, () => 0.5),
  ...more,
});
const ids = (...m: Mark[]) => m.map((x) => x.id);

describe("stepsOf", () => {
  it("makes one step of what stands on one line", () => {
    const a = [pen(0, 0), pen(30, 5), pen(60, -4)];
    const b = [pen(0, 90), pen(30, 92)];
    expect(stepsOf([...a, ...b])).toEqual([ids(...a), ids(...b)]);
  });
  it("keeps the bar of a fraction with what stands on it", () => {
    const top = pen(0, 0);
    const bar = pen(-5, 50, 40, 2);
    expect(stepsOf([top, bar])).toEqual([ids(top, bar)]);
  });
  it("keeps a whole fraction, and what comes after it, on one step", () => {
    for (const gap of [6, 14, 24]) {
      const top = pen(0, 0);
      const bar = pen(-5, 40 + gap, 40, 2);
      const below = [pen(-2, 42 + 2 * gap, 14), pen(18, 44 + 2 * gap, 14)];
      const rest = [pen(60, 36 + gap, 22, 1), pen(100, 25 + gap)];
      const next = pen(0, 160 + gap);
      expect(stepsOf([top, bar, ...below, ...rest, next])).toEqual([
        ids(top, bar, ...below, ...rest),
        ids(next),
      ]);
    }
  });
  it("follows a pen that carries a background colour", () => {
    const tinted = { backgroundColor: "#ffc9c9" };
    const a = pen(0, 0, 20, 40, tinted);
    const b = pen(0, 100, 20, 40, tinted);
    expect(stepsOf([a, b])).toEqual([ids(a), ids(b)]);
  });
  it("starts another step in another column, and for a line that is written later", () => {
    const first = pen(0, 0);
    const other = pen(600, 0);
    const later = pen(40, 2);
    expect(stepsOf([first, other, later])).toEqual([ids(first), ids(other), ids(later)]);
  });
  it("never writes the worksheet, nor what may cover an answer", () => {
    const page: Mark = { id: "p", type: "image", x: 0, y: 0, width: 900, height: 900 };
    const cover: Mark = {
      id: "c",
      type: "rectangle",
      x: 0,
      y: 0,
      width: 90,
      height: 90,
      backgroundColor: "#ffffff",
    };
    const a = pen(0, 0);
    expect(stepsOf([page, a, cover])).toEqual([ids(a)]);
  });
  it("leaves out what was rubbed out, and has nothing to say about an empty board", () => {
    expect(stepsOf([pen(0, 0, 20, 40, { isDeleted: true })])).toEqual([]);
    expect(stepsOf([])).toEqual([]);
  });
  it("puts a ring around the answer with the answer", () => {
    const answer = pen(0, 0);
    const ring = pen(-30, -30, 100, 100);
    expect(stepsOf([answer, ring])).toEqual([ids(answer, ring)]);
  });
});

describe("writtenSoFar", () => {
  const marks = [pen(0, 0), pen(30, 0)];
  it("starts with nothing and ends with the very same marks", () => {
    expect(writtenSoFar(marks, 0)).toEqual([]);
    expect(writtenSoFar(marks, 1)).toEqual(marks);
  });
  it("draws one stroke after the other", () => {
    const some = writtenSoFar(marks, 0.75);
    expect(some[0]).toBe(marks[0]);
    expect(some[1]!.points!.length).toBeLessThan(11);
    expect(some[1]!.pressures!.length).toBe(some[1]!.points!.length);
    expect(some[1]!.width).toBeLessThan(20);
  });
  it("never changes the mark it was given", () => {
    writtenSoFar(marks, 0.6);
    expect(marks.every((m) => m.points!.length === 11)).toBe(true);
  });
  it("takes a moment, and never long", () => {
    expect(stepTime([pen(0, 0, 1, 1)])).toBe(500);
    expect(stepTime(Array.from({ length: 200 }, () => pen(0, 0)))).toBe(5000);
  });
});

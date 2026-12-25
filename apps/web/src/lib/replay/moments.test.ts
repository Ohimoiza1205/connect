import { describe, expect, it } from "vitest";
import { momentsOf } from "./moments";
import { Timeline } from "./timeline";

const page = (id: string, x: number, name: string | null = null) => ({ id, type: "frame", x, y: 0, width: 1000, height: 600, name }); // prettier-ignore
const text = (id: string, x: number, words: string, frameId: string | null = null) => ({ id, type: "text", x, y: 50, width: 100, height: 30, text: words, frameId }); // prettier-ignore
const at = (lines: unknown[], end = 60_000) =>
  momentsOf(new Timeline([[0, "x"], ...lines]), end).map((m) => [m.t, m.text, m.page]);

describe("what there is to go to in a lesson", () => {
  const slides = [
    [0, "s", "a0", page("one", 0, "Forces")],
    [0, "s", "a1", page("two", 1200)],
    [0, "s", "a2", text("t2", 1250, "Newton's second law", "two")],
    [0, "s", "a3", page("three", 2400)],
  ];

  it("names the pages the teacher turned to, also when they come back", () => {
    expect(
      at([
        ...slides,
        [100, "v", -50, -50, 1100, 700],
        [9000, "v", 1150, -50, 1100, 700],
        [20_000, "v", 2350, -50, 1100, 700],
        [40_000, "v", 0, 0, 900, 500],
      ]),
    ).toEqual([
      [0, "Forces", true],
      [9000, "Newton's second law", true],
      [20_000, "Page 3", true],
      [40_000, "Forces", true],
    ]);
  });

  it("leaves out pages passed on the way, and a look at all of them", () => {
    expect(
      at([
        ...slides,
        [100, "v", 0, 0, 1000, 600],
        [9000, "v", 1200, 0, 1000, 600],
        [9500, "v", 2400, 0, 1000, 600],
        [20_000, "v", -100, -400, 3800, 1400],
        [30_000, "v", 2400, 0, 1000, 600],
      ]).map((m) => m[0]),
    ).toEqual([0, 9500]);
  });

  it("notices a page that is added where the teacher already looks", () => {
    expect(at([[100, "v", 0, 0, 1000, 600], [8000, "s", "a0", page("new", 0)]])).toEqual([[8000, "Page 1", true]]); // prettier-ignore
  });

  it("lists what was written in the lesson, as it was last, also when it was erased", () => {
    expect(
      at([
        [0, "s", "a0", text("before", 0, "Was already there")],
        [5000, "s", "a1", text("sum", 0, "16")],
        [6000, "p", "sum", { text: "16 + 9\n= 25" }],
        [7000, "s", "a2", text("side", 0, "4")],
        [9000, "d", ["sum"]],
      ]),
    ).toEqual([[5000, "16 + 9 = 25", false]]);
  });

  it("leaves out what was written in a pause", () => {
    expect(
      at([
        [5000, "s", "a1", text("one", 0, "Before")],
        [9000, "x"],
        [9000, "s", "a1", text("one", 0, "Before")],
        [9000, "s", "a2", text("two", 0, "Private")],
        [12_000, "s", "a3", text("three", 0, "After")],
      ]).map((m) => m[1]),
    ).toEqual(["Before", "After"]);
  });

  it("cuts very long text, and has nothing to say about an empty board", () => {
    const [m] = at([[5000, "s", "a1", text("long", 0, "word ".repeat(200))]]);
    expect(String(m![1]).length).toBeLessThanOrEqual(120);
    expect(at([])).toEqual([]);
  });
});

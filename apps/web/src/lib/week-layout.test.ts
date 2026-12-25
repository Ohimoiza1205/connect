import { describe, expect, it } from "vitest";
import { layoutDay, layoutTwo, openAt, startOfToday, startOfWeek } from "./week-layout";

const e = (id: string, startMin: number, endMin: number) => ({ id, startMin, endMin });
const at = (list: ReturnType<typeof layoutDay<ReturnType<typeof e>>>, id: string) => {
  const p = list.find((x) => x.id === id)!;
  return [p.column, p.columns];
};

describe("layoutDay", () => {
  it("gives separate events the whole width", () => {
    const l = layoutDay([e("b", 660, 720), e("a", 540, 600)]);
    expect(at(l, "a")).toEqual([0, 1]);
    expect(at(l, "b")).toEqual([0, 1]);
  });
  it("puts overlapping events side by side and reuses a free column", () => {
    const l = layoutDay([e("a", 540, 660), e("b", 570, 600), e("c", 610, 660), e("d", 660, 700)]);
    expect(at(l, "a")).toEqual([0, 2]);
    expect(at(l, "b")).toEqual([1, 2]);
    expect(at(l, "c")).toEqual([1, 2]);
    expect(at(l, "d")).toEqual([0, 1]);
  });
  it("treats a very short event as half an hour, so its name can be read", () => {
    const l = layoutDay([e("a", 540, 545), e("b", 560, 620)]);
    expect(at(l, "a")).toEqual([0, 2]);
    expect(at(l, "b")).toEqual([1, 2]);
  });
  it("handles an empty day", () => expect(layoutDay([])).toEqual([]));
});

describe("layoutTwo", () => {
  const at = (id: string, startMin: number, endMin: number) => ({ id, startMin, endMin });
  it("leaves two side by side alone", () => {
    const { shown, more } = layoutTwo([at("a", 540, 600), at("b", 540, 600)]);
    expect(shown.map((s) => [s.id, s.column, s.columns])).toEqual([
      ["a", 0, 2],
      ["b", 1, 2],
    ]);
    expect(more).toEqual([]);
  });
  it("puts what does not fit together", () => {
    const { shown, more } = layoutTwo([
      at("a", 540, 600),
      at("b", 540, 600),
      at("c", 550, 620),
      at("d", 900, 960),
    ]);
    expect(shown.map((s) => s.id).sort()).toEqual(["a", "d"]);
    expect(more).toHaveLength(1);
    expect(more[0]).toMatchObject({ startMin: 540, endMin: 620 });
    expect(more[0]!.items.map((i) => i.id)).toEqual(["b", "c"]);
  });
  it("never loses a meeting", () => {
    const many = Array.from({ length: 30 }, (_, i) =>
      at(String(i), (i * 37) % 1200, ((i * 37) % 1200) + 45),
    );
    const { shown, more } = layoutTwo(many);
    expect(shown.length + more.reduce((n, m) => n + m.items.length, 0)).toBe(30);
  });
});

describe("startOfWeek", () => {
  const at = (h: number) => ({ startMin: h * 60, endMin: h * 60 + 45 });
  it("opens before the first lesson when there is nothing until the afternoon", () => {
    expect(startOfWeek(480, [at(17.5), at(19)])).toBe(16 * 60);
    expect(startOfWeek(480, [at(14.5)])).toBe(13 * 60);
    expect(startOfWeek(480, [at(22)])).toBe(16 * 60);
  });
  it("opens as usual when there is something in the morning, or nothing at all", () => {
    expect(startOfWeek(480, [at(9), at(19)])).toBe(480);
    expect(startOfWeek(480, [])).toBe(480);
    // Over before the usual hour: it stands in its own row.
    expect(startOfWeek(480, [at(6), at(19)])).toBe(16 * 60);
  });
});

describe("startOfToday", () => {
  const at = (h: number) => ({ startMin: h * 60, endMin: h * 60 + 45 });
  it("shows tonight's meeting when the afternoon has come", () => {
    expect(startOfToday(480, 16.6 * 60, [at(9), at(17.5)])).toBe(15 * 60);
    expect(startOfToday(480, 21 * 60, [at(22)])).toBe(16 * 60);
  });
  it("stays as usual in the morning, and when nothing is left today", () => {
    expect(startOfToday(480, 9 * 60, [at(17.5)])).toBe(480);
    expect(startOfToday(480, 18 * 60, [at(9)])).toBe(480);
    expect(startOfToday(480, 11 * 60, [at(14)])).toBe(480);
  });
});

describe("openAt", () => {
  it("goes up until no meeting is cut", () => {
    const wed = { startMin: 330, endMin: 420 };
    const thu = { startMin: 390, endMin: 540 };
    expect(openAt(480, [wed, thu])).toBe(330);
    expect(openAt(480, [])).toBe(480);
    expect(openAt(480, [{ startMin: 480, endMin: 500 }])).toBe(480);
  });
});

import { describe, expect, it } from "vitest";
import { layoutDay } from "./week-layout";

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

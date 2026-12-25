import { describe, expect, it } from "vitest";
import { Timeline, pauses } from "./timeline";

const el = (id: string, more: object = {}) => ({ id, type: "rectangle", x: 0, y: 0, ...more });
const ids = (t: Timeline, at: number) => t.at(at).elements.map((e) => e.id);

const lesson = [
  [0, "x"],
  [0, "s", "a0", el("before")],
  [1000, "s", "a2", el("one")],
  [2000, "s", "a1", el("line", { type: "freedraw", points: [[0, 0]], pressures: [0.5] })],
  [2100, "+", "line", [[1, 1], [2, 2]], [0.6, 0.7], { width: 2 }], // prettier-ignore
  [3000, "p", "one", { x: 50 }, "a4"],
  [4000, "d", ["before"]],
  [4100, "l", "squared"],
  [500, "v", 0, 0, 100, 100],
  [2500, "v", 10, 0, 100, 100],
  [2600, "c", 5, 6, 1],
  [2700, "c"],
];

describe("the whiteboard of a lesson over time", () => {
  it("shows what was there at each moment, forwards and backwards", () => {
    const t = new Timeline(lesson);
    expect(ids(t, 0)).toEqual(["before"]);
    expect(ids(t, 1000)).toEqual(["before", "one"]);
    expect(ids(t, 2500)).toEqual(["before", "line", "one"]);
    expect(t.at(3000).elements.at(-1)).toMatchObject({ id: "one", x: 50 });
    expect(ids(t, 9999)).toEqual(["line", "one"]);
    expect(t.at(9999).paper).toBe("squared");
    expect(ids(t, 1500)).toEqual(["before", "one"]);
    expect(t.at(1500).elements.at(-1)).toMatchObject({ x: 0 });
    expect(t.at(1500).paper).toBe("plain");
    expect(t.end().map((e) => e.id)).toEqual(["line", "one"]);
  });

  it("draws a line on between two notes of it", () => {
    const t = new Timeline(lesson);
    const points = (at: number) =>
      (t.at(at).elements.find((e) => e.id === "line")!.points as unknown[]).length;
    expect([2000, 2040, 2090, 2100].map(points)).toEqual([1, 2, 3, 3]);
    expect(points(2000)).toBe(1);
  });

  it("gives the same object while nothing changed, so that nothing is drawn again", () => {
    const t = new Timeline(lesson);
    const a = t.at(1000);
    const b = t.at(1200);
    expect(b.key).toBe(a.key);
    expect(b.elements[0]).toBe(a.elements[0]);
    expect(t.at(3000).elements.at(-1)).not.toBe(a.elements.at(-1));
  });

  it("knows when something was drawn, and what was already there", () => {
    const t = new Timeline(lesson);
    expect([...t.drawnAt]).toEqual([
      ["one", 1000],
      ["line", 2000],
    ]);
  });

  it("goes on after the sync server started again", () => {
    const t = new Timeline([...lesson, [6000, "x"], [6000, "s", "a4", el("one")], [6000, "s", "a5", el("meanwhile")]]); // prettier-ignore
    expect(ids(t, 7000)).toEqual(["one", "meanwhile"]);
    expect(t.drawnAt.get("one")).toBe(1000);
    expect(t.drawnAt.get("meanwhile")).toBe(6000);
  });

  it("follows what the teacher saw and pointed at", () => {
    const t = new Timeline(lesson);
    expect(t.view(0)).toEqual([0, 0, 100, 100]);
    expect(t.view(3000)).toEqual([10, 0, 100, 100]);
    expect(t.pointer(2650)).toEqual([5, 6, true]);
    expect(t.pointer(2750)).toBeNull();
    expect(t.pointer(0)).toBeNull();
  });

  it("is the same from any place, in a long lesson", () => {
    const many: unknown[] = [[0, "x"]];
    for (let i = 0; i < 8000; i++)
      many.push(i % 3 === 2 ? [i, "d", [`e${i - 1}`]] : [i, "s", `a${String(i).padStart(5, "0")}`, el(`e${i}`)]); // prettier-ignore
    const jumping = new Timeline(many);
    const fresh = (at: number) => ids(new Timeline(many), at);
    for (const at of [7000, 100, 4500, 4501, 1499, 7999, 0]) expect(ids(jumping, at)).toEqual(fresh(at)); // prettier-ignore
  });

  it("reads anything without failing", () => {
    const t = new Timeline([null, 3, [], ["x"], [1, "p", "nobody", { x: 1 }], [1, "+", "no", 5], [2, "?"], [3, "s"], [4, "a", {}]]); // prettier-ignore
    expect(t.at(10).elements).toEqual([]);
    expect(t.view(5)).toBeNull();
  });

  it("finds the stretches where nothing happened", () => {
    expect(pauses(["5000000500", "0"], [0, 0, 1, 0, 0, 0, 0, 0, 0, 0], 10_000)).toEqual([
      { from: 3700, to: 6300 },
    ]);
    expect(pauses(["9999"], [], 4000)).toEqual([]);
  });

  it("says where most was drawn", () => {
    const a = new Timeline(lesson).activity(5, 5000);
    expect(a[0]).toBe(0);
    expect(a[2]).toBe(1);
  });
});

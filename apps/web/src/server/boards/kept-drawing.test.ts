import { describe, expect, it } from "vitest";
import * as Y from "yjs";
import { yjsToElements, type YElement } from "@connect/whiteboard-sync/diff";
import { packDrawing, thin } from "@/lib/keep-drawing";
import { keptDrawing, type KeptDrawing } from "@/lib/kept-drawing";
import { keptBoardState, keptElements } from "./kept-drawing";

const line = Array.from({ length: 900 }, (_, i) => ({ x: i / 2, y: 100 + Math.sin(i / 20) * 40 }));
const drawing = packDrawing({
  scene: "family",
  slices: [null, "you", "guest", "guest"],
  strokes: [{ points: line }, { points: [{ x: 5, y: 5 }] }],
});

describe("keeping the home page drawing", () => {
  it("packs what the visitor drew within the limits the server checks", () => {
    expect(keptDrawing.safeParse(drawing).success).toBe(true);
    expect(drawing.strokes[0]).toHaveLength(500);
    expect(drawing.strokes[0]!.at(-1)).toEqual([449.5, expect.any(Number)]);
    const busy = packDrawing({
      scene: "team",
      slices: [null, null, null, null],
      strokes: Array.from({ length: 400 }, () => ({ points: line })),
    });
    expect(keptDrawing.safeParse(busy).success).toBe(true);
    expect(JSON.stringify(busy).length).toBeLessThan(500_000);
    expect(thin([1, 2, 3, 4, 5], 3)).toEqual([1, 3, 5]);
  });

  it("refuses anything else", () => {
    const bad: unknown[] = [
      null,
      { ...drawing, v: 2 },
      { ...drawing, key: "../other-board" },
      { ...drawing, scene: "constructor" },
      { ...drawing, slices: ["you"] },
      { ...drawing, slices: ["<b>", null, null, null] },
      { ...drawing, strokes: [[[Number.NaN, 1]]] },
      { ...drawing, strokes: [[[1e9, 1]]] },
      { ...drawing, strokes: [[]] },
      { ...drawing, strokes: Array.from({ length: 301 }, () => [[1, 1]]) },
      { ...drawing, strokes: Array.from({ length: 100 }, () => Array(400).fill([1, 1])) },
      { ...drawing, elements: [{ type: "image" }] },
    ];
    for (const b of bad) expect(keptDrawing.safeParse(b).success).toBe(false);
  });

  it("becomes complete elements that survive the shared document", () => {
    const elements = keptElements(drawing);
    expect(elements.filter((e) => e.type === "freedraw")).toHaveLength(2);
    expect(elements.filter((e) => e.fillStyle === "hachure")).toHaveLength(3);
    expect(new Set(elements.map((e) => e.id)).size).toBe(elements.length);
    for (const e of elements) {
      for (const k of ["x", "y", "width", "height"]) expect(Number.isFinite(e[k])).toBe(true);
      if ("points" in e) expect((e.points as number[][])[0]).toEqual([0, 0]);
    }
    const { title, state } = keptBoardState(drawing);
    expect(title).toBe("Shade three quarters");
    const doc = new Y.Doc();
    Y.applyUpdate(doc, state);
    const back = yjsToElements(doc.getArray<YElement>("elements"));
    expect(back.map((e) => (e as unknown as { type: string }).type)).toEqual(
      elements.map((e) => e.type),
    );
  });

  it("writes the words of the conversation it came from", () => {
    const team: KeptDrawing = { ...drawing, scene: "team" };
    const texts = keptElements(team).flatMap((e) => (e.type === "text" ? [e.text] : []));
    expect(texts).toEqual(expect.arrayContaining(["Which ones do we keep?", "Retro"]));
  });
});

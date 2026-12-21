import { describe, expect, it } from "vitest";
import {
  EMPTY_ANNOTATIONS,
  MAX_STROKES,
  applyAnnotation,
  mayAnnotate,
  scalePoint,
} from "./annotations";
import { encodeCallMessage, parseCallMessage } from "./layout";

const presenter = { identity: "p", role: "participant" };
const host = { identity: "h", role: "host" };
const viewer = { identity: "v", role: "guest" };

describe("screen annotations", () => {
  it("lets the presenter and the host draw, and others only when allowed", () => {
    expect(mayAnnotate(presenter, "p", false)).toBe(true);
    expect(mayAnnotate(host, "p", false)).toBe(true);
    expect(mayAnnotate(viewer, "p", false)).toBe(false);
    expect(mayAnnotate(viewer, "p", true)).toBe(true);
    expect(mayAnnotate(host, null, true)).toBe(false);
  });

  it("builds strokes from pieces and ignores pieces after the end", () => {
    let s = applyAnnotation(EMPTY_ANNOTATIONS, presenter, "p", {
      t: "ann",
      id: "a",
      c: 0,
      pts: [1, 2],
      end: false,
    });
    s = applyAnnotation(s, presenter, "p", { t: "ann", id: "a", c: 0, pts: [3, 4], end: true });
    s = applyAnnotation(s, presenter, "p", { t: "ann", id: "a", c: 0, pts: [9, 9], end: true });
    expect(s.strokes).toEqual([{ owner: "p", id: "a", color: 0, pts: [1, 2, 3, 4], done: true }]);
  });

  it("drops strokes from people who may not annotate", () => {
    const s = applyAnnotation(EMPTY_ANNOTATIONS, viewer, "p", {
      t: "ann",
      id: "a",
      c: 1,
      pts: [1, 2],
      end: true,
    });
    expect(s.strokes).toHaveLength(0);
  });

  it("only the presenter changes who may annotate, and only presenter or host clear all", () => {
    let s = applyAnnotation(EMPTY_ANNOTATIONS, viewer, "p", { t: "ann-allow", on: true });
    expect(s.allowAll).toBe(false);
    s = applyAnnotation(s, presenter, "p", { t: "ann-allow", on: true });
    expect(s.allowAll).toBe(true);
    s = applyAnnotation(s, viewer, "p", { t: "ann", id: "v1", c: 2, pts: [5, 5], end: true });
    s = applyAnnotation(s, presenter, "p", { t: "ann", id: "p1", c: 0, pts: [6, 6], end: true });
    expect(applyAnnotation(s, viewer, "p", { t: "ann-clear", all: true }).strokes).toHaveLength(2);
    expect(applyAnnotation(s, viewer, "p", { t: "ann-clear", all: false }).strokes).toHaveLength(1);
    expect(applyAnnotation(s, host, "p", { t: "ann-clear", all: true }).strokes).toHaveLength(0);
  });

  it("keeps at most MAX_STROKES strokes", () => {
    let s = EMPTY_ANNOTATIONS;
    for (let i = 0; i < MAX_STROKES + 5; i++) {
      s = applyAnnotation(s, presenter, "p", {
        t: "ann",
        id: `s${i}`,
        c: 0,
        pts: [1, 1],
        end: true,
      });
    }
    expect(s.strokes).toHaveLength(MAX_STROKES);
    expect(s.strokes[0]!.id).toBe("s5");
  });

  it("scales pointer positions and clamps them to the image", () => {
    expect(scalePoint(50, 25, 100, 50)).toEqual([5000, 5000]);
    expect(scalePoint(-10, 80, 100, 50)).toEqual([0, 10000]);
    expect(scalePoint(1, 1, 0, 0)).toEqual([0, 0]);
  });

  it("validates annotation messages", () => {
    const ok = { t: "ann" as const, id: "abc-1", c: 2, pts: [0, 10000], end: true };
    expect(parseCallMessage(encodeCallMessage(ok))).toEqual(ok);
    const bad = [
      { ...ok, c: 9 },
      { ...ok, pts: [1] },
      { ...ok, pts: [1, 10001] },
      { ...ok, pts: [1.5, 2] },
      { ...ok, id: "<script>" },
      { ...ok, pts: new Array(402).fill(1) },
    ];
    for (const b of bad)
      expect(parseCallMessage(new TextEncoder().encode(JSON.stringify(b)))).toBeNull();
    expect(parseCallMessage(encodeCallMessage({ t: "ann-clear", all: true }))).toEqual({
      t: "ann-clear",
      all: true,
    });
    expect(parseCallMessage(encodeCallMessage({ t: "ann-allow", on: false }))).toEqual({
      t: "ann-allow",
      on: false,
    });
  });
});

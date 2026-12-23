import { describe, expect, it } from "vitest";
import { readMarks, thin, worthGiving } from "./marks";

const note = { id: "aaaa", kind: "note", page: 1, x: 10, y: 20, text: "Why minus?" };
const line = { id: "bbbb", kind: "line", page: 2, points: [0, 0, 100, 100] };

describe("marks on work", () => {
  it("takes notes, ticks and lines, always in the same form", () => {
    const tick = { y: 5, x: 4, page: 1, kind: "tick", id: "cccc" };
    const a = readMarks([note, line, tick]);
    expect(a).toEqual([note, line, tick]);
    // The database gives the parts of each mark back in its own order.
    expect(JSON.stringify(readMarks([{ ...tick }]))).toBe(
      '[{"id":"cccc","kind":"tick","page":1,"x":4,"y":5}]',
    );
  });

  it("drops what does not belong to a mark and control characters in a note", () => {
    expect(readMarks([{ ...note, text: "a\u0000b\nc", href: "javascript:1" }])).toEqual([
      { ...note, text: "ab\nc" },
    ]);
  });

  it("refuses anything this app would not write", () => {
    for (const bad of [
      null,
      {},
      [null],
      [{ ...note, id: "<svg>" }],
      [note, note],
      [{ ...note, page: 0 }],
      [{ ...note, page: 31 }],
      [{ ...note, x: 10_001 }],
      [{ ...note, x: 0.5 }],
      [{ ...note, x: "10" }],
      [{ ...note, text: "x".repeat(2001) }],
      [{ ...note, text: 5 }],
      [{ ...line, points: [0, 0] }],
      [{ ...line, points: [0, 0, 1] }],
      [{ ...line, points: [0, 0, 1, Number.NaN] }],
      [{ ...line, points: Array(4002).fill(1) }],
      [{ ...line, kind: "script" }],
      Array.from({ length: 2001 }, (_, i) => ({ ...note, id: `n${1000 + i}` })),
      Array.from({ length: 11 }, (_, i) => ({
        ...line,
        id: `l${1000 + i}`,
        points: Array(4000).fill(1),
      })),
    ])
      expect(readMarks(bad)).toBeNull();
  });

  it("gives a student no empty notes", () => {
    expect(worthGiving(readMarks([{ ...note, text: " \n" }, line])!)).toEqual([line]);
  });

  it("thins a line without losing its ends", () => {
    expect(thin([0, 0, 1, 1, 2, 2, 100, 100, 101, 101])).toEqual([0, 0, 100, 100, 101, 101]);
    expect(thin([5, 5])).toEqual([5, 5, 5, 5]);
  });
});

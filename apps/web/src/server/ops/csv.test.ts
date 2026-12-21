import { describe, expect, it } from "vitest";
import { csvCell, perDay, toCsv } from "./csv";

describe("csv", () => {
  it("quotes cells and makes formulas inert", () => {
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell("=SUM(A1)")).toBe(`"'=SUM(A1)"`);
    expect(csvCell(null)).toBe('""');
    expect(toCsv(["a", "b"], [[1, "x"]])).toBe('"a","b"\r\n"1","x"');
  });

  it("counts dates per UTC day, oldest first, ignoring dates out of range", () => {
    const now = new Date("2026-12-21T10:00:00Z");
    const m = perDay(
      [
        new Date("2026-12-21T00:30:00Z"),
        new Date("2026-12-21T23:59:00Z"),
        new Date("2026-12-19T12:00:00Z"),
        new Date("2026-12-01T12:00:00Z"),
      ],
      3,
      now,
    );
    expect([...m.entries()]).toEqual([
      ["2026-12-19", 1],
      ["2026-12-20", 0],
      ["2026-12-21", 2],
    ]);
  });
});

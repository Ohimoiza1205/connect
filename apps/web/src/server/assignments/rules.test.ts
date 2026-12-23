import { describe, expect, it } from "vitest";
import {
  csv,
  csvCell,
  isLate,
  mayTurnIn,
  mayUnsubmit,
  parseGrade,
  parsePoints,
  workStatus,
} from "./rules";

const due = new Date("2026-12-22T17:00:00Z");
const before = new Date("2026-12-22T16:59:00Z");
const after = new Date("2026-12-22T17:01:00Z");
const a = { dueAt: due, allowLate: true, points: 10 };
const strict = { ...a, allowLate: false };
const sub = (state: "draft" | "turned_in" | "returned", late = false) => ({
  state,
  turnedInAt: state === "draft" ? null : before,
  late,
  returnedAt: state === "returned" ? after : null,
});

describe("assignment rules", () => {
  it("works out the status a student and teacher see", () => {
    expect(workStatus(a, null, before)).toBe("assigned");
    expect(workStatus(a, null, after)).toBe("missing");
    expect(workStatus(a, sub("draft"), after)).toBe("missing");
    expect(workStatus(a, sub("turned_in"), after)).toBe("turned_in");
    expect(workStatus(a, sub("turned_in", true), after)).toBe("turned_in_late");
    expect(workStatus(a, sub("returned"), after)).toBe("returned");
    expect(workStatus({ ...a, dueAt: null }, null, after)).toBe("assigned");
  });

  it("allows late work only when the teacher does", () => {
    expect(mayTurnIn(a, after)).toBe(true);
    expect(mayTurnIn(strict, before)).toBe(true);
    expect(mayTurnIn(strict, due)).toBe(true);
    expect(mayTurnIn(strict, after)).toBe(false);
    expect(isLate(a, after)).toBe(true);
    expect(isLate(a, due)).toBe(false);
    expect(isLate({ ...a, dueAt: null }, after)).toBe(false);
  });

  it("lets students take work back only when they could hand it in again", () => {
    expect(mayUnsubmit(a, null, before)).toBe(false);
    expect(mayUnsubmit(a, sub("draft"), before)).toBe(false);
    expect(mayUnsubmit(strict, sub("turned_in"), before)).toBe(true);
    expect(mayUnsubmit(strict, sub("turned_in"), after)).toBe(false);
    expect(mayUnsubmit(a, sub("returned"), after)).toBe(true);
  });

  it("checks grades and points", () => {
    expect(parseGrade("8.5", 10)).toEqual({ grade: 8.5 });
    expect(parseGrade("8,5", 10)).toEqual({ grade: 8.5 });
    expect(parseGrade("", 10)).toEqual({ grade: null });
    expect(parseGrade("11", 10)).toHaveProperty("error");
    expect(parseGrade("-1", 10)).toHaveProperty("error");
    expect(parseGrade("8.25", 10)).toHaveProperty("error");
    expect(parseGrade("abc", 10)).toHaveProperty("error");
    expect(parseGrade("5", null)).toHaveProperty("error");
    expect(parsePoints("")).toEqual({ points: null });
    expect(parsePoints("100")).toEqual({ points: 100 });
    expect(parsePoints("0")).toHaveProperty("error");
    expect(parsePoints("2.5")).toHaveProperty("error");
  });

  it("writes CSV that spreadsheets cannot run as formulas", () => {
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell("-1+2")).toBe("'-1+2");
    expect(csvCell(-1)).toBe("-1");
    expect(csvCell('Ada "A" Lovelace')).toBe('"Ada ""A"" Lovelace"');
    expect(csvCell(null)).toBe("");
    expect(
      csv([
        ["Name", "Quiz (10)"],
        ["Ada", 9.5],
      ]),
    ).toBe("\ufeffName,Quiz (10)\r\nAda,9.5\r\n");
  });
});

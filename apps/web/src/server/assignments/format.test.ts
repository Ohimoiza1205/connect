import { describe, expect, it } from "vitest";
import { dueText, gradeText, statusTone } from "./format";

describe("assignment formatting", () => {
  it("shows the due time in the reader's time zone", () => {
    const at = new Date("2026-12-29T05:59:00Z");
    expect(dueText(at, "America/Chicago")).toBe("Due Mon, Dec 28, 11:59 PM CST");
    expect(dueText(at, "America/Chicago", false)).toBe("Due Mon, Dec 28, 11:59 PM");
    expect(dueText(null, "UTC")).toBe("No due date");
  });
  it("writes grades with and without points", () => {
    expect(gradeText(8.5, 10)).toBe("8.5/10");
    expect(gradeText(null, 10)).toBe("");
    expect(gradeText(3, null)).toBe("3");
  });
  it("marks missing and late work in the danger colour", () => {
    expect(statusTone("missing").className).toBe("text-danger");
    expect(statusTone("turned_in_late").text).toBe("Turned in late");
    expect(statusTone("assigned").className).toBe("text-text-2");
  });
});

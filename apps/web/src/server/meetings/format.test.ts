import { describe, expect, it } from "vitest";
import { describeWhen } from "./format";

describe("describeWhen", () => {
  it("describes a meeting in a time zone", () => {
    expect(describeWhen(new Date("2026-12-28T19:30:00Z"), 45, "America/Chicago", "weekly")).toBe(
      "Mon, Dec 28, 2026, 1:30 PM to 2:15 PM CST, every week",
    );
    expect(describeWhen(new Date("2026-12-28T19:30:00Z"), 30, "UTC")).toBe(
      "Mon, Dec 28, 2026, 7:30 PM to 8:00 PM UTC",
    );
    const at = new Date("2026-12-28T19:30:00Z");
    expect(describeWhen(at, 30, "UTC", "none", at, false)).toBe("Mon, Dec 28, 7:30 PM to 8:00 PM");
  });
});

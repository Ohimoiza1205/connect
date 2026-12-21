import { describe, expect, it } from "vitest";
import { untilText } from "./text";

describe("untilText", () => {
  it("reads naturally", () => {
    expect(untilText(10 * 60_000)).toBe("in 10 minutes");
    expect(untilText(30_000)).toBe("in 1 minute");
    expect(untilText(3 * 3_600_000)).toBe("in 3 hours");
    expect(untilText(23 * 3_600_000)).toBe("within a day");
  });
});

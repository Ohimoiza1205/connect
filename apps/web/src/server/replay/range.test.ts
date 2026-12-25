import { describe, expect, it } from "vitest";
import { readRange } from "./range";

describe("the part of a sound a browser asks for", () => {
  it("reads the usual ways to ask", () => {
    expect(readRange("bytes=0-", 1000)).toEqual({ from: 0, to: 999 });
    expect(readRange("bytes=100-199", 1000)).toEqual({ from: 100, to: 199 });
    expect(readRange("bytes=900-5000", 1000)).toEqual({ from: 900, to: 999 });
    expect(readRange("bytes=-100", 1000)).toEqual({ from: 900, to: 999 });
    expect(readRange("bytes=-5000", 1000)).toEqual({ from: 0, to: 999 });
  });
  it("gives everything when nothing or something unusual is asked", () => {
    for (const h of [null, "", "bytes=-", "bytes=0-1,5-6", "lines=1-2"])
      expect(readRange(h, 1000)).toBe("all");
  });
  it("refuses what is not there", () => {
    expect(readRange("bytes=1000-", 1000)).toBe("bad");
    expect(readRange("bytes=5-1", 1000)).toBe("bad");
    expect(readRange("bytes=-0", 1000)).toBe("bad");
    expect(readRange("bytes=0-", 0)).toBe("bad");
  });
});

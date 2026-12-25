import { describe, expect, it } from "vitest";
import { isTalking, loudness } from "./muted-talk";

describe("talking while muted", () => {
  it("measures how loud a moment is", () => {
    expect(loudness(new Float32Array(8))).toBe(0);
    expect(loudness(new Float32Array([0.5, -0.5, 0.5, -0.5]))).toBeCloseTo(0.5);
    expect(loudness(new Float32Array())).toBe(0);
  });
  it("needs somebody who goes on talking", () => {
    expect(isTalking([0.2, 0.2, 0.2])).toBe(false);
    expect(isTalking([0, 0, 0, 0, 0.3, 0.3, 0, 0])).toBe(false);
    expect(isTalking([0.1, 0.1, 0.01, 0.1, 0.1, 0.1, 0.1, 0.1])).toBe(true);
    expect(isTalking([0.01, 0.02, 0.01, 0.02, 0.01, 0.01, 0.02, 0.01])).toBe(false);
  });
});

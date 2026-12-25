import { describe, expect, it } from "vitest";
import { slowness } from "./effects";

describe("a background that is too much for the device", () => {
  it("is noticed after ten seconds of a page that hardly answers", () => {
    const slow = slowness();
    let now = 0;
    const said: number[] = [];
    for (let i = 0; i < 12; i++) if (slow(1000, (now += 1500))) said.push(now);
    expect(said[0]).toBe(12_000);
  });

  it("is not blamed for one long pause or for short ones", () => {
    const slow = slowness();
    let now = 0;
    expect(slow(6000, (now += 6500))).toBe(false);
    for (let i = 0; i < 100; i++) expect(slow(i % 5 === 0 ? 900 : 80, (now += 600))).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import { fitVideo } from "./fit-video";

const wide = 16 / 9;

describe("fitVideo", () => {
  it("fills a tile of the same shape", () => {
    expect(fitVideo(wide, wide)).toEqual({ width: 1, height: 1 });
  });
  it("fills a slightly wider tile, cutting little from the height", () => {
    expect(fitVideo(wide, 1.9)).toEqual({ width: 1, height: 1 });
  });
  it("never cuts more than a quarter of the height", () => {
    const f = fitVideo(wide, 2.8);
    // How much of the picture's height is seen.
    expect(wide / (f.width * 2.8)).toBeCloseTo(0.75);
  });
  it("makes a wide picture larger on an upright phone, cutting a third of the sides at most", () => {
    const f = fitVideo(wide, 366 / 752);
    expect(f.width).toBe(1);
    expect(f.height * 752).toBeCloseTo((366 / wide) * 1.5);
  });
  it("cuts more in the tall tiles of a group on a phone", () => {
    const f = fitVideo(wide, 0.72);
    expect(f.width).toBe(1);
    expect(f.height).toBeCloseTo(0.891);
  });
  it("shows a phone held upright whole in a wide tile", () => {
    const f = fitVideo(9 / 16, wide);
    expect(f.width * wide).toBeCloseTo(9 / 16);
  });
  it("waits quietly for a picture without a size", () => {
    expect(fitVideo(NaN, 1)).toEqual({ width: 1, height: 1 });
  });
});

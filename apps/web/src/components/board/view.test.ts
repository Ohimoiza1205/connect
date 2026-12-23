import { expect, it } from "vitest";
import { allInView } from "./view";

it("knows when a drawing leaves the screen, also when zoomed out", () => {
  const view = { scrollX: 0, scrollY: 0, zoom: { value: 1 }, width: 400, height: 300 };
  const box = { x: 100, y: 100, width: 200, height: 100 };
  expect(allInView([box], view)).toBe(true);
  expect(allInView([box, { ...box, x: 350 }], view)).toBe(false);
  expect(allInView([{ ...box, x: 350 }], { ...view, zoom: { value: 0.5 } })).toBe(true);
  expect(allInView([box], { ...view, scrollX: -200 })).toBe(false);
});

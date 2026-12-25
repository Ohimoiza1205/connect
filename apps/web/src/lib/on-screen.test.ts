import { expect, it } from "vitest";
import { onScreen } from "./on-screen";

it("goes by the latest of several moments that arrive together", () => {
  expect(onScreen([{ isIntersecting: false }, { isIntersecting: true }])).toBe(true);
  expect(onScreen([{ isIntersecting: true }, { isIntersecting: false }])).toBe(false);
  expect(onScreen([])).toBe(false);
});

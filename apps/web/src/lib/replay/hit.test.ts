import { expect, it } from "vitest";
import { elementUnder } from "./hit";
import type { ReplayElement } from "./timeline";

const el = (id: string, more: object): ReplayElement =>
  ({ id, type: "rectangle", x: 0, y: 0, width: 100, height: 100, ...more }) as ReplayElement;
const page = el("page", { type: "image", locked: true, width: 500, height: 500 });
const line = el("line", { type: "freedraw", x: 10, y: 10, points: [[0, 0], [80, 80]] }); // prettier-ignore

it("finds the line that was pressed, not the page under it", () => {
  expect(elementUnder([page, line], 52, 50, 6)?.id).toBe("line");
  expect(elementUnder([page, line], 80, 20, 6)?.id).toBe("page");
  expect(elementUnder([line, page], 50, 50, 6)?.id).toBe("line");
  expect(elementUnder([line], 80, 20, 6)).toBeNull();
});

it("knows shapes that were turned", () => {
  const bar = el("bar", { width: 200, height: 10, y: 95, angle: Math.PI / 2 });
  expect(elementUnder([bar], 100, 180, 2)?.id).toBe("bar");
  expect(elementUnder([bar], 20, 100, 2)).toBeNull();
});

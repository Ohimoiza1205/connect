import { expect, it } from "vitest";
import { allInView, lookAt, lookAtPage, pageInView, pagesOf } from "./view";

it("knows when a drawing leaves the screen, also when zoomed out", () => {
  const view = { scrollX: 0, scrollY: 0, zoom: { value: 1 }, width: 400, height: 300 };
  const box = { x: 100, y: 100, width: 200, height: 100 };
  expect(allInView([box], view)).toBe(true);
  expect(allInView([box, { ...box, x: 350 }], view)).toBe(false);
  expect(allInView([{ ...box, x: 350 }], { ...view, zoom: { value: 0.5 } })).toBe(true);
  expect(allInView([box], { ...view, scrollX: -200 })).toBe(false);
});

it("opens a pile of pages on the first one, as wide as a phone", () => {
  const pages = [0, 2000, 4000].map((y) => ({ x: 100, y, width: 1400, height: 1960 }));
  const phone = { width: 390, height: 700 };
  const at = lookAt(pages, phone)!;
  expect(at.zoom * 1400).toBeGreaterThan(350);
  // The top of the first page is just under the tools: two rows of them on a phone.
  expect((0 + at.scrollY) * at.zoom).toBeCloseTo(140);
  // Around a place further down, that place is in the middle.
  const lower = lookAt(pages, phone, 3000)!;
  expect((3000 + lower.scrollY) * lower.zoom).toBeCloseTo(350);
  // A drawing that fits is shown whole.
  expect(lookAt([{ x: 0, y: 0, width: 800, height: 600 }], phone)).toBeNull();
  expect(lookAt([], phone)).toBeNull();
});

it("knows the pages, their order, and which one is read", () => {
  const page = (id: string, x: number, y: number) => ({
    id,
    x,
    y,
    width: 1400,
    height: 900,
    type: "image",
    locked: true,
  });
  const pages = pagesOf([
    page("c", 1500, 0),
    page("b", 4, 940),
    { ...page("photo", 0, 5000), locked: false },
    { ...page("line", 0, 0), type: "freedraw" },
    page("a", 0, 0),
  ]);
  expect(pages.map((p) => p.id)).toEqual(["a", "b", "c"]);
  for (const [width, height, left] of [
    [390, 700, undefined],
    [1280, 750, 232],
    [840, 290, undefined],
  ] as const) {
    let zoom = { value: 1 };
    pages.forEach((p, i) => {
      const to = lookAtPage(p, { width, height, zoom }, left);
      zoom = { value: to.zoom };
      expect(pageInView(pages, { ...to, zoom, width, height })).toBe(i);
    });
  }
});

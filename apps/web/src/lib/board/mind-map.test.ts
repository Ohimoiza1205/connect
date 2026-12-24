import { expect, it } from "vitest";
import { ideasOf, placeIdeas } from "./mind-map";

it("reads a list with spaces, tabs or dashes", () => {
  const r = ideasOf("Trip\n  - Food\n    - Bread\n\tMusic\nSongs");
  expect(r?.text).toBe("Trip");
  expect(r?.children.map((c) => c.text)).toEqual(["Food", "Music", "Songs"].slice(0, 3));
  expect(r?.children[0]?.children[0]?.text).toBe("Bread");
  expect(ideasOf("  \n ")).toBeNull();
});

it("never puts one idea on another", () => {
  const list = [
    "Middle",
    ...Array.from({ length: 7 }, (_, i) => [
      `Branch ${i}`,
      `  one ${i}`,
      `  two, which is a good deal longer than one ${i}`,
      "    deep",
    ]).flat(),
  ];
  const all = placeIdeas(ideasOf(list.join("\n"))!);
  expect(all).toHaveLength(list.length);
  for (const [i, a] of all.entries())
    for (const b of all.slice(i + 1)) {
      const apart =
        a.x + a.width <= b.x ||
        b.x + b.width <= a.x ||
        a.y + a.height <= b.y ||
        b.y + b.height <= a.y;
      expect(apart, `${a.text} and ${b.text}`).toBe(true);
    }
  expect(all.every((p, i) => p.parent === null || p.parent < i)).toBe(true);
});

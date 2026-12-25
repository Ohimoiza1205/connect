import { expect, it } from "vitest";
import { MEASURES, onCircle, RULER_LENGTH, RULER_UNIT } from "./measure";

const byId = (id: string) => MEASURES.find((m) => m.id === id)!;

it("puts each number of the ruler at its own mark", () => {
  const { svg } = byId("ruler");
  for (let n = 0; n <= RULER_LENGTH; n++) {
    const x = 20 + n * RULER_UNIT;
    expect(svg).toContain(`M${x} 1V24`);
    expect(svg).toContain(`<text x="${x}" y="44" font-size="17">${n}</text>`);
  }
});

it("counts angles from the right, against the clock, and back on the inner row", () => {
  expect(onCircle(0, 0, 10, 0)).toEqual([10, 0]);
  expect(onCircle(0, 0, 10, 90)).toEqual([0, -10]);
  expect(onCircle(0, 0, 10, 180)).toEqual([-10, 0]);
  const pairs = [...byId("protractor").svg.matchAll(/>(\d+)<\/text><text[^>]*>(\d+)</g)];
  expect(pairs).toHaveLength(17);
  for (const [, out, inner] of pairs) expect(Number(out) + Number(inner)).toBe(180);
});

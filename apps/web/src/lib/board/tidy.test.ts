import { describe, expect, it } from "vitest";
import { tidyShape } from "./tidy";

type P = [number, number];
/** The same shaky hand every time. */
function hand(corners: P[], shake = 5): P[] {
  let seed = 7;
  const wobble = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed / 2147483647 - 0.5) * 2 * shake;
  };
  return corners.slice(1).flatMap((b, i) => {
    const a = corners[i]!;
    return Array.from({ length: 15 }, (_, k): P => {
      const t = k / 14;
      return [a[0] + t * (b[0] - a[0]) + wobble(), a[1] + t * (b[1] - a[1]) + wobble()];
    });
  });
}
const ring = (rx: number, ry: number, turns = 1): P[] =>
  Array.from({ length: 41 }, (_, i): P => {
    const a = (i / 40) * 2 * Math.PI * turns;
    return [200 + rx * Math.cos(a), 200 + ry * Math.sin(a)];
  });

describe("tidy shapes", () => {
  it("knows what was meant", () => {
    expect(
      tidyShape(
        hand(
          [
            [0, 0],
            [300, 8],
          ],
          3,
        ),
      ),
    ).toMatchObject({ type: "line" });
    expect(
      tidyShape(
        hand([
          [0, 0],
          [200, 0],
          [200, 120],
          [0, 120],
          [4, 6],
        ]),
      )?.type,
    ).toBe("rectangle");
    expect(
      tidyShape(
        hand([
          [100, 0],
          [200, 90],
          [100, 180],
          [0, 90],
          [96, 6],
        ]),
      )?.type,
    ).toBe("diamond");
    expect(
      tidyShape(
        hand([
          [100, 0],
          [220, 180],
          [0, 180],
          [98, 4],
        ]),
      )?.type,
    ).toBe("triangle");
    expect(tidyShape(ring(120, 70))?.type).toBe("ellipse");
  });
  it("makes a level line level and a round ring round", () => {
    const line = tidyShape(
      hand(
        [
          [0, 0],
          [300, 8],
        ],
        1,
      ),
    );
    expect(line?.type === "line" && line.points[0][1] === line.points[1][1]).toBe(true);
    const c = tidyShape(ring(100, 94));
    expect(c?.type === "ellipse" && c.width === c.height).toBe(true);
  });
  it("leaves writing and scribbles alone", () => {
    expect(tidyShape(ring(15, 18))).toBeNull();
    expect(
      tidyShape(
        hand([
          [0, 0],
          [80, 90],
          [10, 100],
          [120, 20],
          [60, 150],
        ]),
      ),
    ).toBeNull();
    expect(tidyShape(ring(100, 100, 0.55))).toBeNull();
    expect(tidyShape([[0, 0]])).toBeNull();
  });
});

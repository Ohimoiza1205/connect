import { describe, expect, it } from "vitest";
import { answerTo } from "./draws-back";

const page = { left: 0, top: 0, right: 1200, bottom: 560 };
const circle = (cx: number, cy: number, r: number, to = 350) =>
  Array.from({ length: 40 }, (_, i) => {
    const a = ((i / 39) * to * Math.PI) / 180;
    return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
  });
const straight = (x1: number, y1: number, x2: number, y2: number) =>
  Array.from({ length: 12 }, (_, i) => ({
    x: x1 + ((x2 - x1) * i) / 11,
    y: y1 + ((y2 - y1) * i) / 11,
  }));

describe("what Sam adds to a drawing", () => {
  it("looks at the shape of the line", () => {
    expect(answerTo(circle(400, 280, 120), [], page, 90)?.said).toBe("Sam gave it a face.");
    expect(answerTo(straight(300, 500, 310, 250), [], page, 90)?.said).toBe(
      "Sam made it a flower.",
    );
    expect(answerTo(straight(200, 400, 700, 410), [], page, 90)?.said).toBe(
      "Sam put a boat on it.",
    );
  });

  it("keeps the face inside the circle", () => {
    for (const p of answerTo(circle(400, 280, 120), [], page, 90)!.lines.flat())
      expect(Math.hypot(p.x - 400, p.y - 280)).toBeLessThan(90);
  });

  it("leaves handwriting, scribbles and other people's drawings alone", () => {
    expect(answerTo(circle(400, 280, 20), [], page, 90)).toBeNull();
    expect(answerTo(circle(400, 280, 120, 1700), [], page, 90)).toBeNull();
    expect(answerTo(straight(200, 100, 500, 400), [], page, 90)).toBeNull();
    expect(answerTo([{ x: 1, y: 1 }], [], page, 0)).toBeNull();
    const smile = straight(370, 310, 430, 310);
    expect(answerTo(circle(400, 280, 120), [smile], page, 90)).toBeNull();
  });

  it("never draws where it cannot be seen", () => {
    expect(answerTo(straight(300, 260, 310, 5), [], page, 90)).toBeNull();
    expect(answerTo(straight(200, 60, 700, 60), [], page, 90)).toBeNull();
  });
});

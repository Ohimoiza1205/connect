import { expect, test } from "vitest";
import { boardPicture } from "./picture";

const box = { x: 0, y: 0, width: 100, height: 50, strokeColor: "#1e1e1e" };

test("an empty board has no picture", () => {
  expect(boardPicture([])).toBeNull();
  expect(boardPicture([{ ...box, type: "rectangle", isDeleted: true }])).toBeNull();
});

test("draws shapes, lines, writing and small images", () => {
  const svg = boardPicture(
    [
      { ...box, type: "rectangle", backgroundColor: "#ffc9c9" },
      { ...box, type: "ellipse", angle: Math.PI / 2 },
      {
        ...box,
        type: "arrow",
        points: [
          [0, 0],
          [100, 50],
        ],
      },
      { ...box, type: "freedraw", points: [[0, 0]] },
      { ...box, type: "text", text: "F = ma\nand more" },
      { ...box, type: "image", fileId: "a" },
    ],
    { a: { dataURL: "data:image/png;base64,AAAA" } },
  )!;
  for (const part of ["<rect", "rotate(90", "M0 0L100 50", "F = ma", "and more", "base64,AAAA"])
    expect(svg).toContain(part);
});

test("nothing on a board can become a script, an address or broken markup", () => {
  const svg = boardPicture(
    [
      { ...box, type: "text", text: `</text><script>alert("x")</script>` },
      { ...box, type: "rectangle", strokeColor: `red" onload="x`, backgroundColor: "url(#a)" },
      { ...box, type: "image", fileId: "a" },
      { ...box, type: "image", fileId: "b" },
      { ...box, type: "rectangle", x: Number.NaN, width: `9"/><a` as unknown as number },
    ],
    {
      a: { dataURL: "https://example.com/pixel.png" },
      b: { dataURL: `data:image/svg+xml;base64,AAAA` },
    },
  )!;
  expect(svg).not.toMatch(/<script|onload|url\(|example\.com|svg\+xml|<a/);
});

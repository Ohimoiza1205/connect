import { formulaPicture } from "@/components/board/tools/formula-picture";
import { graphSvg } from "@/lib/board/graph";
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

test("a picture that is given to people keeps big photos and every stroke", () => {
  const photo = `data:image/png;base64,${"A".repeat(500_000)}`;
  const elements = [
    { ...box, type: "image", fileId: "a" },
    ...Array.from({ length: 3100 }, (_, i) => ({ ...box, type: "rectangle", x: i })),
    { ...box, type: "text", text: "erased", isDeleted: true },
  ];
  expect(boardPicture(elements, { a: { dataURL: photo } })).not.toContain(photo);
  const full = boardPicture(elements, { a: { dataURL: photo } }, true)!;
  expect(full).toContain(photo);
  expect(full.match(/<rect/g)).toHaveLength(3100);
  expect(full).not.toContain("erased");
});

test("a cropped photo shows only the part that was kept", () => {
  const svg = boardPicture(
    [
      {
        ...box,
        type: "image",
        fileId: "a",
        crop: { x: 10, y: 20, width: 100, height: 50, naturalWidth: 400, naturalHeight: 300 },
      },
    ],
    { a: { dataURL: "data:image/png;base64,AAAA" } },
  )!;
  expect(svg).toMatch(
    /<svg width="[^"]+" height="[^"]+" viewBox="10 20 100 50"[^>]*overflow="hidden"/,
  );
  expect(svg).toContain('<image width="400" height="300"');
});

test("on a wide board the small picture shows what was drawn last", () => {
  const far = { ...box, type: "rectangle", x: 9000, y: 40 };
  const elements = [{ ...box, type: "rectangle" }, far, { ...far, x: 9200 }];
  const [x, , width] = /viewBox="([^"]+)"/
    .exec(boardPicture(elements)!)![1]!
    .split(" ")
    .map(Number);
  expect(width).toBeLessThan(1700);
  expect(x).toBeGreaterThan(8000);
  const whole = /viewBox="([^"]+)"/.exec(boardPicture(elements, {}, true)!)![1]!.split(" ");
  expect(Number(whole[2])).toBeGreaterThan(9000);
});

test("on a board with pages the small picture shows the page that was worked on last", () => {
  const page = (n: number, updated: number) => [
    { type: "frame", x: 0, y: n * 800, width: 1280, height: 720, updated },
    { ...box, type: "rectangle", x: 40, y: n * 800 + 40, updated },
  ];
  const middle = (elements: Parameters<typeof boardPicture>[0]) => {
    const [, y, , height] = /viewBox="([^"]+)"/
      .exec(boardPicture(elements)!)![1]!
      .split(" ")
      .map(Number);
    return Math.floor((y! + height! / 2) / 800);
  };
  // A lesson that was just put there: known by its beginning.
  const lesson = [0, 1, 2, 3].flatMap((n) => page(n, 1_000_000));
  expect(middle(lesson)).toBe(0);
  const later = { ...box, type: "freedraw", x: 300, y: 1900, points: [], updated: 1_060_000 };
  expect(middle([...lesson, later])).toBe(2);
});

test("a pile of pages to be read is as wide as a page, and a small picture of it stays small", () => {
  const pages = [0, 2000, 4000].map((y) => ({ type: "image", x: 0, y, width: 1400, height: 1960 }));
  const size = (full: boolean) =>
    /viewBox="([^"]+)"/
      .exec(boardPicture(pages, {}, full)!)![1]!
      .split(" ")
      .map(Number);
  const [x, y, width, height] = size(true);
  expect(width).toBeLessThan(1500);
  expect(x).toBeLessThan(0);
  expect(y).toBeLessThan(0);
  expect(x! + width!).toBeGreaterThan(1400);
  expect(y! + height!).toBeGreaterThan(5960);
  expect(size(false)[2]! / size(false)[3]!).toBeCloseTo(4 / 3);
});

test("formulas and graphs are shown, and no other SVG is", () => {
  const show = (svg: string) =>
    boardPicture([{ ...box, type: "image", fileId: "a" }], {
      a: { dataURL: `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}` },
    })!.includes("svg+xml");
  expect(show(graphSvg({ curves: ["x^2", "1/x"], reach: 10 }))).toBe(true);
  expect(show(formulaPicture("x = (-b +- sqrt(b^2 - 4ac))/(2a)")!.svg)).toBe(true);
  for (const bad of [
    `<svg xmlns="http://www.w3.org/2000/svg"><script>1</script></svg>`,
    `<svg xmlns="http://www.w3.org/2000/svg"><image href="https://example.com/a"/></svg>`,
    `<svg xmlns="http://www.w3.org/2000/svg" onload="x"></svg>`,
    `<svg xmlns="http://www.w3.org/2000/svg"><foreignObject/></svg>`,
    `<!DOCTYPE svg><svg xmlns="http://www.w3.org/2000/svg"/>`,
    `<svg xmlns="http://www.w3.org/2000/svg"><rect fill="url(https://example.com)"/></svg>`,
  ])
    expect(show(bad), bad).toBe(false);
});

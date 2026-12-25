import { describe, expect, it } from "vitest";
import { curveOf, lettersOf } from "./expression";
import { graphSvg, piecesOf } from "./graph";

const at = (s: string, x: number) => curveOf(s)?.(x);

describe("curves", () => {
  it("reads school maths", () => {
    expect(at("y = x^2 - 3x + 1", 4)).toBe(5);
    expect(at("2(x+1)", 3)).toBe(8);
    expect(at("-x^2", 3)).toBe(-9);
    expect(at("2^-x", 1)).toBe(0.5);
    expect(at("2^3^2", 0)).toBe(512);
    expect(at("f(x) = 1/2 x", 4)).toBe(2);
    expect(at("|x - 2|", 0)).toBe(2);
    expect(at("0,5x", 4)).toBe(2);
    expect(at("x²", 3)).toBe(9);
    expect(at("sin(x)^2 + cos(x)^2", 1.3)).toBeCloseTo(1);
    expect(at("sin^2(x)", 1)).toBeCloseTo(Math.sin(1) ** 2);
    expect(at("2 sin x", 1)).toBeCloseTo(2 * Math.sin(1));
    expect(at("sin 2x", 1)).toBeCloseTo(Math.sin(2));
    expect(at("xsin(x)", 1)).toBeCloseTo(Math.sin(1));
    expect(at("pi", 0)).toBe(Math.PI);
    expect(at("7", 0)).toBe(7);
  });
  it("refuses anything else", () => {
    for (const s of [
      "",
      "y =",
      "x +",
      "(x",
      "x)",
      "alert(1)",
      "constructor",
      "x = y",
      "window",
      "a",
      "||",
      "x..2",
      "(".repeat(150),
    ])
      expect(curveOf(s)).toBeNull();
  });
  it("reads letters for numbers that can be changed, only where they are asked for", () => {
    const with_ = (s: string, v: Record<string, number>) => curveOf(s, false, true, v)?.(2);
    expect(with_("ax^2 + bx + c", { a: 3, b: -1, c: 5 })).toBe(15);
    expect(with_("y = mx + c", { m: 2 })).toBe(5);
    expect(with_("a cos(pi x)", { a: 4 })).toBeCloseTo(4);
    expect(with_("abs(x) p", { p: 3 })).toBe(6);
    expect(lettersOf(["bx + a", "ax", "2x", "a +", "pi e"])).toEqual(["a", "b"]);
    expect(curveOf("ax")).toBeNull();
    for (const s of ["alert(1)", "constructor", "window", "x = y"])
      expect(with_(s, {}), s).toBeUndefined();
    const svg = graphSvg({ curves: ["ax"], reach: 10, values: { a: -2 } });
    expect(svg).toContain("a = \u22122");
    expect(svg).toContain('height="532"');
  });
  it("does not join the two halves of a curve that jumps", () => {
    expect(piecesOf(curveOf("1/x")!, 10)).toHaveLength(2);
    expect(piecesOf(curveOf("x^2")!, 10)).toHaveLength(1);
    expect(piecesOf(curveOf("sqrt(x)")!, 10)).toHaveLength(1);
  });
  it("draws what it can read, and nothing typed gets out of its place", () => {
    const svg = graphSvg({ curves: ["x^2", "nonsense<script>", "x"], reach: 10 });
    expect(svg.match(/clip-path=/g)).toHaveLength(2);
    expect(svg).not.toContain("<script");
    expect(svg).toContain("y = x²");
  });
});

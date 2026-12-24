import { describe, expect, it } from "vitest";
import { toTex } from "./formula";

const tex = (s: string) => toTex(s).replace(/\s+/g, " ").trim();

describe("formulas as people type them", () => {
  it("makes fractions of what stands together", () => {
    expect(tex("1/2")).toBe("\\frac{1}{2}");
    expect(tex("2x/3")).toBe("\\frac{2x}{3}");
    expect(tex("(x+1)/(x-1)")).toBe("\\frac{x+1}{x-1}");
    expect(tex("1/2 + 1/3")).toBe("\\frac{1}{2}+\\frac{1}{3}");
    expect(tex("a = b / c")).toBe("a=\\frac{b}{c}");
    expect(tex("x^2/4")).toBe("\\frac{x^{2}}{4}");
  });
  it("knows powers, roots and names", () => {
    expect(tex("x^2 + y^2 = r^2")).toBe("x^{2}+y^{2}=r^{2}");
    expect(tex("x^-1")).toBe("x^{-1}");
    expect(tex("x^(n+1)")).toBe("x^{n+1}");
    expect(tex("sqrt(x+1)")).toBe("\\sqrt{x+1}");
    expect(tex("root(3)(8)")).toBe("\\sqrt[3]{8}");
    expect(tex("2 pi r")).toBe("2\\pi r");
    expect(tex("a <= b != c")).toBe("a\\le b\\ne c");
    expect(tex("speed = 5")).toBe("\\text{speed}=5");
    expect(tex("sum_(i=1)^n i")).toBe("\\sum _{i=1}^{n}i");
  });
  it("leaves TeX alone", () => expect(toTex("\\frac{a}{b}")).toBe("\\frac{a}{b}"));
  it("never loses its way in half a formula", () => {
    for (const s of [
      "",
      "/",
      "1/",
      "^",
      "x^",
      "(",
      "((",
      ")",
      "sqrt",
      "sqrt(",
      "a/(b",
      "{",
      "}",
      "_",
      "%#&$~",
    ])
      expect(typeof toTex(s)).toBe("string");
    expect(tex("1/")).toBe("\\frac{1}{\\square}");
    expect(tex("(a")).toBe("(a");
  });
  it("gives up on brackets without an end", () =>
    expect(typeof toTex("(".repeat(5000))).toBe("string"));
});

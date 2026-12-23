import { describe, expect, it } from "vitest";
import { PAIRS, classLetters, initialsOf, pairFor } from "./person-colour";

describe("person colours and initials", () => {
  it("gives the same id the same pair, inside the range", () => {
    for (const id of ["a", "user-1", "WHaX2e6PPbDN3tKAZTz42dS530JPDtAA"]) {
      expect(pairFor(id)).toBe(pairFor(id));
      expect(pairFor(id)).toBeGreaterThanOrEqual(0);
      expect(pairFor(id)).toBeLessThan(PAIRS);
    }
  });
  it("shortens a class to its first letters, never to initials", () => {
    expect(classLetters("Algebra II")).toBe("Alg");
    expect(classLetters("  physics 101")).toBe("Phy");
    expect(classLetters("7B")).toBe("7b");
    expect(classLetters("Year 10 Maths")).toBe("10M");
    expect(classLetters("Year 9 science")).toBe("9S");
    expect(classLetters("Grade 5")).toBe("G5");
    expect(classLetters("Year 7B")).toBe("Y7");
    expect(classLetters("Class of 2027")).toBe("Cla");
    expect(classLetters("")).toBe("?");
  });
  it("makes initials from first and last words", () => {
    expect(initialsOf("Grace Adeyemi")).toBe("GA");
    expect(initialsOf("  ohinoyi ")).toBe("O");
    expect(initialsOf("Ana Maria de Souza")).toBe("AS");
    expect(initialsOf("")).toBe("?");
  });
});

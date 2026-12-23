import { describe, expect, it } from "vitest";
import { PAIRS, initialsOf, pairFor } from "./person-colour";

describe("person colours and initials", () => {
  it("gives the same id the same pair, inside the range", () => {
    for (const id of ["a", "user-1", "WHaX2e6PPbDN3tKAZTz42dS530JPDtAA"]) {
      expect(pairFor(id)).toBe(pairFor(id));
      expect(pairFor(id)).toBeGreaterThanOrEqual(0);
      expect(pairFor(id)).toBeLessThan(PAIRS);
    }
  });
  it("makes initials from first and last words", () => {
    expect(initialsOf("Grace Adeyemi")).toBe("GA");
    expect(initialsOf("  ohinoyi ")).toBe("O");
    expect(initialsOf("Ana Maria de Souza")).toBe("AS");
    expect(initialsOf("")).toBe("?");
  });
});

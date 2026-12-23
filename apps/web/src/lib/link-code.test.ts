import { describe, expect, it } from "vitest";
import { codeIn } from "./link-code";

describe("the code in a link", () => {
  it("survives what gets stuck to the end of a link", () => {
    for (const end of ["", ".", ")", "%20", "?fbclid=1", "&utm=1", ").", "\u2026"])
      expect(codeIn(`#ab-c_.d9${end}`), end).toBe("ab-c_.d9");
    expect(codeIn("")).toBe("");
  });
});

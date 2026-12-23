import { describe, expect, it } from "vitest";
import { splitAddresses } from "./addresses";

describe("splitAddresses", () => {
  it("reads lists the way people paste them", () => {
    const two = ["anna@example.org", "bo@example.org"];
    for (const text of [
      "anna@example.org\nbo@example.org\n",
      "anna@example.org, bo@example.org.",
      "Anna Lee <anna@example.org>, bo@example.org",
      '"Lee, Anna" <anna@example.org>; Bo <bo@example.org>',
      "<anna@example.org> (bo@example.org)",
    ]) {
      expect(splitAddresses(text), text).toEqual(two);
    }
  });
  it("keeps what is not an address, to be named", () => {
    expect(splitAddresses("anna@example.org\nnot-an-address")).toContain("not-an-address");
    expect(splitAddresses(" , ;\n")).toEqual([]);
  });
  it("stays quick with a long hostile text", () => {
    const start = Date.now();
    splitAddresses("a ".repeat(10_000));
    splitAddresses('"'.repeat(20_000));
    splitAddresses("<".repeat(20_000));
    splitAddresses("<a@".repeat(7_000));
    expect(Date.now() - start).toBeLessThan(1500);
  });
});

import { describe, expect, it } from "vitest";
import { linkify } from "./linkify";

describe("linkify", () => {
  it("finds links and leaves the sentence's punctuation out", () => {
    expect(linkify("See https://example.org/a?b=1. Thanks (https://x.org/y)")).toEqual([
      { text: "See " },
      { text: "https://example.org/a?b=1", href: "https://example.org/a?b=1" },
      { text: ". Thanks (" },
      { text: "https://x.org/y", href: "https://x.org/y" },
      { text: ")" },
    ]);
  });
  it("never links other schemes", () => {
    for (const t of ["javascript:alert(1)", "data:text/html,x", "www.example.org", "http://"]) {
      expect(linkify(t).some((p) => p.href)).toBe(false);
    }
  });
  it("returns plain text whole, and nothing for nothing", () => {
    expect(linkify("hello")).toEqual([{ text: "hello" }]);
    expect(linkify("")).toEqual([]);
  });
});

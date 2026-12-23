import { describe, expect, it } from "vitest";
import { safeNext } from "./safe-next";

describe("safeNext", () => {
  it("keeps same-site paths", () => expect(safeNext("/settings")).toBe("/settings"));
  it.each([
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "/\t/evil.example",
    "",
    null,
  ])("rejects %s", (value) => expect(safeNext(value)).toBe("/home"));
});

import { describe, expect, it } from "vitest";
import { withoutZero } from "./clean";

describe("withoutZero", () => {
  it("drops the zero character at any depth", () => {
    expect(
      withoutZero({ where: { OR: [{ id: "a\0b" }, { id: "c" }] }, data: { name: "\0" } }),
    ).toEqual({ where: { OR: [{ id: "ab" }, { id: "c" }] }, data: { name: "" } });
  });

  it("gives back the very same object when there is nothing to drop", () => {
    const args = { where: { id: "a" }, data: { at: new Date(), n: null, file: new Uint8Array(3) } };
    expect(withoutZero(args)).toBe(args);
  });

  it("leaves dates and files alone", () => {
    const at = new Date();
    const file = new Uint8Array([0, 1]);
    const out = withoutZero({ at, file, name: "x\0" });
    expect(out.at).toBe(at);
    expect(out.file).toBe(file);
  });
});

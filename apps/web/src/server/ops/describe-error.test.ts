import { describe, expect, it } from "vitest";
import { describeError } from "./describe-error";

describe("describeError", () => {
  it("keeps the class, the code and the digest", () => {
    const e = Object.assign(new TypeError("someone@example.com is wrong"), {
      code: "P2002",
      digest: "123456",
    });
    expect(describeError(e)).toEqual({ name: "TypeError P2002", digest: "123456" });
  });

  it("never keeps text that could be personal", () => {
    const odd = { name: "Dana wrote: hello there", code: "a b", digest: "x y" };
    expect(describeError(odd)).toEqual({ name: "Error", digest: null });
    expect(describeError("Dana's password")).toEqual({ name: "Error", digest: null });
  });
});

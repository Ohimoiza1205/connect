import { describe, expect, it } from "vitest";
import { mayContact, pairKey } from "./rules";

const base = {
  self: false,
  blockedEitherWay: false,
  otherActive: true,
  shareClass: false,
  bothAdults: false,
};

describe("mayContact", () => {
  it("lets classmates and adults reach each other", () => {
    expect(mayContact({ ...base, shareClass: true }).ok).toBe(true);
    expect(mayContact({ ...base, bothAdults: true }).ok).toBe(true);
  });
  it("keeps minors reachable only through classes", () => {
    expect(mayContact(base)).toEqual({
      ok: false,
      reason: "You can message people from your classes.",
    });
  });
  it("blocks win over everything", () => {
    expect(mayContact({ ...base, shareClass: true, blockedEitherWay: true }).ok).toBe(false);
    expect(mayContact({ ...base, shareClass: true, otherActive: false }).ok).toBe(false);
    expect(mayContact({ ...base, bothAdults: true, self: true }).ok).toBe(false);
  });
});

describe("pairKey", () => {
  it("is the same in both directions", () => {
    expect(pairKey("b", "a")).toBe(pairKey("a", "b"));
  });
});

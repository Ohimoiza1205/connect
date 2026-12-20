import { describe, expect, it } from "vitest";
import { seal, unseal } from "./seal";

describe("seal", () => {
  it("round-trips and never stores the plain text", () => {
    const sealed = seal("JBSWY3DPEHPK3PXP", "server-secret", "totp");
    expect(sealed).not.toContain("JBSWY3DPEHPK3PXP");
    expect(unseal(sealed, "server-secret", "totp")).toBe("JBSWY3DPEHPK3PXP");
  });

  it("fails with the wrong secret, purpose or a changed value", () => {
    const sealed = seal("hello", "server-secret", "totp");
    expect(() => unseal(sealed, "other-secret", "totp")).toThrow();
    expect(() => unseal(sealed, "server-secret", "other")).toThrow();
    expect(() => unseal(sealed.slice(0, -2) + "AA", "server-secret", "totp")).toThrow();
  });
});

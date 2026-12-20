import { describe, expect, it } from "vitest";
import {
  base32Decode,
  base32Encode,
  codeForStep,
  newTotpSecret,
  otpauthUri,
  stepAt,
  totpCode,
  verifyTotp,
} from "./totp";

// RFC 6238 appendix B: the SHA-1 secret is the ASCII string "12345678901234567890".
const rfcSecret = Buffer.from("12345678901234567890");
const rfcBase32 = base32Encode(rfcSecret);

describe("TOTP", () => {
  it.each([
    [59, "94287082"],
    [1111111109, "07081804"],
    [1111111111, "14050471"],
    [1234567890, "89005924"],
    [2000000000, "69279037"],
  ])("matches the RFC 6238 vector at %i seconds", (seconds, expected) => {
    expect(codeForStep(rfcSecret, stepAt(seconds * 1000), 8)).toBe(expected);
  });

  it("round-trips base32", () => {
    expect(base32Decode(rfcBase32).toString()).toBe("12345678901234567890");
    expect(rfcBase32).toBe("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
  });

  it("makes 32-character secrets", () => {
    expect(newTotpSecret()).toMatch(/^[A-Z2-7]{32}$/);
  });

  it("accepts the current code and one step of drift, and nothing older", () => {
    const time = 1_800_000_000_000;
    const now = stepAt(time);
    expect(verifyTotp(rfcBase32, totpCode(rfcBase32, time), { time })).toBe(now);
    expect(verifyTotp(rfcBase32, totpCode(rfcBase32, time - 30_000), { time })).toBe(now - 1);
    expect(verifyTotp(rfcBase32, totpCode(rfcBase32, time + 30_000), { time })).toBe(now + 1);
    expect(verifyTotp(rfcBase32, totpCode(rfcBase32, time - 60_000), { time })).toBeNull();
  });

  it("refuses a code that was already used", () => {
    const time = 1_800_000_000_000;
    const code = totpCode(rfcBase32, time);
    expect(verifyTotp(rfcBase32, code, { time, lastUsedStep: stepAt(time) })).toBeNull();
  });

  it("refuses malformed codes", () => {
    expect(verifyTotp(rfcBase32, "12345")).toBeNull();
    expect(verifyTotp(rfcBase32, "abcdef")).toBeNull();
  });

  it("builds an otpauth link", () => {
    expect(otpauthUri("ABC", "a@b.c")).toBe(
      "otpauth://totp/Connect%20Admin%3Aa%40b.c?secret=ABC&issuer=Connect%20Admin&algorithm=SHA1&digits=6&period=30",
    );
  });
});

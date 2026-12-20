import { describe, expect, it } from "vitest";
import { mayResend } from "./otp-throttle";

const now = new Date("2026-12-20T12:00:00Z");
const ago = (s: number) => new Date(now.getTime() - s * 1000);

describe("sign-in code resend limits (SEC-07)", () => {
  it("allows the first code", () => expect(mayResend([], now)).toBe(true));
  it("blocks a resend within 30 seconds", () => expect(mayResend([ago(10)], now)).toBe(false));
  it("allows a resend after 30 seconds", () => expect(mayResend([ago(31)], now)).toBe(true));
  it("blocks the sixth code within an hour", () =>
    expect(mayResend([ago(3000), ago(2500), ago(2000), ago(1500), ago(1000)], now)).toBe(false));
  it("forgets codes older than an hour", () =>
    expect(mayResend([ago(4000), ago(3900), ago(3800), ago(3700), ago(3650)], now)).toBe(true));
});

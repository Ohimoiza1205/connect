import { describe, expect, it } from "vitest";
import { buildCsp } from "./csp";

describe("content security policy", () => {
  const csp = buildCsp("abc123", false);
  it("allows scripts only with the nonce, never inline or eval in production", () => {
    const scripts = csp.split("; ").find((d) => d.startsWith("script-src")) ?? "";
    expect(scripts).toContain("'nonce-abc123'");
    expect(scripts).not.toContain("unsafe-inline");
    expect(scripts).not.toContain("unsafe-eval");
  });
  it("blocks framing and plugins", () => {
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
  });
  it("allows eval only in development", () =>
    expect(buildCsp("n", true)).toContain("'unsafe-eval'"));
});

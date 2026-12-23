import { describe, expect, it } from "vitest";
import { buildCsp, mediaOrigins } from "./csp";

describe("content security policy", () => {
  const csp = buildCsp("abc123", false);
  it("allows scripts only with the nonce, never inline or eval in production", () => {
    const scripts = csp.split("; ").find((d) => d.startsWith("script-src")) ?? "";
    expect(scripts).toContain("'nonce-abc123'");
    expect(scripts).not.toContain("unsafe-inline");
    expect(scripts).not.toContain("'unsafe-eval'");
    // WebAssembly for background effects only (D-026); JavaScript eval stays blocked.
    expect(scripts).toContain("'wasm-unsafe-eval'");
  });
  it("blocks framing and plugins", () => {
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
  });
  it("moves every request to https, except on a server that has none", () => {
    const upgrades = (url?: string) =>
      buildCsp("n", false, undefined, undefined, url).includes("upgrade-insecure-requests");
    expect(upgrades("https://connect.example.com")).toBe(true);
    expect(upgrades()).toBe(true);
    expect(upgrades("http://localhost:3100")).toBe(false);
  });
  it("allows eval only in development", () =>
    expect(buildCsp("n", true)).toContain("'unsafe-eval'"));
});

describe("media server origins", () => {
  it("adds the LiveKit server to connect-src", () => {
    expect(buildCsp("n", false, "wss://media.example.com")).toContain(
      "connect-src 'self' wss://media.example.com https://media.example.com",
    );
    expect(mediaOrigins("ws://localhost:7880")).toBe(" ws://localhost:7880 http://localhost:7880");
  });
  it("adds the whiteboard sync server too", () => {
    expect(buildCsp("n", false, "wss://media.example.com", "wss://boards.example.com")).toContain(
      "connect-src 'self' wss://media.example.com https://media.example.com wss://boards.example.com https://boards.example.com",
    );
  });
  it("ignores missing or odd values", () => {
    expect(mediaOrigins(undefined)).toBe("");
    expect(mediaOrigins("javascript:alert(1)")).toBe("");
    expect(mediaOrigins("not a url")).toBe("");
  });
});

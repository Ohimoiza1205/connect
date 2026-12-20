import { describe, expect, it } from "vitest";
import { adminIpAllowed } from "./admin-ip";

describe("admin IP allowlist", () => {
  it("matches exact addresses and IPv4 prefixes", () => {
    const list = "198.51.100.7, 203.0.113.";
    expect(adminIpAllowed("198.51.100.7", list)).toBe(true);
    expect(adminIpAllowed("203.0.113.42", list)).toBe(true);
    expect(adminIpAllowed("::ffff:203.0.113.9", list)).toBe(true);
    expect(adminIpAllowed("198.51.100.8", list)).toBe(false);
    expect(adminIpAllowed(null, list)).toBe(false);
  });
});

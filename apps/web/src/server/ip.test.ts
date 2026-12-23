import { describe, expect, it } from "vitest";
import { clientIp, limitNetwork, truncateIp } from "./ip";

describe("IP truncation (PRIV-12)", () => {
  it("drops the last part of IPv4", () => expect(truncateIp("203.0.113.57")).toBe("203.0.113.0"));
  it("handles IPv4 mapped in IPv6", () => expect(truncateIp("::ffff:10.1.2.3")).toBe("10.1.2.0"));
  it("keeps a /48 of IPv6", () =>
    expect(truncateIp("2001:db8:abcd:12:1:2:3:4")).toBe("2001:db8:abcd::"));
  it("returns null for empty or unknown input", () => {
    expect(truncateIp(undefined)).toBeNull();
    expect(truncateIp("not-an-ip")).toBeNull();
  });
  it("counts a whole IPv6 connection as one network", () => {
    expect(limitNetwork("2001:db8:1:2:aaaa::1")).toBe("2001:db8:1:2");
    expect(limitNetwork("2001:0DB8:1:2:ffff:1:2:3")).toBe("2001:db8:1:2");
    expect(limitNetwork("2001:db8::1")).toBe("2001:db8:0:0");
    expect(limitNetwork("::1")).toBe("0:0:0:0");
    expect(limitNetwork("203.0.113.7")).toBe("203.0.113.7");
    expect(limitNetwork("::ffff:203.0.113.7")).toBe("203.0.113.7");
  });
  it("trusts only the address our own proxy wrote, not what the visitor typed", () => {
    const spoofed = new Headers({ "x-forwarded-for": "203.0.113.9, 198.51.100.7" });
    expect(clientIp(spoofed, 1)).toBe("198.51.100.7");
    const two = new Headers({ "x-forwarded-for": "203.0.113.9, 198.51.100.7, 10.0.0.1" });
    expect(clientIp(two, 2)).toBe("198.51.100.7");
    expect(clientIp(new Headers({ "x-forwarded-for": "198.51.100.7" }), 3)).toBe("198.51.100.7");
    expect(clientIp(new Headers())).toBeNull();
  });
});

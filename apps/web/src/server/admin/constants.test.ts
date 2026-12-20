import { describe, expect, it } from "vitest";
import { staffSessionLive } from "./constants";

describe("staff session lifetime", () => {
  const now = new Date("2026-12-20T12:00:00Z");
  const later = (min: number) => new Date(now.getTime() + min * 60_000);

  it("is live while used within 30 minutes and before the 8-hour limit", () => {
    expect(staffSessionLive({ expiresAt: later(60), lastSeenAt: later(-29) }, now)).toBe(true);
  });

  it("ends after 30 idle minutes", () => {
    expect(staffSessionLive({ expiresAt: later(60), lastSeenAt: later(-30) }, now)).toBe(false);
  });

  it("ends at the absolute limit even when active", () => {
    expect(staffSessionLive({ expiresAt: now, lastSeenAt: now }, now)).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import { bucket, FLAG_KEY, flagOn } from "./flags";

describe("feature flags", () => {
  it("is off when disabled or missing, whatever the targeting", () => {
    expect(flagOn("a", null, "u1")).toBe(false);
    expect(flagOn("a", { enabled: false, percentage: 100, userIds: ["u1"] }, "u1")).toBe(false);
  });

  it("is on for everyone at 100 percent", () => {
    expect(flagOn("a", { enabled: true, percentage: 100, userIds: [] }, null)).toBe(true);
  });

  it("is on for listed people at 0 percent", () => {
    const rule = { enabled: true, percentage: 0, userIds: ["u1"] };
    expect(flagOn("a", rule, "u1")).toBe(true);
    expect(flagOn("a", rule, "u2")).toBe(false);
  });

  it("rolls out to roughly the right share, the same way every time", () => {
    const rule = { enabled: true, percentage: 30, userIds: [] };
    const ids = Array.from({ length: 2000 }, (_, i) => `user-${i}`);
    const on = ids.filter((id) => flagOn("meet.beta", rule, id)).length;
    expect(on / ids.length).toBeGreaterThan(0.25);
    expect(on / ids.length).toBeLessThan(0.35);
    expect(bucket("meet.beta", "user-1")).toBe(bucket("meet.beta", "user-1"));
  });

  it("validates keys", () => {
    expect(FLAG_KEY.test("meet.beta")).toBe(true);
    expect(FLAG_KEY.test("whiteboard_pdf-import")).toBe(true);
    expect(FLAG_KEY.test("Meet Beta")).toBe(false);
    expect(FLAG_KEY.test("a..b")).toBe(false);
  });
});

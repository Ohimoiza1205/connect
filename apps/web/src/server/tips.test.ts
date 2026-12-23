import { describe, expect, it } from "vitest";
import { isTipId, pickTip, TIPS } from "./tips";

describe("tips", () => {
  it("shows home tips in order, skipping closed ones", () => {
    expect(pickTip("home", new Set(), false)?.id).toBe("home-join-by-code");
    expect(pickTip("home", new Set(["home-join-by-code"]), false)?.id).toBe(
      "home-schedule-invites",
    );
  });
  it("shows nothing when tips are off or all are closed", () => {
    expect(pickTip("home", new Set(), true)).toBeNull();
    expect(pickTip("home", new Set(), false, new Set(["home-join-by-code"]))?.id).toBe(
      "home-schedule-invites",
    );
    const all = new Set(TIPS.map((t) => t.id));
    expect(pickTip("home", all, false)).toBeNull();
  });
  it("never advertises paid plans", () => {
    for (const t of TIPS)
      expect(`${t.title} ${t.body}`).not.toMatch(/upgrade|pro plan|premium|pay/i);
  });
  it("has unique ids and validates them", () => {
    expect(new Set(TIPS.map((t) => t.id)).size).toBe(TIPS.length);
    expect(isTipId("call-raise-hand")).toBe(true);
    expect(isTipId("nope")).toBe(false);
  });
  it("contains no em dashes", () => {
    for (const t of TIPS) expect(`${t.title}${t.body}`).not.toContain("\u2014");
  });
});

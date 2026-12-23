import { describe, expect, it } from "vitest";
import { ageFromMonthYear, ageOn, ageOutcome, parseDateOnly, restingStatus } from "./age";

const today = { y: 2026, m: 12, d: 20 };

describe("age rules (D-012)", () => {
  it("counts whole years, not yet a birthday this year", () => {
    expect(ageOn({ y: 2013, m: 12, d: 21 }, today)).toBe(12);
    expect(ageOn({ y: 2013, m: 12, d: 20 }, today)).toBe(13);
  });

  it.each([
    [11, "too_young"],
    [12, "needs_guardian"],
    [13, "ok"],
    [40, "ok"],
  ] as const)("age %i means %s", (age, outcome) => expect(ageOutcome(age)).toBe(outcome));

  it("rejects impossible or malformed dates", () => {
    expect(parseDateOnly("2014-02-30")).toBeNull();
    expect(parseDateOnly("14-2-3")).toBeNull();
    expect(parseDateOnly("2014-02-28")).toEqual({ y: 2014, m: 2, d: 28 });
  });

  it("never overstates age from month and year", () => {
    // Born December 2014: on 20 December 2026 they may still be 11.
    expect(ageFromMonthYear({ y: 2014, m: 12 }, { y: 2026, m: 12 })).toBe(11);
    expect(ageFromMonthYear({ y: 2014, m: 11 }, { y: 2026, m: 12 })).toBe(12);
    expect(ageFromMonthYear({ y: 2014, m: 12 }, { y: 2027, m: 1 })).toBe(12);
  });
});

describe("restingStatus", () => {
  const now = new Date("2026-12-20T12:00:00Z");
  const child = { birthDate: new Date("2014-06-01"), onboardedAt: now, approvedByGuardian: false };

  it("never turns a pause into a parent's approval", () => {
    expect(restingStatus(child, now)).toBe("pending_guardian");
    expect(restingStatus({ ...child, approvedByGuardian: true }, now)).toBe("active");
  });

  it("keeps a child out whose parent took back permission", () => {
    const back = { ...child, approvedByGuardian: true, guardianWithdrawnAt: now };
    expect(restingStatus(back, now)).toBe("pending_guardian");
    expect(restingStatus({ ...back, birthDate: new Date("2010-01-01") }, now)).toBe(
      "pending_guardian",
    );
  });

  it("returns everyone else to active", () => {
    expect(restingStatus({ ...child, birthDate: new Date("1990-01-01") }, now)).toBe("active");
    expect(restingStatus({ ...child, birthDate: null, onboardedAt: null }, now)).toBe("active");
  });
});

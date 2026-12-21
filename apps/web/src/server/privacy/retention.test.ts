import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("../db", () => ({ db: () => ({}) }));
const { cutoff, meetingExpired } = await import("./retention");

const now = new Date("2026-12-21T00:00:00Z");
const longAgo = new Date("2025-06-01T00:00:00Z");
const recent = new Date("2026-11-01T00:00:00Z");

describe("retention", () => {
  it("computes cut-off dates", () => {
    expect(cutoff(now, 2).toISOString()).toBe("2026-12-19T00:00:00.000Z");
  });

  it("deletes ended or cancelled meetings a year after their last change", () => {
    const base = { recurrence: "none", startsAt: longAgo, isClass: false };
    expect(meetingExpired({ ...base, status: "ended", updatedAt: longAgo }, now)).toBe(true);
    expect(meetingExpired({ ...base, status: "cancelled", updatedAt: recent }, now)).toBe(false);
  });

  it("keeps future meetings and class meetings", () => {
    const future = new Date("2027-02-01T00:00:00Z");
    expect(
      meetingExpired(
        {
          status: "scheduled",
          recurrence: "none",
          startsAt: future,
          updatedAt: longAgo,
          isClass: false,
        },
        now,
      ),
    ).toBe(false);
    expect(
      meetingExpired(
        { status: "ended", recurrence: "none", startsAt: null, updatedAt: longAgo, isClass: true },
        now,
      ),
    ).toBe(false);
  });

  it("deletes repeating meetings nobody has touched for a year", () => {
    expect(
      meetingExpired(
        {
          status: "scheduled",
          recurrence: "weekly",
          startsAt: longAgo,
          updatedAt: longAgo,
          isClass: false,
        },
        now,
      ),
    ).toBe(true);
  });
});

import { describe, expect, it } from "vitest";
import { mayReadDay, notesDay, planDay, readableDays } from "./notebook-rules";

const daily = {
  startsAt: new Date("2026-12-01T14:00:00Z"), // 9:00 in New York
  durationMin: 30,
  recurrence: "daily",
  timeZone: "America/New_York",
};

describe("notesDay", () => {
  it("keeps a one-off meeting on its day, before and after", () => {
    const once = { ...daily, recurrence: "none" };
    expect(notesDay(once, new Date("2026-11-20T10:00:00Z"))).toBe("2026-12-01");
    expect(notesDay(once, new Date("2026-12-09T10:00:00Z"))).toBe("2026-12-01");
  });
  it("stays with the last time a repeating meeting met, even when it runs over", () => {
    expect(notesDay(daily, new Date("2026-12-10T14:55:00Z"))).toBe("2026-12-10");
    expect(notesDay(daily, new Date("2026-12-10T22:00:00Z"))).toBe("2026-12-10");
  });
  it("turns to the next one in the evening and just before it starts", () => {
    expect(notesDay(daily, new Date("2026-12-11T03:00:00Z"))).toBe("2026-12-11");
    expect(notesDay(daily, new Date("2026-12-11T13:30:00Z"))).toBe("2026-12-11");
  });
  it("uses today for a meeting with no set time, in the meeting's own zone", () => {
    const open = { ...daily, startsAt: null, recurrence: "none" };
    expect(notesDay(open, new Date("2026-12-11T03:00:00Z"))).toBe("2026-12-10");
    // Half past midnight in New York: still the evening it began.
    expect(notesDay(open, new Date("2026-12-11T05:30:00Z"))).toBe("2026-12-10");
    expect(notesDay(open, new Date("2026-12-11T15:00:00Z"))).toBe("2026-12-11");
  });
});

describe("planDay", () => {
  it("plans the next meeting once this one is over", () => {
    expect(planDay(daily, new Date("2026-12-10T14:10:00Z"))).toBe("2026-12-10");
    expect(planDay(daily, new Date("2026-12-10T15:00:00Z"))).toBe("2026-12-11");
  });
});

describe("readableDays", () => {
  const nobody = { isHost: false, memberSince: null, there: [] };
  const d = (s: string) => new Date(`${s}T15:00:00Z`);
  const reads = (who: Parameters<typeof readableDays>[0], day: string) => {
    const r = readableDays(who, "UTC");
    return r !== null && mayReadDay(r, day);
  };
  it("gives nothing to someone with no place in the meeting", () => {
    expect(readableDays(nobody, "UTC")).toBeNull();
  });
  it("starts for a member on the day they joined", () => {
    const m = { ...nobody, memberSince: d("2026-10-05") };
    expect(reads(m, "2026-10-04")).toBe(false);
    expect(reads(m, "2026-10-05")).toBe(true);
    expect(reads(m, "2026-12-01")).toBe(true);
  });
  it("keeps someone who came now and then to those days only", () => {
    const m = { ...nobody, there: ["2026-10-05", "2026-10-19"] };
    expect(reads(m, "2026-10-05")).toBe(true);
    expect(reads(m, "2026-10-12")).toBe(false);
    expect(reads(m, "2026-10-19")).toBe(true);
  });
});

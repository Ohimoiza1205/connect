import { describe, expect, it } from "vitest";
import { changedFrom, nextOf, occurrenceOn, occurrencesOf, plainStart, sameSeries } from "./series";
import { firstDayOf } from "./time";

const weekly = {
  // Mondays at 10:00 in London.
  startsAt: new Date("2026-12-07T10:00:00Z"),
  durationMin: 30,
  recurrence: "weekly",
  timeZone: "Europe/London",
};
const at = (s: string) => new Date(s);
const moved = {
  ...weekly,
  changes: [
    { day: "2026-12-21", startsAt: at("2026-12-22T14:00:00Z"), durationMin: 60 },
    { day: "2026-12-28", startsAt: null, durationMin: null },
  ],
};

describe("dates of a repeating meeting", () => {
  it("moves one date and leaves one out", () => {
    const days = occurrencesOf(moved, at("2026-12-01T00:00:00Z"), at("2027-01-06T00:00:00Z"));
    expect(days.map((o) => o.start.toISOString())).toEqual([
      "2026-12-07T10:00:00.000Z",
      "2026-12-14T10:00:00.000Z",
      "2026-12-22T14:00:00.000Z",
      "2027-01-04T10:00:00.000Z",
    ]);
    expect(days[2]).toMatchObject({ day: "2026-12-21", durationMin: 60, moved: true });
  });
  it("finds what comes next, over a date that is left out", () => {
    expect(nextOf(moved, at("2026-12-21T10:10:00Z"))?.day).toBe("2026-12-21");
    expect(nextOf(moved, at("2026-12-22T14:59:00Z"))?.day).toBe("2026-12-21");
    expect(nextOf(moved, at("2026-12-22T15:01:00Z"))?.start).toEqual(at("2027-01-04T10:00:00Z"));
  });
  it("finds the next date also when a long run is left out", () => {
    const changes = Array.from({ length: 12 }, (_, i) => ({
      day: new Date(Date.UTC(2026, 11, 7 + i * 7)).toISOString().slice(0, 10),
      startsAt: null,
      durationMin: null,
    }));
    expect(nextOf({ ...weekly, changes }, at("2026-12-07T09:00:00Z"))?.day).toBe("2027-03-01");
  });
  it("keeps days that the repeat has no more", () => {
    const later = {
      ...weekly,
      startsAt: at("2026-12-22T10:00:00Z"),
      changes: [{ day: "2026-12-07", startsAt: at("2026-12-07T10:00:00Z"), durationMin: 30 }],
    };
    const days = occurrencesOf(later, at("2026-12-01T00:00:00Z"), at("2026-12-24T00:00:00Z"));
    expect(days.map((o) => o.day)).toEqual(["2026-12-07", "2026-12-22"]);
  });
  it("knows a day of the repeat from any other", () => {
    expect(plainStart(moved, "2026-12-21")).toEqual(at("2026-12-21T10:00:00Z"));
    expect(plainStart(moved, "2026-12-22")).toBeNull();
    expect(plainStart(moved, "2026-11-30")).toBeNull();
    expect(plainStart(moved, "nonsense")).toBeNull();
    expect(occurrenceOn(moved, "2026-12-28")).toBeNull();
    expect(occurrenceOn(moved, "2026-12-21")?.start).toEqual(at("2026-12-22T14:00:00Z"));
  });
  it("a one-off meeting has no single dates to change", () => {
    const once = { ...weekly, recurrence: "none" };
    expect(nextOf(once, at("2026-12-01T00:00:00Z"))?.start).toEqual(weekly.startsAt);
    expect(nextOf(once, at("2026-12-08T00:00:00Z"))).toBeNull();
    expect(plainStart(once, "2026-12-07")).toBeNull();
  });
  it("the next date and the first one stand for the same meeting", () => {
    const now = at("2027-01-02T00:00:00Z");
    const same = (startsAt: string) =>
      sameSeries(weekly, { ...weekly, startsAt: at(startsAt) }, now);
    expect(same("2027-01-04T10:00:00Z")).toBe(true);
    expect(same("2027-01-05T10:00:00Z")).toBe(false);
    expect(same("2027-01-04T11:00:00Z")).toBe(false);
    // A later Monday is a later start, not the same meeting.
    expect(same("2027-01-11T10:00:00Z")).toBe(false);
  });
  it("is changed from the next date that takes place, where the repeat has it", () => {
    expect(changedFrom(moved, at("2026-12-20T00:00:00Z"))).toEqual(at("2026-12-21T10:00:00Z"));
    expect(changedFrom(moved, at("2026-12-23T00:00:00Z"))).toEqual(at("2027-01-04T10:00:00Z"));
  });
  it("takes one moment in two zones for the same time", () => {
    const once = { ...weekly, recurrence: "none" };
    expect(sameSeries(once, { ...once, timeZone: "Europe/Paris" })).toBe(true);
    expect(sameSeries(once, { ...once, durationMin: 45 })).toBe(false);
  });
  it("keeps the dates of a meeting that repeats no more", () => {
    const once = {
      ...weekly,
      recurrence: "none",
      startsAt: at("2026-12-22T10:00:00Z"),
      changes: [{ day: "2026-12-07", startsAt: at("2026-12-07T10:00:00Z"), durationMin: 30 }],
    };
    const days = occurrencesOf(once, at("2026-12-01T00:00:00Z"), at("2026-12-24T00:00:00Z"));
    expect(days.map((o) => o.day)).toEqual(["2026-12-07", "2026-12-22"]);
    expect(nextOf(once, at("2026-12-20T00:00:00Z"))?.start).toEqual(once.startsAt);
  });
  it("does not begin a weekday meeting on a Saturday", () => {
    const work = { ...weekly, recurrence: "weekdays", startsAt: at("2026-12-26T10:00:00Z") };
    expect(nextOf(work, at("2026-12-20T00:00:00Z"))?.day).toBe("2026-12-28");
    expect(firstDayOf("weekdays", "2026-12-26")).toBe("2026-12-28");
    expect(firstDayOf("daily", "2026-12-26")).toBe("2026-12-26");
  });
});

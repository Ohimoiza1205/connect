import { describe, expect, it } from "vitest";
import { utcToZoned, zonedToUtc } from "@/server/meetings/time";
import { freeTimes, readHours, type BookingRules } from "./booking";

const clock = { toUtc: zonedToUtc, dateIn: (d: Date, z: string) => utcToZoned(d, z).date };
const rules: BookingRules = {
  hours: { MO: ["09:00", "11:00"] },
  durationMin: 30,
  breakMin: 0,
  noticeHours: 1,
  daysAhead: 7,
  timeZone: "America/Chicago",
};
// Monday, January 4, 2027, 9:10 in Chicago.
const now = new Date("2027-01-04T15:10:00Z");
const show = (d: Date[]) => d.map((x) => x.toISOString().slice(5, 16));

describe("freeTimes", () => {
  it("offers whole meetings inside the hours, after the notice", () => {
    expect(show(freeTimes(rules, [], now, clock))).toEqual([
      "01-04T16:30",
      "01-11T15:00",
      "01-11T15:30",
      "01-11T16:00",
      "01-11T16:30",
    ]);
  });

  it("keeps clear of other meetings, with the break around them", () => {
    const busy = [
      { start: new Date("2027-01-11T15:30:00Z"), end: new Date("2027-01-11T16:00:00Z") },
    ];
    expect(show(freeTimes({ ...rules, noticeHours: 24 }, busy, now, clock))).toEqual([
      "01-11T15:00",
      "01-11T16:00",
      "01-11T16:30",
    ]);
    expect(show(freeTimes({ ...rules, noticeHours: 24, breakMin: 10 }, busy, now, clock))).toEqual([
      "01-11T16:30",
    ]);
  });

  it("offers a moment once when the clocks change", () => {
    const spring = freeTimes(
      { ...rules, hours: { SU: ["01:00", "04:00"] }, noticeHours: 1 },
      [],
      new Date("2027-03-12T12:00:00Z"),
      clock,
    );
    expect(new Set(spring.map(Number)).size).toBe(spring.length);
  });
});

describe("readHours", () => {
  it("closes days that make no sense", () => {
    expect(
      readHours({ MO: ["09:00", "17:00"], TU: ["17:00", "09:00"], WE: ["9", "10:00"], XX: 1 }),
    ).toEqual({ MO: ["09:00", "17:00"] });
    expect(readHours(null)).toEqual({});
  });
});

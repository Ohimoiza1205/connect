import { describe, expect, it } from "vitest";
import {
  currentOrNextStart,
  occurrencesBetween,
  offsetMinutes,
  utcToZoned,
  zonedToUtc,
} from "./time";

const CHI = "America/Chicago";

describe("zonedToUtc", () => {
  it("converts winter and summer Chicago times", () => {
    expect(zonedToUtc("2026-12-28", "13:30", CHI)?.toISOString()).toBe("2026-12-28T19:30:00.000Z");
    expect(zonedToUtc("2026-07-01", "13:30", CHI)?.toISOString()).toBe("2026-07-01T18:30:00.000Z");
  });
  it("handles UTC and positive offsets", () => {
    expect(zonedToUtc("2026-12-28", "09:00", "UTC")?.toISOString()).toBe(
      "2026-12-28T09:00:00.000Z",
    );
    expect(zonedToUtc("2026-12-28", "09:00", "Africa/Lagos")?.toISOString()).toBe(
      "2026-12-28T08:00:00.000Z",
    );
    expect(zonedToUtc("2026-12-28", "09:00", "Asia/Kolkata")?.toISOString()).toBe(
      "2026-12-28T03:30:00.000Z",
    );
  });
  it("moves a time skipped by daylight saving forward", () => {
    // 2027-03-14 02:30 does not exist in Chicago; it becomes 03:30 CDT (08:30Z).
    const t = zonedToUtc("2027-03-14", "02:30", CHI);
    expect(t).not.toBeNull();
    expect(utcToZoned(t!, CHI).time).toBe("03:30");
  });
  it("rejects bad input", () => {
    expect(zonedToUtc("2026-02-31", "10:00", CHI)).toBeNull();
    expect(zonedToUtc("2026-12-28", "25:00", CHI)).toBeNull();
    expect(zonedToUtc("2026-12-28", "10:00", "Mars/Base")).toBeNull();
    expect(zonedToUtc("28/12/2026", "10:00", CHI)).toBeNull();
  });
  it("round-trips", () => {
    const t = zonedToUtc("2026-11-01", "01:30", CHI)!;
    expect(utcToZoned(t, CHI).date).toBe("2026-11-01");
    expect(offsetMinutes(new Date("2026-12-01T00:00:00Z"), CHI)).toBe(-360);
  });
});

describe("currentOrNextStart", () => {
  const first = zonedToUtc("2026-12-21", "10:00", CHI)!; // Monday
  it("returns the first start while it is upcoming or running", () => {
    expect(currentOrNextStart(first, 30, "none", CHI, new Date("2026-12-20T00:00:00Z"))).toEqual(
      first,
    );
    expect(
      currentOrNextStart(first, 30, "none", CHI, new Date(first.getTime() + 10 * 60_000)),
    ).toEqual(first);
  });
  it("returns null after a one-off meeting ends", () => {
    expect(
      currentOrNextStart(first, 30, "none", CHI, new Date(first.getTime() + 31 * 60_000)),
    ).toBeNull();
  });
  it("finds the next weekly occurrence at the same local time across daylight saving", () => {
    const now = new Date("2027-03-16T12:00:00Z"); // Tuesday after the change
    const next = currentOrNextStart(first, 30, "weekly", CHI, now)!;
    expect(utcToZoned(next, CHI)).toEqual({ date: "2027-03-22", time: "10:00" });
    expect(next.toISOString()).toBe("2027-03-22T15:00:00.000Z");
  });
  it("skips weekends for weekday meetings", () => {
    const now = new Date("2027-01-02T12:00:00Z"); // Saturday
    const next = currentOrNextStart(first, 30, "weekdays", CHI, now)!;
    expect(utcToZoned(next, CHI).date).toBe("2027-01-04");
  });
  it("daily meetings repeat tomorrow once today's has ended", () => {
    const now = zonedToUtc("2026-12-23", "11:00", CHI)!;
    expect(utcToZoned(currentOrNextStart(first, 30, "daily", CHI, now)!, CHI).date).toBe(
      "2026-12-24",
    );
  });
});

describe("occurrencesBetween", () => {
  const first = new Date("2026-12-07T19:00:00Z"); // Monday 1 PM in Chicago
  const tz = "America/Chicago";
  it("lists weekly occurrences in a range", () => {
    const got = occurrencesBetween(
      first,
      30,
      "weekly",
      tz,
      new Date("2026-12-14T00:00:00Z"),
      new Date("2026-12-29T00:00:00Z"),
    );
    expect(got.map((d) => d.toISOString())).toEqual([
      "2026-12-14T19:00:00.000Z",
      "2026-12-21T19:00:00.000Z",
      "2026-12-28T19:00:00.000Z",
    ]);
  });
  it("skips weekends for weekday meetings and never goes before the first", () => {
    const got = occurrencesBetween(
      first,
      30,
      "weekdays",
      tz,
      new Date("2026-12-01T00:00:00Z"),
      new Date("2026-12-14T00:00:00Z"),
    );
    expect(got).toHaveLength(5);
    expect(got[0]!.toISOString()).toBe("2026-12-07T19:00:00.000Z");
  });
  it("keeps local time across daylight saving", () => {
    const got = occurrencesBetween(
      first,
      30,
      "weekly",
      tz,
      new Date("2027-03-15T00:00:00Z"),
      new Date("2027-03-16T00:00:00Z"),
    );
    expect(got.map((d) => d.toISOString())).toEqual(["2027-03-15T18:00:00.000Z"]);
  });
  it("returns a one-off meeting only when it overlaps", () => {
    expect(occurrencesBetween(first, 30, "none", tz, first, new Date("2027-01-01"))).toHaveLength(
      1,
    );
    expect(
      occurrencesBetween(first, 30, "none", tz, new Date("2026-12-08"), new Date("2027-01-01")),
    ).toHaveLength(0);
  });
});

import { describe, expect, it } from "vitest";
import { dayWord, dueWords, startsText } from "./relative-time";

const tz = "America/Chicago";
const at = (s: string) => new Date(`${s}-06:00`);
const now = at("2026-12-23T14:00:00");

describe("startsText", () => {
  it("counts minutes within the hour", () => {
    expect(startsText(at("2026-12-23T14:12:00"), at("2026-12-23T15:00:00"), now, tz)).toBe(
      "In 12 minutes",
    );
    expect(startsText(at("2026-12-23T14:01:00"), at("2026-12-23T15:00:00"), now, tz)).toBe(
      "In 1 minute",
    );
  });
  it("says it is on, over, later today or on another day", () => {
    expect(startsText(at("2026-12-23T13:45:00"), at("2026-12-23T14:45:00"), now, tz)).toBe(
      "Happening now, until 2:45 PM",
    );
    expect(startsText(at("2026-12-23T13:00:00"), at("2026-12-23T13:30:00"), now, tz)).toBe(
      "Ended at 1:30 PM",
    );
    expect(startsText(at("2026-12-23T17:00:00"), at("2026-12-23T18:00:00"), now, tz)).toBe(
      "Today at 5:00 PM",
    );
    expect(startsText(at("2026-12-24T09:00:00"), at("2026-12-24T10:00:00"), now, tz)).toBe(
      "Tomorrow at 9:00 AM",
    );
  });
});

describe("dayWord and dueWords", () => {
  it("uses the reader's own day, not UTC", () => {
    // 11 PM in Chicago is already the 24th in UTC.
    expect(dayWord(at("2026-12-23T23:00:00"), now, tz)).toBe("today");
    expect(dayWord(at("2026-12-26T09:00:00"), now, tz)).toBe("Saturday");
    expect(dayWord(at("2027-01-04T09:00:00"), now, tz)).toBe("Mon, Jan 4");
  });
  it("says when work is late", () => {
    expect(dueWords(at("2026-12-22T09:00:00"), now, tz)).toBe("Was due yesterday");
    expect(dueWords(at("2026-12-23T23:59:00"), now, tz)).toBe("Due today, 11:59 PM");
  });
});

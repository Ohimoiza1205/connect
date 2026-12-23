import { describe, expect, it } from "vitest";
import { vtimezone } from "./vtimezone";

const from = new Date("2026-12-28T00:00:00Z");

describe("time zones in calendar files", () => {
  it("says when the clock changes in a rule", () => {
    expect(vtimezone("America/Chicago", from)).toEqual([
      "BEGIN:VTIMEZONE",
      "TZID:America/Chicago",
      "BEGIN:DAYLIGHT",
      "DTSTART:20250309T020000",
      "TZOFFSETFROM:-0600",
      "TZOFFSETTO:-0500",
      "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU",
      "END:DAYLIGHT",
      "BEGIN:STANDARD",
      "DTSTART:20251102T020000",
      "TZOFFSETFROM:-0500",
      "TZOFFSETTO:-0600",
      "RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU",
      "END:STANDARD",
      "END:VTIMEZONE",
    ]);
    expect(vtimezone("Europe/London", from)).toContain("RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU");
  });
  it("knows zones that never change, with odd offsets", () => {
    expect(vtimezone("Asia/Kolkata", from)).toEqual([
      "BEGIN:VTIMEZONE",
      "TZID:Asia/Kolkata",
      "BEGIN:STANDARD",
      "DTSTART:20250101T053000",
      "TZOFFSETFROM:+0530",
      "TZOFFSETTO:+0530",
      "END:STANDARD",
      "END:VTIMEZONE",
    ]);
  });
  it("lists the changes one by one where they follow no rule", () => {
    const morocco = vtimezone("Africa/Casablanca", from);
    expect(morocco.join()).not.toContain("RRULE");
    expect(morocco.filter((l) => l.startsWith("DTSTART")).length).toBeGreaterThan(2);
  });
  it("works for half hour changes and the southern half of the world", () => {
    expect(vtimezone("Australia/Lord_Howe", from)).toContain("TZOFFSETTO:+1030");
    expect(vtimezone("Pacific/Auckland", from)).toContain("RRULE:FREQ=YEARLY;BYMONTH=4;BYDAY=1SU");
  });
});

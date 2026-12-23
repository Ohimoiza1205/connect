import { describe, expect, it } from "vitest";
import { buildFeed, buildIcs, escapeText, fold, type IcsMeeting } from "./ics";

const base: IcsMeeting = {
  id: "m1",
  title: "Weekly review; Q4, plans",
  startsAt: new Date("2026-12-28T19:30:00Z"),
  durationMin: 45,
  timeZone: "America/Chicago",
  recurrence: "none",
  sequence: 0,
  link: "https://connect.app/m/hqx-tvwp-mrd",
  organizer: { name: "Peace O.", email: "host@example.com" },
  attendees: ["a@example.com", "b@example.com"],
};
const NOW = new Date("2026-12-20T12:00:00Z");

describe("ics", () => {
  it("escapes text values", () => {
    expect(escapeText("a;b,c\\d\ne")).toBe("a\\;b\\,c\\\\d\\ne");
  });

  it("folds long lines at 75 octets", () => {
    const folded = fold(`SUMMARY:${"x".repeat(200)}`);
    for (const line of folded.split("\r\n"))
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    expect(
      folded
        .split("\r\n")
        .slice(1)
        .every((l) => l.startsWith(" ")),
    ).toBe(true);
  });

  it("builds a one-off invitation in UTC", () => {
    const ics = buildIcs(base, "REQUEST", NOW);
    expect(ics).toContain("METHOD:REQUEST\r\n");
    expect(ics).toContain("DTSTART:20261228T193000Z\r\n");
    expect(ics).toContain("DTEND:20261228T201500Z\r\n");
    expect(ics).toContain("SUMMARY:Weekly review\\; Q4\\, plans\r\n");
    expect(ics).toContain("ATTENDEE;ROLE=REQ-PARTICIPANT;RSVP=FALSE:mailto:b@example.com");
    expect(ics).not.toContain("RRULE");
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });

  it("uses local time and a rule for repeating meetings", () => {
    const ics = buildIcs({ ...base, recurrence: "weekdays", sequence: 2 }, "REQUEST", NOW);
    expect(ics).toContain("DTSTART;TZID=America/Chicago:20261228T133000\r\n");
    expect(ics).toContain("RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR\r\n");
    expect(ics).toContain("SEQUENCE:2\r\n");
  });

  it("moves one date of a series, or takes one back", () => {
    const weekly = { ...base, recurrence: "weekly" as const };
    const was = new Date("2027-01-04T19:30:00Z");
    const moved = { was, startsAt: new Date("2027-01-05T21:00:00Z"), durationMin: 30 };
    const one = buildIcs({ ...weekly, only: moved }, "REQUEST", NOW);
    expect(one).toContain("RECURRENCE-ID;TZID=America/Chicago:20270104T133000\r\n");
    expect(one).toContain("DTSTART;TZID=America/Chicago:20270105T150000\r\n");
    expect(one).toContain("DTEND;TZID=America/Chicago:20270105T153000\r\n");
    expect(one).not.toContain("RRULE:FREQ=WEEKLY");
    expect(one.match(/BEGIN:VEVENT/g)).toHaveLength(1);
    const off = buildIcs({ ...weekly, only: { ...moved, startsAt: null } }, "CANCEL", NOW);
    expect(off).toContain("METHOD:CANCEL\r\n");
    expect(off).toContain("RECURRENCE-ID;TZID=America/Chicago:20270104T133000\r\n");
    expect(off).not.toContain("RRULE:FREQ=WEEKLY");
    // Someone invited later gets the whole series with its exceptions.
    const gone = { was: new Date("2027-01-11T19:30:00Z"), startsAt: null, durationMin: 45 };
    const all = buildIcs({ ...weekly, changes: [moved, gone] }, "REQUEST", NOW);
    expect(all).toContain("EXDATE;TZID=America/Chicago:20270111T133000\r\n");
    expect(all.match(/BEGIN:VEVENT/g)).toHaveLength(2);
  });

  it("builds a cancellation", () => {
    const ics = buildIcs(base, "CANCEL", NOW);
    expect(ics).toContain("METHOD:CANCEL\r\n");
    expect(ics).toContain("STATUS:CANCELLED\r\n");
  });
});

describe("buildFeed", () => {
  it("lists meetings and due times without anyone's email address", () => {
    const feed = buildFeed(
      "Connect",
      [
        {
          id: "m1",
          title: "Team sync",
          startsAt: new Date("2026-12-28T19:00:00Z"),
          durationMin: 30,
          timeZone: "America/Chicago",
          recurrence: "weekly",
          sequence: 2,
          link: "https://connect.test/m/abc-defg-hij",
        },
      ],
      [
        {
          id: "a1",
          title: "Lab, part 1",
          className: "Biology",
          dueAt: new Date("2026-12-30T05:59:00Z"),
          link: "https://connect.test/classes/c/assignments/a1",
        },
      ],
      new Date("2026-12-21T00:00:00Z"),
    );
    expect(feed).toContain("METHOD:PUBLISH");
    expect(feed).toContain("DTSTART;TZID=America/Chicago:20261228T130000");
    expect(feed).toContain("RRULE:FREQ=WEEKLY");
    expect(feed).toContain("SUMMARY:Due: Lab\\, part 1 (Biology)");
    expect(feed).toContain("DTSTART:20261230T055900Z");
    expect(feed).not.toContain("mailto:");
    expect(feed.split("\r\n").every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true);
  });
});

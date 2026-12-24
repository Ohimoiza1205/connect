import { describe, expect, it } from "vitest";
import {
  firstDayOf,
  kindOf,
  makeRepeat,
  repeatText,
  repeatsOn,
  rrule,
  type RepeatKind,
} from "./repeat";

const on = (r: string, first: string, day: string) =>
  repeatsOn(r, first, new Date(`${day}T00:00:00Z`));
/** Every date of a repeat between two days. */
function dates(r: string, first: string, to: string): string[] {
  const out: string[] = [];
  for (
    let d = new Date(`${first}T00:00:00Z`);
    d.toISOString().slice(0, 10) <= to;
    d.setUTCDate(d.getUTCDate() + 1)
  )
    if (repeatsOn(r, first, d)) out.push(d.toISOString().slice(0, 10));
  return out;
}
const make = (k: RepeatKind, day: string, before?: string) => makeRepeat(k, day, [], null, before);

describe("repeats", () => {
  it("works out the monthly rules from the date", () => {
    expect(make("monthly", "2026-12-24")).toBe("monthly:24");
    expect(make("monthly", "2026-12-31")).toBe("monthly:last");
    expect(make("monthlyDay", "2026-12-24")).toBe("monthly:4TH");
    expect(make("monthlyDay", "2026-12-31")).toBe("monthly:lastTH");
  });
  it("keeps the rule it had when the next date could mean two things", () => {
    expect(make("monthly", "2027-04-30", "monthly:30")).toBe("monthly:30");
    expect(make("monthly", "2027-04-29", "monthly:30")).toBe("monthly:29");
    expect(make("monthlyDay", "2027-02-26", "monthly:lastFR")).toBe("monthly:lastFR");
  });
  it("puts every other week 14 days apart, over New Year and summer time", () => {
    expect(dates("biweekly", "2026-12-24", "2027-02-10")).toEqual([
      "2026-12-24",
      "2027-01-07",
      "2027-01-21",
      "2027-02-04",
    ]);
  });
  it("leaves out months without the date, and finds the last day of each", () => {
    expect(dates("monthly:31", "2027-01-31", "2027-06-30")).toEqual([
      "2027-01-31",
      "2027-03-31",
      "2027-05-31",
    ]);
    expect(dates("monthly:last", "2027-01-31", "2027-04-30")).toEqual([
      "2027-01-31",
      "2027-02-28",
      "2027-03-31",
      "2027-04-30",
    ]);
    expect(dates("monthly:2TH", "2027-01-14", "2027-03-31")).toEqual([
      "2027-01-14",
      "2027-02-11",
      "2027-03-11",
    ]);
    expect(dates("monthly:lastFR", "2027-01-29", "2027-03-31")).toEqual([
      "2027-01-29",
      "2027-02-26",
      "2027-03-26",
    ]);
  });
  it("has chosen days and an end", () => {
    const r = makeRepeat("days", "2026-12-24", ["TH", "MO"], "2027-01-05");
    expect(r).toBe("days:MO,TH;until=2027-01-05");
    expect(dates(r, "2026-12-24", "2027-02-01")).toEqual([
      "2026-12-24",
      "2026-12-28",
      "2026-12-31",
      "2027-01-04",
    ]);
    expect(on(r, "2026-12-24", "2027-01-07")).toBe(false);
  });
  it("begins on the first day the rule has", () => {
    expect(firstDayOf("weekdays", "2026-12-26")).toBe("2026-12-28");
    expect(firstDayOf("days:TU", "2026-12-24")).toBe("2026-12-29");
    expect(firstDayOf("biweekly", "2026-12-24")).toBe("2026-12-24");
  });
  it("speaks plainly, and never of a day that is another one for the reader", () => {
    expect(repeatText("monthly:4TH")).toBe("every month on the fourth Thursday");
    expect(repeatText("monthly:22")).toBe("every month on the 22nd");
    expect(repeatText("monthly:11")).toBe("every month on the 11th");
    expect(repeatText("days:MO,WE,FR")).toBe("every Monday, Wednesday and Friday");
    expect(repeatText("days:MO", "2026-12-29")).toBe("every week");
    expect(repeatText("biweekly;until=2027-06-30")).toBe("every 2 weeks, until Jun 30, 2027");
  });
  it("reads what it does not know as no repeat", () => {
    expect(kindOf("monthly:lastFR")).toBe("monthlyDay");
    expect(kindOf("nonsense")).toBe("none");
  });
  it("writes calendar rules", () => {
    expect(rrule("monthly:last")).toBe("FREQ=MONTHLY;BYMONTHDAY=-1");
    expect(rrule("monthly:lastFR")).toBe("FREQ=MONTHLY;BYDAY=-1FR");
    expect(rrule("monthly:2TH")).toBe("FREQ=MONTHLY;BYDAY=2TH");
    expect(rrule("days:MO,FR")).toBe("FREQ=WEEKLY;BYDAY=MO,FR");
    expect(rrule("biweekly")).toBe("FREQ=WEEKLY;INTERVAL=2");
  });
});

import { describe, expect, test } from "vitest";
import { planFrom } from "./plan-line";

// A Wednesday morning.
const now = { date: "2026-12-23", time: "09:30" };
const plan = (line: string) => planFrom(line, now);

describe("planFrom", () => {
  test("reads a title, a day, a time, people and a length", () => {
    expect(plan("Algebra review tomorrow 4pm with Maya and Tobi Lawal for 45 min")).toEqual({
      title: "Algebra review",
      date: "2026-12-24",
      time: "16:00",
      durationMin: 45,
      who: ["Maya", "Tobi Lawal"],
      sure: true,
    });
  });

  test.each([
    ["lunch at noon", "2026-12-23", "12:00"],
    ["call 8:15", "2026-12-24", "08:15"],
    ["call at 4", "2026-12-23", "16:00"],
    ["call at 9 am friday", "2026-12-25", "09:00"],
    ["standup wed 9am", "2026-12-30", "09:00"],
    ["standup wed 11am", "2026-12-23", "11:00"],
    ["party on Jan 3rd 7.30 pm", "2027-01-03", "19:30"],
    ["party 31 december at 23:00", "2026-12-31", "23:00"],
    ["planning monday", "2026-12-28", "09:00"],
    ["movie tonight", "2026-12-23", "19:00"],
    ["party 12/25 noon", "2026-12-25", "12:00"],
    ["party 25/12 at 5", "2026-12-25", "17:00"],
    ["tutoring friday 11-1pm", "2026-12-25", "11:00"],
    ["review today", "2026-12-23", "10:00"],
  ])("%s", (line, date, time) => {
    expect(plan(line)).toMatchObject({ date, time });
  });

  test.each([
    "algebra",
    "sun and planets",
    "may day",
    "chapter 4",
    "with Maya",
    "25:99",
    "13pm",
    "meet feb 30",
    "satellites",
    "page 3/4",
    "chapters 4 to 5",
  ])("%s is a search, not a plan", (line) => {
    expect(plan(line)).toBeNull();
  });

  test.each([
    ["tutoring 4-5pm", "16:00", 60],
    ["tutoring from 9:30 to 11 am tomorrow", "09:30", 90],
    ["tutoring 4pm for 1.5 hours", "16:00", 90],
  ])("%s knows how long", (line, time, durationMin) => {
    expect(plan(line)).toMatchObject({ title: "Tutoring", time, durationMin });
  });

  test("only a day is less sure than a time", () => {
    expect(plan("Monday quiz")?.sure).toBe(false);
    expect(plan("quiz 3pm")?.sure).toBe(true);
  });
});

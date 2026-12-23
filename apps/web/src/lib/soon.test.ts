import { describe, expect, it } from "vitest";
import { askAgainIn, soonRow, type Soon } from "./soon";

const at = (hhmm: string) => new Date(`2027-01-04T${hhmm}:00Z`);
const one = (start: string, end: string, host = false): Soon => ({
  meetings: [
    { code: "abc-defg-hij", start: at(start).toISOString(), end: at(end).toISOString(), host },
  ],
  classes: [],
});
const words = (s: Soon, now: string) => soonRow(s, at(now), "UTC")?.text ?? null;

describe("the button for what is about to begin", () => {
  it("stands there from ten minutes before until a quarter of an hour after", () => {
    const m = one("15:00", "16:00");
    expect(words(m, "14:49")).toBeNull();
    expect(words(m, "14:50")).toBe("Meeting at 3:00 PM");
    expect(words(m, "15:00")).toBe("Meeting started at 3:00 PM");
    expect(words(m, "15:14")).toBe("Meeting started at 3:00 PM");
    expect(words(m, "15:15")).toBeNull();
  });

  it("is gone when a short meeting is over", () => {
    expect(words(one("15:00", "15:10"), "15:10")).toBeNull();
  });

  it("starts for the host and joins for the others", () => {
    expect(soonRow(one("15:00", "16:00", true), at("14:55"), "UTC")).toMatchObject({
      action: "Start",
      short: "Start 3:00 PM",
      href: "/m/abc-defg-hij",
    });
  });

  it("leaves the choice to Home when there is more than one", () => {
    const two = one("15:00", "16:00");
    two.classes.push({ code: "xyz-abcd-efg" });
    expect(soonRow(two, at("14:55"), "UTC")).toMatchObject({
      text: "2 meetings now",
      href: "/home",
    });
  });

  it("asks seldom, in time for the next one, and every minute while it shows", () => {
    expect(askAgainIn({ meetings: [], classes: [] }, at("12:00"))).toBe(300_000);
    expect(askAgainIn(one("15:00", "16:00"), at("14:47"))).toBe(180_000);
    expect(askAgainIn(one("15:00", "16:00"), at("14:52"))).toBe(60_000);
  });
});

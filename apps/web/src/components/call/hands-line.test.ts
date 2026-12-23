import { describe, expect, it } from "vitest";
import { handsText, myHandText } from "./hands-line";

const hand = (name: string, room: number | null = null) => ({ id: name, name, room });

describe("raised hands", () => {
  it("names who is first, who is next, and how many more", () => {
    expect(handsText([])).toBe("");
    expect(handsText([hand("Mia")])).toBe("Mia has a hand up");
    expect(handsText([hand("Mia", 2), hand("Robert")])).toBe(
      "Mia in Room 2 has a hand up, then Robert",
    );
    expect(handsText(["A", "B", "C", "D"].map((n) => hand(n)))).toBe(
      "A has a hand up, then B and 2 more",
    );
  });
  it("tells the person where they stand", () => {
    expect(myHandText(0, true, null)).toBe("Your hand is up. You are next.");
    expect(myHandText(1, true, null)).toBe("Your hand is up. 1 person is before you.");
    expect(myHandText(3, true, true)).toBe("Your hand is up. 3 people are before you.");
    expect(myHandText(0, false, true)).toBe("Your hand is up. The host has been told.");
    // Nothing was sent, or it did not arrive: say no more than is true.
    expect(myHandText(0, false, null)).toBe("Your hand is up. The host is not in this room now.");
    expect(myHandText(0, false, false)).toBe("Your hand is up. The host is not in this room now.");
  });
});

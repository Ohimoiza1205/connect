import { describe, expect, it } from "vitest";
import { cleanDisplayName, enterStep } from "./steps";

describe("enterStep", () => {
  it("admits people the rules let in directly", () => {
    expect(enterStep("join", null)).toEqual({ kind: "admitted" });
    expect(enterStep("join", "denied")).toEqual({ kind: "admitted" });
  });
  it("puts others in the lobby until admitted", () => {
    expect(enterStep("lobby", null)).toEqual({ kind: "waiting" });
    expect(enterStep("lobby", "waiting")).toEqual({ kind: "waiting" });
    expect(enterStep("lobby", "admitted")).toEqual({ kind: "admitted" });
  });
  it("asks again after the host ended the meeting", () => {
    expect(enterStep("lobby", "ended")).toEqual({ kind: "waiting" });
    expect(enterStep("join", "ended")).toEqual({ kind: "admitted" });
  });
  it("keeps removed and denied people out", () => {
    expect(enterStep("join", "removed")).toEqual({ kind: "refused", reason: "removed" });
    expect(enterStep("lobby", "denied")).toEqual({ kind: "refused", reason: "denied" });
  });
  it("passes on other refusals", () => {
    expect(enterStep("locked", null)).toEqual({ kind: "refused", reason: "locked" });
    expect(enterStep("passcode", "admitted")).toEqual({ kind: "refused", reason: "passcode" });
  });
});

describe("cleanDisplayName", () => {
  it("trims and collapses spaces", () => {
    expect(cleanDisplayName("  Sam   Lee \n")).toBe("Sam Lee");
  });
  it("removes control and direction characters", () => {
    expect(cleanDisplayName("Sam\u202eeL")).toBe("SameL");
    expect(cleanDisplayName("A\u0007B")).toBe("AB");
  });
  it("rejects empty and long names", () => {
    expect(cleanDisplayName("   ")).toBeNull();
    expect(cleanDisplayName("x".repeat(61))).toBeNull();
  });
});

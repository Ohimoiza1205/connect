import { describe, expect, it } from "vitest";
import { ASK_AGAIN_MS, cleanDisplayName, enterStep, isKeptOut } from "./steps";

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
  it("lets someone who was not let in ask again after a few minutes", () => {
    expect(enterStep("lobby", "denied", { sinceMs: ASK_AGAIN_MS })).toEqual({ kind: "waiting" });
  });
  it("has the host decide about someone removed from an earlier session, whatever the rules", () => {
    expect(enterStep("join", "ask", { askFirst: true })).toEqual({ kind: "waiting" });
    expect(enterStep("join", "waiting", { askFirst: true })).toEqual({ kind: "waiting" });
    expect(enterStep("join", "denied", { askFirst: true })).toMatchObject({ reason: "denied" });
    expect(enterStep("locked", "ask", { askFirst: true })).toMatchObject({ reason: "locked" });
    expect(enterStep("join", "admitted")).toEqual({ kind: "admitted" });
  });
  it("shows nothing to someone the host kept out, until they are let in", () => {
    expect(isKeptOut(null)).toBe(false);
    expect(isKeptOut({ state: "ended", askFirst: false })).toBe(false);
    for (const state of ["removed", "denied"])
      expect(isKeptOut({ state, askFirst: false })).toBe(true);
    for (const state of ["ask", "waiting", "denied"])
      expect(isKeptOut({ state, askFirst: true })).toBe(true);
    expect(isKeptOut({ state: "admitted", askFirst: false })).toBe(false);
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

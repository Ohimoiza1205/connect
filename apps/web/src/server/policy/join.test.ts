import { describe, expect, it } from "vitest";
import { joinRoute, type JoinFacts } from "./meeting";

const facts = (over: Partial<JoinFacts> = {}): JoinFacts => ({
  status: "scheduled",
  isHost: false,
  signedIn: true,
  isInvited: false,
  lobby: "uninvited",
  allowGuests: true,
  locked: false,
  hasPasscode: false,
  passcodeOk: false,
  ...over,
});

describe("joinRoute (D-025)", () => {
  it("lets the host in, even when locked or with a passcode", () => {
    expect(joinRoute(facts({ isHost: true, locked: true, hasPasscode: true }))).toBe("join");
  });
  it("lets invited, signed-in people in directly by default", () => {
    expect(joinRoute(facts({ isInvited: true }))).toBe("join");
  });
  it("sends uninvited people and guests to the lobby by default", () => {
    expect(joinRoute(facts())).toBe("lobby");
    expect(joinRoute(facts({ signedIn: false }))).toBe("lobby");
    expect(joinRoute(facts({ signedIn: false, isInvited: true }))).toBe("lobby");
  });
  it("follows the host's lobby setting", () => {
    expect(joinRoute(facts({ lobby: "nobody" }))).toBe("join");
    expect(joinRoute(facts({ lobby: "everyone", isInvited: true }))).toBe("lobby");
  });
  it("asks for a passcode before anything else", () => {
    expect(joinRoute(facts({ hasPasscode: true, isInvited: true }))).toBe("passcode");
    expect(joinRoute(facts({ hasPasscode: true, passcodeOk: true, isInvited: true }))).toBe("join");
  });
  it("blocks locked meetings and guests when guests are off", () => {
    expect(joinRoute(facts({ locked: true, isInvited: true }))).toBe("locked");
    expect(joinRoute(facts({ signedIn: false, allowGuests: false }))).toBe("sign_in");
  });
  it("reports cancelled and ended meetings", () => {
    expect(joinRoute(facts({ status: "cancelled", isHost: true }))).toBe("cancelled");
    expect(joinRoute(facts({ status: "ended" }))).toBe("ended");
  });
});

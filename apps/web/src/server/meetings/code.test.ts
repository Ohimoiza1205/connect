import { describe, expect, it } from "vitest";
import { isMeetingCode, newMeetingCode, parseJoinInput } from "./code";

describe("meeting codes", () => {
  it("creates readable, valid, distinct codes", () => {
    const codes = new Set(Array.from({ length: 500 }, newMeetingCode));
    expect(codes.size).toBe(500);
    for (const code of codes) expect(isMeetingCode(code)).toBe(true);
  });

  it("never uses the letter l", () => {
    for (let i = 0; i < 200; i++) expect(newMeetingCode()).not.toContain("l");
  });

  it.each([
    ["hqx-tvwp-mrd", "hqx-tvwp-mrd"],
    ["HQXTVWPMRD", "hqx-tvwp-mrd"],
    ["  hqx tvwp mrd ", "hqx-tvwp-mrd"],
    ["https://connect.app/m/hqx-tvwp-mrd", "hqx-tvwp-mrd"],
    ["connect.app/m/hqx-tvwp-mrd?x=1", "hqx-tvwp-mrd"],
    ["http://localhost:3000/m/hqx-tvwp-mrd", "hqx-tvwp-mrd"],
  ])("parses %s", (input, code) => {
    expect(parseJoinInput(input)).toBe(code);
  });

  it.each(["", "abc", "hqx-tvwp-mr1", "hlx-tvwp-mrd", "https://evil.example/x", "hqx-tvwp-mrdd"])(
    "rejects %s",
    (input) => {
      expect(parseJoinInput(input)).toBeNull();
    },
  );
});

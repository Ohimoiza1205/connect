import { describe, expect, it } from "vitest";
import {
  encodeCallMessage,
  gridColumns,
  initials,
  parseCallMessage,
  parseServerMessage,
  timeLeft,
} from "./layout";

describe("call layout helpers", () => {
  it("chooses even grid columns", () => {
    expect([1, 2, 3, 4, 5, 9, 10, 16, 17].map((n) => gridColumns(n))).toEqual([
      1, 2, 2, 2, 3, 3, 4, 4, 5,
    ]);
    expect(gridColumns(3, true)).toBe(1);
    expect(gridColumns(6, true)).toBe(2);
  });
  it("round-trips and validates data messages", () => {
    expect(parseCallMessage(encodeCallMessage({ t: "hand", up: true }))).toEqual({
      t: "hand",
      up: true,
    });
    expect(parseCallMessage(encodeCallMessage({ t: "chat", id: "a", text: " hi " }))).toEqual({
      t: "chat",
      id: "a",
      text: "hi",
    });
    expect(parseCallMessage(new TextEncoder().encode("{bad"))).toBeNull();
    expect(
      parseCallMessage(new TextEncoder().encode('{"t":"chat","id":"a","text":"   "}')),
    ).toBeNull();
    expect(parseCallMessage(new TextEncoder().encode('{"t":"other"}'))).toBeNull();
    expect(parseCallMessage(new Uint8Array(9000))).toBeNull();
  });
  it("makes initials", () => {
    expect(initials("Maria Chen")).toBe("MC");
    expect(initials("Sam Lee (Guest)")).toBe("SL");
    expect(initials("dana")).toBe("D");
    expect(initials("  ")).toBe("?");
  });
});

describe("parseServerMessage", () => {
  const enc = (v: unknown) => new TextEncoder().encode(JSON.stringify(v));
  it("reads permission changes, moves and notices", () => {
    expect(
      parseServerMessage(
        enc({ t: "perm", chat: false, unmute: true, camera: true, share: "host" }),
      ),
    ).toEqual({ t: "perm", chat: false, unmute: true, camera: true, share: "host" });
    expect(parseServerMessage(enc({ t: "move" }))).toEqual({ t: "move", closed: false });
    expect(parseServerMessage(enc({ t: "notice", from: "Ada", text: "5 minutes left" }))).toEqual({
      t: "notice",
      from: "Ada",
      text: "5 minutes left",
    });
  });
  it("ignores anything else", () => {
    expect(parseServerMessage(enc({ t: "perm", chat: "no" }))).toBe(null);
    expect(parseServerMessage(enc({ t: "you", action: "end" }))).toBe(null);
    expect(parseServerMessage(new TextEncoder().encode("not json"))).toBe(null);
  });
});

describe("timeLeft", () => {
  it("counts down in minutes and seconds", () => {
    const now = Date.parse("2026-12-21T10:00:00Z");
    expect(timeLeft("2026-12-21T10:04:05Z", now)).toBe("4:05");
    expect(timeLeft("2026-12-21T09:00:00Z", now)).toBe("0:00");
    expect(timeLeft(null, now)).toBe(null);
  });
});

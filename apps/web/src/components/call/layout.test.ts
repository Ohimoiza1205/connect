import { describe, expect, it } from "vitest";
import {
  encodeCallMessage,
  initials,
  parseCallMessage,
  parseServerMessage,
  timeLeft,
} from "./layout";
import { REACTIONS } from "./reactions";

describe("call layout helpers", () => {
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
    expect(parseCallMessage(encodeCallMessage({ t: "heard", ok: false }))).toEqual({
      t: "heard",
      ok: false,
    });
    expect(parseCallMessage(new TextEncoder().encode('{"t":"heard","ok":"yes"}'))).toBeNull();
    expect(parseCallMessage(new TextEncoder().encode("{bad"))).toBeNull();
    const raw = (v: unknown) => parseCallMessage(new TextEncoder().encode(JSON.stringify(v)));
    expect(raw({ t: "react", e: 0 })).toEqual({ t: "react", e: 0 });
    expect(raw({ t: "react", e: REACTIONS.length - 1 })).not.toBeNull();
    for (const e of [-1, 1.5, REACTIONS.length, "1"]) expect(raw({ t: "react", e })).toBeNull();
    expect(raw({ t: "spot", id: null })).toEqual({ t: "spot", id: null });
    expect(raw({ t: "spot", id: "p1" })).toEqual({ t: "spot", id: "p1" });
    expect(raw({ t: "spot" })).toBeNull();
    expect(raw({ t: "pick", id: 3 })).toBeNull();
    const cap = { t: "cap", id: "c", text: "Hallo", final: true };
    expect(raw({ ...cap, l: "de-DE" })).toEqual({ ...cap, l: "de-DE" });
    expect(raw({ ...cap, l: "<b>" })).toEqual(cap);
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

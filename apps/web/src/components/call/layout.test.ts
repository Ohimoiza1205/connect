import { describe, expect, it } from "vitest";
import { encodeCallMessage, gridColumns, initials, parseCallMessage } from "./layout";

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

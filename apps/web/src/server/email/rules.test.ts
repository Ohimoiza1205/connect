import { describe, expect, it } from "vitest";
import { classifyFailure, expiryOf, queueLimit, retryAt } from "./rules";

const now = new Date("2026-12-23T09:00:00Z");
const minutes = (d: Date) => (d.getTime() - now.getTime()) / 60_000;

describe("email rules", () => {
  it("waits longer after each failure, up to an hour", () => {
    expect([1, 2, 3, 4, 5, 50].map((n) => minutes(retryAt(n, now)))).toEqual([
      1, 3, 10, 30, 60, 60,
    ]);
  });

  it("does not send a reminder for a meeting that has started", () => {
    expect(minutes(expiryOf("meeting_reminder", now))).toBe(15);
    expect(minutes(expiryOf("meeting_invite", now))).toBe(48 * 60);
  });

  it("keeps a fifth of the day for sign-in codes", () => {
    expect(queueLimit(450)).toBe(360);
  });

  it("gives up only on addresses that cannot work", () => {
    const at = (code: string, responseCode?: number, response?: string) =>
      classifyFailure(Object.assign(new Error("x"), { code, responseCode, response }));
    expect(at("EENVELOPE", 550, "550 5.1.1 <someone@example.com> no such user")).toEqual({
      kind: "address",
      reason: "EENVELOPE 550 5.1.1",
    });
    expect(at("EENVELOPE", 451, "451 4.2.1 try later").kind).toBe("later");
    // Gmail's daily limit is a 550 too, but the address is fine.
    expect(at("EENVELOPE", 550, "550 5.4.5 Daily user sending limit exceeded").kind).toBe("server");
    expect(at("EAUTH", 535).kind).toBe("server");
    expect(at("ECONNECTION").kind).toBe("server");
    expect(classifyFailure("odd <someone@example.com>")).toEqual({
      kind: "server",
      reason: "UNKNOWN",
    });
  });
});

import { afterEach, describe, expect, it, vi } from "vitest";
import { learnTime, onRightTime, rightNow } from "./right-time";

const server = Date.parse("2027-01-12T15:00:00Z");
afterEach(() => vi.useRealTimers());

describe("the right time on a computer whose clock is wrong", () => {
  it("follows the server, and tells who shows a time", () => {
    vi.useFakeTimers({ now: server + 3 * 3_600_000 });
    const tell = vi.fn();
    const stop = onRightTime(tell);
    learnTime(new Response(null, { headers: { date: new Date(server).toUTCString() } }));
    expect(rightNow()).toBe(server);
    expect(tell).toHaveBeenCalledTimes(1);
    // A second more or less is the connection.
    learnTime(new Date(server - 1000).toISOString());
    expect(rightNow()).toBe(server);
    expect(tell).toHaveBeenCalledTimes(1);
    stop();
  });

  it("keeps the computer's own time when it is right, or when nothing is known", () => {
    vi.useFakeTimers({ now: server });
    learnTime(new Date(server + 2000).toISOString());
    expect(rightNow()).toBe(server);
    learnTime(null);
    learnTime("not a time");
    learnTime(new Response(null));
    expect(rightNow()).toBe(server);
  });
});

import { describe, expect, it } from "vitest";
import { CELLS, watchLines, type WatchInput } from "./watch-rules";

const now = new Date("2026-12-23T12:07:00Z");
const ago = (min: number) => new Date(now.getTime() - min * 60_000);
const everyMinute = (from: number, to: number) =>
  Array.from({ length: from - to }, (_, i) => ({ at: ago(from - i), ok: true }));
const base: WatchInput = {
  now,
  ticks: everyMinute(24 * 60, 0),
  alerts: [],
  errors: [],
  configured: { media: true, collab: true },
};
const line = (input: Partial<WatchInput>, name: string) =>
  watchLines({ ...base, ...input }).find((l) => l.name === name)!;

describe("the last 24 hours", () => {
  it("is fine when everything was checked and nothing was wrong", () => {
    for (const l of watchLines(base)) {
      expect(l.cells).toHaveLength(CELLS);
      expect(l.cells.every((c) => c === "ok")).toBe(true);
    }
  });

  it("never says fine for time when nothing was checked", () => {
    const l = line({ ticks: everyMinute(24 * 60, 120) }, "email");
    expect(l.cells.slice(-7).every((c) => c === "unknown")).toBe(true);
    expect(l.unknownMin).toBeGreaterThanOrEqual(105);
    expect(watchLines({ ...base, ticks: [] }).every((x) => x.unknownMin === 1440)).toBe(true);
  });

  it("does not call the quarter hour that just began unchecked", () => {
    const l = line({ now: new Date("2026-12-23T12:01:00Z"), ticks: everyMinute(1440, 9) }, "email");
    expect(l.cells.at(-1)).toBe("ok");
  });

  it("marks a service from when it stopped until it was back, or until now", () => {
    const over = line(
      { alerts: [{ key: "service_down:media", from: ago(90), to: ago(60) }] },
      "media",
    );
    expect(over.cells.filter((c) => c === "bad")).toHaveLength(3);
    expect(over.cells.at(-1)).toBe("ok");
    const still = line({ alerts: [{ key: "email_failing", from: ago(3000), to: null }] }, "email");
    expect(still.cells.every((c) => c === "bad")).toBe(true);
  });

  it("shows failed checks and failed pages, and leaves out what is not set up", () => {
    const ticks = base.ticks.map((t, i) => (i >= 700 && i < 730 ? { ...t, ok: false } : t));
    expect(line({ ticks }, "checks").cells.filter((c) => c === "bad").length).toBeGreaterThan(1);
    // While the check itself fails, nothing else is known to be fine.
    expect(line({ ticks }, "email").cells).toContain("unknown");
    const pages = line({ errors: [{ hour: new Date("2026-12-23T09:00:00Z"), count: 2 }] }, "pages");
    expect(pages.cells.filter((c) => c === "bad")).toHaveLength(4);
    expect(line({ configured: { media: false, collab: true } }, "media")).toBeUndefined();
  });
});

import { describe, expect, it } from "vitest";
import { compareTable } from "./call-compare";
import {
  callFilter,
  callQuery,
  clockFor,
  matches,
  outcomeOf,
  windowOf,
  type CallRow,
} from "./call-filter";
import { findings, lengthText, type FindingInput } from "./call-findings";
import {
  byDay,
  bySteps,
  groupRows,
  lanes,
  MEASURES,
  mostAtOnce,
  percentile,
  rank,
  weekGrid,
  weekOf,
} from "./call-stats";

const NOW = new Date("2026-12-26T18:00:00Z");
const utc = clockFor("UTC");
let made = 0;
/** A call of 30 minutes between two people, unless said otherwise. */
function call(start: string, over: Partial<CallRow> & { min?: number } = {}): CallRow {
  const { min = 30, ...rest } = over;
  const startedAt = new Date(start);
  const id = `c${++made}`;
  return {
    id,
    meetingId: id,
    kind: "instant",
    hostId: "h1",
    codeEnd: "abc",
    repeats: false,
    plannedAt: null,
    plannedMin: null,
    startedAt,
    endedAt: new Date(startedAt.getTime() + min * 60_000),
    ending: "left",
    people: 2,
    guests: 0,
    phones: 0,
    peak: 2,
    personSec: min * 120,
    hostWait: 0,
    troubled: 0,
    lost: 0,
    seenMin: min,
    peopleMin: min * 2,
    cameraMin: min,
    boardMin: 0,
    screenMin: 0,
    recordMin: 0,
    roomsMin: 0,
    ...rest,
  };
}
const from = (q: string) => {
  const p = new URLSearchParams(q);
  return callFilter((k) => p.get(k) ?? "");
};

describe("the filter", () => {
  it("reads an address, drops what it does not know, and writes the same address", () => {
    const f = from("days=90&kind=call&size=3&hour=9&outcome=nonsense&from=2026-02-31");
    expect(f).toEqual({ days: 90, from: "", to: "", code: "", kind: "call", size: "3", hour: "9" });
    expect(from(callQuery(f))).toEqual(f);
    expect(callQuery(from(""))).toBe("");
  });

  it("puts days the right way round and takes one day alone", () => {
    expect(from("from=2026-12-20&to=2026-12-01")).toMatchObject({
      from: "2026-12-01",
      to: "2026-12-20",
    });
    expect(from("from=2026-12-20")).toMatchObject({ from: "2026-12-20", to: "2026-12-20" });
  });

  it("finds a call by the end of its code, as people write it", () => {
    const f = from("code=ABC-DEFG-HIJ");
    expect(f.code).toBe("hij");
    expect(matches(call("2026-12-20T10:00:00Z", { codeEnd: "hij" }), f, utc, NOW)).toBe(true);
    expect(matches(call("2026-12-20T10:00:00Z"), f, utc, NOW)).toBe(false);
  });

  it("knows hours and days by the clock of the person looking", () => {
    const late = call("2026-12-21T03:30:00Z"); // Sunday evening in Chicago.
    const chicago = clockFor("America/Chicago");
    expect(matches(late, from("weekday=7&hour=21"), chicago, NOW)).toBe(true);
    expect(matches(late, from("weekday=1&hour=3"), utc, NOW)).toBe(true);
    expect(clockFor("Asia/Kathmandu")(new Date("2026-12-21T03:20:00Z")).hour).toBe(9);
  });

  it("compares with the same part of the time before", () => {
    const w = windowOf(from("days=7"), "UTC", NOW);
    expect(w.days).toHaveLength(7);
    expect(w.from.toISOString()).toBe("2026-12-20T00:00:00.000Z");
    expect(w.beforeFrom.toISOString()).toBe("2026-12-13T00:00:00.000Z");
    expect(w.beforeTo.toISOString()).toBe("2026-12-19T18:00:00.000Z");
    const past = windowOf(from("from=2026-12-01&to=2026-12-02"), "UTC", NOW);
    expect(past.beforeTo).toEqual(past.from);
  });

  it("takes whole days over a change of the clocks", () => {
    const w = windowOf(from("from=2026-11-01&to=2026-11-01"), "America/Chicago", NOW);
    expect(w.to.getTime() - w.from.getTime()).toBe(25 * 3_600_000);
  });
});

describe("how a call went", () => {
  it("says it in this order", () => {
    const t = "2026-12-20T10:00:00Z";
    expect(outcomeOf(call(t, { endedAt: null, people: 1 }))).toBe("now");
    expect(outcomeOf(call(t, { people: 1, troubled: 1 }))).toBe("alone");
    expect(outcomeOf(call(t, { min: 0.5 }))).toBe("short");
    expect(outcomeOf(call(t, { people: 4, troubled: 1 }))).toBe("trouble");
    expect(outcomeOf(call(t, { people: 5, troubled: 1 }))).toBe("fine");
  });
});

describe("the sums", () => {
  const rows = [
    call("2026-12-21T10:00:00Z", { min: 10 }),
    call("2026-12-21T10:05:00Z", { min: 50, people: 4, boardMin: 5, guests: 1 }),
    call("2026-12-23T10:15:00Z", { min: 5, people: 1 }),
  ];
  it("measures", () => {
    expect(MEASURES.calls.of(rows)).toBe(3);
    expect(MEASURES.time.of(rows, NOW)).toBe(65 * 60);
    // Someone who waited alone says nothing about how long calls are.
    expect(MEASURES.length.of(rows, NOW)).toBe(30 * 60);
    expect(MEASURES.size.of(rows)).toBe(3);
    expect(MEASURES.alone.of(rows)).toBeCloseTo(1 / 3);
    expect(MEASURES.camera.of([])).toBeNull();
    expect(MEASURES.longest.of([], NOW)).toBeNull();
    expect(percentile([1, 2, 3, 4], 0.5)).toBe(2.5);
    expect(percentile([], 0.5)).toBeNull();
  });
  it("groups, with a place for what did not happen", () => {
    const days = ["2026-12-21", "2026-12-22", "2026-12-23"];
    expect(byDay(rows, days, utc).map((d) => d.rows.length)).toEqual([2, 0, 1]);
    expect(groupRows(rows, "week", days, utc, NOW).map((g) => [g.key, g.rows.length])).toEqual([
      ["2026-12-21", 3],
    ]);
    const used = groupRows(rows, "used", days, utc, NOW);
    expect(used.find((g) => g.key === "board")!.rows).toHaveLength(1);
    expect(used.find((g) => g.key === "guests")!.rows).toHaveLength(1);
    expect(weekGrid(rows, utc)[0]![10]).toBe(2);
    expect(weekOf("2026-12-27")).toBe("2026-12-21");
  });
  it("finds the busiest moment and gives overlapping calls their own line", () => {
    expect(mostAtOnce(rows, NOW)).toEqual({ calls: 2, at: new Date("2026-12-21T10:05:00Z") });
    expect(mostAtOnce([], NOW)).toBeNull();
    expect(lanes(rows, NOW).map((l) => l.length)).toEqual([2, 1]);
  });
  it("ranks only among enough others", () => {
    expect(rank(5, [1, 2, 3])).toBeNull();
    expect(rank(5, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10])).toBe(0.4);
  });
  it("compares by two things, and each row leads to its calls", () => {
    const c = { rows, days: ["2026-12-21", "2026-12-22", "2026-12-23"], clock: utc, now: NOW };
    const p = new URLSearchParams("measure=calls&by=week&split=size");
    const t = compareTable(c, (k) => p.get(k) ?? "");
    expect(t.columns.map((x) => x.label)).toEqual([
      "1",
      "2",
      "3 to 5",
      "6 to 10",
      "11 to 25",
      "26 or more",
      "All",
    ]);
    expect(t.rows[0]!.cells).toEqual([1, 1, 1, 0, 0, 0, 3]);
    // Not past the days that were asked for.
    expect(t.rows[0]!.show).toEqual({ from: "2026-12-21", to: "2026-12-23" });
    expect(compareTable(c, () => "constructor").measure).toBe("calls");
  });
  it("writes lengths as people say them", () => {
    expect([0, 59, 60, 3599, 3600, 5400, 1_800_000].map(lengthText)).toEqual([
      "0 sec",
      "59 sec",
      "1 min",
      "1 h",
      "1 h",
      "1 h 30 min",
      "500 h",
    ]);
  });
});

describe("what stands out", () => {
  const days = Array.from({ length: 28 }, (_, i) =>
    new Date(Date.UTC(2026, 10, 29 + i)).toISOString().slice(0, 10),
  );
  const input = (over: Partial<FindingInput>): FindingInput => ({
    rows: [],
    before: [],
    beforeKnown: false,
    days,
    today: "2026-12-26",
    clock: utc,
    now: NOW,
    browsers: [],
    minutes: { used: 0, limit: null },
    since: null,
    ...over,
  });
  const keys = (over: Partial<FindingInput>) => findings(input(over)).map((f) => f.key);
  const many = (n: number, over: Parameters<typeof call>[1] = {}) =>
    Array.from({ length: n }, (_, i) =>
      call(`${days[i % 27]}T${String(8 + (i % 9)).padStart(2, "0")}:00:00Z`, over),
    );

  it("stays silent about a few calls", () => {
    expect(keys({ rows: many(6, { people: 1, troubled: 1 }), beforeKnown: true })).toEqual([]);
    expect(keys({})).toEqual([]);
  });
  it("does not call the time before the history began quiet", () => {
    const daily = days
      .slice(21, 27)
      .flatMap((d) => Array.from({ length: 12 }, () => call(`${d}T10:00:00Z`)));
    const odd = (since: Date | null) =>
      keys({ rows: daily, since }).filter((k) => k.startsWith("day:"));
    expect(odd(new Date(`${days[21]}T09:00:00Z`))).toEqual([]);
    expect(odd(null)).not.toEqual([]);
  });
  it("draws weeks where days would be too thin", () => {
    const year = Array.from({ length: 365 }, (_, i) =>
      new Date(Date.UTC(2025, 11, 27 + i)).toISOString().slice(0, 10),
    );
    const rows = [call("2026-12-21T10:00:00Z"), call("2026-12-26T10:00:00Z")];
    const { weeks, steps } = bySteps(rows, year, utc);
    expect(weeks).toBe(true);
    expect(steps.length).toBe(53);
    expect(steps.at(-1)).toMatchObject({ day: "2026-12-21", rows });
    expect(bySteps(rows, days, utc).weeks).toBe(false);
  });
  it("does not call chance a change", () => {
    expect(keys({ rows: many(20), before: many(15), beforeKnown: true })).not.toContain("volume");
    expect(keys({ rows: many(60), before: many(20), beforeKnown: true })).toContain("volume");
    // Nothing was written down then, which is not the same as no calls.
    expect(keys({ rows: many(60), before: [] })).not.toContain("volume");
  });
  it("says when the month's video minutes run out", () => {
    expect(keys({ minutes: { used: 4900, limit: 5000 } })).toContain("minutes");
    expect(keys({ minutes: { used: 2000, limit: 5000 } })).not.toContain("minutes");
  });
  it("names a browser that does worse, and not one that is only rare", () => {
    const rest = { name: "Chrome", people: 200, troubled: 8 };
    expect(keys({ browsers: [rest, { name: "Safari", people: 40, troubled: 12 }] })).toContain(
      "browser:Safari",
    );
    expect(keys({ browsers: [rest, { name: "Edge", people: 5, troubled: 3 }] })).toEqual([]);
  });
  it("finds a day unlike the others of its kind", () => {
    const rows = [...many(27), ...Array.from({ length: 12 }, () => call("2026-12-15T09:00:00Z"))];
    expect(keys({ rows })).toContain("day:2026-12-15");
  });
  it("finds waiting, running over, empty meetings and those that stopped", () => {
    const planned = { kind: "scheduled", plannedMin: 30, plannedAt: NOW };
    expect(keys({ rows: many(10, { ...planned, min: 45 }) })).toContain("overrun");
    expect(keys({ rows: many(10, { ...planned, min: 10 }) })).toContain("early");
    expect(keys({ rows: many(10, { hostWait: 300 }) })).toContain("waiting");
    expect(keys({ rows: [...many(10), ...many(4, { people: 1 })] })).toContain("alone");
    // Someone who did not pick up is not a meeting nobody came to.
    expect(keys({ rows: many(20, { kind: "call", people: 1 }) })).not.toContain("alone");
    const weekly = ["2026-11-30", "2026-12-02", "2026-12-04"].map((d) =>
      call(`${d}T09:00:00Z`, { meetingId: "weekly" }),
    );
    expect(keys({ rows: weekly })).toEqual(["quiet"]);
  });
});

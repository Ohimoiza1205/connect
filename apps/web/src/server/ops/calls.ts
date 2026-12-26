import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { db } from "../db";
import { clockFor, matches, windowOf, type CallFilter, type CallRow } from "./call-filter";
import type { BrowserStat } from "./call-findings";

/**
 * Reading the history of calls for Admin (D-100). Numbers, times and the host only. Who else was in
 * a call never leaves this file: people are counted here, not listed.
 */

/** More than this at once would make the page slow. The page says so when it happens. */
export const MOST_ROWS = 100_000;

const COLUMNS = Prisma.sql`id, "meetingId", kind, "hostId", "codeEnd", repeats, "plannedAt",
  "plannedMin", "startedAt", "endedAt", ending, people, guests, phones, peak, "personSec",
  "hostWait", troubled, lost, "seenMin", "peopleMin", "cameraMin", "boardMin", "screenMin",
  "recordMin", "roomsMin"`;

/** Calls begun in a time, newest first. */
const callsBetween = (from: Date, to: Date) =>
  db().$queryRaw<CallRow[]>`
    SELECT ${COLUMNS} FROM call_record
    WHERE "startedAt" >= ${from} AND "startedAt" < ${to}
    ORDER BY "startedAt" DESC, id LIMIT ${MOST_ROWS}`;

/** The calls of a filter, those of the time before it, and when the history begins. */
export async function callsFor(f: CallFilter, zone: string, now = new Date(), before = true) {
  const time = windowOf(f, zone, now);
  const clock = clockFor(zone);
  const [all, earlier, first] = await Promise.all([
    callsBetween(time.from, new Date(time.to.getTime() + 1)),
    before ? callsBetween(time.beforeFrom, time.beforeTo) : [],
    db().callRecord.findFirst({ orderBy: { startedAt: "asc" }, select: { startedAt: true } }),
  ]);
  const only = (rows: CallRow[]) => rows.filter((r) => matches(r, f, clock, now));
  return {
    ...time,
    now,
    clock,
    rows: only(all),
    before: only(earlier),
    since: first?.startedAt ?? null,
    beforeKnown: first !== null && first.startedAt <= time.beforeFrom,
    cut: all.length === MOST_ROWS,
  };
}

/** The names of hosts, for staff who may see accounts. */
export async function hostNames(ids: (string | null)[]): Promise<Map<string, string>> {
  const known = [...new Set(ids.filter((x): x is string => x !== null))];
  if (known.length === 0) return new Map();
  const users = await db().user.findMany({
    where: { id: { in: known } },
    select: { id: true, name: true },
  });
  return new Map(users.map((u) => [u.id, u.name || "No name yet"]));
}

/** Ids of calls as a table to join. An array goes as one value, however many there are. */
const among = (rows: CallRow[]) =>
  Prisma.sql`(SELECT unnest(${rows.map((r) => r.id)}::text[]) AS id) c`;

/** Browsers and devices of the people in these calls, and how many had a bad connection. */
export async function machines(rows: CallRow[]) {
  if (rows.length === 0) return { browsers: [], devices: [], joinMs: null, joinSlow: null };
  const people = await db().$queryRaw<
    { browser: string; device: string; people: number; troubled: number }[]
  >`
    SELECT regexp_replace(browser, ' [0-9]+$', '') AS browser, device, count(*)::int AS people,
      count(*) FILTER (WHERE lost >= 2 OR weak >= 60)::int AS troubled
    FROM (
      SELECT max(s.browser) AS browser, max(s.device) AS device, sum(s.lost) AS lost,
        sum(s."weakSec") AS weak
      FROM call_stay s JOIN ${among(rows)} ON c.id = s."callId"
      WHERE s.browser IS NOT NULL
      GROUP BY s."callId", s."placeId"
    ) p GROUP BY 1, 2`;
  const [join] = await db().$queryRaw<{ half: number | null; slow: number | null }[]>`
    SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY s."joinMs") AS half,
      percentile_cont(0.9) WITHIN GROUP (ORDER BY s."joinMs") AS slow
    FROM call_stay s JOIN ${among(rows)} ON c.id = s."callId" WHERE s."joinMs" IS NOT NULL`;
  const by = (key: "browser" | "device"): BrowserStat[] =>
    [...Map.groupBy(people, (p) => p[key])]
      .map(([name, l]) => ({
        name,
        people: l.reduce((n, p) => n + p.people, 0),
        troubled: l.reduce((n, p) => n + p.troubled, 0),
      }))
      .sort((a, b) => b.people - a.people);
  return {
    browsers: by("browser"),
    devices: by("device"),
    joinMs: join?.half ?? null,
    joinSlow: join?.slow ?? null,
  };
}

/** The newest calls draw the same line as all of them, in a tenth of the time. */
const CURVE_CALLS = 3000;

/**
 * How many are still there after each tenth of a call, out of everyone who came at any time. Only
 * calls of ten minutes and three people or more, where leaving early means something.
 */
export async function stayCurve(rows: CallRow[]): Promise<{ calls: number; points: number[] }> {
  const long = rows
    .filter(
      (r) =>
        r.endedAt && r.people >= 3 && r.endedAt.getTime() - r.startedAt.getTime() >= 10 * 60_000,
    )
    .slice(0, CURVE_CALLS);
  if (long.length === 0) return { calls: 0, points: [] };
  const points = await db().$queryRaw<{ step: number; part: number }[]>`
    SELECT step::int, avg(part)::float AS part FROM (
      SELECT r.id, step, count(DISTINCT s."placeId") FILTER (
        WHERE s."joinedAt" <= r."startedAt" + (r."endedAt" - r."startedAt") * step / 20.0
          AND s."leftAt" >= r."startedAt" + (r."endedAt" - r."startedAt") * step / 20.0
      )::float / r.people AS part
      FROM call_record r JOIN ${among(long)} ON c.id = r.id
        JOIN call_stay s ON s."callId" = r.id CROSS JOIN generate_series(0, 20) step
      GROUP BY r.id, r.people, step
    ) x GROUP BY step ORDER BY step`;
  return { calls: long.length, points: points.map((p) => Math.min(1, p.part)) };
}

/** Most people in calls at the same minute. Known for as long as the minutes are kept. */
export async function mostPeople(from: Date, to: Date) {
  const [top] = await db().$queryRaw<{ at: Date; people: number }[]>`
    SELECT at, sum(people)::int AS people FROM call_pulse
    WHERE at >= ${from} AND at < ${to} GROUP BY at ORDER BY 2 DESC, at LIMIT 1`;
  return top ?? null;
}

/** People in calls through one day, for each five minutes. */
export async function peopleThrough(from: Date, to: Date) {
  return db().$queryRaw<{ slot: number; people: number }[]>`
    SELECT slot::int, max(people)::int AS people FROM (
      SELECT floor(extract(epoch FROM at - ${from}::timestamp) / 300) AS slot,
        sum(people) AS people
      FROM call_pulse WHERE at >= ${from} AND at < ${to} GROUP BY at
    ) x GROUP BY slot ORDER BY slot`;
}

/** Direct calls: how many were picked up, and how fast. */
export async function directCalls(from: Date, to: Date) {
  const [r] = await db().$queryRaw<
    { rang: number; answered: number; declined: number; missed: number; seconds: number | null }[]
  >`
    SELECT count(*) FILTER (WHERE state <> 'ringing')::int AS rang,
      count(*) FILTER (WHERE state = 'accepted')::int AS answered,
      count(*) FILTER (WHERE state = 'declined')::int AS declined,
      count(*) FILTER (WHERE state IN ('missed', 'cancelled'))::int AS missed,
      percentile_cont(0.5) WITHIN GROUP (ORDER BY extract(epoch FROM "answeredAt" - "createdAt"))
        FILTER (WHERE state = 'accepted' AND "answeredAt" IS NOT NULL) AS seconds
    FROM direct_call WHERE "createdAt" >= ${from} AND "createdAt" < ${to}`;
  return r!;
}

/** One call with each person's time in it, numbered and not named. */
export async function oneCall(id: string) {
  const call = await db().callRecord.findUnique({ where: { id } });
  if (!call) return null;
  const [stays, pulses, same, like] = await Promise.all([
    db().callStay.findMany({
      where: { callId: id },
      orderBy: [{ joinedAt: "asc" }, { id: "asc" }],
      select: {
        placeId: true,
        role: true,
        joinedAt: true,
        leftAt: true,
        device: true,
        browser: true,
        joinMs: true,
        lost: true,
        weakSec: true,
      },
    }),
    db().callPulse.findMany({ where: { callId: id }, orderBy: { at: "asc" } }),
    // The other dates of this meeting.
    db().$queryRaw<CallRow[]>`
      SELECT ${COLUMNS} FROM call_record WHERE "meetingId" = ${call.meetingId}
      ORDER BY "startedAt" DESC LIMIT 12`,
    // Calls of the same kind around then, to compare with.
    db().$queryRaw<{ seconds: number; people: number }[]>`
      SELECT extract(epoch FROM "endedAt" - "startedAt")::int AS seconds, people FROM call_record
      WHERE kind = ${call.kind} AND "endedAt" IS NOT NULL AND people > 1 AND id <> ${id}
        AND "startedAt" >= ${new Date(call.startedAt.getTime() - 90 * 86_400_000)}
      ORDER BY "startedAt" DESC LIMIT 2000`,
  ]);
  const people = [...Map.groupBy(stays, (s) => s.placeId).values()].map((list) => ({
    role: list[0]!.role,
    device: list.findLast((s) => s.device)?.device ?? null,
    browser: list.findLast((s) => s.browser)?.browser ?? null,
    joinMs: list.find((s) => s.joinMs !== null)?.joinMs ?? null,
    lost: list.reduce((n, s) => n + s.lost, 0),
    weakSec: list.reduce((n, s) => n + s.weakSec, 0),
    times: list.map((s) => ({ from: s.joinedAt, to: s.leftAt })),
  }));
  return { call, people, pulses, same, like };
}

/** Weeks of a first call, and how many of those people were in a call again in each week after. */
export async function returning(zone: string, today: string, weeks = 10) {
  const rows = await db().$queryRaw<{ first: string; later: number; people: number }[]>`
    WITH w AS (
      SELECT DISTINCT s."userId" AS who,
        date_trunc('week', s."joinedAt" AT TIME ZONE 'UTC' AT TIME ZONE ${zone})::date AS week
      FROM call_stay s JOIN call_record r ON r.id = s."callId"
      WHERE s."userId" IS NOT NULL AND r.people > 1
    ), f AS (SELECT who, min(week) AS first FROM w GROUP BY who)
    SELECT to_char(f.first, 'YYYY-MM-DD') AS first, ((w.week - f.first) / 7)::int AS later,
      count(*)::int AS people
    FROM w JOIN f USING (who)
    WHERE f.first > (${today}::date - ${weeks * 7}::int)
    GROUP BY 1, 2 ORDER BY 1, 2`;
  return [...Map.groupBy(rows, (r) => r.first)].map(([week, l]) => ({
    week,
    people: l.find((r) => r.later === 0)?.people ?? 0,
    later: new Map(l.map((r) => [r.later, r.people])),
  }));
}

/** People with an account who were in a call with someone, for each day, and guests. */
export async function peoplePerDay(from: Date, to: Date, zone: string) {
  return db().$queryRaw<{ day: string; people: number; guests: number }[]>`
    SELECT to_char(s."joinedAt" AT TIME ZONE 'UTC' AT TIME ZONE ${zone}, 'YYYY-MM-DD') AS day,
      count(DISTINCT s."userId")::int AS people,
      count(DISTINCT s."placeId") FILTER (WHERE s.role = 'guest')::int AS guests
    FROM call_stay s JOIN call_record r ON r.id = s."callId"
    WHERE s."joinedAt" >= ${from} AND s."joinedAt" <= ${to} AND r.people > 1
    GROUP BY 1`;
}

/** How Connect spreads: people brought in by someone else's call, and what they did next. */
export async function spread(from: Date, to: Date) {
  const [r] = await db().$queryRaw<
    {
      active: number;
      hosts: number;
      brought: number;
      again: number;
      hosted: number;
      newHosts: number;
      hostsAgain: number;
    }[]
  >`
    WITH m AS (
      SELECT s."userId" AS who, s."callId", s."joinedAt" AS at,
        coalesce(r."hostId" = s."userId", false) AS own
      FROM call_stay s JOIN call_record r ON r.id = s."callId"
      WHERE s."userId" IS NOT NULL AND r.people > 1
    ), f AS (
      SELECT DISTINCT ON (who) who, at, own, "callId" FROM m ORDER BY who, at, "callId"
    ), h AS (SELECT who, min(at) AS at FROM m WHERE own GROUP BY who)
    SELECT
      (SELECT count(DISTINCT who) FROM m WHERE at >= ${from} AND at <= ${to})::int AS active,
      (SELECT count(DISTINCT who) FROM m WHERE own AND at >= ${from} AND at <= ${to})::int AS hosts,
      count(*) FILTER (WHERE NOT f.own)::int AS brought,
      count(*) FILTER (WHERE NOT f.own AND EXISTS (
        SELECT 1 FROM m WHERE m.who = f.who AND m."callId" <> f."callId"))::int AS again,
      count(*) FILTER (WHERE NOT f.own AND h.who IS NOT NULL)::int AS hosted,
      (SELECT count(*) FROM h WHERE h.at >= ${from} AND h.at <= ${to})::int AS "newHosts",
      (SELECT count(*) FROM h WHERE h.at >= ${from} AND h.at <= ${to} AND EXISTS (
        SELECT 1 FROM m WHERE m.who = h.who AND m.own AND m.at > h.at + interval '12 hours'))::int
        AS "hostsAgain"
    FROM f LEFT JOIN h ON h.who = f.who WHERE f.at >= ${from} AND f.at <= ${to}`;
  return r!;
}

/** How many calls each person was in: once, a few times, or all the time. Counts of people. */
export async function howOften(from: Date, to: Date) {
  const rows = await db().$queryRaw<{ calls: number; people: number }[]>`
    SELECT calls, count(*)::int AS people FROM (
      SELECT s."userId", count(DISTINCT s."callId")::int AS calls
      FROM call_stay s JOIN call_record r ON r.id = s."callId"
      WHERE s."userId" IS NOT NULL AND r.people > 1
        AND s."joinedAt" >= ${from} AND s."joinedAt" <= ${to}
      GROUP BY 1
    ) x GROUP BY calls`;
  const bands: [string, number, number][] = [
    ["Once", 1, 1],
    ["2 or 3 times", 2, 3],
    ["4 to 9 times", 4, 9],
    ["10 to 24 times", 10, 24],
    ["25 times or more", 25, Infinity],
  ];
  return bands.map(([label, low, high]) => ({
    label,
    people: rows.filter((r) => r.calls >= low && r.calls <= high).reduce((n, r) => n + r.people, 0),
  }));
}

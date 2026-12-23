import "server-only";
import type { Soon } from "@/lib/soon";
import { whoIsHere } from "../calls/presence";
import { liveNowFor } from "../classes/live";
import { db } from "../db";
import { upcomingFor } from "../meetings/service";
import { classmatesAmong } from "./service";

const AHEAD_MS = 2 * 3_600_000;
const EARLY_MS = 15 * 60_000;
/** A place in a meeting is written down a moment before the media server has the person. */
const MARGIN_MS = 60_000;

/**
 * What begins within two hours and still waits for this person (D-069). Times and codes only: the
 * answer is shown on every page, also on one that others are looking at.
 */
export async function soonFor(
  me: { id: string; email: string; isMinor?: boolean | null },
  now = new Date(),
): Promise<Soon> {
  const t = now.getTime();
  const [upcoming, live] = await Promise.all([
    upcomingFor(me, now),
    liveNowFor(me.id, now).catch(() => []),
  ]);
  const near = upcoming.filter(
    (m) => m.kind === "scheduled" && !m.away && m.start.getTime() - t < AHEAD_MS,
  );
  const [known, been, learning] = await Promise.all([
    // As on Home: nobody outside their classes puts something in front of a person under 18.
    me.isMinor
      ? classmatesAmong(
          me.id,
          near.map((m) => m.hostId),
        )
      : null,
    db().meetingAttendee.findMany({
      where: {
        userId: me.id,
        meeting: {
          OR: [{ id: { in: near.map((m) => m.id) } }, { code: { in: live.map((c) => c.code) } }],
        },
      },
      select: {
        id: true,
        state: true,
        updatedAt: true,
        meeting: { select: { id: true, code: true, breakoutCount: true } },
      },
    }),
    live.length > 0
      ? db().classMember.findMany({
          where: {
            userId: me.id,
            role: "student",
            state: "active",
            classId: { in: live.map((c) => c.id) },
          },
          select: { classId: true },
        })
      : [],
  ]);
  const inside = new Set(live.flatMap((c) => c.ids));
  await Promise.all(
    been
      .filter((a) => a.state === "admitted" && !live.some((c) => c.code === a.meeting.code))
      .map(async (a) => {
        const here = await whoIsHere(a.meeting).catch(() => null);
        if (here?.ids.includes(a.id)) inside.add(a.id);
      }),
  );
  /** Is there now, or went in or was sent away this time: neither is asked in again. */
  const settled = (code: string, since: number) =>
    been.some(
      (a) =>
        a.meeting.code === code &&
        (inside.has(a.id) || (a.state !== "waiting" && a.updatedAt.getTime() >= since)),
    );
  return {
    now: now.toISOString(),
    meetings: near
      .filter(
        (m) =>
          (m.isHost || !known || known.has(m.hostId)) &&
          !settled(m.code, m.start.getTime() - EARLY_MS),
      )
      .map((m) => ({
        code: m.code,
        start: m.start.toISOString(),
        end: new Date(m.start.getTime() + m.durationMin * 60_000).toISOString(),
        host: m.isHost,
      })),
    classes: live
      .filter(
        (c) => learning.some((l) => l.classId === c.id) && !settled(c.code, c.since - MARGIN_MS),
      )
      .map((c) => ({ code: c.code })),
  };
}

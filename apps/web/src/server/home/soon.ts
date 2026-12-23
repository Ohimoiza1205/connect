import "server-only";
import type { Soon } from "@/lib/soon";
import { liveClassesFor } from "../classes/live";
import { db } from "../db";
import { upcomingFor } from "../meetings/service";
import { classmatesAmong } from "./service";

const AHEAD_MS = 2 * 3_600_000;
const EARLY_MS = 15 * 60_000;
const LESSON_MS = 3 * 3_600_000;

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
    liveClassesFor(me.id, now).catch(() => []),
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
        meetingId: true,
        state: true,
        updatedAt: true,
        meeting: { select: { code: true } },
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
  /** Went in already, or was sent away: neither is asked in again. */
  const settled = (code: string, since: number) =>
    been.some(
      (a) =>
        a.meeting.code === code &&
        (a.state === "removed" ||
          a.state === "denied" ||
          (a.state !== "waiting" && a.updatedAt.getTime() >= since)),
    );
  return {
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
      .filter((c) => learning.some((l) => l.classId === c.id) && !settled(c.code, t - LESSON_MS))
      .map((c) => ({ code: c.code })),
  };
}

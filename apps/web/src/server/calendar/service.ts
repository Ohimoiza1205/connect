import "server-only";
import { createHash } from "node:crypto";
import { serverEnv } from "@/lib/env";
import { randomToken, normaliseEmail } from "../crypto";
import { db } from "../db";
import { isAway } from "../meetings/absence";
import { buildFeed, changesFor, keptFor } from "../meetings/ics";
import { occurrencesOf } from "../meetings/series";
import type { Recurrence } from "../meetings/time";

export type CalendarEvent = {
  key: string;
  kind: "meeting" | "due";
  start: Date;
  end: Date | null;
  title: string;
  href: string;
  detail: string;
  /** Events with the same person or class share a colour. */
  colour: string;
  /** Due work the person has handed in. */
  done?: boolean;
};

const hash = (token: string) => createHash("sha256").update(token).digest("hex");

/** Scheduled meetings the person hosts or was invited to that can fall between two instants. */
async function meetingsFor(user: { id: string; email: string }, from: Date, to: Date) {
  // A meeting lasts at most a day, so one that began a day before `from` can still be on.
  const dayBefore = new Date(from.getTime() - 86_400_000);
  const email = normaliseEmail(user.email);
  return db().meeting.findMany({
    where: {
      status: "scheduled",
      kind: "scheduled",
      // A repeat that begins later can still have dates kept from before it was changed.
      AND: [
        { startsAt: { not: null } },
        { OR: [{ startsAt: { lt: to } }, { changes: { some: { startsAt: { lt: to } } } }] },
        {
          OR: [
            { recurrence: { not: "none" } },
            { startsAt: { gte: dayBefore } },
            { changes: { some: { startsAt: { gte: dayBefore } } } },
          ],
        },
      ],
      OR: [
        { hostId: user.id },
        {
          invites: { some: { OR: [{ userId: user.id }, { email }] } },
          // Someone the person blocked cannot put things on their calendar.
          host: { blockedBy: { none: { blockerId: user.id } } },
        },
      ],
    },
    include: {
      host: { select: { name: true } },
      changes: true,
      invites: {
        where: { OR: [{ userId: user.id }, { email }] },
        select: { absences: true },
      },
    },
    orderBy: { startsAt: "desc" },
    take: 1000,
  });
}

/**
 * When this person has a meeting, for their booking page (D-083). One they cannot come to leaves
 * the time free, and so does a booked one that the person who booked it cannot come to.
 */
export async function busyTimes(user: { id: string; email: string }, from: Date, to: Date) {
  const meetings = await meetingsFor(user, from, to);
  const booked = meetings.filter((m) => m.hostId === user.id && m.bookedById);
  const givenBack = new Set(
    (
      await db().meetingAbsence.findMany({
        where: { invite: { meetingId: { in: booked.map((m) => m.id) } } },
        select: { invite: { select: { meetingId: true, userId: true } } },
      })
    )
      .filter((a) =>
        booked.some((m) => m.id === a.invite.meetingId && m.bookedById === a.invite.userId),
      )
      .map((a) => a.invite.meetingId),
  );
  return meetings
    .filter((m) => !givenBack.has(m.id))
    .flatMap((m) =>
      occurrencesOf(m, from, to, 200)
        .filter((date) => m.hostId === user.id || !isAway(m.invites[0]?.absences, date))
        .map((date) => ({
          start: date.start,
          end: new Date(date.start.getTime() + date.durationMin * 60_000),
        })),
    );
}

/** Assignments with a due time in the person's active, not archived classes. */
async function dueFor(userId: string, from: Date, to: Date) {
  return db().assignment.findMany({
    where: {
      publishedAt: { not: null },
      dueAt: { gte: from, lt: to },
      classroom: { archivedAt: null, members: { some: { userId, state: "active" } } },
    },
    include: {
      classroom: {
        select: { id: true, name: true, members: { where: { userId }, select: { role: true } } },
      },
      submissions: { where: { studentId: userId }, select: { state: true } },
    },
    orderBy: { dueAt: "asc" },
    take: 500,
  });
}

/** Everything on the person's calendar between two instants (CAL-01). */
export async function calendarFor(
  user: { id: string; email: string },
  from: Date,
  to: Date,
): Promise<CalendarEvent[]> {
  const [meetings, due] = await Promise.all([
    meetingsFor(user, from, to),
    dueFor(user.id, from, to),
  ]);
  const events: CalendarEvent[] = [];
  for (const m of meetings) {
    for (const date of occurrencesOf(m, from, to)) {
      const { start, durationMin } = date;
      events.push({
        key: `${m.id}:${start.toISOString()}`,
        kind: "meeting",
        start,
        end: new Date(start.getTime() + durationMin * 60_000),
        title: m.title,
        href: `/meetings/${m.id}`,
        detail:
          m.hostId === user.id
            ? "You are the host"
            : isAway(m.invites[0]?.absences, date)
              ? "You said you can't come"
              : `With ${m.host.name}`,
        colour: m.hostId,
      });
    }
  }
  for (const a of due) {
    const teacher = a.classroom.members[0]?.role !== "student";
    const handedIn = a.submissions[0] && a.submissions[0].state !== "draft";
    events.push({
      key: `due:${a.id}`,
      kind: "due",
      start: a.dueAt!,
      end: null,
      title: a.title,
      href: `/classes/${a.classroom.id}/assignments/${a.id}`,
      detail: `${a.classroom.name}. ${teacher ? "Your class" : handedIn ? "Turned in" : "Not turned in yet"}`,
      colour: a.classroom.id,
      done: !teacher && Boolean(handedIn),
    });
  }
  return events.sort((x, y) => x.start.getTime() - y.start.getTime());
}

/** Turns on (or resets) the private feed address. Returns the token, shown only once. */
export async function resetCalendarToken(userId: string): Promise<string> {
  const token = randomToken();
  await db().user.update({ where: { id: userId }, data: { calendarTokenHash: hash(token) } });
  return token;
}

export async function turnOffCalendarFeed(userId: string) {
  await db().user.update({ where: { id: userId }, data: { calendarTokenHash: null } });
}

export function feedUrl(token: string): string {
  return new URL(`/api/calendar/${token}`, serverEnv().APP_URL).toString();
}

/** The feed for a token, or null when no active person has that token (CAL-03). */
export async function feedForToken(token: string, now = new Date()): Promise<string | null> {
  if (!/^[\w-]{40,64}$/.test(token)) return null;
  const user = await db().user.findUnique({ where: { calendarTokenHash: hash(token) } });
  if (!user || user.status !== "active" || user.deletionRequestedAt) return null;
  const app = serverEnv().APP_URL;
  const since = new Date(now.getTime() - 60 * 86_400_000);
  const until = new Date(now.getTime() + 365 * 86_400_000);
  const [meetings, due] = await Promise.all([
    meetingsFor(user, since, until),
    dueFor(user.id, since, until),
  ]);
  return buildFeed(
    "Connect",
    meetings.map((m) => ({
      id: m.id,
      title: m.title,
      startsAt: m.startsAt!,
      durationMin: m.durationMin,
      timeZone: m.timeZone,
      recurrence: m.recurrence as Recurrence,
      sequence: m.icsSequence,
      changes: changesFor(m),
      kept: keptFor(m),
      link: new URL(`/m/${m.code}`, app).toString(),
    })),
    due.map((a) => ({
      id: a.id,
      title: a.title,
      className: a.classroom.name,
      dueAt: a.dueAt!,
      link: new URL(`/classes/${a.classroom.id}/assignments/${a.id}`, app).toString(),
    })),
    now,
  );
}

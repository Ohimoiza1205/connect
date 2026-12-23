import "server-only";
import { db } from "../db";
import { occurrencesBetween, type Recurrence } from "../meetings/time";
import { notify } from "../notify/service";
import { untilText } from "./text";
import { closeExpiredBreakouts } from "../calls/breakouts";
import { closeStaleRecordings } from "../calls/recording";
import { expireCalls } from "../direct-calls/service";

export const MEETING_LEAD_MIN = 10;
export const DUE_LEAD_HOURS = 24;
const NOTIFICATION_DAYS = 90;

/** Records a reminder key once. False when it was already sent (CAL-02). */
export async function once(key: string): Promise<boolean> {
  const r = await db().reminderSent.createMany({ data: [{ key }], skipDuplicates: true });
  return r.count === 1;
}

/**
 * Do something once for a key. When it fails the key is given back, so the next minute tries again
 * instead of the reminder being lost. The work must be safe to repeat.
 */
export async function onceDone(key: string, work: () => Promise<unknown>): Promise<boolean> {
  if (!(await once(key))) return false;
  try {
    await work();
  } catch (error) {
    await db().reminderSent.deleteMany({ where: { key } });
    throw error;
  }
  return true;
}

/**
 * Reminders before meetings and due work, then clean-up. Safe to run every minute from several
 * places at once: each reminder is claimed in the database before it is sent.
 */
export async function runReminders(now = new Date()) {
  const prisma = db();
  let meetings = 0;
  let due = 0;

  const soon = new Date(now.getTime() + MEETING_LEAD_MIN * 60_000);
  const rows = await prisma.meeting.findMany({
    where: { status: "scheduled", kind: "scheduled", startsAt: { not: null, lte: soon } },
    include: { invites: { select: { userId: true } } },
    take: 5000,
  });
  for (const m of rows) {
    const starts = occurrencesBetween(
      m.startsAt!,
      m.durationMin,
      m.recurrence as Recurrence,
      m.timeZone,
      now,
      soon,
      3,
    ).filter((s) => s.getTime() > now.getTime());
    for (const start of starts) {
      const people = [m.hostId, ...m.invites.map((i) => i.userId).filter((x): x is string => !!x)];
      const told = await onceDone(`meeting:${m.id}:${start.toISOString()}`, () =>
        notify(people, {
          type: "meeting_reminder",
          title: `${m.title} starts ${untilText(start.getTime() - now.getTime())}`,
          href: `/m/${m.code}`,
        }),
      );
      if (told) meetings++;
    }
  }

  const dueSoon = await prisma.assignment.findMany({
    where: {
      dueAt: { gt: now, lte: new Date(now.getTime() + DUE_LEAD_HOURS * 3_600_000) },
      classroom: { archivedAt: null },
    },
    include: {
      classroom: { select: { name: true } },
      submissions: { where: { state: { not: "draft" } }, select: { studentId: true } },
    },
    take: 2000,
  });
  for (const a of dueSoon) {
    const done = new Set(a.submissions.map((s) => s.studentId));
    const students = await prisma.classMember.findMany({
      where: { classId: a.classId, role: "student", state: "active" },
      select: { userId: true },
    });
    const told = await onceDone(`due:${a.id}:${a.dueAt!.toISOString()}`, () =>
      notify(
        students.map((s) => s.userId).filter((id) => !done.has(id)),
        {
          type: "deadline_reminder",
          title: `${a.title} is due ${untilText(a.dueAt!.getTime() - now.getTime())}`,
          body: `${a.classroom.name}. You have not turned it in yet.`,
          href: `/classes/${a.classId}/assignments/${a.id}`,
        },
      ),
    );
    if (told) due++;
  }

  // Clean-up: calls that were never answered, old notifications and reminder keys.
  await expireCalls(now);
  const breakoutsClosed = await closeExpiredBreakouts(now);
  await closeStaleRecordings(now);
  const [oldNotes] = await Promise.all([
    prisma.notification.deleteMany({
      where: { createdAt: { lt: new Date(now.getTime() - NOTIFICATION_DAYS * 86_400_000) } },
    }),
    prisma.reminderSent.deleteMany({
      where: { createdAt: { lt: new Date(now.getTime() - 30 * 86_400_000) } },
    }),
  ]);
  return { meetings, due, breakoutsClosed, deletedNotifications: oldNotes.count };
}

import "server-only";
import { db } from "../db";
import { isAway } from "../meetings/absence";
import { occurrencesOf } from "../meetings/series";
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

/** Every meeting that could start in the window, in pages, so none is missed however many exist. */
async function* startingMeetings(now: Date, soon: Date) {
  let after: string | undefined;
  for (;;) {
    const page = await db().meeting.findMany({
      where: {
        status: "scheduled",
        kind: "scheduled",
        startsAt: { not: null },
        OR: [
          { recurrence: { not: "none" }, startsAt: { lte: soon } },
          // The first date can be moved to before the repeat begins.
          { changes: { some: { startsAt: { gt: now, lte: soon } } } },
          { startsAt: { gt: now, lte: soon } },
        ],
        ...(after ? { id: { gt: after } } : {}),
      },
      include: {
        invites: { select: { userId: true, email: true, absences: true } },
        changes: true,
      },
      orderBy: { id: "asc" },
      take: 1000,
    });
    yield* page;
    if (page.length < 1000) return;
    after = page.at(-1)!.id;
  }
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
  for await (const m of startingMeetings(now, soon)) {
    const starts = occurrencesOf(m, now, soon, 3).filter((o) => o.start.getTime() > now.getTime());
    for (const date of starts) {
      const { start } = date;
      const told = await onceDone(`meeting:${m.id}:${start.toISOString()}`, async () => {
        // Someone invited before they had an account is found by the address the invite went to.
        // Someone who cannot come needs no reminder.
        const coming = m.invites.filter((i) => !isAway(i.absences, date));
        const byEmail = coming.filter((i) => !i.userId).map((i) => i.email);
        const joined = byEmail.length
          ? await prisma.user.findMany({
              where: { email: { in: byEmail }, emailVerified: true, status: "active" },
              select: { id: true },
            })
          : [];
        const people = new Set([
          ...coming.flatMap((i) => (i.userId ? [i.userId] : [])),
          ...joined.map((u) => u.id),
        ]);
        const reminder = {
          type: "meeting_reminder" as const,
          title: `${m.title} starts ${untilText(start.getTime() - now.getTime())}`,
          href: `/m/${m.code}`,
        };
        // Named as coming from the host, so people who blocked them are left alone.
        await notify([...people], { ...reminder, actorId: m.hostId });
        await notify([m.hostId], reminder, { chargeTo: m.hostId });
      });
      if (told) meetings++;
    }
  }

  const dueSoon = await prisma.assignment.findMany({
    where: {
      publishedAt: { not: null },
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
        { chargeTo: a.authorId },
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

import "server-only";
import { SIGNUP_INVITE_DAYS } from "../admin/joining";
import { db } from "../db";

const DAY = 24 * 60 * 60 * 1000;

/**
 * Retention periods (PRIV-13, D-036). Each matches a line in the privacy policy's "How long we
 * keep it" section; change both together. Notifications (90 days) and reminder records (30 days)
 * are cleared by the reminders job, and whiteboard version limits by the sync server.
 */
export const RETENTION = {
  /** Sign-in sessions: "up to 90 days" (expired ones go at once). */
  leftClassDays: 90,
  sessionDays: 90,
  /** Security logs (audit events): "up to 12 months". */
  auditDays: 365,
  /** That an email was sent (its kind and time, never the email): "7 days". */
  emailRecordDays: 7,
  /** Counts of server errors. Not about anyone. */
  errorCountDays: 30,
  /** Meeting details: "12 months" after the meeting was last used. */
  meetingDays: 365,
  /** Lesson replays: "12 months" after the lesson, with everyone's voices. */
  lessonDays: 365,
  /** Direct call records, with the meeting details. */
  callDays: 365,
  /** Records of calls: "12 months". How each minute of them was: "90 days". */
  callRecordDays: 365,
  callMinuteDays: 90,
  /** Abuse reports, and feedback as a support request: "24 months". */
  reportDays: 730,
} as const;

export function cutoff(now: Date, days: number): Date {
  return new Date(now.getTime() - days * DAY);
}

/**
 * Whether a meeting is old enough to delete: nothing is planned in it and it was last changed or
 * used (someone joined, or the host ended it) more than a year ago. Repeating meetings stay while
 * people use them; class meetings stay with their class.
 */
export function meetingExpired(
  m: {
    status: string;
    recurrence: string;
    updatedAt: Date;
    startsAt: Date | null;
    isClass: boolean;
  },
  now: Date,
): boolean {
  if (m.isClass) return false;
  const old = cutoff(now, RETENTION.meetingDays);
  if (m.updatedAt > old) return false;
  if (m.status !== "scheduled") return true;
  if (m.recurrence !== "none") return true;
  return !m.startsAt || m.startsAt < old;
}

/** Delete what has passed its retention period. Safe to run any number of times. */
export async function runRetention(now = new Date()) {
  const prisma = db();
  const [sessions, verifications, counters, audits, reports, calls, staffSessions, staffCodes] =
    await Promise.all([
      prisma.session.deleteMany({
        where: {
          OR: [
            { expiresAt: { lt: now } },
            { createdAt: { lt: cutoff(now, RETENTION.sessionDays) } },
          ],
        },
      }),
      prisma.verification.deleteMany({ where: { expiresAt: { lt: now } } }),
      prisma.rateBucket.deleteMany({ where: { expiresAt: { lt: now } } }),
      prisma.auditEvent.deleteMany({
        where: { createdAt: { lt: cutoff(now, RETENTION.auditDays) } },
      }),
      prisma.userReport.deleteMany({
        where: { createdAt: { lt: cutoff(now, RETENTION.reportDays) } },
      }),
      prisma.directCall.deleteMany({
        where: { createdAt: { lt: cutoff(now, RETENTION.callDays) } },
      }),
      prisma.staffSession.deleteMany({ where: { expiresAt: { lt: now } } }),
      prisma.staffLoginCode.deleteMany({ where: { expiresAt: { lt: cutoff(now, 1) } } }),
    ]);

  await prisma.signupInvite.deleteMany({
    where: { createdAt: { lt: cutoff(now, SIGNUP_INVITE_DAYS) } },
  });
  await prisma.feedback.deleteMany({
    where: { createdAt: { lt: cutoff(now, RETENTION.reportDays) } },
  });
  await prisma.parentAccess.deleteMany({ where: { expiresAt: { lt: now } } });

  // Who left a class by themselves: only kept so that they can still report someone from it.
  await prisma.classRemoval.deleteMany({
    where: { left: true, removedAt: { lt: cutoff(now, RETENTION.leftClassDays) } },
  });

  const emails = await prisma.emailJob.deleteMany({
    where: { finishedAt: { lt: cutoff(now, RETENTION.emailRecordDays) } },
  });

  // A repeating or class meeting lives on, but what was written on one of its days does not.
  const meetingDays = await prisma.meetingDay.deleteMany({
    where: { day: { lt: cutoff(now, RETENTION.meetingDays).toISOString().slice(0, 10) } },
  });

  await prisma.meetingVisit.deleteMany({
    where: { day: { lt: cutoff(now, RETENTION.meetingDays).toISOString().slice(0, 10) } },
  });

  // A file is saved just before the thing it belongs to. When that second step fails, nobody can
  // see or remove the file, and it would use up their space for good.
  const looseFiles = await prisma.storedFile.deleteMany({
    where: {
      createdAt: { lt: cutoff(now, 1) },
      material: { is: null },
      attachment: { is: null },
      submissionItem: { is: null },
      directMessage: { is: null },
    },
  });

  const callRecords = await prisma.callRecord.deleteMany({
    where: { startedAt: { lt: cutoff(now, RETENTION.callRecordDays) } },
  });
  await prisma.callPulse.deleteMany({
    where: { at: { lt: cutoff(now, RETENTION.callMinuteDays) } },
  });

  const errors = await prisma.errorCount.deleteMany({
    where: { hour: { lt: cutoff(now, RETENTION.errorCountDays) } },
  });

  // Practice calls are for the moment. A whiteboard that was drawn on stays with its owner.
  const practice = { kind: "practice", updatedAt: { lt: cutoff(now, 1) } };
  await prisma.board.deleteMany({ where: { meeting: practice, editedAt: null } });
  await prisma.meeting.deleteMany({ where: practice });
  const lessons = await prisma.lessonReplay.deleteMany({
    where: { startedAt: { lt: cutoff(now, RETENTION.lessonDays) } },
  });

  const candidates = await prisma.meeting.findMany({
    where: {
      updatedAt: { lt: cutoff(now, RETENTION.meetingDays) },
      classroom: { is: null },
      OR: [
        { status: { not: "scheduled" } },
        { recurrence: { not: "none" } },
        { startsAt: null },
        { startsAt: { lt: cutoff(now, RETENTION.meetingDays) } },
      ],
      // Not used in the last year either.
      attendees: { none: { updatedAt: { gte: cutoff(now, RETENTION.meetingDays) } } },
      visits: { none: {} },
    },
    select: {
      id: true,
      status: true,
      recurrence: true,
      updatedAt: true,
      startsAt: true,
      classroom: { select: { id: true } },
    },
    // Filtered here as well as in meetingExpired, so rows that must stay cannot fill the batch
    // and hide the ones that are due.
    orderBy: { updatedAt: "asc" },
    take: 500,
  });
  const expired = candidates
    .filter((m) => meetingExpired({ ...m, isClass: Boolean(m.classroom) }, now))
    .map((m) => m.id);
  const meetings = expired.length
    ? (await prisma.meeting.deleteMany({ where: { id: { in: expired } } })).count
    : 0;

  return {
    sessions: sessions.count,
    verifications: verifications.count,
    counters: counters.count,
    audits: audits.count,
    reports: reports.count,
    calls: calls.count,
    callRecords: callRecords.count,
    staffSessions: staffSessions.count,
    staffCodes: staffCodes.count,
    emails: emails.count,
    errors: errors.count,
    looseFiles: looseFiles.count,
    meetings,
    meetingDays: meetingDays.count,
    lessons: lessons.count,
  };
}

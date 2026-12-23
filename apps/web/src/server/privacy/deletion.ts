import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { DELETION_GRACE_DAYS, ERASING, WITHDRAWN_DAYS } from "../account";
import { audit } from "../audit";
import { deletingMeetings, disconnectPerson } from "../calls/live";
import { CAN_TAKE_OVER } from "../classes/leaving";
import { keepBoardsOf, transferOwnership } from "../classes/service";
import { db } from "../db";
import { forgetAddress } from "../email/outbox";
import { graduate } from "../guardian-age";
import { lockUser } from "../lock-user";

const DAY = 24 * 60 * 60 * 1000;
/** Accounts of 12-year-olds whose parent never answered are erased after this many days. */
export const UNAPPROVED_MINOR_DAYS = 30;

/**
 * Before erasing a teacher, hand each class they own to its longest-serving co-teacher, so students
 * keep their class. Classes with no co-teacher are erased
 * with the account (the privacy policy says class data lasts until the owner deletes it).
 */
async function handOverClasses(userId: string) {
  const prisma = db();
  const owned = await prisma.classroom.findMany({ where: { ownerId: userId } });
  for (const c of owned) {
    const next = await prisma.classMember.findFirst({
      where: { classId: c.id, ...CAN_TAKE_OVER },
      orderBy: { createdAt: "asc" },
    });
    if (!next || !(await transferOwnership(c, next.userId))) continue;
    await audit("class_ownership_transferred", {
      actorKind: "system",
      targetId: c.id,
      meta: { reason: "owner_account_erased" },
    });
  }
}

/** In place of an announcement whose author is gone, above the answers that others wrote. */
const POST_GONE = "(The person who wrote this has left Connect. The answers are kept.)";

/**
 * What a teacher made for a class belongs to the class: its assignments, with everything students
 * handed in and every grade, its materials, and the files on them. They pass to the class's owner,
 * also in classes this teacher left long ago. Of a whiteboard the class keeps a copy as it is now:
 * older versions and things that were wiped off are the teacher's own. What they wrote under their
 * own name (announcements, comments, messages) goes with them, but answers by others stay.
 */
async function leaveWorkToClasses(userId: string) {
  const prisma = db();
  const theirs = { board: { ownerId: userId } };
  const [m, t] = await Promise.all([
    prisma.classMaterial.findMany({
      where: theirs,
      select: { classroom: { select: { id: true, ownerId: true } } },
    }),
    prisma.assignmentAttachment.findMany({
      where: theirs,
      select: { assignment: { select: { classroom: { select: { id: true, ownerId: true } } } } },
    }),
  ]);
  const classes = new Map(
    [...m.map((x) => x.classroom), ...t.map((x) => x.assignment.classroom)].map((c) => [
      c.id,
      c.ownerId,
    ]),
  );
  for (const [id, ownerId] of classes)
    if (ownerId !== userId) await keepBoardsOf(id, userId, ownerId);
  await prisma.$transaction([
    prisma.$executeRaw`
      UPDATE stored_file f SET "ownerId" = c."ownerId"
      FROM class_material m JOIN classroom c ON c.id = m."classId"
      WHERE m."fileId" = f.id AND f."ownerId" = ${userId}`,
    prisma.$executeRaw`
      UPDATE stored_file f SET "ownerId" = c."ownerId"
      FROM assignment_attachment t JOIN assignment a ON a.id = t."assignmentId"
        JOIN classroom c ON c.id = a."classId"
      WHERE t."fileId" = f.id AND f."ownerId" = ${userId}`,
    prisma.$executeRaw`
      UPDATE class_material m SET "authorId" = c."ownerId"
      FROM classroom c WHERE c.id = m."classId" AND m."authorId" = ${userId}`,
    prisma.$executeRaw`
      UPDATE assignment a SET "authorId" = c."ownerId"
      FROM classroom c WHERE c.id = a."classId" AND a."authorId" = ${userId}`,
    prisma.$executeRaw`
      UPDATE class_post p SET "authorId" = c."ownerId", body = ${POST_GONE}
      FROM classroom c WHERE c.id = p."classId" AND p."authorId" = ${userId} AND c."ownerId" <> ${userId}
        AND EXISTS (SELECT 1 FROM class_comment r WHERE r."postId" = p.id AND r."authorId" <> ${userId})`,
  ]);
}

type ErasureReason = "requested" | "unapproved_minor" | "parent_declined" | "parent_withdrew";

/**
 * The last moment to stop: from here the account counts as long overdue, so nothing can bring it
 * back halfway, and a clean-up that fails is taken up by the next one.
 */
export async function claimForErasure(
  userId: string,
  still: Prisma.UserWhereInput = {},
): Promise<boolean> {
  return db().$transaction(async (tx) => {
    await lockUser(tx, userId);
    if ((await tx.user.count({ where: { AND: [{ id: userId }, still] } })) === 0) return false;
    await tx.user.update({
      where: { id: userId },
      data: { deletionRequestedAt: ERASING, deletionByStaff: true },
    });
    return true;
  });
}

/** Erase one account and everything that belongs only to it (database cascades do the rest). */
export async function eraseAccount(userId: string, reason: ErasureReason) {
  await handOverClasses(userId);
  await leaveWorkToClasses(userId);
  const prisma = db();
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
  if (!user) return;
  // Rows that name the person without a link the database could follow (PRIV-04). Other people's
  // meetings keep their history, only without this person's name and address.
  await disconnectPerson(userId);
  const steps = await deletingMeetings({ hostId: userId }, () =>
    prisma.$transaction([
      prisma.meetingAttendee.deleteMany({ where: { userId } }),
      prisma.meetingInvite.deleteMany({ where: { OR: [{ userId }, { email: user.email }] } }),
      prisma.classInvite.deleteMany({ where: { email: user.email } }),
      prisma.signupInvite.deleteMany({ where: { email: user.email } }),
      prisma.meetingRecording.updateMany({
        where: { userId },
        data: { userId: null, name: "Deleted account" },
      }),
      prisma.user.deleteMany({ where: { id: userId } }),
    ]),
  );
  // Two runs of the jobs at once, during an update for example: the other one was first.
  if (steps[5].count === 0) return;
  // Email still waiting to go to them is dropped, and so is the record of what was sent.
  await forgetAddress(user.email);
  // The audit entry keeps only the id, which no longer points to anyone.
  await audit("account_erased", { actorKind: "system", targetId: userId, meta: { reason } });
}

/**
 * Children nobody answered for in 30 days. A question that was asked in the last week is still
 * open (for 45 days at most: asking again and again must not keep an account), and after an answer that did not settle it ("this is not my child") or a pause that staff
 * ended, the time starts again.
 */
async function unapprovedSince(now: Date): Promise<Prisma.UserWhereInput> {
  const since = new Date(now.getTime() - UNAPPROVED_MINOR_DAYS * DAY);
  const unpaused = await db().auditEvent.findMany({
    where: { action: "admin_reactivated_user", createdAt: { gt: since } },
    select: { targetId: true },
  });
  return {
    status: "pending_guardian",
    guardianWithdrawnAt: null,
    createdAt: { lte: since },
    id: { notIn: unpaused.map((e) => e.targetId).filter((x): x is string => Boolean(x)) },
    guardianRequests: {
      none: { decision: { in: ["not_parent", "replaced"] }, decidedAt: { gt: since } },
    },
    OR: [
      { createdAt: { lte: new Date(since.getTime() - 15 * DAY) } },
      { guardianRequests: { none: { decidedAt: null, expiresAt: { gt: now } } } },
    ],
  };
}

/**
 * Erase accounts whose deletion grace period has ended (PRIV-04), and accounts of children whose
 * parent never approved them. Runs from the jobs tick; a few at a time.
 */
export async function eraseDueAccounts(now = new Date(), limit = 20) {
  const prisma = db();
  const graceOver = {
    deletionRequestedAt: { lte: new Date(now.getTime() - DELETION_GRACE_DAYS * DAY) },
  };
  const due = await prisma.user.findMany({
    where: graceOver,
    select: { id: true },
    take: limit,
  });
  // Children who turned 13 while they waited need nobody's permission any more.
  const waiting = await prisma.user.findMany({
    where: await unapprovedSince(now),
    select: { id: true },
    take: limit,
  });
  const unapproved = [];
  for (const u of waiting) if (!(await graduate(u.id))) unapproved.push(u);
  const lists: [ErasureReason, Prisma.UserWhereInput, { id: string }[] | null][] = [
    ["requested", graceOver, due],
    // A parent said no, and erasing the account did not finish then.
    [
      "parent_declined",
      {
        status: { not: "active" },
        guardianWithdrawnAt: null,
        guardianRequests: { some: { decision: "declined" }, none: { agreedTo: { not: null } } },
      },
      null,
    ],
    [
      "parent_withdrew",
      { guardianWithdrawnAt: { lte: new Date(now.getTime() - WITHDRAWN_DAYS * DAY) } },
      null,
    ],
    ["unapproved_minor", await unapprovedSince(now), unapproved],
  ];
  // One account that cannot be erased must not keep everyone after it waiting.
  let erased = 0;
  let failure: unknown;
  for (const [reason, still, found] of lists) {
    const list =
      found ?? (await prisma.user.findMany({ where: still, select: { id: true }, take: limit }));
    for (const u of list) {
      try {
        // Someone may have answered, or kept their account, since the list was made.
        if (!(await claimForErasure(u.id, still))) continue;
        await eraseAccount(u.id, reason);
        erased++;
      } catch (error) {
        failure ??= error;
      }
    }
  }
  if (failure) throw failure;
  return erased;
}

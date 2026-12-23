import "server-only";
import { DELETION_GRACE_DAYS } from "../account";
import { audit } from "../audit";
import { deletingMeetings, disconnectPerson } from "../calls/live";
import { transferOwnership } from "../classes/service";
import { db } from "../db";
import { forgetAddress } from "../email/outbox";

const DAY = 24 * 60 * 60 * 1000;
/** Accounts of 12-year-olds whose parent never answered are erased after this many days. */
export const UNAPPROVED_MINOR_DAYS = 30;

/**
 * Before erasing a teacher, hand each class they own to its longest-serving co-teacher, with the
 * class's boards and files, so students keep their class. Classes with no co-teacher are erased
 * with the account (the privacy policy says class data lasts until the owner deletes it).
 */
async function handOverClasses(userId: string) {
  const prisma = db();
  const owned = await prisma.classroom.findMany({ where: { ownerId: userId } });
  for (const c of owned) {
    const next = await prisma.classMember.findFirst({
      where: { classId: c.id, role: "coteacher", state: "active" },
      orderBy: { createdAt: "asc" },
    });
    if (!next || !(await transferOwnership(c, next.userId))) continue;
    // Boards and files the leaving teacher shared in this class move to the new owner.
    const [materials, attachments] = await Promise.all([
      prisma.classMaterial.findMany({
        where: { classId: c.id, authorId: userId },
        select: { id: true, boardId: true, fileId: true },
      }),
      prisma.assignmentAttachment.findMany({
        where: { assignment: { classId: c.id } },
        select: { boardId: true, fileId: true },
      }),
    ]);
    const boardIds = [...materials, ...attachments].map((x) => x.boardId).filter(Boolean);
    const fileIds = [...materials, ...attachments].map((x) => x.fileId).filter(Boolean);
    await prisma.$transaction([
      prisma.board.updateMany({
        where: { id: { in: boardIds as string[] }, ownerId: userId },
        data: { ownerId: next.userId },
      }),
      prisma.storedFile.updateMany({
        where: { id: { in: fileIds as string[] }, ownerId: userId },
        data: { ownerId: next.userId },
      }),
      prisma.classMaterial.updateMany({
        where: { classId: c.id, authorId: userId },
        data: { authorId: next.userId },
      }),
      prisma.assignment.updateMany({
        where: { classId: c.id, authorId: userId },
        data: { authorId: next.userId },
      }),
    ]);
    await audit("class_ownership_transferred", {
      actorKind: "system",
      targetId: c.id,
      meta: { reason: "owner_account_erased" },
    });
  }
}

/** Erase one account and everything that belongs only to it (database cascades do the rest). */
export async function eraseAccount(userId: string, reason: "requested" | "unapproved_minor") {
  await handOverClasses(userId);
  const prisma = db();
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
  if (!user) return;
  // Rows that name the person without a link the database could follow (PRIV-04). Other people's
  // meetings keep their history, only without this person's name and address.
  await disconnectPerson(userId);
  await deletingMeetings({ hostId: userId }, () =>
    prisma.$transaction([
      prisma.meetingAttendee.deleteMany({ where: { userId } }),
      prisma.meetingInvite.deleteMany({ where: { OR: [{ userId }, { email: user.email }] } }),
      prisma.classInvite.deleteMany({ where: { email: user.email } }),
      prisma.meetingRecording.updateMany({
        where: { userId },
        data: { userId: null, name: "Deleted account" },
      }),
      prisma.user.delete({ where: { id: userId } }),
    ]),
  );
  // Email still waiting to go to them is dropped, and so is the record of what was sent.
  await forgetAddress(user.email);
  // The audit entry keeps only the id, which no longer points to anyone.
  await audit("account_erased", { actorKind: "system", targetId: userId, meta: { reason } });
}

/**
 * Erase accounts whose deletion grace period has ended (PRIV-04), and accounts of children whose
 * parent never approved them. Runs from the jobs tick; a few at a time.
 */
export async function eraseDueAccounts(now = new Date(), limit = 20) {
  const prisma = db();
  const due = await prisma.user.findMany({
    where: { deletionRequestedAt: { lte: new Date(now.getTime() - DELETION_GRACE_DAYS * DAY) } },
    select: { id: true },
    take: limit,
  });
  const waitedSince = new Date(now.getTime() - UNAPPROVED_MINOR_DAYS * DAY);
  const unpaused = await prisma.auditEvent.findMany({
    where: { action: "admin_reactivated_user", createdAt: { gt: waitedSince } },
    select: { targetId: true },
  });
  const unapproved = await prisma.user.findMany({
    where: {
      status: "pending_guardian",
      createdAt: { lte: waitedSince },
      // A child staff un-paused lately gets the full time again for a parent to answer.
      id: { notIn: unpaused.map((e) => e.targetId).filter((x): x is string => Boolean(x)) },
    },
    select: { id: true },
    take: limit,
  });
  // One account that cannot be erased must not keep everyone after it waiting.
  let erased = 0;
  let failure: unknown;
  for (const [list, reason] of [
    [due, "requested"],
    [unapproved, "unapproved_minor"],
  ] as const) {
    for (const u of list) {
      try {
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

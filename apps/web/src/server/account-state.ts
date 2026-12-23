import "server-only";
import { restingStatus } from "./age";
import { disconnectPerson, endHostedRooms } from "./calls/live";
import { tellClassesOf } from "./classes/leaving";
import { db } from "./db";
import { lockUser } from "./lock-user";
import { errorText, log } from "./ops/log";

/**
 * Pausing and un-pausing an account. Everything that takes a person's access away goes through
 * here, so signing them out, dropping their calls and closing their boards cannot be forgotten.
 */

/** End what the person is connected to now: calls, boards, and calls they host. */
export async function cutConnections(userId: string) {
  await Promise.all([disconnectPerson(userId), endHostedRooms(userId)]);
}

/** False when the account was already paused (or is gone). */
export async function suspendUser(userId: string): Promise<boolean> {
  const prisma = db();
  const [changed] = await prisma.$transaction([
    prisma.user.updateMany({
      where: { id: userId, status: { not: "suspended" } },
      data: { status: "suspended" },
    }),
    prisma.session.deleteMany({ where: { userId } }),
  ]);
  if (changed.count !== 1) return false;
  await cutConnections(userId);
  await classesHear(userId);
  return true;
}

/** Returns the status the account now has, or null when it was not paused. */
export async function reactivateUser(
  userId: string,
): Promise<"active" | "pending_guardian" | null> {
  const status = await db().$transaction(async (tx) => {
    await lockUser(tx, userId);
    const user = await tx.user.findUnique({
      where: { id: userId },
      select: {
        status: true,
        birthDate: true,
        onboardedAt: true,
        guardianWithdrawnAt: true,
        guardianRequests: { where: { decision: "approved" }, select: { id: true }, take: 1 },
      },
    });
    if (user?.status !== "suspended") return null;
    const status = restingStatus({ ...user, approvedByGuardian: user.guardianRequests.length > 0 });
    await tx.user.update({ where: { id: userId }, data: { status } });
    return status;
  });
  if (status) await classesHear(userId);
  return status;
}

/** A class can end, or go on, with whether a teacher of it can still take it over (D-070). */
export async function classesHear(userId: string): Promise<void> {
  await tellClassesOf(userId).catch((e: unknown) =>
    log("error", "class_end_not_told", { error: errorText(e) }),
  );
}

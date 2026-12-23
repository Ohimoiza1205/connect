import "server-only";
import { needsGuardian } from "./age";
import { db } from "./db";
import { lockUser } from "./lock-user";

/**
 * Someone who turned 13 while they waited for an answer decides alone now. Not after a parent took
 * permission back or said no: that was an answer (D-OPEN-21).
 */
export async function graduate(userId: string): Promise<boolean> {
  return db().$transaction(async (tx) => {
    await lockUser(tx, userId);
    const user = await tx.user.findUnique({
      where: { id: userId },
      select: {
        status: true,
        birthDate: true,
        guardianWithdrawnAt: true,
        guardianRequests: { where: { decision: "declined" }, select: { id: true }, take: 1 },
      },
    });
    if (user?.status !== "pending_guardian" || !user.birthDate) return false;
    if (user.guardianWithdrawnAt || user.guardianRequests.length > 0) return false;
    if (needsGuardian(user.birthDate)) return false;
    await tx.guardianRequest.updateMany({
      where: { userId, decidedAt: null },
      data: { decidedAt: new Date(), decision: "superseded" },
    });
    await tx.user.update({ where: { id: userId }, data: { status: "active" } });
    return true;
  });
}

import "server-only";
import { db } from "./db";
import { isTipId } from "./tips";

/** Closes a tip. "Don't show tips again" turns all tips off for this account (D-026). */
export async function closeTip(userId: string, tipId: string, never: boolean) {
  if (never) await db().user.update({ where: { id: userId }, data: { tipsOff: true } });
  if (!isTipId(tipId)) return;
  await db().tipDismissal.upsert({
    where: { userId_tipId: { userId, tipId } },
    create: { userId, tipId },
    update: {},
  });
}

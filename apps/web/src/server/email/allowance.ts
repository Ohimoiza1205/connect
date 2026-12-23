import "server-only";
import { serverEnv } from "@/lib/env";
import { db } from "../db";
import { reserve } from "../rate";
import { personShare } from "./rules";

/**
 * Everybody on Connect shares one mailbox with a daily limit. One person, a script or a stolen
 * session gets a share of it and no more (D-070). Each kind has its own, so that giving back 28
 * papers never stands in the way of moving a lesson:
 *
 * - `meeting`: invitations to meetings and classes, and what changes about a meeting
 * - `cancel`: that people need not come
 * - `news`: the email that goes with a notification
 */
export type MailPot = "meeting" | "cancel" | "news";

const DAY = 86_400;
const keyOf = (pot: MailPot, userId: string) => `${pot}-mail:${userId}`;
export const mailShare = () => personShare(serverEnv().EMAIL_DAILY_LIMIT);

export async function mailLeft(pot: MailPot, userId: string): Promise<number> {
  const row = await db().rateBucket.findUnique({ where: { key: keyOf(pot, userId) } });
  return Math.max(0, mailShare() - (row && row.expiresAt > new Date() ? row.count : 0));
}

/** Take this many emails from someone's day, all or nothing. */
export const takeMail = (pot: MailPot, userId: string, amount: number) =>
  reserve(keyOf(pot, userId), mailShare(), DAY, amount);

/**
 * Take as many as there are, up to this many, and say how many that was. For a change that is true
 * whether or not everyone hears of it: the change is made, and the person is told who did not.
 */
export async function takeUpTo(pot: MailPot, userId: string, amount: number): Promise<number> {
  // Someone else can take some between looking and taking. Then look again.
  for (let i = 0; i < 3 && amount > 0; i++) {
    const some = Math.min(amount, await mailLeft(pot, userId));
    if (some === 0) return 0;
    if (await takeMail(pot, userId, some)) return some;
  }
  return 0;
}

/** For more invitations than fit. */
export const invitesLeftText = (left: number) =>
  left === 0
    ? "You have sent a lot of invitations today. Please try again tomorrow, or share the link yourself."
    : `You can invite ${left} more ${left === 1 ? "person" : "people"} by email today. Share the link with the others yourself.`;

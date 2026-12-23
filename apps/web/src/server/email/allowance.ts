import "server-only";
import { serverEnv } from "@/lib/env";
import { hasLeft, reserve } from "../rate";
import { personShare } from "./rules";

/**
 * Everybody on Connect shares one mailbox with a daily limit. One person, a script or a stolen
 * session gets a share of it and no more (D-070): invitations, changed meetings, and the emails
 * that go with notifications all come out of the same allowance.
 */
const DAY = 86_400;

export const mailKey = (userId: string) => `meeting-mail:${userId}`;

export const mailShare = () => personShare(serverEnv().EMAIL_DAILY_LIMIT);

/** Take this many emails from someone's day, all or nothing. */
export const takeMail = (userId: string, amount: number) =>
  reserve(mailKey(userId), mailShare(), DAY, amount);

export const mayMail = (userId: string) => hasLeft(mailKey(userId), mailShare());

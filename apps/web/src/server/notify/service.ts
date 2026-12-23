import "server-only";
import { randomUUID } from "node:crypto";
import { accountsEnv, serverEnv } from "@/lib/env";
import { db } from "../db";
import { queueEmails } from "../email/outbox";
import { notificationEmail } from "../mail";
import { NOTIFICATION_TYPES, emailOn, type NotificationType } from "./types";
import { unsubscribeSignature } from "./unsubscribe";
import { timeText, type NewsTime } from "./when";

export type NewNotification = {
  type: NotificationType;
  title: string;
  body?: string | null;
  /** A time the news is about, which takes the place of the body, on each reader's own clock. */
  when?: NewsTime;
  /** A path inside Connect. */
  href: string;
  /** Who caused it. They are never notified about their own action. */
  actorId?: string;
};

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

export function unsubscribeLink(
  userId: string,
  type: NotificationType,
  path: "/unsubscribe" | "/api/unsubscribe" = "/unsubscribe",
): string {
  const sig = unsubscribeSignature(accountsEnv().BETTER_AUTH_SECRET, userId, type);
  const url = new URL(path, serverEnv().APP_URL);
  url.searchParams.set("u", userId);
  url.searchParams.set("t", type);
  url.searchParams.set("s", sig);
  return url.toString();
}

/**
 * Notify people in the app (NOT-01) and by email where they have it on (NOT-02). People who
 * blocked the actor, and accounts that are not active, get nothing. With `quietMinutes`, no
 * email is sent when the person already has an unread notification for the same page from
 * that time, so a busy conversation does not fill their inbox.
 */
export async function notify(
  recipientIds: string[],
  n: NewNotification,
  opts: { quietMinutes?: number } = {},
): Promise<void> {
  const ids = [...new Set(recipientIds)].filter((id) => id !== n.actorId);
  if (ids.length === 0) return;
  const prisma = db();
  const people = await prisma.user.findMany({
    where: {
      id: { in: ids },
      status: "active",
      deletionRequestedAt: null,
      ...(n.actorId ? { blocking: { none: { blockedId: n.actorId } } } : {}),
    },
    select: {
      id: true,
      email: true,
      timeZone: true,
      notificationPrefs: { where: { type: n.type }, select: { type: true, email: true } },
    },
  });
  if (people.length === 0) return;
  const title = clip(n.title, 200);
  const body = n.body ? clip(n.body, 300) : null;

  const quietSince = opts.quietMinutes ? new Date(Date.now() - opts.quietMinutes * 60_000) : null;
  const recentlyTold = quietSince
    ? new Set(
        (
          await prisma.notification.findMany({
            where: {
              userId: { in: people.map((p) => p.id) },
              type: n.type,
              href: n.href,
              readAt: null,
              createdAt: { gte: quietSince },
            },
            select: { userId: true },
          })
        ).map((r) => r.userId),
      )
    : new Set<string>();

  await prisma.notification.createMany({
    data: people.map((p) => ({
      id: randomUUID(),
      userId: p.id,
      type: n.type,
      title,
      body,
      href: n.href,
      aboutAt: n.when?.start,
      aboutMin: n.when?.durationMin,
      aboutRepeat: n.when?.recurrence,
      wasAt: n.when?.was,
    })),
  });

  const emailTo = people.filter(
    (p) => emailOn(n.type, p.notificationPrefs) && !recentlyTold.has(p.id),
  );
  if (emailTo.length === 0) return;
  const link = new URL(n.href, serverEnv().APP_URL).toString();
  const kind = n.type === "meeting_reminder" ? "meeting_reminder" : "notification";
  await queueEmails(
    emailTo.map((p) => ({
      kind,
      email: notificationEmail(p.email, {
        title,
        body: n.when ? timeText(n.when, p.timeZone ?? "UTC") : body,
        link,
        typeLabel: NOTIFICATION_TYPES[n.type].label,
        unsubscribe: unsubscribeLink(p.id, n.type),
        oneClick: unsubscribeLink(p.id, n.type, "/api/unsubscribe"),
      }),
    })),
  );
}

export async function unreadCount(userId: string): Promise<number> {
  return db().notification.count({ where: { userId, readAt: null } });
}

export async function listNotifications(userId: string, take = 100) {
  return db().notification.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take,
  });
}

export async function markRead(userId: string, id?: string) {
  await db().notification.updateMany({
    where: { userId, readAt: null, ...(id ? { id } : {}) },
    data: { readAt: new Date() },
  });
}

/** What the news was about is done, so it is no longer new. */
export async function settleNews(userId: string, type: NotificationType, href: string) {
  await db().notification.updateMany({
    where: { userId, type, href, readAt: null },
    data: { readAt: new Date() },
  });
}

export async function setEmailPreference(userId: string, type: NotificationType, email: boolean) {
  await db().notificationSetting.upsert({
    where: { userId_type: { userId, type } },
    create: { userId, type, email },
    update: { email },
  });
}

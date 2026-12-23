import "server-only";
import { randomUUID } from "node:crypto";
import { accountsEnv, serverEnv } from "@/lib/env";
import { db } from "../db";
import { takeUpTo } from "../email/allowance";
import { queueEmails } from "../email/outbox";
import { notificationEmail } from "../mail";
import { log } from "../ops/log";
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
 * Of the people who blocked this person, those who share a class with them that one of the two
 * teaches. School goes on for them: they hear that there is homework, without the other's words.
 */
async function classGoesOn(ids: string[], actorId: string): Promise<Set<string>> {
  const rows = await db().$queryRaw<{ id: string }[]>`
    SELECT DISTINCT me."userId" AS id
    FROM class_member me JOIN class_member they ON they."classId" = me."classId"
    WHERE me."userId" = ANY (${ids}) AND they."userId" = ${actorId}
      AND me.state = 'active' AND they.state = 'active'
      AND (me.role <> 'student' OR they.role <> 'student')`;
  return new Set(rows.map((r) => r.id));
}

/**
 * Notify people in the app (NOT-01) and by email where they have it on (NOT-02). Accounts that are
 * not active get nothing. People who blocked the actor get nothing either, except what they need
 * for a class the two share. With `quietMinutes`, no
 * email is sent when the person already has an unread notification for the same page from
 * that time, so a busy conversation does not fill their inbox. With `noEmail`, the caller writes
 * to them itself. With `replace`, news about the same page that was not read yet makes way for this.
 *
 * The emails come out of the share of the actor, or of `chargeTo` (D-070). When that is used up, the news still
 * arrives in the app.
 */
export async function notify(
  recipientIds: string[],
  n: NewNotification,
  opts: { quietMinutes?: number; noEmail?: boolean; replace?: boolean; chargeTo?: string } = {},
): Promise<void> {
  const ids = [...new Set(recipientIds)].filter((id) => id !== n.actorId);
  if (ids.length === 0) return;
  const prisma = db();
  const found = await prisma.user.findMany({
    where: {
      id: { in: ids },
      status: "active",
      deletionRequestedAt: null,
    },
    select: {
      id: true,
      email: true,
      timeZone: true,
      notificationPrefs: { where: { type: n.type }, select: { type: true, email: true } },
      blocking: { where: { blockedId: n.actorId ?? "" }, select: { blockedId: true } },
    },
  });
  const blockers = found.filter((p) => p.blocking.length > 0).map((p) => p.id);
  const school =
    n.actorId && blockers.length > 0 && NOTIFICATION_TYPES[n.type].group === "classes"
      ? await classGoesOn(blockers, n.actorId)
      : new Set<string>();
  const people = found.filter((p) => p.blocking.length === 0 || school.has(p.id));
  if (people.length === 0) return;
  const title = clip(n.title, 200);
  const body = n.body ? clip(n.body, 300) : null;
  const bodyFor = (id: string) => (school.has(id) ? null : body);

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

  if (opts.replace) {
    await prisma.notification.deleteMany({
      where: {
        userId: { in: people.map((p) => p.id) },
        type: n.type,
        href: n.href,
        readAt: null,
      },
    });
  }
  await prisma.notification.createMany({
    data: people.map((p) => ({
      id: randomUUID(),
      userId: p.id,
      type: n.type,
      title,
      body: bodyFor(p.id),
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
  if (emailTo.length === 0 || opts.noEmail) return;
  const payer = opts.chargeTo ?? n.actorId;
  const some = payer ? await takeUpTo("news", payer, emailTo.length) : emailTo.length;
  if (some < emailTo.length) {
    log("warn", "person_mail_limit", { type: n.type, held: emailTo.length - some });
  }
  if (some === 0) return;
  const link = new URL(n.href, serverEnv().APP_URL).toString();
  const kind = n.type === "meeting_reminder" ? "meeting_reminder" : "notification";
  await queueEmails(
    emailTo.slice(0, some).map((p) => ({
      kind,
      email: notificationEmail(p.email, {
        title,
        body: n.when ? timeText(n.when, p.timeZone ?? "UTC") : bodyFor(p.id),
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

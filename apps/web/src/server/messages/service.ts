import "server-only";
import { randomUUID } from "node:crypto";
import { normaliseEmail } from "../crypto";
import { db } from "../db";
import { isTaken } from "../once";
import { notify } from "../notify/service";
import { mayContact, pairKey, type ContactDecision } from "./rules";

export const MAX_MESSAGE = 4000;

/** Whether `meId` may message or call `otherId`, with the reason when not. */
export async function contactDecision(meId: string, otherId: string): Promise<ContactDecision> {
  const prisma = db();
  const [me, other, blocks, shared] = await Promise.all([
    prisma.user.findUnique({ where: { id: meId }, select: { isMinor: true } }),
    prisma.user.findUnique({
      where: { id: otherId },
      select: { isMinor: true, status: true, deletionRequestedAt: true },
    }),
    prisma.userBlock.count({
      where: {
        OR: [
          { blockerId: meId, blockedId: otherId },
          { blockerId: otherId, blockedId: meId },
        ],
      },
    }),
    // Classes in use now: one that was archived years ago is no reason to reach a child.
    prisma.classroom.count({
      where: {
        archivedAt: null,
        members: { some: { userId: meId, state: "active" } },
        AND: { members: { some: { userId: otherId, state: "active" } } },
      },
    }),
  ]);
  return mayContact({
    self: meId === otherId,
    otherActive: Boolean(other && other.status === "active" && !other.deletionRequestedAt),
    blockedEitherWay: blocks > 0,
    shareClass: shared > 0,
    bothAdults: Boolean(me && other && !me.isMinor && !other.isMinor),
  });
}

/** People from the person's classes, for starting a conversation. */
export async function classmates(userId: string) {
  return db().user.findMany({
    where: {
      id: { not: userId },
      status: "active",
      classMemberships: {
        some: {
          state: "active",
          classroom: { archivedAt: null, members: { some: { userId, state: "active" } } },
        },
      },
      blocking: { none: { blockedId: userId } },
      blockedBy: { none: { blockerId: userId } },
    },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
    take: 500,
  });
}

export async function userByEmail(email: string) {
  return db().user.findUnique({ where: { email: normaliseEmail(email) }, select: { id: true } });
}

/** The conversation between two people, created on first use. */
export async function openConversation(meId: string, otherId: string) {
  const key = pairKey(meId, otherId);
  const prisma = db();
  const found = await prisma.conversation.findUnique({ where: { pairKey: key } });
  if (found) return found;
  return prisma.conversation
    .create({
      data: {
        id: randomUUID(),
        pairKey: key,
        members: { create: [{ userId: meId }, { userId: otherId }] },
      },
    })
    .catch(async () => prisma.conversation.findUniqueOrThrow({ where: { pairKey: key } }));
}

/** Stands in for someone whose account was erased; their side of the conversation is gone. */
const GONE = { id: "", name: "Deleted account", status: "deleted" };

/** A conversation the person is in, with the other person, or null. */
export async function conversationFor(id: string, userId: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const c = await db().conversation.findFirst({
    where: { id, members: { some: { userId } } },
    include: {
      members: { include: { user: { select: { id: true, name: true, status: true } } } },
    },
  });
  if (!c) return null;
  const other = c.members.find((m) => m.userId !== userId)?.user ?? GONE;
  const mine = c.members.find((m) => m.userId === userId)!;
  return { conversation: c, other, lastReadAt: mine.lastReadAt };
}

export async function listConversations(userId: string) {
  const rows = await db().conversation.findMany({
    where: {
      members: { some: { userId } },
      OR: [{ messages: { some: {} } }, { lastCallAt: { not: null } }],
    },
    orderBy: { lastMessageAt: "desc" },
    take: 200,
    include: {
      members: { include: { user: { select: { id: true, name: true } } } },
      messages: { orderBy: { createdAt: "desc" }, take: 1 },
    },
  });
  return rows.map((c) => {
    const mine = c.members.find((m) => m.userId === userId)!;
    const last = c.messages[0] ?? null;
    return {
      id: c.id,
      other: c.members.find((m) => m.userId !== userId)?.user ?? GONE,
      last,
      calledAt: c.lastCallAt,
      readAt: mine.lastReadAt,
      unread: Boolean(
        last && last.authorId !== userId && (!mine.lastReadAt || last.createdAt > mine.lastReadAt),
      ),
    };
  });
}

const MESSAGES_SHOWN = 200;

/** The newest messages, or those from before one of them. */
export async function messagesIn(conversationId: string, before?: Date, take = MESSAGES_SHOWN) {
  const rows = await db().directMessage.findMany({
    where: { conversationId, ...(before ? { createdAt: { lt: before } } : {}) },
    orderBy: { createdAt: "desc" },
    take: take + 1,
    include: {
      file: { select: { id: true, name: true, sizeBytes: true, mime: true } },
      reactions: { select: { userId: true, emoji: true } },
      replyTo: {
        select: { id: true, authorId: true, body: true, deletedAt: true, voiceSeconds: true },
      },
    },
  });
  return { messages: rows.slice(0, take).reverse(), more: rows.length > take };
}

/** When a message in this conversation was sent, for a page of older ones. */
export async function sentAt(conversationId: string, messageId: string): Promise<Date | null> {
  const m = await db().directMessage.findFirst({
    where: { id: messageId, conversationId },
    select: { createdAt: true },
  });
  return m?.createdAt ?? null;
}

/** The conversations with a missed call that this person has not looked at yet. */
export async function missedUnseen(userId: string): Promise<Set<string>> {
  const rows = await db().notification.findMany({
    where: { userId, type: "missed_call", readAt: null },
    select: { href: true },
    take: 500,
  });
  return new Set(rows.map((n) => n.href?.split("/").at(-1) ?? ""));
}

/**
 * Marks the conversation, and its message notifications, as read. With `seen`, only up to that
 * moment: a message that arrived while the page was being read has not been seen.
 */
export async function markConversationRead(
  conversationId: string,
  userId: string,
  seen: Date | null = null,
) {
  const now = new Date();
  const newer = seen
    ? await db().directMessage.findFirst({
        where: { conversationId, authorId: { not: userId }, createdAt: { gt: seen } },
        select: { id: true },
      })
    : null;
  if (seen && newer) {
    await db().conversationMember.updateMany({
      where: {
        conversationId,
        userId,
        OR: [{ lastReadAt: null }, { lastReadAt: { lt: seen } }],
      },
      data: { lastReadAt: seen },
    });
    return;
  }
  await db().$transaction([
    db().conversationMember.update({
      where: { conversationId_userId: { conversationId, userId } },
      data: { lastReadAt: now },
    }),
    db().notification.updateMany({
      where: {
        userId,
        type: { in: ["message", "missed_call"] },
        href: `/messages/${conversationId}`,
        readAt: null,
      },
      data: { readAt: now },
    }),
  ]);
}

/** Sends a message after checking that the two people may still talk (blocks apply). */
export async function sendMessage(
  conversationId: string,
  author: { id: string; name: string },
  otherId: string,
  content: {
    body: string | null;
    fileId?: string;
    id?: string;
    replyToId?: string | null;
    voiceSeconds?: number;
    /** It waited for its time: its author is not here, so nothing counts as read. */
    waited?: boolean;
  },
): Promise<ContactDecision> {
  const decision = await contactDecision(author.id, otherId);
  if (!decision.ok) return decision;
  const prisma = db();
  const now = new Date();
  const id = content.id ?? randomUUID();
  // Only a message of this conversation can be answered here.
  const answers = content.replyToId
    ? await prisma.directMessage.findFirst({
        where: { id: content.replyToId, conversationId, deletedAt: null },
        select: { id: true },
      })
    : null;
  const save = prisma.$transaction([
    prisma.directMessage.create({
      data: {
        id,
        conversationId,
        authorId: author.id,
        body: content.body,
        fileId: content.fileId ?? null,
        voiceSeconds: content.voiceSeconds ?? null,
        replyToId: answers?.id ?? null,
        createdAt: now,
      },
    }),
    prisma.conversation.update({ where: { id: conversationId }, data: { lastMessageAt: now } }),
    ...(content.waited
      ? []
      : [
          prisma.conversationMember.update({
            where: { conversationId_userId: { conversationId, userId: author.id } },
            data: { lastReadAt: now },
          }),
        ]),
  ]);
  try {
    await save;
  } catch (e) {
    // Sent again because the first answer got lost: it is there, and they were told.
    if (content.id && isTaken(e)) return { ok: true };
    throw e;
  }
  await notify(
    [otherId],
    {
      type: "message",
      title: `${author.name} sent you a message`,
      body: content.body ?? "Sent a file",
      href: `/messages/${conversationId}`,
      actorId: author.id,
    },
    { quietMinutes: 30 },
  );
  return { ok: true };
}

/** The author removes their own message; its text and file are deleted. */
export async function deleteMessage(conversationId: string, authorId: string, messageId: string) {
  const prisma = db();
  const m = await prisma.directMessage.findFirst({
    where: { id: messageId, conversationId, authorId, deletedAt: null },
  });
  if (!m) return;
  await prisma.$transaction([
    prisma.directMessage.update({
      where: { id: m.id },
      data: {
        body: null,
        fileId: null,
        voiceSeconds: null,
        replyToId: null,
        deletedAt: new Date(),
      },
    }),
    prisma.messageReaction.deleteMany({ where: { messageId: m.id } }),
  ]);
  if (m.fileId) await prisma.storedFile.delete({ where: { id: m.fileId } });
  // The other person's notification quoted the text; removing the message removes it there too.
  if (m.body) {
    await prisma.notification.updateMany({
      where: {
        type: "message",
        href: `/messages/${conversationId}`,
        body: { startsWith: m.body.slice(0, 80) },
      },
      data: { body: null },
    });
  }
}

export async function isBlocked(blockerId: string, blockedId: string) {
  return (await db().userBlock.count({ where: { blockerId, blockedId } })) > 0;
}

export async function setBlocked(blockerId: string, blockedId: string, blocked: boolean) {
  const prisma = db();
  if (blocked) {
    const who = await prisma.user.findUnique({ where: { id: blockedId }, select: { name: true } });
    await prisma.userBlock.upsert({
      where: { blockerId_blockedId: { blockerId, blockedId } },
      create: { blockerId, blockedId, name: who?.name },
      update: {},
    });
  } else {
    await prisma.userBlock.deleteMany({ where: { blockerId, blockedId } });
  }
}

export async function blockedPeople(userId: string) {
  const rows = await db().userBlock.findMany({
    where: { blockerId: userId },
    include: { blocked: { select: { id: true, name: true } } },
    orderBy: { createdAt: "desc" },
  });
  // The name they had then: whatever they call themselves now is not brought to the blocker.
  return rows.map((r) => ({ ...r, blocked: { ...r.blocked, name: r.name ?? r.blocked.name } }));
}

/** Of these addresses, the ones whose owner blocked this person: they hear nothing from them. */
export async function blockersOf(userId: string, emails: string[]): Promise<Set<string>> {
  const rows = await db().userBlock.findMany({
    where: { blockedId: userId, blocker: { email: { in: emails } } },
    select: { blocker: { select: { email: true } } },
  });
  return new Set(rows.map((r) => normaliseEmail(r.blocker.email)));
}

/** Whether either of the two blocked the other. */
export async function blockBetween(a: string, b: string): Promise<boolean> {
  const n = await db().userBlock.count({
    where: {
      OR: [
        { blockerId: a, blockedId: b },
        { blockerId: b, blockedId: a },
      ],
    },
  });
  return n > 0;
}

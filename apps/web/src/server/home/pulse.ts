import "server-only";
import { liveClassesFor, type LiveClass } from "../classes/live";
import { db } from "../db";
import { incomingCall } from "../direct-calls/service";

export type PulseState = {
  call: { id: string; callerId: string; callerName: string } | null;
  /** Unread notifications, without direct messages (those have their own count). */
  notifications: number;
  /** Conversations with something new. */
  messages: number;
  /** Changes when any conversation of this person gets a message. */
  messagesAt: string | null;
  /** Classes that are meeting right now. */
  live: LiveClass[];
};

/** Everything that updates by itself while the app is open, in one small answer. */
export async function pulseFor(userId: string): Promise<PulseState> {
  const prisma = db();
  const [call, notifications, live, rows] = await Promise.all([
    incomingCall(userId),
    prisma.notification.count({ where: { userId, readAt: null, type: { not: "message" } } }),
    liveClassesFor(userId),
    prisma.$queryRaw<{ unread: bigint; latest: Date | null }[]>`
      SELECT
        count(*) FILTER (
          WHERE EXISTS (
            SELECT 1 FROM "direct_message" d
            WHERE d."conversationId" = c.id
              AND d."authorId" <> ${userId}
              AND (me."lastReadAt" IS NULL OR d."createdAt" > me."lastReadAt")
          )
        ) AS unread,
        max(c."lastMessageAt") AS latest
      FROM "conversation_member" me
      JOIN "conversation" c ON c.id = me."conversationId"
      WHERE me."userId" = ${userId}`,
  ]);
  return {
    call: call ? { id: call.id, callerId: call.callerId, callerName: call.caller.name } : null,
    notifications,
    messages: Number(rows[0]?.unread ?? 0),
    messagesAt: rows[0]?.latest?.toISOString() ?? null,
    live,
  };
}

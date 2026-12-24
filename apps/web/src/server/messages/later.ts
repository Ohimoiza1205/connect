import "server-only";
import { db } from "../db";
import { isTaken } from "../once";
import type { ContactDecision } from "./rules";
import { contactDecision, sendMessage } from "./service";

/** Messages that wait for a time their author chose (D-083). Only the author sees them until then. */

const WAITING_AT_MOST = 50;

export async function keepForLater(
  conversationId: string,
  authorId: string,
  otherId: string,
  m: { id: string; body: string; sendAt: Date },
): Promise<ContactDecision> {
  const decision = await contactDecision(authorId, otherId);
  if (!decision.ok) return decision;
  if ((await db().laterMessage.count({ where: { authorId } })) >= WAITING_AT_MOST) {
    return { ok: false, reason: `At most ${WAITING_AT_MOST} messages can wait at the same time.` };
  }
  try {
    await db().laterMessage.create({ data: { ...m, conversationId, authorId } });
  } catch (e) {
    if (!isTaken(e)) throw e; // Sent again because the first answer got lost.
  }
  return { ok: true };
}

export async function waitingIn(conversationId: string, authorId: string) {
  return db().laterMessage.findMany({
    where: { conversationId, authorId },
    select: { id: true, body: true, sendAt: true, refused: true },
    orderBy: { sendAt: "asc" },
  });
}

export async function dropLater(conversationId: string, authorId: string, id: string) {
  await db().laterMessage.deleteMany({ where: { id, conversationId, authorId } });
}

/** Sends one now. The message takes over its id, so two runs at once still send it once. */
export async function sendWaiting(
  conversationId: string,
  author: { id: string; name: string },
  otherId: string,
  id: string,
  waited = false,
): Promise<ContactDecision> {
  const m = await db().laterMessage.findFirst({
    where: { id, conversationId, authorId: author.id },
  });
  if (!m) return { ok: true };
  const r = await sendMessage(conversationId, author, otherId, { body: m.body, id: m.id, waited });
  if (r.ok) await db().laterMessage.deleteMany({ where: { id } });
  return r;
}

/** Everything whose time has come. Whether the two may still write is asked again at that moment. */
export async function sendWhatIsDue(now = new Date()) {
  const due = await db().laterMessage.findMany({
    where: {
      refused: false,
      sendAt: { lte: now },
      // Someone who may not use Connect now sends nothing. It goes out when they are back.
      author: { status: "active", deletionRequestedAt: null },
    },
    select: {
      id: true,
      conversationId: true,
      author: { select: { id: true, name: true } },
      conversation: { select: { members: { select: { userId: true } } } },
    },
    orderBy: { sendAt: "asc" },
    take: 200,
  });
  let sent = 0;
  for (const m of due) {
    const other = m.conversation.members.find((x) => x.userId !== m.author.id)?.userId ?? "";
    const r = await sendWaiting(m.conversationId, m.author, other, m.id, true);
    if (r.ok) sent++;
    else await db().laterMessage.updateMany({ where: { id: m.id }, data: { refused: true } });
  }
  return { sent };
}

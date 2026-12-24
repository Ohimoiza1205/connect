import "server-only";
import { db } from "../db";
import type { ContactDecision } from "./rules";
import { contactDecision } from "./service";

/** One emoji per person on a message (D-083). Taking one's own away is always allowed. */
export async function react(
  conversationId: string,
  userId: string,
  otherId: string,
  messageId: string,
  emoji: number | null,
): Promise<ContactDecision> {
  const prisma = db();
  if (emoji === null) {
    await prisma.messageReaction.deleteMany({
      where: { messageId, userId, message: { conversationId } },
    });
    return { ok: true };
  }
  // A reaction is a way to reach someone, so it asks the same question as a message.
  const decision = await contactDecision(userId, otherId);
  if (!decision.ok) return decision;
  const there = await prisma.directMessage.count({
    where: { id: messageId, conversationId, deletedAt: null },
  });
  if (there === 0) return { ok: true };
  await prisma.messageReaction.upsert({
    where: { messageId_userId: { messageId, userId } },
    create: { messageId, userId, emoji },
    update: { emoji },
  });
  return { ok: true };
}

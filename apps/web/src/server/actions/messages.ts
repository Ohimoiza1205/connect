"use server";
import { onceId } from "../once";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import type { FormResult } from "@/components/classes/action-form";
import { audit } from "@/server/audit";
import { REACTIONS } from "@/lib/reactions";
import { readLater } from "@/server/later";
import { dropLater, keepForLater, sendWaiting } from "@/server/messages/later";
import { react } from "@/server/messages/reactions";
import { clip } from "@/server/classes/service";
import { consume } from "@/server/rate";
import { REPORT_REASONS } from "@/server/messages/rules";
import {
  MAX_MESSAGE,
  contactDecision,
  conversationFor,
  deleteMessage,
  openConversation,
  sendMessage,
  sentAt,
  markConversationRead,
  userByEmail,
} from "@/server/messages/service";
import { blockPerson } from "@/server/safety/block";
import { fileReport } from "@/server/safety/report";
import { requireActiveUser } from "@/server/session";

/** Account ids are random letters and digits (Better Auth). */
const USER_ID = /^[\w-]{10,64}$/;

const UNREACHABLE =
  "We can't reach anyone on Connect at that address. Check it, or press New meeting on Home and send them the link: that works without an account.";

const text = (fd: FormData, key: string) => {
  const v = fd.get(key);
  return typeof v === "string" ? v : "";
};

/** Start (or open) a conversation with a classmate, or with an adult by email address. */
export async function startConversationAction(
  _prev: FormResult,
  fd: FormData,
): Promise<FormResult> {
  const { user } = await requireActiveUser();
  if (!(await consume(`dm-start:${user.id}`, 30, 3600))) {
    return { error: "You are starting many conversations. Please wait a while." };
  }
  const to = text(fd, "to").trim();
  const email = text(fd, "email").trim();
  let otherId: string | null = null;
  if (USER_ID.test(to)) otherId = to;
  else if (email) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Check the email address." };
    otherId = (await userByEmail(email))?.id ?? null;
  } else return { error: "Choose a person or type their email address." };
  const decision = otherId ? await contactDecision(user.id, otherId) : null;
  if (!otherId || !decision?.ok) {
    // By address, every refusal reads the same: no account, a child, a block. Otherwise this form
    // would tell anyone who is on Connect and who is under 18.
    if (email && !USER_ID.test(to)) return { error: UNREACHABLE };
    return { error: decision && !decision.ok ? decision.reason : UNREACHABLE };
  }
  const c = await openConversation(user.id, otherId);
  redirect(`/messages/${c.id}`);
}

async function authorise(conversationId: string) {
  const { user } = await requireActiveUser();
  const found = await conversationFor(conversationId, user.id);
  if (!found) notFound();
  return { user, ...found };
}

export async function sendMessageAction(
  conversationId: string,
  _prev: FormResult,
  fd: FormData,
): Promise<FormResult> {
  const { user, other } = await authorise(conversationId);
  const body = clip(text(fd, "body"), MAX_MESSAGE);
  if (!body) return { error: "Write a message first." };
  const later = readLater(fd, user.timeZone);
  if ("error" in later) return later;
  if (!(await consume(`dm-send:${user.id}`, 120, 600))) {
    return { error: "You are sending messages very fast. Try again in a few minutes." };
  }
  const id = onceId("message", user.id, fd.get("once"), `${conversationId} ${body}`);
  const r = later.at
    ? await keepForLater(conversationId, user.id, other.id, { id, body, sendAt: later.at })
    : await sendMessage(conversationId, user, other.id, {
        body,
        id,
        replyToId: text(fd, "replyTo") || null,
      });
  if (!r.ok) return { error: r.reason };
  revalidatePath("/messages", "layout");
  return { ok: "Sent.", at: Date.now() };
}

/** Puts an emoji on a message, or takes it off with null. */
export async function reactAction(
  conversationId: string,
  messageId: string,
  emoji: number | null,
): Promise<FormResult> {
  const { user, other } = await authorise(conversationId);
  if (emoji !== null && !(Number.isInteger(emoji) && REACTIONS[emoji])) notFound();
  if (!(await consume(`dm-react:${user.id}`, 240, 600))) {
    return { error: "That is a lot of reactions. Try again in a few minutes." };
  }
  const r = await react(conversationId, user.id, other.id, messageId, emoji);
  if (!r.ok) return { error: r.reason };
  revalidatePath(`/messages/${conversationId}`);
  return {};
}

/** A message that waits: send it now, or throw it away. */
export async function laterMessageAction(
  conversationId: string,
  id: string,
  what: "send" | "drop",
): Promise<FormResult> {
  const { user, other } = await authorise(conversationId);
  if (what === "drop") await dropLater(conversationId, user.id, id);
  else {
    const r = await sendWaiting(conversationId, user, other.id, id);
    if (!r.ok) return { error: r.reason };
  }
  revalidatePath("/messages", "layout");
  return {};
}

/**
 * Called once the conversation is really on screen, not when it is merely loaded.
 * `messageId` is the newest message on that screen: what came after it stays unread.
 */
export async function markReadAction(conversationId: string, messageId?: string) {
  const { user } = await authorise(conversationId);
  await markConversationRead(
    conversationId,
    user.id,
    typeof messageId === "string" ? await sentAt(conversationId, messageId) : null,
  );
  revalidatePath("/messages", "layout");
}

export async function deleteMessageAction(conversationId: string, messageId: string) {
  const { user } = await authorise(conversationId);
  await deleteMessage(conversationId, user.id, messageId);
  revalidatePath("/messages", "layout");
}

export async function blockAction(conversationId: string, blocked: boolean) {
  const { user, other } = await authorise(conversationId);
  await blockPerson(user.id, other.id, blocked);
  if (blocked) {
    await audit("user_blocked", { actorId: user.id, targetId: other.id, headers: await headers() });
  }
  revalidatePath(`/messages/${conversationId}`);
  revalidatePath("/messages");
}

export async function unblockAction(otherId: string) {
  const { user } = await requireActiveUser();
  if (!USER_ID.test(otherId)) notFound();
  await blockPerson(user.id, otherId, false);
  revalidatePath("/settings/privacy");
}

export async function reportAction(
  conversationId: string,
  _prev: FormResult,
  fd: FormData,
): Promise<FormResult> {
  const { user, other } = await authorise(conversationId);
  if (!other.id) notFound();
  const reason = text(fd, "reason");
  if (!Object.hasOwn(REPORT_REASONS, reason)) return { error: "Choose a reason." };
  if (!(await consume(`report:${user.id}`, 10, 3600))) {
    return { error: "You have sent many reports. Please wait an hour." };
  }
  await fileReport({
    reporter: { userId: user.id },
    target: { userId: other.id },
    place: "Messages",
    reason,
    details: clip(text(fd, "details"), 2000),
    includeMessages: fd.get("include") === "on",
  });
  if (fd.get("block") === "on") await blockPerson(user.id, other.id, true);
  await audit("user_reported", { actorId: user.id, targetId: other.id, headers: await headers() });
  revalidatePath(`/messages/${conversationId}`);
  return { ok: "Thank you. Your report was sent to the Connect team.", at: Date.now() };
}

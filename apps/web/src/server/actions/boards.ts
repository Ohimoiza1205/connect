"use server";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { lessonOf } from "@/lib/board/lessons";
import { audit } from "@/server/audit";
import {
  createBoard,
  deleteBoard,
  giveBoard,
  openBoard,
  renameBoard,
  setLinkAccess,
  setMemberRole,
  setViewersCanExport,
} from "@/server/boards/service";
import type { FormResult } from "@/components/classes/action-form";
import { serverEnv } from "@/lib/env";
import { contactDecision, openConversation, sendMessage } from "@/server/messages/service";
import { canOnBoard, type BoardAction } from "@/server/policy";
import { NEW_ITEMS_PER_HOUR, SLOW_DOWN } from "@/server/limits";
import { consume } from "@/server/rate";
import { requireActiveUser } from "@/server/session";

/** Loads the board and checks the action on the server (SEC-10). Unknown or hidden: not found. */
async function authorise(boardId: string, action: BoardAction) {
  const { user } = await requireActiveUser();
  const opened = await openBoard(boardId, user);
  if (!opened) notFound();
  const decision = canOnBoard(
    {
      role: opened.role,
      viewersCanExport: opened.board.viewersCanExport,
      locked: opened.locked,
    },
    action,
  );
  if (!decision.allowed) notFound();
  return { user, board: opened.board };
}

/** A new whiteboard: empty, or with a ready-made lesson, which the board draws when it opens. */
export async function newBoard(lessonId?: string) {
  const lesson = lessonOf(lessonId);
  const { user } = await requireActiveUser();
  if (!(await consume(`new-board:${user.id}`, NEW_ITEMS_PER_HOUR, 3600)))
    redirect("/boards?slow=1");
  const board = await createBoard(user.id, lesson?.name);
  await audit("board_created", { actorId: user.id, targetId: board.id, headers: await headers() });
  redirect(`/boards/${board.id}${lesson ? `?lesson=${lesson.id}` : ""}`);
}

export async function renameBoardAction(boardId: string, title: string) {
  await authorise(boardId, "share");
  const b = await renameBoard(boardId, title);
  revalidatePath(`/boards/${boardId}`);
  return b.title;
}

const linkSchema = z.enum(["none", "view", "edit"]);

export async function setLinkAccessAction(boardId: string, value: string) {
  const { user } = await authorise(boardId, "change_permissions");
  const linkAccess = linkSchema.parse(value);
  await setLinkAccess(boardId, linkAccess);
  await audit("board_sharing_changed", {
    actorId: user.id,
    targetId: boardId,
    meta: { link: linkAccess },
  });
  revalidatePath(`/boards/${boardId}`);
}

export async function setViewersCanExportAction(boardId: string, value: boolean) {
  await authorise(boardId, "change_permissions");
  await setViewersCanExport(boardId, value);
  revalidatePath(`/boards/${boardId}`);
}

/**
 * Gives the board to someone they can already write to, and tells that person in their
 * conversation. Who may write to whom (children, blocks) is decided there.
 */
export async function giveBoardAction(boardId: string, userId: string): Promise<FormResult> {
  const { user, board } = await authorise(boardId, "change_permissions");
  if (board.meetingId || !/^[\w-]{10,64}$/.test(userId)) notFound();
  if (!(await consume(`give-board:${user.id}`, 40, 3600))) return { error: SLOW_DOWN };
  const decision = await contactDecision(user.id, userId);
  if (!decision.ok) return { error: decision.reason };
  const c = await openConversation(user.id, userId);
  const sent = await sendMessage(c.id, user, userId, {
    body: `${board.title}\n${serverEnv().APP_URL}/boards/${boardId}`,
  });
  if (!sent.ok) return { error: sent.reason };
  await giveBoard(boardId, userId);
  await audit("board_sharing_changed", {
    actorId: user.id,
    targetId: boardId,
    meta: { member: "editor" },
  });
  revalidatePath(`/boards/${boardId}`);
  return { ok: "Shared.", at: Date.now() };
}

const memberRole = z.enum(["link", "editor", "viewer", "removed"]);

export async function setMemberRoleAction(boardId: string, memberId: string, value: string) {
  const { user } = await authorise(boardId, "change_permissions");
  const role = memberRole.parse(value);
  await setMemberRole(boardId, memberId, role === "link" ? null : role);
  await audit("board_sharing_changed", {
    actorId: user.id,
    targetId: boardId,
    meta: { member: role },
  });
  revalidatePath(`/boards/${boardId}`);
}

export async function deleteBoardAction(boardId: string) {
  const { user } = await authorise(boardId, "delete");
  await deleteBoard(boardId);
  await audit("board_deleted", { actorId: user.id, targetId: boardId, headers: await headers() });
  revalidatePath("/boards");
  redirect("/boards");
}

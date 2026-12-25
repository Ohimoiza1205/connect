"use server";
import { readLater } from "@/server/later";
import { tellOfPost } from "@/server/classes/later";
import { onceId } from "../once";
import { notify } from "@/server/notify/service";
import { classPeople } from "@/server/notify/people";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { FormResult } from "@/components/classes/action-form";
import { audit } from "@/server/audit";
import { parseClassInput } from "@/server/classes/code";
import {
  acceptInvite,
  addBoardMaterial,
  addLinkMaterial,
  approveMember,
  cancelInvite,
  classFor,
  classForMember,
  classMeeting,
  clip,
  commentInClass,
  createClass,
  createComment,
  createPost,
  deleteClass,
  deleteComment,
  deleteMaterial,
  deletePost,
  inviteByEmail,
  joinByCode,
  materialInClass,
  MAX_INVITES_PER_SEND,
  postInClass,
  removeMember,
  resetClassCode,
  setArchived,
  transferOwnership,
  updateClass,
} from "@/server/classes/service";
import { createBoard } from "@/server/boards/service";
import { normaliseEmail } from "@/server/crypto";
import { db } from "@/server/db";
import { consume, reserve } from "@/server/rate";
import { invitesLeftText, mailLeft, takeMail } from "@/server/email/allowance";
import { askedTooOften } from "@/server/email/per-address";
import { INVITES_PER_DAY, NEW_ITEMS_PER_HOUR, SLOW_DOWN } from "@/server/limits";
import type { ClassAction, ClassRole } from "@/server/policy";
import { requireActiveUser } from "@/server/session";

const text = (fd: FormData, key: string) => {
  const v = fd.get(key);
  return typeof v === "string" ? v : "";
};

/** Checks the action for this person on the server; anything else looks like "not found". */
async function authorise(classId: string, action: ClassAction, targetRole?: ClassRole) {
  const { user } = await requireActiveUser();
  const view = await classFor(classId, user.id, action, targetRole);
  if (!view) notFound();
  return { user, ...view };
}

function refresh(classId: string) {
  revalidatePath(`/classes/${classId}`, "layout");
  revalidatePath("/classes");
}

export async function createClassAction(_prev: FormResult, fd: FormData): Promise<FormResult> {
  const { user } = await requireActiveUser();
  const name = clip(text(fd, "name"), 100);
  if (!name) return { error: "Please give the class a name." };
  if (!(await consume(`new-class:${user.id}`, NEW_ITEMS_PER_HOUR, 3600)))
    return { error: SLOW_DOWN };
  const c = await createClass(user.id, {
    name,
    section: clip(text(fd, "section"), 100),
    description: clip(text(fd, "description"), 2000),
  });
  await audit("class_created", { actorId: user.id, targetId: c.id, headers: await headers() });
  redirect(`/classes/${c.id}`);
}

async function join(userId: string, code: string): Promise<FormResult> {
  // Wrong codes are limited so codes cannot be guessed (CLS-02).
  if (!(await consume(`class-join:${userId}`, 20, 3600))) {
    return { error: "Too many tries. Please wait an hour, or ask your teacher for a link." };
  }
  const r = await joinByCode(userId, code);
  if (r.kind === "not_found") {
    return { error: "No class has that code. Check it with your teacher." };
  }
  refresh(r.classId);
  if (r.kind === "pending") {
    const [who, c] = await Promise.all([
      db().user.findUnique({ where: { id: userId }, select: { name: true } }),
      db().classroom.findUnique({ where: { id: r.classId }, select: { name: true } }),
    ]);
    await notify(await classPeople(r.classId, "teachers"), {
      type: "class_request",
      title: `${who?.name ?? "Someone"} asked to join ${c?.name ?? "your class"}`,
      href: `/classes/${r.classId}/people`,
      actorId: userId,
    });
    return { ok: "Asked to join. You will be in the class once a teacher approves you." };
  }
  redirect(`/classes/${r.classId}`);
}

export async function joinClassAction(_prev: FormResult, fd: FormData): Promise<FormResult> {
  const { user } = await requireActiveUser();
  const code = parseClassInput(text(fd, "code"));
  if (!code) return { error: "A class code has 7 letters and numbers, like k7mq2zp." };
  return join(user.id, code);
}

export async function joinByLinkAction(code: string): Promise<FormResult> {
  const { user } = await requireActiveUser();
  const parsed = parseClassInput(code);
  if (!parsed) notFound();
  return join(user.id, parsed);
}

export async function acceptInviteAction(token: string): Promise<FormResult> {
  const { user } = await requireActiveUser();
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(token)) return { error: "This invitation is not valid." };
  const r = await acceptInvite(user, token);
  if (r.kind === "invalid") {
    return {
      error: "This invitation has expired or was already used. Ask your teacher for a new one.",
    };
  }
  if (r.kind === "wrong_account") {
    return {
      error:
        "This invitation was sent to another email address. Sign in with the address where you got it.",
    };
  }
  refresh(r.classId);
  redirect(`/classes/${r.classId}`);
}

export async function updateClassAction(
  classId: string,
  _prev: FormResult,
  fd: FormData,
): Promise<FormResult> {
  await authorise(classId, "edit_details");
  const name = clip(text(fd, "name"), 100);
  if (!name) return { error: "Please give the class a name." };
  await updateClass(classId, {
    name,
    section: clip(text(fd, "section"), 100),
    description: clip(text(fd, "description"), 2000),
    joinApproval: fd.get("joinApproval") === "on",
    studentsCanPost: fd.get("studentsCanPost") === "on",
    studentsCanComment: fd.get("studentsCanComment") === "on",
  });
  refresh(classId);
  return { ok: "Saved.", at: Date.now() };
}

export async function resetCodeAction(classId: string) {
  await authorise(classId, "invite_member");
  await resetClassCode(classId);
  refresh(classId);
}

const emailList = z
  .string()
  .transform((s) =>
    s
      .split(/[\s,;]+/)
      .map((e) => e.trim())
      .filter(Boolean),
  )
  .pipe(
    z
      .array(z.email("One of the addresses is not a valid email."))
      .min(1, "Enter at least one email address.")
      .max(MAX_INVITES_PER_SEND, `You can invite up to ${MAX_INVITES_PER_SEND} people at a time.`),
  );

export async function inviteAction(
  classId: string,
  _prev: FormResult,
  fd: FormData,
): Promise<FormResult> {
  const { user, ...view } = await authorise(classId, "invite_member");
  const parsed = emailList.safeParse(text(fd, "emails"));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the addresses." };
  const role = fd.get("role") === "coteacher" ? "coteacher" : "student";
  // Counted by address, not by press of the button, and shared with meeting invitations.
  const left = await mailLeft("meeting", user.id);
  if (parsed.data.length > left) return { error: invitesLeftText(left) };
  const often = await askedTooOften(user.id, [...new Set(parsed.data.map(normaliseEmail))]);
  if (often) return { error: `You have invited ${often} very often today.` };
  if (
    !(await takeMail("meeting", user.id, parsed.data.length)) ||
    !(await reserve(`invites:${user.id}`, INVITES_PER_DAY, 86_400, parsed.data.length))
  ) {
    return { error: invitesLeftText(0) };
  }
  const sent = await inviteByEmail(view, user, parsed.data, role);
  await audit("class_invites_sent", {
    actorId: user.id,
    targetId: classId,
    meta: { count: sent, role },
  });
  refresh(classId);
  return { ok: `Sent ${sent} ${sent === 1 ? "invitation" : "invitations"}.`, at: Date.now() };
}

async function memberRole(classId: string, userId: string): Promise<ClassRole | undefined> {
  const m = await db().classMember.findUnique({
    where: { classId_userId: { classId, userId } },
    select: { role: true },
  });
  return m?.role as ClassRole | undefined;
}

export async function approveAction(classId: string, userId: string, approve: boolean) {
  const { user } = await authorise(classId, "invite_member");
  await approveMember(classId, userId, approve, user.id);
  refresh(classId);
}

export async function removeMemberAction(classId: string, userId: string) {
  const target = await memberRole(classId, userId);
  if (!target) return;
  const { user } = await authorise(classId, "remove_member", target);
  if (target === "owner") return;
  await removeMember(classId, userId, "removed");
  await audit("class_member_removed", { actorId: user.id, targetId: classId });
  refresh(classId);
}

export async function cancelInviteAction(classId: string, inviteId: string) {
  await authorise(classId, "invite_member");
  await cancelInvite(classId, inviteId);
  refresh(classId);
}

export async function leaveAction(classId: string) {
  const { user } = await authorise(classId, "leave");
  await removeMember(classId, user.id, "left");
  revalidatePath("/classes");
  redirect("/classes");
}

export async function transferAction(
  classId: string,
  _prev: FormResult,
  fd: FormData,
): Promise<FormResult> {
  const { user, classroom } = await authorise(classId, "transfer_ownership");
  const to = text(fd, "to");
  const ok = await transferOwnership(classroom, to);
  if (!ok) return { error: "Choose a co-teacher to hand the class to." };
  await audit("class_ownership_transferred", { actorId: user.id, targetId: classId });
  await notify([to], {
    type: "class_place",
    title: `${user.name} handed ${classroom.name} to you`,
    body: "You are the owner of this class now.",
    href: `/classes/${classId}`,
    actorId: user.id,
  });
  refresh(classId);
  redirect(`/classes/${classId}`);
}

export async function archiveAction(classId: string, archived: boolean) {
  const { user } = await authorise(classId, "archive_or_delete");
  await setArchived(classId, archived);
  await audit(archived ? "class_archived" : "class_restored", {
    actorId: user.id,
    targetId: classId,
  });
  refresh(classId);
}

export async function deleteClassAction(
  classId: string,
  _prev: FormResult,
  fd: FormData,
): Promise<FormResult> {
  const { user, classroom } = await authorise(classId, "archive_or_delete");
  if (text(fd, "confirm").trim() !== classroom.name) {
    return { error: "Type the class name exactly to delete it." };
  }
  await deleteClass(classroom);
  await audit("class_deleted", { actorId: user.id, targetId: classId, headers: await headers() });
  revalidatePath("/classes");
  redirect("/classes");
}

export async function postAction(
  classId: string,
  _prev: FormResult,
  fd: FormData,
): Promise<FormResult> {
  const { user, classroom, role } = await authorise(classId, "post_announcement");
  const body = clip(text(fd, "body"), 5000);
  if (!body) return { error: "Write something to post." };
  const later = readLater(fd, user.timeZone);
  if ("error" in later) return later;
  if (later.at && role === "student") return { error: "Only teachers can post later." };
  if (!(await consume(`class-post:${user.id}`, 30, 3600))) return { error: SLOW_DOWN };
  const id = onceId("post", user.id, fd.get("once"), `${classId} ${body}`);
  // Sent again because the first answer got lost: everyone has heard of it.
  if (!(await createPost(id, classId, user.id, body, later.at))) {
    refresh(classId);
    return { ok: later.at ? "Kept for later." : "Posted.", at: Date.now() };
  }
  if (later.at) {
    refresh(classId);
    return { ok: "Kept for later.", at: Date.now() };
  }
  await tellOfPost({ classId, body, classroom }, user);
  refresh(classId);
  return { ok: "Posted.", at: Date.now() };
}

export async function deletePostAction(classId: string, postId: string) {
  const { user } = await requireActiveUser();
  const view = await classForMember(classId, user.id);
  const post = view ? await postInClass(postId, classId) : null;
  if (!view || !post || view.classroom.archivedAt) notFound();
  // Authors delete their own posts; teachers can delete any post in their class.
  if (post.authorId !== user.id && (view.role === "student" || post.sendAt)) notFound();
  await deletePost(postId);
  refresh(classId);
}

export async function commentAction(
  classId: string,
  postId: string,
  _prev: FormResult,
  fd: FormData,
): Promise<FormResult> {
  const { user } = await authorise(classId, "comment");
  const post = await postInClass(postId, classId);
  if (!post || post.sendAt) notFound();
  const body = clip(text(fd, "body"), 2000);
  if (!body) return { error: "Write a comment first." };
  if (!(await consume(`class-comment:${user.id}`, 60, 600))) {
    return { error: "You are commenting very fast. Try again in a few minutes." };
  }
  const id = onceId("comment", user.id, fd.get("once"), `${postId} ${body}`);
  await createComment(id, postId, user.id, body);
  refresh(classId);
  return { ok: "Comment added.", at: Date.now() };
}

export async function deleteCommentAction(classId: string, commentId: string) {
  const { user } = await requireActiveUser();
  const view = await classForMember(classId, user.id);
  const comment = view ? await commentInClass(commentId, classId) : null;
  if (!view || !comment || view.classroom.archivedAt) notFound();
  if (comment.authorId !== user.id && view.role === "student") notFound();
  await deleteComment(commentId);
  refresh(classId);
}

const urlSchema = z
  .string()
  .trim()
  .transform((s) => (/^[a-z]+:\/\//i.test(s) ? s : `https://${s}`))
  .pipe(z.url({ protocol: /^https?$/, message: "Enter a web address that starts with https://." }));

export async function addLinkAction(
  classId: string,
  _prev: FormResult,
  fd: FormData,
): Promise<FormResult> {
  const { user } = await authorise(classId, "add_material");
  const url = urlSchema.safeParse(text(fd, "url"));
  if (!url.success) return { error: url.error.issues[0]?.message ?? "Check the address." };
  if (url.data.length > 2000) return { error: "That address is too long." };
  if (!(await consume(`class-material:${user.id}`, 200, 3600))) return { error: SLOW_DOWN };
  await addLinkMaterial(classId, user.id, {
    title: clip(text(fd, "title"), 200) ?? new URL(url.data).hostname,
    description: clip(text(fd, "description"), 2000),
    url: url.data,
  });
  refresh(classId);
  return { ok: "Link added.", at: Date.now() };
}

export async function addBoardAction(
  classId: string,
  _prev: FormResult,
  fd: FormData,
): Promise<FormResult> {
  const { user } = await authorise(classId, "add_material");
  const ok = await addBoardMaterial(classId, user.id, {
    boardId: text(fd, "boardId"),
    title: clip(text(fd, "title"), 200),
    description: clip(text(fd, "description"), 2000),
  });
  if (!ok) return { error: "Choose one of your boards." };
  refresh(classId);
  return { ok: "Board added. Teachers can edit it and students can view it.", at: Date.now() };
}

/** A new whiteboard for the class, opened at once. */
export async function newMaterialBoardAction(classId: string) {
  const { user, classroom } = await authorise(classId, "add_material");
  if (!(await consume(`new-board:${user.id}`, NEW_ITEMS_PER_HOUR, 3600))) return;
  const board = await createBoard(user.id, `${classroom.name} board`);
  await addBoardMaterial(classId, user.id, { boardId: board.id, title: null, description: null });
  refresh(classId);
  redirect(`/boards/${board.id}`);
}

export async function deleteMaterialAction(classId: string, materialId: string) {
  await authorise(classId, "add_material");
  if (!(await materialInClass(materialId, classId))) notFound();
  await deleteMaterial(materialId);
  refresh(classId);
}

export async function startClassMeetingAction(classId: string) {
  const { classroom } = await authorise(classId, "start_class_meeting");
  const m = await classMeeting(classroom);
  redirect(`/m/${m.code}`);
}

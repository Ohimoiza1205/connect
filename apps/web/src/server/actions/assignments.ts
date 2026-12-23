"use server";
import { notify, settleNews } from "@/server/notify/service";
import { classPeople } from "@/server/notify/people";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { FormResult } from "@/components/classes/action-form";
import { countNotes } from "@/lib/marks";
import { mayTurnIn, parsePoints, parseGrade } from "@/server/assignments/rules";
import {
  addAttachment,
  addPrivateComment,
  addWorkItem,
  assignNow,
  assignmentInClass,
  createAssignment,
  isStudentOf,
  deleteAssignment,
  removeAttachment,
  removeWorkItem,
  highestGrade,
  saveGrade,
  withdrawWords,
  nextToGrade,
  saveWorkText,
  studentsMissing,
  submissionsForTeacher,
  turnIn,
  unsubmit,
  updateAssignment,
  type AssignmentInput,
} from "@/server/assignments/service";
import { audit } from "@/server/audit";
import { copyBoard, copyWorksheet, createBoard } from "@/server/boards/service";
import { classFor, clip } from "@/server/classes/service";
import { db } from "@/server/db";
import { NEW_ITEMS_PER_HOUR, SLOW_DOWN } from "@/server/limits";
import { consume } from "@/server/rate";
import { isTimeZone, zonedToUtc } from "@/server/meetings/time";
import type { ClassAction } from "@/server/policy";
import { requireActiveUser } from "@/server/session";

const text = (fd: FormData, key: string) => {
  const v = fd.get(key);
  return typeof v === "string" ? v : "";
};

/** The class and assignment, after checking the action on the server; otherwise "not found". */
async function authorise(classId: string, assignmentId: string | null, action: ClassAction) {
  const { user } = await requireActiveUser();
  const view = await classFor(classId, user.id, action);
  if (!view) notFound();
  const assignment = assignmentId
    ? await assignmentInClass(assignmentId, classId, view.role)
    : null;
  if (assignmentId && !assignment) notFound();
  return { user, view, assignment };
}

const pathOf = (classId: string, assignmentId?: string) =>
  assignmentId
    ? `/classes/${classId}/assignments/${assignmentId}`
    : `/classes/${classId}/classwork`;

function refresh(classId: string, assignmentId?: string) {
  revalidatePath(`/classes/${classId}`, "layout");
  if (assignmentId) revalidatePath(pathOf(classId, assignmentId), "layout");
}

function readAssignment(fd: FormData, timeZone: string): AssignmentInput | { error: string } {
  const title = clip(text(fd, "title"), 200);
  if (!title) return { error: "Please give the assignment a title." };
  const points = parsePoints(text(fd, "points"));
  if ("error" in points) return points;
  const date = text(fd, "dueDate").trim();
  const time = text(fd, "dueTime").trim() || "23:59";
  let dueAt: Date | null = null;
  if (date) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) {
      return { error: "Please choose a due date and time." };
    }
    dueAt = zonedToUtc(date, time, timeZone);
    if (!dueAt) return { error: "That due date or time does not exist." };
  }
  return {
    title,
    instructions: clip(text(fd, "instructions"), 10_000),
    points: points.points,
    dueAt,
    allowLate: fd.get("allowLate") === "on",
  };
}

const NOT_YET = "Your class does not see this yet. Assign it first.";

const zoneOf = (tz: string | null | undefined) => (tz && isTimeZone(tz) ? tz : "UTC");

/**
 * Keeps a new assignment for its teachers, or changes the one that was kept a moment ago. The
 * class sees it once `assignAction` gives it out.
 */
export async function keepAssignmentAction(
  classId: string,
  assignmentId: string | null,
  fd: FormData,
): Promise<{ id: string } | { error: string }> {
  const { user, assignment } = await authorise(classId, assignmentId, "create_assignment");
  const input = readAssignment(fd, zoneOf(user.timeZone));
  if ("error" in input) return input;
  if (assignment) {
    await updateAssignment(assignment.id, input);
    return { id: assignment.id };
  }
  if (!(await consume(`new-assignment:${user.id}`, NEW_ITEMS_PER_HOUR, 3600))) {
    return { error: SLOW_DOWN };
  }
  const a = await createAssignment(classId, user.id, input);
  refresh(classId);
  return { id: a.id };
}

/** Gives the work to the class and tells the students, once. */
export async function assignAction(classId: string, assignmentId: string): Promise<FormResult> {
  const { user, view, assignment } = await authorise(classId, assignmentId, "create_assignment");
  if (!assignment!.publishedAt && assignment!.dueAt && assignment!.dueAt <= new Date()) {
    return { error: "Its due time has passed. Change that first, then assign it." };
  }
  if (await assignNow(assignmentId)) {
    await notify(await classPeople(classId, "students"), {
      type: "assignment_new",
      title: `New assignment in ${view.classroom.name}: ${assignment!.title}`,
      href: pathOf(classId, assignmentId),
      actorId: user.id,
    });
  }
  refresh(classId, assignmentId);
  return { ok: "Assigned. Your class has been told.", at: Date.now() };
}

/** A new whiteboard on an assignment, opened at once: a place to explain or to draw together. */
export async function newAttachmentBoardAction(classId: string, assignmentId: string) {
  const { user, assignment } = await authorise(classId, assignmentId, "create_assignment");
  if (!(await consume(`new-board:${user.id}`, NEW_ITEMS_PER_HOUR, 3600))) return;
  const board = await createBoard(user.id, assignment!.title);
  await addAttachment(assignmentId, { kind: "board", title: board.title, boardId: board.id });
  refresh(classId, assignmentId);
  redirect(`/boards/${board.id}`);
}

export async function updateAssignmentAction(
  classId: string,
  assignmentId: string,
  _prev: FormResult,
  fd: FormData,
): Promise<FormResult> {
  const { user } = await authorise(classId, assignmentId, "create_assignment");
  const input = readAssignment(fd, zoneOf(user.timeZone));
  if ("error" in input) return input;
  const best = await highestGrade(assignmentId);
  if (best !== null && (input.points ?? 0) < best) {
    return {
      error: `Someone already has a grade of ${best}, so the points cannot be lower than that.`,
    };
  }
  await updateAssignment(assignmentId, input);
  refresh(classId, assignmentId);
  redirect(pathOf(classId, assignmentId));
}

export async function deleteAssignmentAction(
  classId: string,
  assignmentId: string,
  _prev: FormResult,
  fd: FormData,
): Promise<FormResult> {
  const { user } = await authorise(classId, assignmentId, "create_assignment");
  if (text(fd, "confirm").trim() !== "delete") {
    return { error: 'Type "delete" to confirm.' };
  }
  await deleteAssignment(assignmentId);
  await audit("assignment_deleted", {
    actorId: user.id,
    targetId: classId,
    headers: await headers(),
  });
  refresh(classId);
  redirect(pathOf(classId));
}

const urlSchema = z
  .string()
  .trim()
  .transform((s) => (/^[a-z]+:\/\//i.test(s) ? s : `https://${s}`))
  .pipe(z.url({ protocol: /^https?$/, message: "Enter a web address that starts with https://." }));

function readLink(fd: FormData): { url: string; title: string } | { error: string } {
  const url = urlSchema.safeParse(text(fd, "url"));
  if (!url.success) return { error: url.error.issues[0]?.message ?? "Check the address." };
  if (url.data.length > 2000) return { error: "That address is too long." };
  return { url: url.data, title: clip(text(fd, "title"), 200) ?? new URL(url.data).hostname };
}

export async function addAttachmentLinkAction(
  classId: string,
  assignmentId: string,
  _prev: FormResult,
  fd: FormData,
): Promise<FormResult> {
  await authorise(classId, assignmentId, "create_assignment");
  const link = readLink(fd);
  if ("error" in link) return link;
  await addAttachment(assignmentId, { kind: "link", ...link });
  refresh(classId, assignmentId);
  return { ok: "Link added.", at: Date.now() };
}

export async function addAttachmentBoardAction(
  classId: string,
  assignmentId: string,
  _prev: FormResult,
  fd: FormData,
): Promise<FormResult> {
  const { user } = await authorise(classId, assignmentId, "create_assignment");
  const board = await db().board.findFirst({
    where: { id: text(fd, "boardId"), ownerId: user.id, meetingId: null },
  });
  if (!board) return { error: "Choose one of your boards." };
  await addAttachment(assignmentId, { kind: "board", title: board.title, boardId: board.id });
  refresh(classId, assignmentId);
  return { ok: "Board added. Students can view it.", at: Date.now() };
}

export async function removeAttachmentAction(
  classId: string,
  assignmentId: string,
  attachmentId: string,
) {
  await authorise(classId, assignmentId, "create_assignment");
  await removeAttachment(assignmentId, attachmentId);
  refresh(classId, assignmentId);
}

// Student work (ASG-02, ASG-03)

export async function addWorkLinkAction(
  classId: string,
  assignmentId: string,
  _prev: FormResult,
  fd: FormData,
): Promise<FormResult> {
  const { user } = await authorise(classId, assignmentId, "submit_work");
  const link = readLink(fd);
  if ("error" in link) return link;
  const ok = await addWorkItem(assignmentId, user.id, { kind: "link", ...link });
  if (!ok) return { error: "This work is turned in. Take it back first to change it." };
  refresh(classId, assignmentId);
  return { ok: "Link added.", at: Date.now() };
}

/** A new whiteboard for this assignment, owned by the student; their teachers can view it. */
export async function newWorkBoardAction(classId: string, assignmentId: string) {
  const { user, assignment } = await authorise(classId, assignmentId, "submit_work");
  if (!(await consume(`new-board:${user.id}`, NEW_ITEMS_PER_HOUR, 3600))) return;
  const board = await createBoard(user.id, `${assignment!.title} (${user.name})`);
  const ok = await addWorkItem(assignmentId, user.id, {
    kind: "board",
    title: board.title,
    boardId: board.id,
  });
  if (!ok) {
    await db().board.delete({ where: { id: board.id } });
    refresh(classId, assignmentId);
    return;
  }
  refresh(classId, assignmentId);
  redirect(`/boards/${board.id}`);
}

/**
 * A copy of a board the student already has, or of a meeting they were in. The copy is theirs, so
 * what the teacher sees does not change when the first board does.
 */
export async function copyWorkBoardAction(
  classId: string,
  assignmentId: string,
  _prev: FormResult,
  fd: FormData,
): Promise<FormResult> {
  const { user } = await authorise(classId, assignmentId, "submit_work");
  if (!(await consume(`board-copy:${user.id}`, 30, 3600))) {
    return { error: "You have copied many boards. Please wait a while." };
  }
  const board = await copyBoard(text(fd, "boardId"), user.id);
  if (!board) return { error: "Choose one of your whiteboards." };
  const ok = await addWorkItem(assignmentId, user.id, {
    kind: "board",
    title: board.title,
    boardId: board.id,
  });
  if (!ok) {
    await db().board.delete({ where: { id: board.id } });
    return { error: "This work is turned in. Take it back first to change it." };
  }
  refresh(classId, assignmentId);
  return { ok: "A copy was added.", at: Date.now() };
}

/** The student's own copy of a whiteboard the teacher attached, as part of their work. */
export async function writeOnCopyAction(
  classId: string,
  assignmentId: string,
  boardId: string,
): Promise<FormResult> {
  const { user } = await authorise(classId, assignmentId, "submit_work");
  // Also the way back to a copy that is there, so it may be pressed often.
  if (!(await consume(`worksheet:${user.id}`, 120, 3600))) {
    return { error: "That was very often. Please wait a while." };
  }
  const copy = await copyWorksheet(assignmentId, boardId, user);
  if (copy === "too_big") {
    return { error: "This whiteboard is too large to copy. Look at it, and write on a new one." };
  }
  if (copy === "empty") {
    return { error: "There is nothing on this whiteboard yet. Try again in a moment." };
  }
  if (!copy) return { error: "Your teacher does not let this whiteboard be copied." };
  const there = await db().submissionItem.findFirst({
    where: { boardId: copy.id, submission: { assignmentId, studentId: user.id } },
    select: { id: true },
  });
  if (!there) {
    const ok = await addWorkItem(assignmentId, user.id, {
      kind: "board",
      title: copy.title,
      boardId: copy.id,
    });
    if (!ok) {
      if (copy.made) await db().board.delete({ where: { id: copy.id } });
      return { error: "This work is turned in or has 20 things in it already." };
    }
    refresh(classId, assignmentId);
  }
  redirect(`/boards/${copy.id}`);
}

export async function removeWorkItemAction(classId: string, assignmentId: string, itemId: string) {
  const { user } = await authorise(classId, assignmentId, "submit_work");
  await removeWorkItem(assignmentId, user.id, itemId);
  refresh(classId, assignmentId);
}

export async function turnInAction(
  classId: string,
  assignmentId: string,
  _prev: FormResult,
  fd: FormData,
): Promise<FormResult> {
  const { user, assignment } = await authorise(classId, assignmentId, "submit_work");
  // Save the typed answer with the turn-in, so nothing typed is lost.
  if (fd.has("text")) {
    const saved = await saveWorkText(assignmentId, user.id, clip(text(fd, "text"), 20_000));
    if (!saved) return { error: "This work is turned in. Take it back first to change it." };
  }
  if (fd.get("intent") === "save") {
    refresh(classId, assignmentId);
    return { ok: "Answer saved.", at: Date.now() };
  }
  const r = await turnIn(assignment!, user.id);
  if (r === "closed")
    return { error: "The due time has passed and this assignment does not take late work." };
  if (r === "ok") {
    await notify(
      await classPeople(classId, "teachers"),
      {
        type: "work_turned_in",
        title: `${user.name} turned in ${assignment!.title}`,
        href: `${pathOf(classId, assignmentId)}/students/${user.id}`,
        actorId: user.id,
      },
      // Turned in, taken back and turned in again is one piece of news.
      { quietMinutes: 60, replace: true },
    );
  }
  refresh(classId, assignmentId);
  return { ok: "Turned in.", at: Date.now() };
}

export async function unsubmitAction(classId: string, assignmentId: string) {
  const { user, assignment } = await authorise(classId, assignmentId, "submit_work");
  await unsubmit(assignment!, user.id);
  refresh(classId, assignmentId);
}

// Grading (ASG-04) and private comments (ASG-05)

/** Tells every student whose work is missing, at most once a day for each assignment. */
export async function remindMissingAction(
  classId: string,
  assignmentId: string,
): Promise<FormResult> {
  const { user, view, assignment } = await authorise(classId, assignmentId, "grade");
  if (!assignment!.publishedAt) return { error: NOT_YET };
  const missing = await studentsMissing(assignment!);
  if (missing.length === 0) return { error: "No work is missing." };
  if (!(await consume(`remind-missing:${assignmentId}`, 1, 86_400))) {
    return { error: "They were reminded in the last day. You can remind them again tomorrow." };
  }
  await notify(missing, {
    type: "deadline_reminder",
    title: `${user.name} is waiting for ${assignment!.title}`,
    body: `${view.classroom.name}. ${
      mayTurnIn(assignment!, new Date())
        ? "It is past its due time, but you can still turn it in."
        : "It is past its due time. Write to your teacher if you still want to turn it in."
    }`,
    href: pathOf(classId, assignmentId),
    actorId: user.id,
  });
  return {
    ok: `Reminded ${missing.length} ${missing.length === 1 ? "student" : "students"}.`,
    at: Date.now(),
  };
}

export async function withdrawWordsAction(
  classId: string,
  assignmentId: string,
  studentId: string,
  gradeId: string,
): Promise<void> {
  const { user } = await authorise(classId, assignmentId, "grade");
  if (!(await isStudentOf(classId, studentId))) notFound();
  // Another teacher's words can be taken back too, so it is written down who did it.
  if (await withdrawWords(assignmentId, studentId, gradeId)) {
    await audit("feedback_withdrawn", {
      actorId: user.id,
      targetId: assignmentId,
      headers: await headers(),
      meta: { gradeId },
    });
  }
  refresh(classId, assignmentId);
}

export async function gradeAction(
  classId: string,
  assignmentId: string,
  studentId: string,
  _prev: FormResult,
  fd: FormData,
): Promise<FormResult> {
  const { user, assignment } = await authorise(classId, assignmentId, "grade");
  if (!assignment!.publishedAt) return { error: NOT_YET };
  if (!(await isStudentOf(classId, studentId))) notFound();
  const g = parseGrade(text(fd, "grade"), assignment!.points);
  if ("error" in g) return g;
  const intent = fd.get("intent");
  const returnIt = intent === "return" || intent === "return_next";
  const { result, notes, same } = await saveGrade(
    assignmentId,
    studentId,
    user.id,
    g.grade,
    clip(text(fd, "feedback"), 10_000),
    returnIt,
    { sawWork: fd.get("seen") === "work", stamp: text(fd, "stamp") },
  );
  if (result === "changed") {
    refresh(classId, assignmentId);
    return {
      error:
        "Another teacher changed this grade while your page was open, so nothing was returned. Choose which one to keep.",
    };
  }
  if (result === "taken_back") {
    refresh(classId, assignmentId);
    return {
      error:
        "The student took this back to change it. Your grade is kept, and you can return it when the work is turned in again.",
    };
  }
  if (returnIt) {
    await settleNews(
      user.id,
      "work_turned_in",
      `${pathOf(classId, assignmentId)}/students/${studentId}`,
    );
    // Pressed again with nothing new in it: they have had this news.
    if (!same)
      await notify([studentId], {
        type: "work_returned",
        title: `${assignment!.title} was returned to you`,
        body:
          [
            g.grade !== null && assignment!.points ? `Grade: ${g.grade}/${assignment!.points}` : "",
            notes > 0 ? `${countNotes(notes)} on your work` : "",
          ]
            .filter(Boolean)
            .join(". ") || null,
        href: pathOf(classId, assignmentId),
        actorId: user.id,
      });
  }
  refresh(classId, assignmentId);
  if (intent === "return_next") {
    const next = nextToGrade(await submissionsForTeacher(classId, assignmentId), studentId);
    const base = pathOf(classId, assignmentId);
    redirect(next ? `${base}/students/${next.student.id}` : base);
  }
  return {
    ok: returnIt ? "Returned to the student." : "Saved. The student sees it when you return it.",
    at: Date.now(),
  };
}

export async function privateCommentAction(
  classId: string,
  assignmentId: string,
  studentId: string,
  _prev: FormResult,
  fd: FormData,
): Promise<FormResult> {
  const { user, view, assignment } = await authorise(classId, assignmentId, "private_comment");
  if (!assignment!.publishedAt) return { error: NOT_YET };
  // Students comment only on their own work; teachers on any student's.
  if (view.role === "student" ? studentId !== user.id : !(await isStudentOf(classId, studentId))) {
    notFound();
  }
  const body = clip(text(fd, "body"), 2000);
  if (!body) return { error: "Write a comment first." };
  if (!(await consume(`private-comment:${user.id}`, 60, 600))) {
    return { error: "You are commenting very fast. Please wait a few minutes." };
  }
  await addPrivateComment(assignmentId, studentId, user.id, body);
  const note = {
    type: "private_comment" as const,
    title: `${user.name} commented on ${view.role === "student" ? "their" : "your"} work for ${assignment!.title}`,
    body,
    actorId: user.id,
  };
  if (view.role === "student") {
    await notify(await classPeople(classId, "teachers"), {
      ...note,
      href: `${pathOf(classId, assignmentId)}/students/${studentId}`,
    });
  } else {
    await notify([studentId], { ...note, href: pathOf(classId, assignmentId) });
  }
  refresh(classId, assignmentId);
  return { ok: "Comment sent.", at: Date.now() };
}

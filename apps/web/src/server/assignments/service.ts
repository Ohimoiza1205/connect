import "server-only";
import { randomUUID } from "node:crypto";
import { Prisma, type Assignment, type Submission } from "@/generated/prisma/client";
import {
  cleanAnswers,
  markQuiz,
  quizOf,
  quizTotal,
  type Answers,
  type Parts,
  type Quiz,
} from "@/lib/quiz";
import { rubricOf, rubricTotal, type Rubric } from "@/lib/rubric";
import { closeBoardConnections } from "../boards/collab";
import { db } from "../db";
import type { ClassRole } from "../policy";
import { storeFile } from "../classes/service";
import { stampOf } from "../stamp";
import { returnMarks } from "./marks";
import { isLate, mayTurnIn, mayUnsubmit, type SubmissionState } from "./rules";

/** Until it is assigned, work exists for the teachers of its class only. */
const forRole = (role: ClassRole) => (role === "student" ? { publishedAt: { not: null } } : {});

/** An assignment in a class as this person may see it, or null when there is none. */
export async function assignmentInClass(assignmentId: string, classId: string, role: ClassRole) {
  if (!/^[0-9a-f-]{36}$/.test(assignmentId)) return null;
  return db().assignment.findFirst({ where: { id: assignmentId, classId, ...forRole(role) } });
}

export async function listAssignments(classId: string, role: ClassRole) {
  return db().assignment.findMany({
    where: { classId, ...forRole(role) },
    orderBy: [{ createdAt: "desc" }],
    take: 300,
    include: {
      submissions: {
        select: { studentId: true, state: true, turnedInAt: true, late: true, returnedAt: true },
      },
    },
  });
}

export type AssignmentInput = {
  title: string;
  instructions: string | null;
  points: number | null;
  dueAt: Date | null;
  allowLate: boolean;
  topic?: string | null;
  /** Left out: they stay as they are. */
  quiz?: Quiz | null;
  rubric?: Rubric | null;
};

const stored = ({ quiz, rubric, ...rest }: AssignmentInput) => ({
  ...rest,
  ...(quiz === undefined ? {} : { quiz: quiz ?? Prisma.DbNull }),
  ...(rubric === undefined ? {} : { rubric: rubric ?? Prisma.DbNull }),
});

/** Gives the work to the class. False when that was done already, so nobody is told twice. */
export async function assignNow(assignmentId: string) {
  const done = await db().assignment.updateMany({
    where: { id: assignmentId, publishedAt: null },
    data: { publishedAt: new Date(), publishAt: null },
  });
  return done.count === 1;
}

/** When it gives itself to the class, or null: not by itself. */
export async function assignLater(id: string, at: Date | null) {
  await db().assignment.updateMany({ where: { id, publishedAt: null }, data: { publishAt: at } });
}

/**
 * The same work in another class, not given out yet: words, questions, links, whiteboards and
 * files. Files become this teacher's own copies. Null when those do not fit.
 */
export async function copyAssignment(
  a: Assignment,
  classId: string,
  userId: string,
): Promise<string | null> {
  const things = await db().assignmentAttachment.findMany({
    where: { assignmentId: a.id },
    orderBy: { createdAt: "asc" },
    include: { file: { include: { blob: true } }, board: { select: { ownerId: true } } },
  });
  const files: string[] = [];
  const next: { kind: string; title: string; url?: string; fileId?: string; boardId?: string }[] =
    [];
  for (const t of things) {
    if (t.kind === "file") {
      if (!t.file?.blob || t.file.scan === "infected") continue;
      const { name, mime, scan, blob } = t.file;
      const fileId = await storeFile(userId, {
        name,
        mime,
        scan: scan as Parameters<typeof storeFile>[1]["scan"],
        bytes: blob.data,
      });
      if (!fileId) {
        await db().storedFile.deleteMany({ where: { id: { in: files } } });
        return null;
      }
      files.push(fileId);
      next.push({ kind: t.kind, title: t.title, fileId });
    } else if (t.kind === "board") {
      // Another teacher's whiteboard is theirs to share with more people.
      if (t.board?.ownerId === userId)
        next.push({ kind: t.kind, title: t.title, boardId: t.boardId! });
    } else if (t.url) next.push({ kind: t.kind, title: t.title, url: t.url });
  }
  const copy = await db().assignment.create({
    data: {
      id: randomUUID(),
      classId,
      authorId: userId,
      publishedAt: null,
      title: a.title,
      instructions: a.instructions,
      points: a.points,
      allowLate: a.allowLate,
      topic: a.topic,
      quiz: a.quiz ?? Prisma.DbNull,
      rubric: a.rubric ?? Prisma.DbNull,
      attachments: { create: next.map((n) => ({ id: randomUUID(), ...n })) },
    },
  });
  return copy.id;
}

/** Feedback a teacher keeps to use again, newest first. */
export async function savedComments(userId: string) {
  return db().savedComment.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    select: { id: true, text: true },
    take: 100,
  });
}
export async function keepComment(userId: string, text: string): Promise<boolean> {
  const mine = await savedComments(userId);
  if (mine.some((c) => c.text === text)) return true;
  if (mine.length >= 100) return false;
  await db().savedComment.create({ data: { id: randomUUID(), userId, text } });
  return true;
}
export async function dropComment(userId: string, id: string) {
  await db().savedComment.deleteMany({ where: { id, userId } });
}

/** Topics in a class, for the list and the form. */
export async function topicsOf(classId: string, role: ClassRole): Promise<string[]> {
  const rows = await db().assignment.findMany({
    where: { classId, topic: { not: null }, ...forRole(role) },
    distinct: ["topic"],
    orderBy: { topic: "asc" },
    select: { topic: true },
    take: 100,
  });
  return rows.map((r) => r.topic!);
}

/** Work that only its teachers see, until it is assigned. */
export async function createAssignment(classId: string, authorId: string, input: AssignmentInput) {
  return db().assignment.create({
    data: { id: randomUUID(), classId, authorId, publishedAt: null, ...stored(input) },
  });
}

/** The highest grade anyone has for this work, returned or still a draft. */
export async function highestGrade(assignmentId: string): Promise<number | null> {
  const r = await db().submission.aggregate({
    where: { assignmentId },
    _max: { grade: true, returnedGrade: true },
  });
  const all = [r._max.grade, r._max.returnedGrade].flatMap((g) => (g === null ? [] : [Number(g)]));
  return all.length > 0 ? Math.max(...all) : null;
}

export async function updateAssignment(id: string, input: AssignmentInput) {
  const prisma = db();
  const a = await prisma.assignment.update({ where: { id }, data: stored(input) });
  // Late flags follow the new due time for work handed in before this change.
  const subs = await prisma.submission.findMany({
    where: { assignmentId: id, turnedInAt: { not: null } },
    select: { id: true, turnedInAt: true, late: true },
  });
  for (const s of subs) {
    const late = isLate(a, s.turnedInAt!);
    if (late !== s.late) await prisma.submission.update({ where: { id: s.id }, data: { late } });
  }
  return a;
}

/** Deletes the assignment with all handed-in work and its files. */
export async function deleteAssignment(id: string) {
  const prisma = db();
  const [attachFiles, workFiles] = await Promise.all([
    prisma.assignmentAttachment.findMany({
      where: { assignmentId: id, fileId: { not: null } },
      select: { fileId: true },
    }),
    prisma.submissionItem.findMany({
      where: { submission: { assignmentId: id }, fileId: { not: null } },
      select: { fileId: true },
    }),
  ]);
  const ids = [...attachFiles, ...workFiles]
    .map((f) => f.fileId)
    .filter((x): x is string => Boolean(x));
  await prisma.$transaction([
    prisma.storedFile.deleteMany({ where: { id: { in: ids } } }),
    prisma.assignment.delete({ where: { id } }),
  ]);
}

// Attachments (teachers)

export async function attachments(assignmentId: string) {
  return db().assignmentAttachment.findMany({
    where: { assignmentId },
    orderBy: { createdAt: "asc" },
    include: {
      file: { select: { id: true, name: true, sizeBytes: true, mime: true } },
      board: { select: { id: true, title: true, viewersCanExport: true } },
    },
  });
}

export async function addAttachment(
  assignmentId: string,
  item: {
    kind: "link" | "file" | "board";
    title: string;
    url?: string;
    fileId?: string;
    boardId?: string;
  },
) {
  return db().assignmentAttachment.create({ data: { id: randomUUID(), assignmentId, ...item } });
}

export async function removeAttachment(assignmentId: string, attachmentId: string) {
  const prisma = db();
  const a = await prisma.assignmentAttachment.findFirst({
    where: { id: attachmentId, assignmentId },
  });
  if (!a) return;
  if (a.fileId) await prisma.storedFile.delete({ where: { id: a.fileId } });
  else await prisma.assignmentAttachment.delete({ where: { id: a.id } });
}

// Student work

export async function submissionFor(assignmentId: string, studentId: string) {
  return db().submission.findUnique({
    where: { assignmentId_studentId: { assignmentId, studentId } },
    include: {
      items: {
        orderBy: { createdAt: "asc" },
        include: {
          file: { select: { id: true, name: true, sizeBytes: true, mime: true } },
          board: { select: { id: true, title: true, editedAt: true, sizeBytes: true } },
        },
      },
      comments: {
        orderBy: { createdAt: "asc" },
        take: 300,
        include: { author: { select: { id: true, name: true } } },
      },
    },
  });
}

export async function ensureSubmission(
  assignmentId: string,
  studentId: string,
): Promise<Submission> {
  return db().submission.upsert({
    where: { assignmentId_studentId: { assignmentId, studentId } },
    create: { id: randomUUID(), assignmentId, studentId },
    update: {},
  });
}

/** Work can be changed only while it is not handed in. */
export function editable(s: { state: string } | null): boolean {
  return !s || s.state === "draft";
}

export async function addWorkItem(
  assignmentId: string,
  studentId: string,
  item: {
    kind: "link" | "file" | "board";
    title: string;
    url?: string;
    fileId?: string;
    boardId?: string;
  },
): Promise<boolean> {
  await ensureSubmission(assignmentId, studentId);
  return withDraft(assignmentId, studentId, async (tx, submissionId) => {
    if ((await tx.submissionItem.count({ where: { submissionId } })) >= 20) return false;
    await tx.submissionItem.create({ data: { id: randomUUID(), submissionId, ...item } });
    return true;
  });
}

/**
 * Changes work while nothing else can: "Turn in" waits for this to finish, and once work is
 * turned in there is nothing to change.
 */
function withDraft(
  assignmentId: string,
  studentId: string,
  change: (tx: Prisma.TransactionClient, submissionId: string) => Promise<boolean>,
): Promise<boolean> {
  return db().$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 FROM "submission" WHERE "assignmentId" = ${assignmentId} AND "studentId" = ${studentId} FOR UPDATE`;
    const s = await tx.submission.findUnique({
      where: { assignmentId_studentId: { assignmentId, studentId } },
    });
    return s && editable(s) ? change(tx, s.id) : false;
  });
}

export async function removeWorkItem(assignmentId: string, studentId: string, itemId: string) {
  await withDraft(assignmentId, studentId, async (tx, submissionId) => {
    const item = await tx.submissionItem.findFirst({ where: { id: itemId, submissionId } });
    if (!item) return false;
    if (item.fileId) await tx.storedFile.delete({ where: { id: item.fileId } });
    else await tx.submissionItem.delete({ where: { id: item.id } });
    return true;
  });
}

export async function saveWorkText(assignmentId: string, studentId: string, text: string | null) {
  const s = await ensureSubmission(assignmentId, studentId);
  if (!editable(s)) return false;
  // Checked again in the same step: an autosave that arrives after "Turn in" changes nothing.
  const done = await db().submission.updateMany({
    where: { id: s.id, state: "draft" },
    data: { text },
  });
  return done.count === 1;
}

/** Autosave of an answer: only from what is stored, and only until it is turned in. */
export async function autosaveWorkText(
  assignmentId: string,
  studentId: string,
  text: string,
  stamp: string,
): Promise<"ok" | "turned_in" | { value: { text: string } }> {
  const s = await ensureSubmission(assignmentId, studentId);
  if (!editable(s)) return "turned_in";
  const now = { text: s.text ?? "" };
  if (stampOf(now) !== stamp) return { value: now };
  const done = await db().submission.updateMany({
    where: { id: s.id, state: "draft", text: s.text },
    data: { text },
  });
  if (done.count === 1) return "ok";
  // Something else was saved in the same moment: answer from what is there now.
  const after = await submissionFor(assignmentId, studentId);
  return editable(after) ? { value: { text: after?.text ?? "" } } : "turned_in";
}

/** Autosave of the answers to a quiz, by the same rules as a written answer. */
export async function autosaveAnswers(
  a: Pick<Assignment, "id" | "quiz">,
  studentId: string,
  input: unknown,
  stamp: string | null,
): Promise<{ saved: Answers } | "turned_in" | { value: { answers: Answers } }> {
  const quiz = quizOf(a.quiz);
  if (!quiz) return "turned_in";
  const s = await ensureSubmission(a.id, studentId);
  if (!editable(s)) return "turned_in";
  const now = { answers: cleanAnswers(quiz, s.answers) };
  if (stamp !== null && stampOf(now) !== stamp) return { value: now };
  const answers = cleanAnswers(quiz, input);
  const ok = await withDraft(a.id, studentId, async (tx, id) => {
    const there = await tx.submission.findUnique({ where: { id }, select: { answers: true } });
    if (stamp !== null && stampOf({ answers: cleanAnswers(quiz, there?.answers) }) !== stamp)
      return false;
    await tx.submission.update({ where: { id }, data: { answers } });
    return true;
  });
  if (ok) return { saved: answers };
  const after = await submissionFor(a.id, studentId);
  return editable(after) ? { value: { answers: cleanAnswers(quiz, after?.answers) } } : "turned_in";
}

/** What each question or row earned, as it is stored. */
export function partsOf(value: unknown): Parts {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter((e): e is [string, number] => typeof e[1] === "number"),
  );
}

/** The grade that the parts add up to, or null while one is missing. */
export function totalOf(a: Pick<Assignment, "quiz" | "rubric">, parts: Parts): number | null {
  const quiz = quizOf(a.quiz);
  if (quiz) return quizTotal(quiz, parts);
  const rubric = rubricOf(a.rubric);
  return rubric ? rubricTotal(rubric, parts) : null;
}

/** One question or one row, marked by a teacher. Null when it is not part of this work. */
export async function savePart(
  a: Pick<Assignment, "id" | "quiz" | "rubric">,
  studentId: string,
  id: string,
  value: number | null,
): Promise<{ parts: Parts; total: number | null } | null> {
  const question = quizOf(a.quiz)?.questions.find((q) => q.id === id);
  const row = question ? undefined : rubricOf(a.rubric)?.find((r) => r.id === id);
  if (!question && !row) return null;
  if (value !== null) {
    const fits = question
      ? value >= 0 && value <= question.points && Number.isInteger(value * 10)
      : Number.isInteger(value) && value >= 0 && value < row!.levels.length;
    if (!fits) return null;
  }
  const s = await ensureSubmission(a.id, studentId);
  return db().$transaction(async (tx) => {
    // Two rows pressed one after the other must not undo each other.
    await tx.$queryRaw`SELECT 1 FROM "submission" WHERE "id" = ${s.id} FOR UPDATE`;
    const now = await tx.submission.findUnique({ where: { id: s.id }, select: { parts: true } });
    const parts = partsOf(now?.parts);
    if (value === null) delete parts[id];
    else parts[id] = value;
    await tx.submission.update({ where: { id: s.id }, data: { parts } });
    return { parts, total: totalOf(a, parts) };
  });
}

/** Whether anyone's work was marked by these questions or rows, so they cannot change now. */
export async function structureInUse(a: Pick<Assignment, "id">) {
  const used = await db().submission.findFirst({
    where: {
      assignmentId: a.id,
      OR: [
        { parts: { not: Prisma.DbNull } },
        { answers: { not: Prisma.DbNull }, turnedInAt: { not: null } },
      ],
    },
    select: { id: true },
  });
  return used !== null;
}

/** Lets a student take a quiz once more. Their answers stay, to be changed. */
export async function reopenQuiz(a: Assignment, studentId: string): Promise<boolean> {
  if (!quizOf(a.quiz)) return false;
  const done = await db().submission.updateMany({
    where: { assignmentId: a.id, studentId, state: { not: "draft" } },
    data: { state: "draft" },
  });
  return done.count === 1;
}

/** What everyone answered to a quiz that was turned in, for the teachers. */
export async function quizAnswers(a: Pick<Assignment, "id" | "classId" | "quiz">) {
  const quiz = quizOf(a.quiz);
  if (!quiz) return [];
  const rows = await db().submission.findMany({
    where: {
      assignmentId: a.id,
      state: { not: "draft" },
      turnedInAt: { not: null },
      student: {
        classMemberships: { some: { classId: a.classId, role: "student", state: "active" } },
      },
    },
    select: { answers: true },
    take: 1000,
  });
  return rows.map((r) => cleanAnswers(quiz, r.answers));
}

export type TurnInResult = "ok" | "closed" | "empty" | "already";

export async function turnIn(
  a: Assignment,
  studentId: string,
  now = new Date(),
): Promise<TurnInResult> {
  const prisma = db();
  if (!mayTurnIn(a, now)) return "closed";
  const s = await ensureSubmission(a.id, studentId);
  if (s.state !== "draft") return "already";
  // A quiz is marked in the same moment. Longer texts wait for the teacher.
  const quiz = quizOf(a.quiz);
  const parts = quiz ? markQuiz(quiz, cleanAnswers(quiz, s.answers)) : null;
  const grade = quiz && parts ? quizTotal(quiz, parts) : null;
  // Turning in with nothing attached is allowed ("Mark as done"), as in other class tools.
  const done = await prisma.submission.updateMany({
    where: { id: s.id, state: "draft", updatedAt: s.updatedAt },
    data: {
      state: "turned_in",
      turnedInAt: now,
      late: isLate(a, now),
      ...(parts ? { parts, grade } : {}),
    },
  });
  if (done.count !== 1) {
    // An answer was saved in the same moment: it counts too.
    const after = await prisma.submission.findUnique({ where: { id: s.id } });
    return after?.state === "draft" ? turnIn(a, studentId, now) : "already";
  }
  if (quiz?.show === "now" && grade !== null)
    await saveGrade(a.id, studentId, null, grade, s.feedback, true);
  await reopenBoards(s.id);
  return "ok";
}

export async function unsubmit(
  a: Assignment,
  studentId: string,
  now = new Date(),
): Promise<boolean> {
  const prisma = db();
  const s = await prisma.submission.findUnique({
    where: { assignmentId_studentId: { assignmentId: a.id, studentId } },
  });
  if (!s || !mayUnsubmit(a, { ...s, state: s.state as SubmissionState }, now)) return false;
  if (!mayRetake(a, s)) return false;
  await prisma.submission.update({ where: { id: s.id }, data: { state: "draft" } });
  await reopenBoards(s.id);
  return true;
}

/** Once a student has seen what was right, only a teacher can let them answer again. */
export function mayRetake(a: Pick<Assignment, "quiz">, s: { state: string }): boolean {
  const quiz = quizOf(a.quiz);
  return !quiz || (quiz.show === "returned" && s.state !== "returned");
}

/** Boards in handed-in work are read-only for the student: open tabs get the new access now. */
async function reopenBoards(submissionId: string) {
  const items = await db().submissionItem.findMany({
    where: { submissionId, boardId: { not: null } },
    select: { boardId: true },
  });
  await Promise.all(items.map((i) => closeBoardConnections(i.boardId!)));
}

// Grading (teachers)

export async function isStudentOf(classId: string, studentId: string) {
  const m = await db().classMember.findUnique({
    where: { classId_userId: { classId, userId: studentId } },
  });
  return m?.role === "student" && m.state === "active";
}

export async function saveGrade(
  assignmentId: string,
  studentId: string,
  /** Null when a quiz marked itself. */
  by: string | null,
  grade: number | null,
  feedback: string | null,
  returnIt: boolean,
  opts: {
    /** The teacher had the work in front of them, so it has to be there still. */
    sawWork?: boolean;
    /** The grade their page started from. Another teacher's newer one is not written over. */
    stamp?: string | null;
  } = {},
): Promise<{
  result: "saved" | "returned" | "taken_back" | "changed";
  notes: number;
  /** Returned again without anything new: nothing to tell the student. */
  same?: boolean;
}> {
  const s = await ensureSubmission(assignmentId, studentId);
  const now = stampOf(gradeDraft(s));
  if (opts.stamp && now !== opts.stamp && now !== stampOf(gradeDraft({ grade, feedback })))
    return { result: "changed", notes: 0 };
  const saved = await db().submission.updateMany({
    where: { id: s.id, grade: s.grade, feedback: s.feedback },
    data: { grade, feedback },
  });
  if (saved.count !== 1) return { result: "changed", notes: 0 };
  if (!returnIt) return { result: "saved", notes: 0 };
  const back = {
    state: "returned",
    returnedGrade: grade,
    returnedFeedback: feedback,
    returnedAt: new Date(),
    returnedParts: s.parts ?? Prisma.DbNull,
  };
  // Pressing Return twice is one grade; a different one is always written down.
  const writeDown = async (tx: Prisma.TransactionClient) => {
    const last = await tx.returnedGrade.findFirst({
      where: { submissionId: s.id },
      orderBy: { at: "desc" },
    });
    if (last && last.grade === grade && (last.feedback ?? "") === (feedback ?? "")) return false;
    await tx.returnedGrade.create({
      data: { id: randomUUID(), submissionId: s.id, byId: by, grade, feedback },
    });
    return true;
  };
  const again = s.state === "returned";
  const done = await db().$transaction(async (tx) => {
    const moved = await tx.submission.updateMany({
      where: { id: s.id, state: { not: "draft" } },
      data: back,
    });
    if (moved.count !== 1) return null;
    const wrote = await writeDown(tx);
    const { notes, fresh } = await returnMarks(tx, s.id);
    return { notes, same: again && !wrote && fresh === 0 };
  });
  if (done) return { result: "returned", ...done };
  if (opts.sawWork) return { result: "taken_back", notes: 0 };
  // Work on paper, or a grade for nothing: what the student is still writing stays private, so
  // it does not count as turned in (see mayTeacherSee).
  await db().$transaction(async (tx) => {
    await tx.submission.updateMany({
      where: { id: s.id, state: "draft" },
      data: { ...back, turnedInAt: null },
    });
    await writeDown(tx);
  });
  return { result: "returned", notes: 0 };
}

/**
 * Takes the words of an earlier grade back, for feedback that went to the wrong student: it would
 * stay in that student's download. The grade and the day stay.
 */
export async function withdrawWords(assignmentId: string, studentId: string, id: string) {
  const { count } = await db().returnedGrade.updateMany({
    where: { id, submission: { assignmentId, studentId }, feedback: { not: null } },
    data: { feedback: null },
  });
  return count === 1;
}

/** Grades this student was given before the one they have now, newest first. For teachers. */
export async function earlierGrades(assignmentId: string, studentId: string) {
  const all = await db().returnedGrade.findMany({
    where: { submission: { assignmentId, studentId } },
    orderBy: { at: "desc" },
    take: 51,
    select: { id: true, at: true, grade: true, feedback: true, by: { select: { name: true } } },
  });
  return { now: all[0] ?? null, before: all.slice(1) };
}

/** Teachers see work that was turned in and not taken back. */
export const mayTeacherSee = (s: { state: string; turnedInAt: Date | null }) =>
  s.state !== "draft" && s.turnedInAt !== null;

export type GradeDraft = { grade: string; feedback: string };
export const gradeDraft = (
  s: { grade: number | null; feedback: string | null } | null | undefined,
): GradeDraft => ({
  grade: s?.grade === null || s?.grade === undefined ? "" : String(s.grade),
  feedback: s?.feedback ?? "",
});

/**
 * Autosave of a grade and feedback. A grade that is not a number yet keeps the stored one, so
 * the feedback next to it is still saved.
 */
export async function autosaveGrade(
  assignmentId: string,
  studentId: string,
  next: { grade: number | null | undefined; feedback: string },
  stamp: string,
): Promise<{ saved: boolean; value: GradeDraft }> {
  const s = await ensureSubmission(assignmentId, studentId);
  if (stampOf(gradeDraft(s)) !== stamp) return { saved: false, value: gradeDraft(s) };
  const data = { grade: next.grade === undefined ? s.grade : next.grade, feedback: next.feedback };
  const done = await db().submission.updateMany({
    where: { id: s.id, grade: s.grade, feedback: s.feedback },
    data,
  });
  if (done.count === 1) return { saved: true, value: gradeDraft(data) };
  const after = await db().submission.findUnique({ where: { id: s.id } });
  return { saved: false, value: gradeDraft(after) };
}

export async function addPrivateComment(
  assignmentId: string,
  studentId: string,
  authorId: string,
  body: string,
) {
  const s = await ensureSubmission(assignmentId, studentId);
  await db().submissionComment.create({
    data: { id: randomUUID(), submissionId: s.id, authorId, body },
  });
}

/**
 * One student's work as their teacher may see it: nothing of it until it is turned in, or while
 * the student has taken it back. Grades and private comments are always there.
 */
export async function workForTeacher(assignmentId: string, studentId: string) {
  const s = await submissionFor(assignmentId, studentId);
  return s && !mayTeacherSee(s) ? { ...s, text: null, answers: null, items: [] } : s;
}

/** Students whose work is missing: past the due time and not turned in. */
export async function studentsMissing(a: Assignment, now = new Date()): Promise<string[]> {
  if (!a.dueAt || now <= a.dueAt) return [];
  const rows = await submissionsForTeacher(a.classId, a.id);
  return rows
    .filter((r) => !r.submission || r.submission.state === "draft")
    .map((r) => r.student.id);
}

/** Students and all their work for a teacher's view of one assignment. */
export async function submissionsForTeacher(classId: string, assignmentId: string) {
  const prisma = db();
  const [students, subs] = await Promise.all([
    prisma.classMember.findMany({
      where: { classId, role: "student", state: "active" },
      include: { user: { select: { id: true, name: true, email: true } } },
      orderBy: { user: { name: "asc" } },
      take: 1000,
    }),
    prisma.submission.findMany({
      where: { assignmentId },
      // The answers themselves are read when one of them is opened.
      omit: { text: true, feedback: true, returnedFeedback: true, answers: true },
    }),
  ]);
  const byStudent = new Map(subs.map((s) => [s.studentId, s]));
  return students.map((m) => ({ student: m.user, submission: byStudent.get(m.userId) ?? null }));
}

/** Gradebook rows: every active student, every assignment, the teacher's current grades. */
export async function gradebook(classId: string) {
  const prisma = db();
  const [assignments, students, subs] = await Promise.all([
    prisma.assignment.findMany({
      where: { classId, publishedAt: { not: null } },
      orderBy: { createdAt: "asc" },
      select: { id: true, title: true, points: true, dueAt: true, allowLate: true },
      take: 300,
    }),
    prisma.classMember.findMany({
      where: { classId, role: "student", state: "active" },
      include: { user: { select: { id: true, name: true, email: true } } },
      orderBy: { user: { name: "asc" } },
      take: 1000,
    }),
    prisma.submission.findMany({
      where: { assignment: { classId } },
      select: {
        assignmentId: true,
        studentId: true,
        state: true,
        grade: true,
        returnedGrade: true,
        turnedInAt: true,
        late: true,
        returnedAt: true,
      },
    }),
  ]);
  const key = (a: string, s: string) => `${a}:${s}`;
  const map = new Map(subs.map((s) => [key(s.assignmentId, s.studentId), s]));
  return {
    assignments,
    students: students.map((m) => m.user),
    cell: (assignmentId: string, studentId: string) =>
      map.get(key(assignmentId, studentId)) ?? null,
  };
}

/** The next student after `afterId` whose work waits for a grade, going round to the start. */
export function nextToGrade<
  T extends { student: { id: string }; submission: { state: string } | null },
>(rows: T[], afterId?: string): T | null {
  const from = rows.findIndex((r) => r.student.id === afterId) + 1;
  return (
    [...rows.slice(from), ...rows.slice(0, from)].find(
      (r) => r.submission?.state === "turned_in" && r.student.id !== afterId,
    ) ?? null
  );
}

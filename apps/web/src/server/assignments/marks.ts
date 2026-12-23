import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { readMarks, worthGiving, type Mark } from "@/lib/marks";
import { db } from "../db";
import { stampOf } from "../stamp";

/**
 * Notes, ticks and lines on handed-in work (D-064). The teacher's copy is private until the work
 * is returned, and nothing here ever changes the student's own file or whiteboard.
 */
const stored = (json: unknown): Mark[] => readMarks(json) ?? [];
const json = (marks: Mark[]) => marks as unknown as Prisma.InputJsonValue;

/** A whiteboard changes, so its marks belong to one version of it. A file never does. */
const basisOf = (item: { board: { editedAt: Date | null } | null }) =>
  item.board ? (item.board.editedAt?.toISOString() ?? "new") : null;

const inWork = (assignmentId: string, studentId: string, itemId: string) => ({
  id: itemId,
  submission: { assignmentId, studentId, state: { not: "draft" }, turnedInAt: { not: null } },
});

/** What the teachers wrote on one piece of work so far; null when they may not see the work now. */
export async function draftMarks(assignmentId: string, studentId: string, itemId: string) {
  const item = await db().submissionItem.findFirst({
    where: inWork(assignmentId, studentId, itemId),
    select: {
      marks: { select: { draft: true, draftBasis: true } },
      board: { select: { editedAt: true } },
    },
  });
  if (!item) return null;
  // Marks on an earlier version of the board would now point at the wrong things.
  return item.marks && item.marks.draftBasis === basisOf(item) ? stored(item.marks.draft) : [];
}

export type SaveMarks =
  { result: "ok" } | { result: "taken_back" } | { result: "stale"; marks: Mark[] };

/** Keeps marks as a draft, from what is stored only, and only while the work is turned in. */
export async function saveMarks(
  assignmentId: string,
  studentId: string,
  itemId: string,
  marks: Mark[],
  stamp: string,
): Promise<SaveMarks> {
  return db().$transaction(async (tx) => {
    // Taking the work back, returning it and a second teacher all wait for this.
    await tx.$queryRaw`SELECT 1 FROM "submission" WHERE "assignmentId" = ${assignmentId} AND "studentId" = ${studentId} FOR UPDATE`;
    const item = await tx.submissionItem.findFirst({
      where: inWork(assignmentId, studentId, itemId),
      select: {
        marks: { select: { draft: true, draftBasis: true } },
        board: { select: { editedAt: true } },
      },
    });
    if (!item) return { result: "taken_back" };
    const basis = basisOf(item);
    const now = item.marks && item.marks.draftBasis === basis ? stored(item.marks.draft) : [];
    if (stampOf({ marks: now }) !== stamp) return { result: "stale", marks: now };
    await tx.workMark.upsert({
      where: { itemId },
      create: { itemId, draft: json(marks), draftBasis: basis },
      update: { draft: json(marks), draftBasis: basis },
    });
    return { result: "ok" };
  });
}

/**
 * Gives the student what the teacher wrote, in the same step as the grade. `fresh` counts the pieces
 * of work whose marks they have not had yet.
 */
export async function returnMarks(tx: Prisma.TransactionClient, submissionId: string) {
  const items = await tx.submissionItem.findMany({
    where: { submissionId, marks: { isNot: null } },
    select: { id: true, marks: true, board: { select: { editedAt: true } } },
  });
  let notes = 0;
  let fresh = 0;
  for (const i of items) {
    // Written about an earlier version of the whiteboard: what was returned then stays.
    if (i.marks!.draftBasis !== basisOf(i)) continue;
    const marks = worthGiving(stored(i.marks!.draft));
    notes += marks.filter((m) => m.kind === "note").length;
    const had = JSON.stringify(worthGiving(stored(i.marks!.returned)));
    if (JSON.stringify(marks) !== had || i.marks!.returnedBasis !== i.marks!.draftBasis) {
      if (marks.length > 0 || had !== "[]") fresh++;
    }
    await tx.workMark.update({
      where: { itemId: i.id },
      data: { returned: json(marks), returnedBasis: i.marks!.draftBasis },
    });
  }
  return { notes, fresh };
}

/** What came back to the student. `there` is false once they changed the whiteboard under it. */
export async function returnedMarks(assignmentId: string, studentId: string) {
  const items = await db().submissionItem.findMany({
    where: { submission: { assignmentId, studentId }, marks: { isNot: null } },
    // The draft is the teacher's: it is not even read here.
    select: {
      id: true,
      marks: { select: { returned: true, returnedBasis: true } },
      board: { select: { editedAt: true } },
    },
  });
  return new Map(
    items.flatMap((i) => {
      const marks = stored(i.marks!.returned);
      return marks.length > 0
        ? [[i.id, { marks, there: i.marks!.returnedBasis === basisOf(i) }] as const]
        : [];
    }),
  );
}

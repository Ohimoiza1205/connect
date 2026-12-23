import "server-only";
import { db } from "../db";

/** One picture at a time is made for one teacher, so photos on the board are fine. */
const MAX_LESSON_BYTES = 15 * 1024 * 1024;

/** A lesson is offered while it is still today's lesson for the teacher. */
const TODAY_MS = 18 * 3_600_000;

/**
 * What was drawn on the class's whiteboard lately and is not shared or put aside yet (D-055).
 * The caller checks that the person teaches the class.
 */
export async function lessonToShare(
  classId: string,
  now = new Date(),
): Promise<{ editedAt: string } | null> {
  const c = await db().classroom.findFirst({
    where: { id: classId, archivedAt: null },
    select: {
      meeting: {
        select: {
          closedUntil: true,
          board: { select: { editedAt: true, sharedAt: true, sizeBytes: true } },
        },
      },
    },
  });
  const m = c?.meeting;
  const b = m?.board;
  if (!b?.editedAt || b.sizeBytes === 0 || b.sizeBytes > MAX_LESSON_BYTES) return null;
  // A lesson that our staff ended is not handed out again.
  if (m!.closedUntil && m!.closedUntil > now) return null;
  if (now.getTime() - b.editedAt.getTime() > TODAY_MS) return null;
  if (b.sharedAt && b.sharedAt >= b.editedAt) return null;
  return { editedAt: b.editedAt.toISOString() };
}

/** The board as it was at that moment, or null when it has changed since. */
export async function lessonState(classId: string, editedAt: Date): Promise<Uint8Array | null> {
  const b = await db().board.findFirst({
    where: { meeting: { classroom: { id: classId } }, editedAt },
    select: { state: true },
  });
  return b?.state ?? null;
}

/**
 * Marks this state of the board as dealt with. True for one caller only: a second press, or a
 * second teacher, finds it done, and so does anyone whose picture is no longer what is there.
 */
export async function settleLesson(classId: string, editedAt: Date): Promise<boolean> {
  const { count } = await db().board.updateMany({
    where: {
      meeting: { classroom: { id: classId } },
      editedAt,
      OR: [{ sharedAt: null }, { sharedAt: { lt: editedAt } }],
    },
    data: { sharedAt: editedAt },
  });
  return count === 1;
}

/** The picture could not be stored after all: offer it again. */
export async function reopenLesson(classId: string, editedAt: Date) {
  await db().board.updateMany({
    where: { meeting: { classroom: { id: classId } }, sharedAt: editedAt },
    data: { sharedAt: null },
  });
}

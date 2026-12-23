import "server-only";
import { DELETION_GRACE_DAYS } from "../account";
import { longDate } from "@/lib/relative-time";
import { db } from "../db";
import { notify } from "../notify/service";
import { consume } from "../rate";

/** A class lives on when its owner goes, if another teacher is there to take it over. */
export const CAN_TAKE_OVER = {
  role: "coteacher",
  state: "active",
  user: { status: "active", deletionRequestedAt: null },
} as const;

/** What happens to each class someone owns when they delete their account, for the page before it. */
export async function classesWithout(userId: string) {
  const owned = await db().classroom.findMany({
    where: { ownerId: userId },
    orderBy: { name: "asc" },
    take: 200,
    select: {
      id: true,
      name: true,
      members: {
        where: CAN_TAKE_OVER,
        orderBy: { createdAt: "asc" },
        take: 1,
        select: { user: { select: { name: true } } },
      },
    },
  });
  const students = await db().classMember.groupBy({
    by: ["classId"],
    where: { classId: { in: owned.map((c) => c.id) }, role: "student", state: "active" },
    _count: true,
  });
  const count = new Map(students.map((s) => [s.classId, s._count]));
  return owned.map((c) => ({
    id: c.id,
    name: c.name,
    students: count.get(c.id) ?? 0,
    /** Who gets it. Null when it is deleted, with everyone's work and grades. */
    next: c.members[0]?.user.name ?? null,
  }));
}

/** The day a class is deleted because its owner is going and nobody else teaches it, or null. */
export async function classEndsOn(classId: string): Promise<Date | null> {
  const c = await db().classroom.findUnique({
    where: { id: classId },
    select: {
      owner: { select: { deletionRequestedAt: true } },
      members: { where: CAN_TAKE_OVER, take: 1, select: { id: true } },
    },
  });
  if (!c?.owner.deletionRequestedAt || c.members.length > 0) return null;
  // An account that is being erased right now has a date long ago.
  const ends = c.owner.deletionRequestedAt.getTime() + DELETION_GRACE_DAYS * 86_400_000;
  return new Date(Math.max(ends, Date.now()));
}

const ENDS = " will be deleted on ";

/** Times a class may be told in a day: someone could ask and cancel again and again. */
const TOLD_PER_DAY = 5;

const newsOf = (classId: string) => ({
  type: "class_post",
  href: `/classes/${classId}`,
  title: { contains: ENDS },
});

/**
 * Makes the news about a class's end true, whatever just changed: its owner or its last other
 * teacher goes, or one of them stays, joins or takes over. Everyone hears it in time to save their
 * work, not only if they look, and it is taken back when the class goes on.
 */
export async function tellIfClassEnds(classId: string): Promise<void> {
  const ends = await classEndsOn(classId);
  if (!ends) {
    await db().notification.deleteMany({ where: newsOf(classId) });
    return;
  }
  const c = await db().classroom.findUnique({
    where: { id: classId },
    select: {
      name: true,
      ownerId: true,
      members: { where: { state: "active" }, select: { userId: true } },
    },
  });
  if (!c) return;
  const title = `${c.name}${ENDS}${longDate(ends, "UTC")}`;
  const told = new Set(
    (
      await db().notification.findMany({
        where: { ...newsOf(classId), title },
        select: { userId: true },
      })
    ).map((n) => n.userId),
  );
  const who = c.members.map((m) => m.userId).filter((id) => id !== c.ownerId && !told.has(id));
  if (who.length === 0) return;
  if (!(await consume(`class-ends:${classId}`, TOLD_PER_DAY, 86_400))) return;
  await notify(who, {
    type: "class_post",
    title,
    body: "Nobody will be teaching it any more. Download your data in Settings to keep your own work and grades.",
    href: `/classes/${classId}`,
  });
  // They changed their mind while this was being written.
  if (!(await classEndsOn(classId))) {
    await db().notification.deleteMany({ where: newsOf(classId) });
  }
}

/** Every class this person teaches, when they ask to be deleted or stay after all. */
export async function tellClassesOf(userId: string): Promise<void> {
  const teaches = await db().classMember.findMany({
    where: { userId, state: "active", role: { in: ["owner", "coteacher"] } },
    select: { classId: true },
  });
  for (const { classId } of teaches) await tellIfClassEnds(classId);
}

/** Meetings the person hosts that hold what others wrote: those go with the account too. */
export async function sharedNotesWithout(userId: string): Promise<number> {
  return db().meeting.count({
    where: {
      hostId: userId,
      kind: { not: "class" },
      days: {
        some: {
          OR: [
            { notes: { some: { authorId: { not: userId } } } },
            { todos: { some: { ownerId: { not: userId } } } },
          ],
        },
      },
    },
  });
}
